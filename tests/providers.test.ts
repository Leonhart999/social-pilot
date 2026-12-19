import http from "node:http";
import { describe, expect, it } from "vitest";
import WebSocket from "ws";
import { BridgeWsHub } from "../src/providers/bridge-hub.js";
import { OfficialBlueskyProvider } from "../src/providers/official-bluesky.js";
import { OfficialWeChatMpProvider } from "../src/providers/official-wechat-mp.js";
import { createDefaultProviderRegistry } from "../src/providers/registry.js";
import type { InboxComment, PostDraft, SocialAccount } from "../src/shared/types.js";
import { ALL_PLATFORMS, getPlatformRule } from "../src/shared/platform-rules.js";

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
  it("registers every platform and supports simulated dry runs", async () => {
    const hub = new BridgeWsHub();
    const registry = createDefaultProviderRegistry(hub);
    expect(registry.list()).toHaveLength(ALL_PLATFORMS.length);

    for (const platform of ALL_PLATFORMS) {
      const provider = registry.get(platform);
      expect(provider.channel).toBe(getPlatformRule(platform).defaultChannel);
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

  it("tracks lastPingAt on ping/pong frames and exposes connectedCount in getStatus", async () => {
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

    const waitForMessage = (expectedType: string) =>
      new Promise<Record<string, unknown>>((resolve) => {
        const handler = (raw: WebSocket.RawData) => {
          const msg = JSON.parse(raw.toString("utf8")) as Record<string, unknown>;
          if (msg.type === expectedType) {
            ws.off("message", handler);
            resolve(msg);
          }
        };
        ws.on("message", handler);
      });

    const ackPromise = waitForMessage("hello_ack");
    ws.send(
      JSON.stringify({
        type: "hello",
        clientId: "ping-test-ext",
        platforms: [{ platform: "zhihu", tabId: 3, loggedIn: true, handle: "@zhihu-dev" }],
      })
    );
    await ackPromise;

    const beforeStatus = hub.getStatus();
    expect(beforeStatus.connectedCount).toBe(1);
    expect(beforeStatus.connectedClients).toBe(1);
    expect(beforeStatus.lastPingAt).toBeNull();
    expect(beforeStatus.clients[0]?.lastPingAt).toBeNull();

    const pongPromise = waitForMessage("pong");
    ws.send(JSON.stringify({ type: "ping" }));
    const pong = await pongPromise;

    expect(typeof pong.ts).toBe("string");
    expect(Number.isNaN(Date.parse(pong.ts as string))).toBe(false);

    const afterStatus = hub.getStatus();
    expect(afterStatus.connectedCount).toBe(1);
    expect(afterStatus.lastPingAt).toBe(pong.ts);
    expect(afterStatus.clients[0]?.lastPingAt).toBe(pong.ts);

    ws.close();
    await hub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
});

function makeComment(platform: InboxComment["platform"], overrides: Partial<InboxComment> = {}): InboxComment {
  const now = new Date().toISOString();
  return {
    id: `cmt-${platform}-1`,
    accountId: `acc-${platform}`,
    platform,
    externalCommentId: "at://did:plc:fan123/app.bsky.feed.post/reply001",
    externalPostId: "at://did:plc:root123/app.bsky.feed.post/root001",
    externalPostTitle: "Launch post",
    authorHandle: "@fan.bsky.social",
    authorName: "Fan",
    body: "Does this support threaded replies?",
    category: "question",
    sentiment: "positive",
    injectionRisk: false,
    injectionReason: null,
    suggestedReply: null,
    approvalTier: "L1_APPROVAL",
    status: "triaged",
    repliedText: null,
    repliedAt: null,
    receivedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("OfficialWeChatMpProvider token caching", () => {
  it("caches access_token per appId across checkAuth and publishPost and refreshes when within 120s of expiry", async () => {
    const originalFetch = globalThis.fetch;
    let tokenCalls = 0;
    let draftAddCalls = 0;
    let lastDraftTokenQuery = "";

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/cgi-bin/token")) {
        tokenCalls += 1;
        const isShortLived = url.includes("appid=wx-short");
        return new Response(
          JSON.stringify({
            access_token: isShortLived ? `short-tok-${tokenCalls}` : `cached-tok-${tokenCalls}`,
            expires_in: isShortLived ? 60 : 7200,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/cgi-bin/draft/add")) {
        draftAddCalls += 1;
        lastDraftTokenQuery = new URL(url).searchParams.get("access_token") ?? "";
        return new Response(JSON.stringify({ media_id: "wx-media-42" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof globalThis.fetch;

    try {
      const provider = new OfficialWeChatMpProvider();
      const longLivedAccount: SocialAccount = {
        ...makeAccount("wechat_mp", false),
        configJson: { simulate: false, appId: "wx-long", appSecret: "secret-long" },
      };

      const auth1 = await provider.checkAuth(longLivedAccount);
      const auth2 = await provider.checkAuth(longLivedAccount);
      const pub = await provider.publishPost(longLivedAccount, makeDraft("wechat_mp"));

      expect(auth1.ok).toBe(true);
      expect(auth2.ok).toBe(true);
      expect(pub.ok).toBe(true);
      expect(pub.mode).toBe("draft_pushed");
      expect(pub.externalPostId).toBe("wx-media-42");
      expect(tokenCalls).toBe(1);
      expect(draftAddCalls).toBe(1);
      expect(lastDraftTokenQuery).toBe("cached-tok-1");

      const shortLivedAccount: SocialAccount = {
        ...makeAccount("wechat_mp", false),
        configJson: { simulate: false, appId: "wx-short", appSecret: "secret-short" },
      };
      const shortAuth1 = await provider.checkAuth(shortLivedAccount);
      const shortAuth2 = await provider.checkAuth(shortLivedAccount);
      expect(shortAuth1.ok).toBe(true);
      expect(shortAuth2.ok).toBe(true);
      expect(tokenCalls).toBe(3);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("invalidates tokenCache when appSecret changes and evicts cached token on errcode 40001", async () => {
    const originalFetch = globalThis.fetch;
    let tokenCalls = 0;
    const seenSecrets: string[] = [];
    let draftCalls = 0;
    const seenDraftTokens: string[] = [];

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/cgi-bin/token")) {
        tokenCalls += 1;
        const secret = new URL(url).searchParams.get("secret") ?? "";
        seenSecrets.push(secret);
        return new Response(
          JSON.stringify({
            access_token: `tok-${secret}-${tokenCalls}`,
            expires_in: 7200,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/cgi-bin/draft/add")) {
        draftCalls += 1;
        seenDraftTokens.push(new URL(url).searchParams.get("access_token") ?? "");
        if (draftCalls === 1) {
          return new Response(
            JSON.stringify({ errcode: 40001, errmsg: "invalid credential, access_token is invalid or not latest" }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(JSON.stringify({ media_id: "wx-media-recovered" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof globalThis.fetch;

    try {
      const provider = new OfficialWeChatMpProvider();
      const accSecretA: SocialAccount = {
        ...makeAccount("wechat_mp", false),
        configJson: { simulate: false, appId: "wx-shared", appSecret: "secret-a" },
      };
      const accSecretB: SocialAccount = {
        ...makeAccount("wechat_mp", false),
        configJson: { simulate: false, appId: "wx-shared", appSecret: "secret-b" },
      };

      // First auth caches under wx-shared:secret-a
      expect((await provider.checkAuth(accSecretA)).ok).toBe(true);
      expect(tokenCalls).toBe(1);

      // Rotating appSecret must fetch a fresh token immediately instead of reusing secret-a's cache
      expect((await provider.checkAuth(accSecretB)).ok).toBe(true);
      expect(tokenCalls).toBe(2);
      expect(seenSecrets).toEqual(["secret-a", "secret-b"]);

      // publishPost gets errcode 40001 -> must evict wx-shared:secret-b from tokenCache
      const failPub = await provider.publishPost(accSecretB, makeDraft("wechat_mp"));
      expect(failPub.ok).toBe(false);
      expect(failPub.error).toContain("40001");
      expect(seenDraftTokens).toEqual(["tok-secret-b-2"]);

      // Next publishPost must re-fetch token and succeed with the new token
      const okPub = await provider.publishPost(accSecretB, makeDraft("wechat_mp"));
      expect(okPub.ok).toBe(true);
      expect(okPub.externalPostId).toBe("wx-media-recovered");
      expect(tokenCalls).toBe(3);
      expect(seenDraftTokens).toEqual(["tok-secret-b-2", "tok-secret-b-3"]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe("OfficialBlueskyProvider live threaded replyComment", () => {
  it("resolves parent CID and root ref via getPosts and submits createRecord with reply root and parent", async () => {
    const originalFetch = globalThis.fetch;
    const calls: Array<{ url: string; method: string; auth?: string; body?: Record<string, unknown> }> = [];

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = init?.method ?? "GET";
      const headers = new Headers(init?.headers);
      const auth = headers.get("Authorization") ?? undefined;
      const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
      calls.push({ url, method, auth, body });

      if (url.endsWith("/xrpc/com.atproto.server.createSession")) {
        return new Response(
          JSON.stringify({
            accessJwt: "jwt-bsky-test",
            did: "did:plc:creator999",
            handle: "creator.bsky.social",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/xrpc/app.bsky.feed.getPosts")) {
        return new Response(
          JSON.stringify({
            posts: [
              {
                uri: "at://did:plc:fan123/app.bsky.feed.post/reply001",
                cid: "bafyreiparentcid111",
                record: {
                  reply: {
                    root: {
                      uri: "at://did:plc:root123/app.bsky.feed.post/root001",
                      cid: "bafyreirootcid000",
                    },
                  },
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith("/xrpc/com.atproto.repo.createRecord")) {
        return new Response(
          JSON.stringify({
            uri: "at://did:plc:creator999/app.bsky.feed.post/reply777",
            cid: "bafyreicreatedcid777",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof globalThis.fetch;

    try {
      const provider = new OfficialBlueskyProvider();
      const liveAccount: SocialAccount = {
        ...makeAccount("bluesky", false),
        configJson: {
          simulate: false,
          pdsUrl: "https://pds.example",
          identifier: "creator.bsky.social",
          appPassword: "app-password-xyz",
        },
      };
      const comment = makeComment("bluesky");
      const res = await provider.replyComment(liveAccount, comment, "Yes, threaded replies are live!");

      expect(res.ok).toBe(true);
      expect(res.mode).toBe("replied");
      expect(res.externalReplyId).toBe("at://did:plc:creator999/app.bsky.feed.post/reply777");

      expect(calls).toHaveLength(3);
      expect(calls[1]?.method).toBe("GET");
      expect(calls[1]?.auth).toBe("Bearer jwt-bsky-test");
      expect(calls[1]?.url).toBe(
        `https://pds.example/xrpc/app.bsky.feed.getPosts?uris=${encodeURIComponent(comment.externalCommentId)}`
      );

      expect(calls[2]?.method).toBe("POST");
      expect(calls[2]?.auth).toBe("Bearer jwt-bsky-test");
      expect(calls[2]?.body?.repo).toBe("did:plc:creator999");
      expect(calls[2]?.body?.collection).toBe("app.bsky.feed.post");
      const record = calls[2]?.body?.record as Record<string, unknown>;
      expect(record.$type).toBe("app.bsky.feed.post");
      expect(record.text).toBe("Yes, threaded replies are live!");
      expect(record.reply).toEqual({
        root: {
          uri: "at://did:plc:root123/app.bsky.feed.post/root001",
          cid: "bafyreirootcid000",
        },
        parent: {
          uri: "at://did:plc:fan123/app.bsky.feed.post/reply001",
          cid: "bafyreiparentcid111",
        },
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("preserves simulated replyComment fallback when account is simulated", async () => {
    const provider = new OfficialBlueskyProvider();
    const res = await provider.replyComment(makeAccount("bluesky", true), makeComment("bluesky"), "Simulated reply");
    expect(res.ok).toBe(true);
    expect(res.mode).toBe("simulated");
    expect(res.externalReplyId).toMatch(/^sim-bsky-reply-/);
  });
});
