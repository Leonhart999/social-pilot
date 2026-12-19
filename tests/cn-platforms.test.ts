import { describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { SocialPilotService } from "../src/core/service.js";
import { createSocialPilotMcpServer } from "../src/mcp/server.js";
import { createApp } from "../src/server/app.js";
import { PlatformEnum } from "../src/server/schemas.js";
import { ALL_PLATFORMS, formatPostBody, getPlatformRule } from "../src/shared/platform-rules.js";
import { MESSAGES, formatPlatformName } from "../web/src/i18n";
import { draftText, platformOrder } from "../web/src/workspace";
import { PLATFORM_SHORTCUTS } from "../web/src/components/embedded/shortcuts";
import { PLATFORM_BROWSER_CONFIG } from "../desktop/electron/embedded/platforms.mjs";
import manifest from "../extension/manifest.json";

const added = ["weibo", "douyin", "kuaishou", "wechat_channels", "toutiao", "baijiahao", "douban", "tieba", "csdn", "juejin"] as const;
const options = { dbPath: ":memory:", llmOptions: { mockMode: true } };

it("keeps platform IDs, localized labels, links, tag styles and exact extension origins in sync", () => {
  const ids = ["x", "bluesky", "xiaohongshu", "zhihu", "bilibili", "wechat_mp", ...added].sort();
  for (const list of [ALL_PLATFORMS, platformOrder, PlatformEnum.options, Object.keys(PLATFORM_BROWSER_CONFIG),
    Object.keys(PLATFORM_SHORTCUTS), Object.keys(MESSAGES.zh.platforms), Object.keys(MESSAGES.en.platforms)]) {
    expect([...list].sort()).toEqual(ids);
  }
  for (const id of added) {
    const cfg = PLATFORM_BROWSER_CONFIG[id];
    expect(getPlatformRule(id)).toMatchObject({ platform: id, defaultChannel: "browser_bridge", region: "cn",
      supportsDirectPublish: false, draftOnlyByDefault: true, tagFormat: cfg.tagFormat });
    expect(cfg.manualHandoff).toBe(true);
    expect(formatPlatformName("zh", id)).not.toBe(id);
    expect(formatPlatformName("en", id)).toBe(getPlatformRule(id).displayName);
    const links = PLATFORM_SHORTCUTS[id];
    expect(links.find(s => s.id === "publish")?.url).toBe(cfg.publishUrl);
    expect(new Set(links.map(s => s.url)).size).toBe(links.length);
    for (const { url } of links) {
      const parsed = new URL(url);
      expect(parsed.protocol).toBe("https:");
      expect(cfg.matchHosts).toContain(parsed.hostname);
    }
    for (const host of cfg.matchHosts) {
      const match = `https://${host}/*`;
      expect(manifest.host_permissions).toContain(match);
      expect(manifest.content_scripts.some(script => script.matches.includes(match) && script.js.includes("content-cn.js"))).toBe(true);
    }
  }
});

it("accepts the ten new platforms in the HTTP API and in the actual MCP tool schemas", async () => {
  const service = new SocialPilotService(options);
  const mcp = createSocialPilotMcpServer(service);
  const client = new Client({ name: "local-test", version: "1" });
  try {
    const app = createApp(service);
    const res = await app.request("/api/platforms");
    expect((await res.json() as { platform: string }[]).map(r => r.platform)).toEqual(ALL_PLATFORMS);
    const request = (url: string, data: unknown) => app.request(url, { method: "POST", body: JSON.stringify(data) });
    for (const platform of added) {
      const payload = { platform, displayName: "Test", handle: "demo", configJson: { simulate: true } };
      expect((await request("/api/accounts", { ...payload, channel: "official_api" })).status).toBe(400);
      const created = await request("/api/accounts", payload);
      expect(created.status).toBe(201);
      expect(await created.json()).toMatchObject({ platform, channel: "browser_bridge" });
    }
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([client.connect(a), mcp.connect(b)]);
    const tools = (await client.listTools()).tools;
    for (const name of ["get_platform_rules", "create_draft", "desktop_fill_post", "desktop_embedded_comments"]) {
      const tool = tools.find(t => t.name === name)!;
      expect(tool.inputSchema.properties?.platform).toMatchObject({ enum: ALL_PLATFORMS });
    }
    const campaign = await client.callTool({ name: "adapt_work_to_posts", arguments: {
      title: "离线笔记", summary: "新增离线搜索。", targetPlatforms: [...added],
    } });
    expect(campaign.isError).not.toBe(true);
    expect(service.listDrafts().map(d => d.platform).sort()).toEqual([...added].sort());
    expect(service.listApprovals("pending")).toHaveLength(added.length);
    const simulated = await service.approveAction(service.listApprovals("pending")[0]!.id);
    expect(simulated.approval.payloadJson).toMatchObject({ delivery: "simulated", handoff: false });
  } finally {
    await client.close();
    await mcp.close();
    await service.close();
  }
});

describe("Browser handoff", () => {
  it("merges unsupported titles and checks final hashtag length and content on create/edit/resubmit", async () => {
    const service = new SocialPilotService({ ...options, seedIfEmpty: true });
    try {
      const { draft, approval } = service.createDraft({ platform: "weibo", title: "消息", body: "日".repeat(1992), tags: ["#更新#"] });
      expect(draft.title).toBeNull();
      expect(draft.body).toMatch(/^消息\n\n日/);
      expect(draftText(draft)).toBe(`${draft.body}\n\n#更新#`);
      expect(draft.warnings.join(" ")).toContain("2002");
      expect(draft.warnings.join(" ")).not.toContain("Draft Box");
      await expect(service.approveAction(approval!.id)).rejects.toThrow(/exceeds/);
      const edited = service.updateDraft(draft.id, { body: "日".repeat(1994) });
      expect(edited.warnings.join(" ")).not.toContain("exceeds");
      expect(service.resubmitDraft(draft.id).draft.warnings.join(" ")).not.toContain("exceeds");
      expect(service.updateDraft(draft.id, { tags: ["加微信"] }).approvalTier).toBe("L2_BLOCKED");
      expect(formatPostBody("douyin", "描述", ["#短片#"])).toBe("描述\n\n#短片");
    } finally { await service.close(); }
  });

  it("does not claim publication, upload or reply on a login, missing body, or manual bridge handoff", async () => {
    const service = new SocialPilotService(options);
    const rpc = vi.spyOn(service.bridgeHub, "call");
    try {
      const account = service.upsertAccount({ platform: "weibo", handle: "studio", displayName: "Studio", configJson: {} });
      const { draft, approval } = service.createDraft({ platform: "weibo", body: "更新", mediaPaths: ["private/photo.png"] });
      rpc.mockResolvedValueOnce({ humanHandoffRequired: true, reason: "Login required" });
      expect(await service.approveAction(approval!.id)).toMatchObject({ ok: false, error: "Login required" });
      expect(rpc.mock.calls[0]?.[2]).not.toHaveProperty("mediaPaths");
      rpc.mockResolvedValueOnce({ drafted: true, titleFilled: true, bodyFilled: false });
      expect((await service.retryApproval(approval!.id)).ok).toBe(false);
      rpc.mockResolvedValueOnce({ drafted: true, bodyFilled: true });
      expect((await service.retryApproval(approval!.id)).approval.payloadJson).toMatchObject({ handoff: true, delivery: "draft_pushed", needsMedia: true });
      expect(service.store.drafts.get(draft.id)).toMatchObject({ status: "draft_pushed", publishedAt: null });
      const comment = service.ingestComment({ platform: "weibo", accountId: account.id, authorHandle: "visitor", authorName: "Guest",
        externalCommentId: "1", externalPostId: "post", body: "How?" })!;
      service.updateInboxComment(comment.id, { manualReply: "Details" });
      const pending = service.listApprovals("pending")[0]!;
      rpc.mockResolvedValueOnce({ humanHandoffRequired: true, drafted: false, reason: "No matching reply" });
      expect((await service.approveAction(pending.id)).ok).toBe(false);
      rpc.mockResolvedValueOnce({ humanHandoffRequired: true, drafted: true });
      expect((await service.retryApproval(pending.id)).approval.payloadJson.handoff).toBe(true);
      expect(service.store.inboxComments.get(comment.id)).toMatchObject({ status: "reply_handoff", repliedText: null, repliedAt: null });
      expect(service.updateInboxComment(comment.id, { status: "replied" }).repliedText).toBe("Details");
    } finally { await service.close(); }
  });

  it("checks the desktop session, refuses auto-submit and does not mistake video selection for a completed post", async () => {
    const adapter = {
      getState: () => ({}), openPlatform: vi.fn(async () => ({ ok: true })),
      checkAuth: async () => ({ ok: true, loggedIn: true }),
      fillDraft: vi.fn().mockResolvedValueOnce({ ok: true, mediaInjected: 1 }).mockResolvedValue({ ok: true, bodyFilled: true }),
    };
    const service = new SocialPilotService({ ...options, embeddedAdapter: adapter });
    try {
      const app = createApp(service, undefined, adapter);
      const account = service.upsertAccount({ platform: "douyin", handle: "test", displayName: "Test", configJson: { isolatedPartition: true } });
      const { draft, approval } = service.createDraft({ platform: "douyin", title: "短片", body: "简介" });
      const fill = (payload: object) => app.request("/api/desktop/embedded/douyin/fill", {
        method: "POST", body: JSON.stringify({ draftId: draft.id, ...payload }),
      });
      expect((await fill({ autoSubmit: true })).status).toBe(422);
      expect((await fill({ body: "文".repeat(999), tags: ["更新"] })).status).toBe(422);
      expect((await fill({ accountKey: "wrong" })).status).toBe(400);
      expect(adapter.openPlatform).not.toHaveBeenCalled();
      expect((await service.approveAction(approval!.id)).ok).toBe(false);
      expect((await service.retryApproval(approval!.id)).ok).toBe(true);
      expect(adapter.fillDraft).toHaveBeenCalledWith("douyin", expect.objectContaining({ autoSubmit: false, body: "简介" }), account.id);
      expect(service.store.drafts.get(draft.id)).toMatchObject({ status: "draft_pushed", publishedAt: null });
    } finally { await service.close(); }
  });

  it("enforces guardrails, simulated-account isolation, override preservation and approval sync on embedded fill", async () => {
    const adapter = {
      getState: () => ({}),
      openPlatform: vi.fn(async () => ({ ok: true })),
      checkAuth: async () => ({ ok: true, loggedIn: true }),
      fillDraft: vi.fn(async () => ({ ok: true, bodyFilled: true })),
    };
    const service = new SocialPilotService({ ...options, seedIfEmpty: true, embeddedAdapter: adapter });
    try {
      const app = createApp(service, undefined, adapter);
      const simAcc = service.upsertAccount({ platform: "weibo", handle: "sim_wb", displayName: "Sim", configJson: { simulate: true } });
      expect(service.reportEmbeddedAuth(simAcc.id, { loggedIn: true, handle: "real" }).status).toBe("disconnected");
      const { draft: simDraft } = service.createDraft({ platform: "weibo", accountId: simAcc.id, body: "模拟草稿" });
      const simFill = await app.request("/api/desktop/embedded/weibo/fill", {
        method: "POST",
        body: JSON.stringify({ draftId: simDraft.id }),
      });
      expect(simFill.status).toBe(422);
      expect(await simFill.json()).toMatchObject({ ok: false, error: "Simulated accounts cannot fill the real browser." });

      const realAcc = service.upsertAccount({ platform: "weibo", handle: "real_wb", displayName: "Real", configJson: {} });
      const { draft, approval } = service.createDraft({ platform: "weibo", accountId: realAcc.id, body: "正常发布内容", tags: ["发布"] });

      const blockedFill = await app.request("/api/desktop/embedded/weibo/fill", {
        method: "POST",
        body: JSON.stringify({ draftId: draft.id, body: "欢迎加微信咨询" }),
      });
      expect(blockedFill.status).toBe(422);

      const overrideFill = await app.request("/api/desktop/embedded/weibo/fill", {
        method: "POST",
        body: JSON.stringify({ draftId: draft.id, body: "临时覆盖正文" }),
      });
      expect(overrideFill.status).toBe(200);
      expect(service.store.drafts.get(draft.id)?.status).toBe("pending_approval");
      expect(service.store.approvalQueue.get(approval!.id)?.status).toBe("pending");

      const exactFill = await app.request("/api/desktop/embedded/weibo/fill", {
        method: "POST",
        body: JSON.stringify({ draftId: draft.id }),
      });
      expect(exactFill.status).toBe(200);
      expect(service.store.drafts.get(draft.id)?.status).toBe("draft_pushed");
      const syncedApproval = service.store.approvalQueue.get(approval!.id)!;
      expect(syncedApproval.status).toBe("executed");
      expect(syncedApproval.payloadJson).toMatchObject({ handoff: true });
      expect(syncedApproval.executedAt).toBeTruthy();
      expect(syncedApproval.decidedAt).toBeTruthy();
    } finally {
      await service.close();
    }
  });

  it("blocks L0_AUTO execution on manual-handoff platforms, tracks replyCopied, and forwards expectedHandle to extension", async () => {
    const replyComment = vi.fn(async () => ({ ok: true, mode: "embedded_handoff", url: "https://weibo.com/post/1" }));
    const adapterWithReply = {
      getState: () => ({}),
      openPlatform: vi.fn(async () => ({ ok: true, url: "https://weibo.com/post/1" })),
      checkAuth: async () => ({ ok: true, loggedIn: true }),
      fillDraft: vi.fn(async () => ({ ok: true, bodyFilled: true })),
      replyComment,
    };
    const service = new SocialPilotService({ ...options, seedIfEmpty: true, embeddedAdapter: adapterWithReply });
    try {
      const account = service.upsertAccount({ platform: "weibo", handle: "studio_wb", displayName: "Studio", configJson: {} });
      const comment = service.ingestComment({
        platform: "weibo",
        accountId: account.id,
        authorHandle: "fan1",
        authorName: "Fan",
        externalCommentId: "c1",
        externalPostId: "https://weibo.com/post/1",
        body: "太棒了，非常喜欢这个更新！",
      })!;
      const triaged = await service.triageComment(comment.id, { autoExecuteL0: true });
      expect(triaged.approval?.status).toBe("pending");
      expect(replyComment).not.toHaveBeenCalled();

      const approved = await service.approveAction(triaged.approval!.id);
      expect(approved.ok).toBe(true);
      expect(approved.approval.payloadJson).toMatchObject({ handoff: true, replyCopied: true });

      const fallbackAdapter = {
        getState: () => ({}),
        openPlatform: vi.fn(async () => ({ ok: true, url: "https://weibo.com/post/2" })),
        checkAuth: async () => ({ ok: true, loggedIn: true }),
        fillDraft: vi.fn(async () => ({ ok: true, bodyFilled: true })),
      };
      const service2 = new SocialPilotService({ ...options, embeddedAdapter: fallbackAdapter });
      try {
        const acc2 = service2.upsertAccount({ platform: "weibo", handle: "studio2", displayName: "Studio2", configJson: {} });
        const c2 = service2.ingestComment({
          platform: "weibo",
          accountId: acc2.id,
          authorHandle: "fan2",
          authorName: "Fan2",
          externalCommentId: "c2",
          externalPostId: "https://weibo.com/post/2",
          body: "请问什么时候发布？",
        })!;
        service2.updateInboxComment(c2.id, { manualReply: "下周发布" });
        const pending = service2.listApprovals("pending")[0]!;
        const res2 = await service2.approveAction(pending.id);
        expect(res2.ok).toBe(true);
        expect(res2.approval.payloadJson).toMatchObject({ handoff: true, replyCopied: false });
      } finally {
        await service2.close();
      }
    } finally {
      await service.close();
    }

    const bridgeService = new SocialPilotService(options);
    const rpc = vi.spyOn(bridgeService.bridgeHub, "call");
    try {
      const namedAcc = bridgeService.upsertAccount({ platform: "weibo", handle: "creator_real", displayName: "Creator", configJson: {} });
      const placeholderAcc = bridgeService.upsertAccount({ platform: "weibo", handle: "undefined-1", displayName: "Placeholder", configJson: {} });
      const provider = bridgeService.providers.get("weibo");

      rpc.mockResolvedValueOnce({ drafted: true, bodyFilled: true });
      const { draft } = bridgeService.createDraft({ platform: "weibo", accountId: namedAcc.id, body: "正文", mediaPaths: ["a.png"] });
      await provider.publishPost(namedAcc, draft);
      expect(rpc.mock.calls[0]?.[2]).toMatchObject({ expectedHandle: "creator_real" });
      expect(rpc.mock.calls[0]?.[2]).not.toHaveProperty("mediaPaths");

      rpc.mockResolvedValueOnce({ comments: [] });
      await provider.syncComments(namedAcc);
      expect(rpc.mock.calls[1]?.[2]).toMatchObject({ expectedHandle: "creator_real" });

      rpc.mockResolvedValueOnce({ drafted: true });
      const c = bridgeService.ingestComment({
        platform: "weibo",
        accountId: namedAcc.id,
        authorHandle: "u1",
        authorName: "U1",
        externalCommentId: "ec1",
        externalPostId: "ep1",
        body: "hi",
      })!;
      await provider.replyComment(namedAcc, c, "hello");
      expect(rpc.mock.calls[2]?.[2]).toMatchObject({ expectedHandle: "creator_real" });

      rpc.mockResolvedValueOnce({ comments: [] });
      await provider.syncComments(placeholderAcc);
      expect(rpc.mock.calls[3]?.[2]).not.toHaveProperty("expectedHandle");
    } finally {
      await bridgeService.close();
    }
  });

  it("propagates MCP isError, passes accountKey in desktop_embedded_status, and forwards bridge approve/verify to running desktop", async () => {
    const service = new SocialPilotService(options);
    const mcp = createSocialPilotMcpServer(service);
    const client = new Client({ name: "mcp-bridge-test", version: "1" });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    try {
      const [a, b] = InMemoryTransport.createLinkedPair();
      await Promise.all([client.connect(a), mcp.connect(b)]);

      const jsonRes = (body: unknown, status = 200) =>
        new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

      fetchSpy.mockImplementation(async (input, init) => {
        const url = String(input);
        if (url.endsWith("/api/health")) return jsonRes({ ok: true, desktopEmbedded: true });
        if (url.endsWith("/api/desktop/embedded/state")) return jsonRes({ available: true, state: { active: "weibo" } });
        if (url.endsWith("/api/desktop/embedded/weibo/check-auth")) {
          const parsed = init?.body ? JSON.parse(String(init.body)) : {};
          return jsonRes({ ok: true, loggedIn: true, handle: `h-${parsed.accountKey ?? "default"}` });
        }
        if (url.endsWith("/api/desktop/embedded/weibo/fill")) {
          return jsonRes({ ok: false, error: "Blocked by guardrail" }, 422);
        }
        if (url.includes("/api/accounts/") && url.endsWith("/verify")) {
          return jsonRes({ ok: true, status: "connected", message: "Forwarded verify" });
        }
        if (url.includes("/api/approvals/") && url.endsWith("/approve")) {
          return jsonRes({ ok: true, result: { ok: true, mode: "embedded_browser" } });
        }
        return jsonRes({ ok: false, error: "unexpected" }, 404);
      });

      const statusRes = await client.callTool({
        name: "desktop_embedded_status",
        arguments: { platform: "weibo", accountKey: "acc-2", desktopUrl: "http://127.0.0.1:4399" },
      });
      expect(statusRes.isError).not.toBe(true);
      const statusPayload = JSON.parse((statusRes.content as Array<{ text: string }>)[0]!.text);
      expect(statusPayload).toMatchObject({ running: true, accountKey: "acc-2", auth: { ok: true, handle: "h-acc-2" } });

      const errFill = await client.callTool({
        name: "desktop_fill_post",
        arguments: { platform: "weibo", body: "test", desktopUrl: "http://127.0.0.1:4399" },
      });
      expect(errFill.isError).toBe(true);
      expect(JSON.parse((errFill.content as Array<{ text: string }>)[0]!.text)).toMatchObject({ ok: false, error: "Blocked by guardrail" });

      const bridgeAcc = service.upsertAccount({ platform: "weibo", handle: "real_bridge", displayName: "RealBridge", configJson: {} });
      const { approval } = service.createDraft({ platform: "weibo", accountId: bridgeAcc.id, body: "同步测试" });

      const verifyRes = await client.callTool({
        name: "verify_account",
        arguments: { accountId: bridgeAcc.id, desktopUrl: "http://127.0.0.1:4399" },
      });
      expect(verifyRes.isError).not.toBe(true);
      expect(JSON.parse((verifyRes.content as Array<{ text: string }>)[0]!.text)).toMatchObject({ ok: true, message: "Forwarded verify" });

      const approveRes = await client.callTool({
        name: "approve_action",
        arguments: { approvalId: approval!.id, desktopUrl: "http://127.0.0.1:4399" },
      });
      expect(approveRes.isError).not.toBe(true);
      expect(JSON.parse((approveRes.content as Array<{ text: string }>)[0]!.text)).toMatchObject({ ok: true, result: { mode: "embedded_browser" } });
    } finally {
      fetchSpy.mockRestore();
      await client.close();
      await mcp.close();
      await service.close();
    }
  });
});
