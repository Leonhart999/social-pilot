import crypto from "node:crypto";
import type {
  InboxComment,
  PostDraft,
  ProviderAuthResult,
  ProviderPublishResult,
  ProviderReplyResult,
  ProviderSyncedComment,
  SocialAccount,
} from "../shared/types.js";
import { getConfigString, isSimulatedAccount, type SocialProvider } from "./base.js";

const DEFAULT_PDS = "https://bsky.social";

interface BskySession {
  accessJwt: string;
  did: string;
  handle: string;
}

export class OfficialBlueskyProvider implements SocialProvider {
  readonly platform = "bluesky" as const;
  readonly channel = "official_api" as const;

  private getCreds(account: SocialAccount): { pds: string; identifier?: string; appPassword?: string } {
    return {
      pds: getConfigString(account, "pdsUrl", "BSKY_PDS_URL") ?? DEFAULT_PDS,
      identifier: getConfigString(account, "identifier", "BSKY_IDENTIFIER") ?? account.handle.replace(/^@/, ""),
      appPassword: getConfigString(account, "appPassword", "BSKY_APP_PASSWORD"),
    };
  }

  private async createSession(pds: string, identifier: string, password: string): Promise<BskySession> {
    const res = await fetch(`${pds}/xrpc/com.atproto.server.createSession`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
    });
    if (!res.ok) {
      throw new Error(`Bluesky createSession failed (${res.status}): ${await res.text()}`);
    }
    return (await res.json()) as BskySession;
  }

  async checkAuth(account: SocialAccount): Promise<ProviderAuthResult> {
    const { pds, identifier, appPassword } = this.getCreds(account);
    if (isSimulatedAccount(account) || !identifier || !appPassword) {
      return {
        ok: true,
        status: "connected",
        handle: account.handle,
        displayName: `${account.displayName} (Simulated)`,
      };
    }
    try {
      const session = await this.createSession(pds, identifier, appPassword);
      return {
        ok: true,
        status: "connected",
        handle: `@${session.handle}`,
        displayName: session.handle,
      };
    } catch (err) {
      return {
        ok: false,
        status: "expired",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async publishPost(account: SocialAccount, draft: PostDraft): Promise<ProviderPublishResult> {
    const { pds, identifier, appPassword } = this.getCreds(account);
    if (isSimulatedAccount(account) || !identifier || !appPassword) {
      const simId = `sim-bsky-${crypto.randomUUID().slice(0, 8)}`;
      return {
        ok: true,
        mode: "simulated",
        externalPostId: simId,
        externalUrl: `https://bsky.app/profile/${account.handle.replace(/^@/, "")}/post/${simId}`,
      };
    }
    try {
      const session = await this.createSession(pds, identifier, appPassword);
      const res = await fetch(`${pds}/xrpc/com.atproto.repo.createRecord`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          repo: session.did,
          collection: "app.bsky.feed.post",
          record: {
            $type: "app.bsky.feed.post",
            text: draft.body.slice(0, 300),
            createdAt: new Date().toISOString(),
          },
        }),
      });
      if (!res.ok) {
        return { ok: false, mode: "published", error: `Bluesky publish failed (${res.status})` };
      }
      const data = (await res.json()) as { uri?: string };
      const rkey = data.uri?.split("/").pop();
      return {
        ok: true,
        mode: "published",
        externalPostId: data.uri,
        externalUrl: rkey ? `https://bsky.app/profile/${session.handle}/post/${rkey}` : undefined,
      };
    } catch (err) {
      return {
        ok: false,
        mode: "published",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async syncComments(
    account: SocialAccount
  ): Promise<{ ok: boolean; comments: ProviderSyncedComment[]; nextCursor?: string; error?: string }> {
    const { pds, identifier, appPassword } = this.getCreds(account);
    if (isSimulatedAccount(account) || !identifier || !appPassword) {
      return { ok: true, comments: [] };
    }
    try {
      const session = await this.createSession(pds, identifier, appPassword);
      const res = await fetch(`${pds}/xrpc/app.bsky.notification.listNotifications?limit=15`, {
        headers: { Authorization: `Bearer ${session.accessJwt}` },
      });
      if (!res.ok) {
        return { ok: false, comments: [], error: `Bluesky notification sync failed (${res.status})` };
      }
      const data = (await res.json()) as {
        notifications?: Array<{
          uri: string;
          reason: string;
          indexedAt: string;
          author: { handle: string; displayName?: string };
          record?: { text?: string; reply?: { root?: { uri?: string } } };
        }>;
      };
      const comments: ProviderSyncedComment[] = (data.notifications ?? [])
        .filter((n) => (n.reason === "reply" || n.reason === "mention") && n.record?.text)
        .map((n) => ({
          externalCommentId: n.uri,
          externalPostId: n.record?.reply?.root?.uri ?? n.uri,
          authorHandle: `@${n.author.handle}`,
          authorName: n.author.displayName ?? n.author.handle,
          body: n.record?.text ?? "",
          receivedAt: n.indexedAt,
        }));
      return { ok: true, comments };
    } catch (err) {
      return {
        ok: false,
        comments: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async replyComment(
    account: SocialAccount,
    comment: InboxComment,
    replyText: string
  ): Promise<ProviderReplyResult> {
    const { pds, identifier, appPassword } = this.getCreds(account);
    if (isSimulatedAccount(account) || !identifier || !appPassword) {
      return {
        ok: true,
        mode: "simulated",
        externalReplyId: `sim-bsky-reply-${crypto.randomUUID().slice(0, 8)}`,
      };
    }

    const targetUri = comment.externalCommentId?.startsWith("at://")
      ? comment.externalCommentId
      : comment.externalPostId;
    if (!targetUri) {
      return {
        ok: false,
        mode: "replied",
        error: "Missing Bluesky post URI for threaded reply.",
      };
    }

    try {
      const session = await this.createSession(pds, identifier, appPassword);
      const postsRes = await fetch(
        `${pds}/xrpc/app.bsky.feed.getPosts?uris=${encodeURIComponent(targetUri)}`,
        {
          headers: { Authorization: `Bearer ${session.accessJwt}` },
        }
      );
      if (!postsRes.ok) {
        return {
          ok: false,
          mode: "replied",
          error: `Bluesky getPosts failed (${postsRes.status})`,
        };
      }

      const postsData = (await postsRes.json()) as {
        posts?: Array<{
          uri?: string;
          cid?: string;
          record?: {
            reply?: {
              root?: { uri?: string; cid?: string };
              parent?: { uri?: string; cid?: string };
            };
          };
        }>;
      };
      const parentPost = postsData.posts?.[0];
      if (!parentPost?.uri || !parentPost?.cid) {
        return {
          ok: false,
          mode: "replied",
          error: `Bluesky parent post not found for URI: ${targetUri}`,
        };
      }

      const parentRef = { uri: parentPost.uri, cid: parentPost.cid };
      const existingRoot = parentPost.record?.reply?.root;
      const rootRef =
        existingRoot?.uri && existingRoot?.cid
          ? { uri: existingRoot.uri, cid: existingRoot.cid }
          : parentRef;

      const createRes = await fetch(`${pds}/xrpc/com.atproto.repo.createRecord`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.accessJwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          repo: session.did,
          collection: "app.bsky.feed.post",
          record: {
            $type: "app.bsky.feed.post",
            text: replyText.slice(0, 300),
            reply: {
              root: rootRef,
              parent: parentRef,
            },
            createdAt: new Date().toISOString(),
          },
        }),
      });
      if (!createRes.ok) {
        return {
          ok: false,
          mode: "replied",
          error: `Bluesky reply failed (${createRes.status})`,
        };
      }

      const created = (await createRes.json()) as { uri?: string };
      return {
        ok: true,
        mode: "replied",
        externalReplyId: created.uri,
      };
    } catch (err) {
      return {
        ok: false,
        mode: "replied",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
