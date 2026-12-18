import http from "node:http";
import { describe, expect, it } from "vitest";
import WebSocket from "ws";
import { BridgeWsHub } from "../src/providers/bridge-hub.js";
import { createDefaultProviderRegistry } from "../src/providers/registry.js";
import type { PostDraft, SocialAccount } from "../src/shared/types.js";

function makeAccount(platform: SocialAccount["platform"], simulate = true): SocialAccount {
  const now = new Date().toISOString();
  return {
    id: `acc-${platform}`,
    platform,
    handle: `@demo_${platform}`,
    displayName: `Demo ${platform}`,
    channel: platform === "x" || platform === "bluesky" || platform === "wechat_mp" ? "official_api" : "browser_bridge",
    status: "connected",
    configJson: { simulate },
    lastVerifiedAt: now,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };
}

function makeDraft(platform: PostDraft["platform"], overrides: Partial<PostDraft> = {}): PostDraft {
  const now = new Date().toISOString();
  return {
    id: `draft-${platform}`,
    campaignId: null,
    accountId: `acc-${platform}`,
    platform,
    title: "Short Title",
    body: "Launching SocialPilot v0.1!",
    tags: ["ai", "devtools"],
    mediaPaths: [],
    followUpComment: null,
    status: "approved",
    approvalTier: "L1_APPROVAL",
    warnings: [],
    externalPostId: null,
    externalUrl: null,
    scheduledAt: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("ProviderRegistry & Official Adapters", () => {
  it("registers all 6 platforms and supports simulated dry runs", async () => {
    const hub = new BridgeWsHub();
    const registry = createDefaultProviderRegistry(hub);
    expect(registry.list()).toHaveLength(6);

    for (const platform of ["x", "bluesky", "wechat_mp", "xiaohongshu", "zhihu", "bilibili"] as const) {
      const provider = registry.get(platform);
      const account = makeAccount(platform, true);
      const auth = await provider.checkAuth(account);
      expect(auth.ok).toBe(true);

      const pub = await provider.publishPost(account, makeDraft(platform));
      expect(pub.ok).toBe(true);
      expect(pub.mode).toBe("simulated");
    }

    await hub.close();
  });

  it("rejects Xiaohongshu draft when title exceeds 20 characters", async () => {
    const hub = new BridgeWsHub();
    const registry = createDefaultProviderRegistry(hub);
    const xhs = registry.get("xiaohongshu");
    const res = await xhs.publishPost(
      makeAccount("xiaohongshu", true),
      makeDraft("xiaohongshu", { title: "This Xiaohongshu title is definitely longer than 20 chars" })
    );
    expect(res.ok).toBe(false);
    expect(res.error).toContain("exceeds");
    await hub.close();
  });
});

describe("BridgeWsHub live WebSocket RPC", () => {
  it("performs hello registration and RPC roundtrip over WebSocket", async () => {
    const server = http.createServer();
    const hub = new BridgeWsHub();
    hub.attachToServer(server, "/bridge");

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Failed to bind test server");

    const ws = new WebSocket(`ws://127.0.0.1:${address.port}/bridge`);
    await new Promise<void>((resolve, reject) => {
      ws.once("open", () => resolve());
      ws.once("error", reject);
    });

    const ackPromise = new Promise<void>((resolve) => {
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
        if (msg.type === "hello_ack") {
          resolve();
        } else if (msg.type === "rpc_request") {
          ws.send(
            JSON.stringify({
              type: "rpc_response",
              requestId: msg.requestId,
              ok: true,
              data: { externalPostId: "xhs-live-123", externalUrl: "https://xiaohongshu.com/explore/xhs-live-123" },
            })
          );
        }
      });
    });

    ws.send(
      JSON.stringify({
        type: "hello",
        clientId: "test-chrome-ext",
        platforms: [{ platform: "xiaohongshu", tabId: 7, loggedIn: true, handle: "@creator" }],
      })
    );
    await ackPromise;

    expect(hub.getStatus().connectedClients).toBe(1);
    expect(hub.getStatus().availablePlatforms).toContain("xiaohongshu");

    const registry = createDefaultProviderRegistry(hub);
    const xhs = registry.get("xiaohongshu");
    const pub = await xhs.publishPost(makeAccount("xiaohongshu", false), makeDraft("xiaohongshu"));
    expect(pub.ok).toBe(true);
    expect(pub.mode).toBe("published");
    expect(pub.externalPostId).toBe("xhs-live-123");

    ws.close();
    await hub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
});
