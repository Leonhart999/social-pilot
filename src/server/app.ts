import fs from "node:fs";
import path from "node:path";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import type { SocialPilotService } from "../core/service.js";
import { ALL_PLATFORMS, PLATFORM_RULES } from "../shared/platform-rules.js";
import type { PlatformId } from "../shared/types.js";

const PlatformEnum = z.enum(ALL_PLATFORMS as [PlatformId, ...PlatformId[]]);

const PromoRequestSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  url: z.string().url().optional().or(z.literal("")),
  rawContent: z.string().optional(),
  highlights: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  targetPlatforms: z.array(PlatformEnum).min(1),
  personaId: z.string().optional(),
});

const CommentCategoryEnum = z.enum([
  "praise",
  "question",
  "bug_report",
  "feature_request",
  "troll",
  "spam",
  "injection_suspect",
  "other",
]);

const CommentStatusEnum = z.enum([
  "new",
  "triaged",
  "reply_pending_approval",
  "replied",
  "ignored",
  "blocked",
]);

const AccountUpsertSchema = z.object({
  id: z.string().optional(),
  platform: PlatformEnum,
  handle: z.string().min(1),
  displayName: z.string().min(1),
  channel: z.enum(["official_api", "browser_bridge"]).optional(),
  configJson: z.record(z.unknown()).optional(),
});

const PersonaCreateSchema = z.object({
  name: z.string().min(1),
  bio: z.string().default(""),
  toneGuidelines: z.string().default(""),
  styleExamples: z.array(z.string()).default([]),
  projectFaq: z.string().default(""),
  bannedWords: z.array(z.string()).default([]),
  autoReplyCategories: z.array(CommentCategoryEnum).default(["praise"]),
  isDefault: z.boolean().default(false),
});

const PersonaUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  bio: z.string().optional(),
  toneGuidelines: z.string().optional(),
  styleExamples: z.array(z.string()).optional(),
  projectFaq: z.string().optional(),
  bannedWords: z.array(z.string()).optional(),
  autoReplyCategories: z.array(CommentCategoryEnum).optional(),
  isDefault: z.boolean().optional(),
});

const DraftCreateSchema = z.object({
  platform: PlatformEnum,
  accountId: z.string().min(1).optional(),
  title: z.string().nullable().optional(),
  body: z.string().min(1),
  tags: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  followUpComment: z.string().nullable().optional(),
});

const DraftUpdateSchema = z.object({
  title: z.string().nullable().optional(),
  body: z.string().min(1).optional(),
  tags: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  followUpComment: z.string().nullable().optional(),
  accountId: z.string().nullable().optional(),
});

const InboxIngestSchema = z.object({
  accountId: z.string().min(1),
  platform: PlatformEnum,
  externalCommentId: z.string().min(1),
  externalPostId: z.string().min(1),
  externalPostTitle: z.string().nullable().optional(),
  authorHandle: z.string().min(1),
  authorName: z.string().min(1),
  body: z.string().min(1),
  receivedAt: z.string().optional(),
});

const InboxUpdateSchema = z.object({
  status: CommentStatusEnum.optional(),
  manualReply: z.string().optional(),
});

const InboxTriageSchema = z.object({
  autoExecuteL0: z.boolean().optional(),
});

const ApprovalApproveSchema = z.object({
  decisionNote: z.string().optional(),
  overrideReplyText: z.string().optional(),
});

const ApprovalRejectSchema = z.object({
  decisionNote: z.string().optional(),
});

const ApprovalBatchSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  decision: z.enum(["approve", "reject"]),
  decisionNote: z.string().optional(),
});

async function parseBody<T>(
  c: { req: { text: () => Promise<string> } },
  schema: z.ZodType<T>,
  label: string,
  allowEmpty = false
): Promise<{ ok: true; data: T } | { ok: false; error: string; issues?: z.ZodIssue[] }> {
  const raw = await c.req.text();
  let json: unknown;
  if (!raw.trim()) {
    if (!allowEmpty) return { ok: false, error: `Invalid ${label}` };
    json = {};
  } else {
    try {
      json = JSON.parse(raw);
    } catch {
      return { ok: false, error: `Invalid JSON for ${label}` };
    }
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, error: `Invalid ${label}`, issues: parsed.error.issues };
  }
  return { ok: true, data: parsed.data };
}

function isNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /not found/i.test(msg);
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

export function createApp(service: SocialPilotService, webDistDir?: string): Hono {
  const app = new Hono();

  app.use("/api/*", cors());

  app.get("/api/health", (c) =>
    c.json({
      ok: true,
      service: "social-pilot",
      version: "0.1.0",
      timestamp: new Date().toISOString(),
    })
  );

  app.get("/api/dashboard", (c) => c.json(service.getDashboardSummary()));

  app.get("/api/quotas", (c) => c.json(service.getDailyQuotas()));

  app.get("/api/export", (c) => c.json(service.exportWorkspace()));

  app.get("/api/platforms", (c) => c.json(Object.values(PLATFORM_RULES)));

  app.get("/api/bridge/status", (c) => {
    const status = service.bridgeHub.getStatus();
    return c.json({
      ...status,
      platforms: status.availablePlatforms,
      clients: status.clients.map((cl) => ({
        ...cl,
        lastPingAt: cl.lastPingAt ?? null,
        tabs: cl.platforms.map((p) => ({
          tabId: p.tabId ?? 0,
          platform: p.platform,
          url: p.url ?? "",
          loggedIn: p.loggedIn,
          handle: p.handle,
        })),
      })),
    });
  });

  // Accounts
  app.get("/api/accounts", (c) => c.json(service.listAccounts()));

  app.post("/api/accounts", async (c) => {
    const parsed = await parseBody(c, AccountUpsertSchema, "account payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(service.upsertAccount(parsed.data), 201);
  });

  app.post("/api/accounts/verify-all", async (c) => c.json(await service.verifyAllAccounts()));

  app.delete("/api/accounts/:id", (c) => {
    try {
      return c.json(service.deleteAccount(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/accounts/:id/verify", async (c) => {
    try {
      return c.json(await service.verifyAccount(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/accounts/:id/sync-comments", async (c) => {
    try {
      return c.json(await service.syncCommentsForAccount(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Personas
  app.get("/api/personas", (c) => c.json(service.listPersonas()));

  app.post("/api/personas", async (c) => {
    const parsed = await parseBody(c, PersonaCreateSchema, "persona payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(service.createPersona(parsed.data), 201);
  });

  app.patch("/api/personas/:id", async (c) => {
    const parsed = await parseBody(c, PersonaUpdateSchema, "persona patch");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.updatePersona(c.req.param("id"), parsed.data));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.delete("/api/personas/:id", (c) => {
    try {
      return c.json(service.deletePersona(c.req.param("id")));
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : String(err) },
        isNotFoundError(err) ? 404 : 400
      );
    }
  });

  // Work-to-Promo & Drafts
  app.post("/api/promo/generate", async (c) => {
    const parsed = await parseBody(c, PromoRequestSchema, "promo input");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    const result = await service.generatePromoDrafts({
      ...parsed.data,
      url: parsed.data.url || undefined,
    });
    return c.json(result, 201);
  });

  app.get("/api/drafts", (c) => {
    const platform = c.req.query("platform") as PlatformId | undefined;
    return c.json(service.listDrafts(platform));
  });

  app.post("/api/drafts", async (c) => {
    const parsed = await parseBody(c, DraftCreateSchema, "draft payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(service.createDraft(parsed.data), 201);
  });

  app.patch("/api/drafts/:id", async (c) => {
    const parsed = await parseBody(c, DraftUpdateSchema, "draft patch");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.updateDraft(c.req.param("id"), parsed.data));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.delete("/api/drafts/:id", (c) => {
    try {
      return c.json(service.deleteDraft(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/drafts/:id/resubmit", (c) => {
    try {
      return c.json(service.resubmitDraft(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Inbox Comments
  app.get("/api/inbox", (c) => {
    const platform = c.req.query("platform") as PlatformId | undefined;
    return c.json(service.listInboxComments({ platform }));
  });

  app.post("/api/inbox/ingest", async (c) => {
    const parsed = await parseBody(c, InboxIngestSchema, "comment payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(service.ingestComment(parsed.data), 201);
  });

  app.post("/api/inbox/triage-all", async (c) => {
    const parsed = await parseBody(c, InboxTriageSchema, "triage options", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(await service.triageAllPending({ autoExecuteL0: Boolean(parsed.data.autoExecuteL0) }));
  });

  app.post("/api/inbox/:id/triage", async (c) => {
    const parsed = await parseBody(c, InboxTriageSchema, "triage options", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(
        await service.triageComment(c.req.param("id"), {
          autoExecuteL0: Boolean(parsed.data.autoExecuteL0),
        })
      );
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.patch("/api/inbox/:id", async (c) => {
    const parsed = await parseBody(c, InboxUpdateSchema, "inbox patch");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.updateInboxComment(c.req.param("id"), parsed.data));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Approval Queue
  app.get("/api/approvals", (c) => {
    const status = c.req.query("status") as "pending" | "approved" | "rejected" | "executed" | "failed" | undefined;
    return c.json(service.listApprovals(status));
  });

  app.post("/api/approvals/batch", async (c) => {
    const parsed = await parseBody(c, ApprovalBatchSchema, "batch approval payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(
      await service.batchDecideApprovals(
        parsed.data.ids,
        parsed.data.decision,
        parsed.data.decisionNote
      )
    );
  });

  app.post("/api/approvals/:id/approve", async (c) => {
    const parsed = await parseBody(c, ApprovalApproveSchema, "approval payload", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      const result = await service.approveAction(
        c.req.param("id"),
        parsed.data.decisionNote,
        parsed.data.overrideReplyText
      );
      return c.json(result, result.ok ? 200 : 422);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : String(err) },
        isNotFoundError(err) ? 404 : 400
      );
    }
  });

  app.post("/api/approvals/:id/reject", async (c) => {
    const parsed = await parseBody(c, ApprovalRejectSchema, "rejection payload", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.rejectAction(c.req.param("id"), parsed.data.decisionNote));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/approvals/:id/retry", async (c) => {
    try {
      const result = await service.retryApproval(c.req.param("id"));
      return c.json(result, result.ok ? 200 : 422);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : String(err) },
        isNotFoundError(err) ? 404 : 400
      );
    }
  });

  // Audit Log
  app.get("/api/audit", (c) => {
    const raw = c.req.query("limit");
    if (raw === undefined || raw === "") {
      return c.json(service.listAuditLogs(100));
    }
    const parsed = Number(raw);
    const limit = Number.isFinite(parsed) ? Math.min(Math.max(Math.floor(parsed), 0), 1000) : 100;
    return c.json(service.listAuditLogs(limit));
  });

  // Static Web Console serving (if web/dist exists)
  const resolvedDist = webDistDir ?? path.resolve(process.cwd(), "web", "dist");
  app.get("*", (c) => {
    if (c.req.path.startsWith("/api/")) {
      return c.json({ error: "Not found" }, 404);
    }
    if (!fs.existsSync(resolvedDist)) {
      return c.text(
        "SocialPilot API is running. Build the Web Console with `npm run web:build` to enable the UI.",
        200
      );
    }
    const reqRel = c.req.path === "/" ? "index.html" : c.req.path.replace(/^\/+/, "");
    const candidate = path.resolve(resolvedDist, reqRel);
    const target =
      candidate.startsWith(resolvedDist) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : path.join(resolvedDist, "index.html");

    if (!fs.existsSync(target)) {
      return c.text("Web Console index.html not found", 404);
    }
    const ext = path.extname(target).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    return c.body(fs.readFileSync(target), 200, { "Content-Type": contentType });
  });

  return app;
}
