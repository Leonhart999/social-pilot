import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { SocialPilotService } from "../core/service.js";
import {
  DesktopAccountKeySchema,
  DesktopEvaluateSchema,
  DesktopFillSchema,
  DesktopInteractSchema,
  DesktopOpenSchema,
  DesktopReadPageSchema,
  DesktopReplyCommentSchema,
  DesktopScreenshotSchema,
  DesktopZoomSchema,
  DraftCreateSchema,
  PlatformEnum,
} from "../server/schemas.js";
import { isSimulatedAccount } from "../providers/base.js";
import { PLATFORM_RULES } from "../shared/platform-rules.js";

const DEFAULT_DESKTOP_URL = process.env.SOCIAL_PILOT_URL ?? "http://127.0.0.1:4318";
const desktopUrl = z.string().url().optional();
const launchIfClosed = z.boolean().optional();

function desktopBaseUrl(url = DEFAULT_DESKTOP_URL) {
  return url.replace(/\/+$/, "");
}

function jsonResult(data: unknown, isError = false) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

function isFailedResponse(ok: boolean, data: unknown): boolean {
  return !ok || (typeof data === "object" && data !== null && (data as { ok?: unknown }).ok === false);
}

async function fetchDesktopJson(baseUrl: string, pathname: string, init?: RequestInit): Promise<{ ok: boolean; data: unknown }> {
  try {
    const res = await fetch(`${baseUrl}${pathname}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    return { ok: res.ok, data };
  } catch (err) {
    return {
      ok: false,
      data: { error: err instanceof Error ? err.message : String(err) },
    };
  }
}

async function desktopHealth(baseUrl: string) {
  const { ok, data } = await fetchDesktopJson(baseUrl, "/api/health");
  const embedded = (data as { desktopEmbedded?: boolean } | null)?.desktopEmbedded;
  return { running: ok, desktopEmbedded: ok && Boolean(embedded), error: ok ? undefined : data };
}

type DesktopReady = { ok: true } | { ok: false; error: string };
const desktopStarts = new Map<string, Promise<DesktopReady>>();

function ensureDesktopRunning(baseUrl: string): Promise<DesktopReady> {
  const pending = desktopStarts.get(baseUrl);
  if (pending) return pending;
  const start = startDesktopIfNeeded(baseUrl).finally(() => desktopStarts.delete(baseUrl));
  desktopStarts.set(baseUrl, start);
  return start;
}

async function startDesktopIfNeeded(baseUrl: string): Promise<DesktopReady> {
  if ((await desktopHealth(baseUrl)).desktopEmbedded) return { ok: true };

  const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const electronBin = path.join(
    projectRoot,
    "node_modules",
    "electron",
    "dist",
    process.platform === "win32" ? "electron.exe" : "electron"
  );
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(electronBin, [projectRoot], {
    cwd: projectRoot,
    env,
    detached: true,
    stdio: "ignore",
  });
  try {
    await once(child, "spawn");
    child.unref();
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    return {
      ok: false,
      error: error.code === "ENOENT"
        ? `SocialPilot Desktop is not running at ${baseUrl}, and Electron binary was not found at ${electronBin}.`
        : error.message,
    };
  }

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    await delay(500);
    if ((await desktopHealth(baseUrl)).desktopEmbedded) return { ok: true };
  }
  return {
    ok: false,
    error: `Launched SocialPilot Desktop, but ${baseUrl}/api/health did not become ready within 20s.`,
  };
}

async function callDesktopBridge(
  route: string,
  body: Record<string, unknown> | undefined,
  options: { desktopUrl?: string; launchIfClosed?: boolean }
): Promise<{ ok: boolean; data: unknown }> {
  const baseUrl = desktopBaseUrl(options.desktopUrl);
  if (options.launchIfClosed) {
    const ready = await ensureDesktopRunning(baseUrl);
    if (!ready.ok) return { ok: false, data: ready };
  }
  const res = await fetchDesktopJson(baseUrl, `/api/desktop/embedded/${route}`, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { ok: !isFailedResponse(res.ok, res.data), data: res.data };
}

function bridgeResult(res: { ok: boolean; data: unknown }) {
  return jsonResult(res.data, !res.ok);
}

export function createSocialPilotMcpServer(service: SocialPilotService): McpServer {
  const server = new McpServer({
    name: "social-pilot",
    version: "0.2.0",
  });

  server.tool(
    "list_accounts",
    "List all configured social media accounts, auth channels, and connection status.",
    {},
    async () => jsonResult(service.listAccounts())
  );

  server.tool(
    "adapt_work_to_posts",
    "Generate platform-native promotional drafts for a project, release, or article and queue them for L1 human approval.",
    {
      title: z.string().min(1),
      summary: z.string().min(1),
      url: z.string().optional(),
      highlights: z.array(z.string()).optional(),
      rawContent: z.string().optional(),
      mediaPaths: z.array(z.string()).optional(),
      targetPlatforms: z.array(PlatformEnum).min(1),
      accountByPlatform: z.record(PlatformEnum, z.string().min(1)).optional(),
      personaId: z.string().optional(),
    },
    async (args) => jsonResult(await service.generatePromoDrafts(args))
  );

  server.tool(
    "create_draft",
    "Create a social media post draft directly (including local video/image mediaPaths) and queue it for L1 human approval.",
    { ...DraftCreateSchema.omit({ accountId: true }).shape, accountId: z.string().optional() },
    async (args) => jsonResult(service.createDraft(args))
  );

  server.tool(
    "list_drafts",
    "List generated social media post drafts, optionally filtered by platform.",
    {
      platform: PlatformEnum.optional(),
    },
    async ({ platform }) => jsonResult(service.listDrafts(platform))
  );

  server.tool(
    "list_inbox_comments",
    "List synced fan comments in the local unified inbox.",
    {
      platform: PlatformEnum.optional(),
    },
    async ({ platform }) => jsonResult(service.listInboxComments({ platform }))
  );

  server.tool(
    "triage_inbox",
    "Run prompt-injection guardrails, classify new comments, and draft persona-aligned replies into the approval queue.",
    {
      autoExecuteL0: z.boolean().optional(),
    },
    async ({ autoExecuteL0 }) => jsonResult(await service.triageAllPending({ autoExecuteL0: Boolean(autoExecuteL0) }))
  );

  server.tool(
    "list_approvals",
    "List items in the Human-in-the-Loop approval queue.",
    {
      status: z.enum(["pending", "approved", "rejected", "executed", "failed"]).optional(),
    },
    async ({ status }) => jsonResult(service.listApprovals(status))
  );

  server.tool(
    "approve_action",
    "Approve a pending post or reply. Browser handoff requires manual submission in the editor; it does not confirm publication or delivery.",
    {
      approvalId: z.string().min(1),
      decisionNote: z.string().optional(),
      overrideReplyText: z.string().optional(),
      desktopUrl,
    },
    async ({ approvalId, decisionNote, overrideReplyText, desktopUrl }) => {
      const item = service.store.approvalQueue.get(approvalId);
      const account = item?.accountId ? service.store.accounts.get(item.accountId) : undefined;
      if (account && account.channel === "browser_bridge" && !isSimulatedAccount(account)) {
        const baseUrl = desktopBaseUrl(desktopUrl);
        const health = await desktopHealth(baseUrl);
        if (health.running) {
          const res = await fetchDesktopJson(baseUrl, `/api/approvals/${encodeURIComponent(approvalId)}/approve`, {
            method: "POST",
            body: JSON.stringify({ decisionNote, overrideReplyText }),
          });
          return jsonResult(res.data, isFailedResponse(res.ok, res.data));
        }
      }
      const result = await service.approveAction(approvalId, decisionNote, overrideReplyText);
      return jsonResult(result, !result.ok);
    }
  );

  server.tool(
    "reject_action",
    "Reject a pending approval item and mark its target draft or comment as rejected/ignored.",
    {
      approvalId: z.string().min(1),
      decisionNote: z.string().optional(),
    },
    async ({ approvalId, decisionNote }) => jsonResult(service.rejectAction(approvalId, decisionNote))
  );

  server.tool(
    "get_platform_rules",
    "Return platform capability limits, quotas, default auth channels, and publishing rules, optionally filtered to a single platform.",
    {
      platform: PlatformEnum.optional(),
    },
    async ({ platform }) => jsonResult(platform ? PLATFORM_RULES[platform] : PLATFORM_RULES)
  );

  server.tool(
    "verify_account",
    "Verify credentials or browser bridge connectivity for a configured social media account.",
    {
      accountId: z.string().min(1),
      desktopUrl,
    },
    async ({ accountId, desktopUrl }) => {
      const account = service.store.accounts.get(accountId);
      if (account && account.channel === "browser_bridge" && !isSimulatedAccount(account)) {
        const baseUrl = desktopBaseUrl(desktopUrl);
        const health = await desktopHealth(baseUrl);
        if (health.running) {
          const res = await fetchDesktopJson(baseUrl, `/api/accounts/${encodeURIComponent(accountId)}/verify`, {
            method: "POST",
          });
          return jsonResult(res.data, isFailedResponse(res.ok, res.data));
        }
      }
      const result = await service.verifyAccount(accountId);
      return jsonResult(result, !result.ok);
    }
  );

  server.tool(
    "list_audit_logs",
    "List recent SocialPilot audit log entries in reverse chronological order.",
    {
      limit: z.number().int().min(1).max(500).optional(),
    },
    async ({ limit }) => jsonResult(service.listAuditLogs(limit))
  );

  server.tool(
    "desktop_embedded_status",
    "Check whether SocialPilot Desktop is running with the embedded browser bridge active, and optionally inspect login status for a platform.",
    {
      platform: PlatformEnum.optional(),
      accountKey: DesktopAccountKeySchema.shape.accountKey,
      desktopUrl,
    },
    async ({ platform, accountKey, desktopUrl }) => {
      const baseUrl = desktopBaseUrl(desktopUrl);
      const resolvedAccountKey = accountKey || "default";
      const health = await desktopHealth(baseUrl);
      if (!health.running) {
        return jsonResult(
          { running: false, desktopEmbedded: false, baseUrl, accountKey: resolvedAccountKey, error: health.error },
          true
        );
      }

      const [state, auth] = await Promise.all([
        fetchDesktopJson(baseUrl, "/api/desktop/embedded/state"),
        platform
          ? fetchDesktopJson(baseUrl, `/api/desktop/embedded/${platform}/check-auth`, {
              method: "POST",
              body: JSON.stringify(accountKey ? { accountKey } : {}),
            })
          : undefined,
      ]);
      const isErr = !state.ok || (auth ? isFailedResponse(auth.ok, auth.data) : false);
      return jsonResult(
        {
          running: true,
          desktopEmbedded: health.desktopEmbedded,
          baseUrl,
          accountKey: resolvedAccountKey,
          state: state.data,
          ...(auth && { auth: auth.data }),
        },
        isErr
      );
    }
  );

  server.tool(
    "desktop_fill_post",
    "Fill a platform editor in SocialPilot Desktop. Check get_platform_rules first. Browser handoff platforms require manual submission and may require selecting media or a forum first. Only Bilibili supports explicit autoSubmit.",
    {
      platform: PlatformEnum,
      ...DesktopFillSchema.shape,
      launchIfClosed,
      desktopUrl,
    },
    async ({ launchIfClosed, desktopUrl, platform, ...payload }) =>
      bridgeResult(await callDesktopBridge(`${platform}/fill`, payload, { desktopUrl, launchIfClosed }))
  );

  server.tool(
    "desktop_browser_control",
    "Control SocialPilot Desktop's embedded browser navigation and view lifecycle: open, navigate, reload, go_back, go_forward, zoom, hide, or hibernate.",
    {
      action: z.enum(["open", "navigate", "reload", "go_back", "go_forward", "zoom", "hide", "hibernate"]),
      platform: PlatformEnum.optional(),
      url: DesktopOpenSchema.shape.url,
      factor: DesktopZoomSchema.shape.factor.optional(),
      accountKey: DesktopOpenSchema.shape.accountKey,
      launchIfClosed,
      desktopUrl,
    },
    async ({ action, platform, url, factor, accountKey, launchIfClosed, desktopUrl }) => {
      const options = { desktopUrl, launchIfClosed };
      if (action === "hide") return bridgeResult(await callDesktopBridge("hide", undefined, options));
      if (!platform) return jsonResult({ ok: false, error: `platform is required for action "${action}".` }, true);
      const route = `${platform}/${action.replaceAll("_", "-")}`;
      return bridgeResult(await callDesktopBridge(route, { accountKey: accountKey || undefined, url, factor }, options));
    }
  );

  server.tool(
    "desktop_browser_read",
    "Read structured content (URL, title, meta tags, visible text, image URLs, links, and optional interactive elements or HTML) from a platform page open in SocialPilot Desktop's embedded browser.",
    { platform: PlatformEnum, ...DesktopReadPageSchema.shape, desktopUrl },
    async ({ platform, desktopUrl, ...payload }) =>
      bridgeResult(await callDesktopBridge(`${platform}/read`, payload, { desktopUrl }))
  );

  server.tool(
    "desktop_browser_screenshot",
    "Capture a screenshot of a platform page in SocialPilot Desktop's embedded browser. Returns metadata and, by default, the image directly so vision models can inspect it.",
    {
      platform: PlatformEnum,
      ...DesktopScreenshotSchema.pick({ format: true, quality: true, savePath: true }).shape,
      includeImage: DesktopScreenshotSchema.shape.includeBase64,
      accountKey: DesktopScreenshotSchema.shape.accountKey,
      desktopUrl,
    },
    async ({ platform, includeImage, desktopUrl, ...payload }) => {
      const wantImage = includeImage !== false;
      const res = await callDesktopBridge(
        `${platform}/screenshot`,
        { ...payload, includeBase64: wantImage },
        { desktopUrl }
      );
      const data = res.data as Record<string, unknown> | null;
      if (res.ok && wantImage && data && data.ok === true && typeof data.base64 === "string" && typeof data.mimeType === "string") {
        const { base64, ...meta } = data;
        return {
          content: [
            { type: "text", text: JSON.stringify(meta, null, 2) },
            { type: "image", data: base64, mimeType: data.mimeType },
          ],
        };
      }
      return bridgeResult(res);
    }
  );

  server.tool(
    "desktop_browser_interact",
    "Interact with a loaded platform page. Manual browser handoff platforms support only scroll and wait; use desktop_fill_post to enter a draft. Other platforms also support click, type and press.",
    { platform: PlatformEnum, ...DesktopInteractSchema.shape, desktopUrl },
    async ({ platform, desktopUrl, ...payload }) =>
      bridgeResult(await callDesktopBridge(`${platform}/interact`, payload, { desktopUrl }))
  );

  server.tool(
    "desktop_browser_evaluate",
    "Evaluate a JavaScript expression or async function body inside a loaded platform view in SocialPilot Desktop's embedded browser and return its JSON-serializable result.",
    {
      platform: PlatformEnum,
      ...DesktopEvaluateSchema.shape,
      desktopUrl,
    },
    async ({ platform, script, accountKey, desktopUrl }) => {
      const payload = { script, accountKey: accountKey || undefined };
      return bridgeResult(await callDesktopBridge(`${platform}/evaluate`, payload, { desktopUrl }));
    }
  );

  server.tool(
    "desktop_embedded_comments",
    "Sync visible comments from the currently loaded platform page (action='sync') or open the post/comment page and copy a reply to clipboard (action='reply').",
    {
      platform: PlatformEnum,
      action: z.enum(["sync", "reply"]),
      ...DesktopReplyCommentSchema.shape,
      replyText: z.string().optional(),
      desktopUrl,
    },
    async ({ platform, action, accountKey, desktopUrl, ...reply }) => {
      const session = accountKey ? { accountKey } : {};
      if (action === "sync") {
        return bridgeResult(await callDesktopBridge(`${platform}/sync-comments`, session, { desktopUrl }));
      }
      if (!reply.replyText?.trim()) {
        return jsonResult({ ok: false, error: "replyText is required for action 'reply'." }, true);
      }
      return bridgeResult(await callDesktopBridge(`${platform}/reply-comment`, { ...reply, ...session }, { desktopUrl }));
    }
  );

  return server;
}

const isDirectEntry = Boolean(
  process.argv[1] &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
);

if (isDirectEntry) {
  const service = new SocialPilotService({
    dbPath: process.env.SOCIAL_PILOT_DB ?? "data/social-pilot.sqlite",
    seedIfEmpty: false,
  });
  const server = createSocialPilotMcpServer(service);
  const transport = new StdioServerTransport();
  server.connect(transport).catch((err) => {
    console.error("[SocialPilot MCP] Fatal error:", err);
    process.exit(1);
  });
}
