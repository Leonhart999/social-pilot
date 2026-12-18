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

export class OfficialXProvider implements SocialProvider {
  readonly platform = "x" as const;
  readonly channel = "official_api" as const;

  private getToken(account: SocialAccount): string | undefined {
    return getConfigString(account, "bearerToken", "X_USER_ACCESS_TOKEN");
  }

  async checkAuth(account: SocialAccount): Promise<ProviderAuthResult> {
    const token = this.getToken(account);
    if (isSimulatedAccount(account) || !token) {
      return {
        ok: true,
        status: "connected",
        handle: account.handle,
        displayName: `${account.displayName} (Simulated)`,
      };
    }

    try {
      const res = await fetch("https://api.x.com/2/users/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        return { ok: false, status: "expired", error: `X API auth failed (${res.status})` };
      }
      const data = (await res.json()) as { data?: { username?: string; name?: string } };
      return {
        ok: true,
        status: "connected",
        handle: data.data?.username ? `@${data.data.username}` : account.handle,
        displayName: data.data?.name ?? account.displayName,
      };
    } catch (err) {
      return {
        ok: false,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async publishPost(account: SocialAccount, draft: PostDraft): Promise<ProviderPublishResult> {
    const token = this.getToken(account);
    if (isSimulatedAccount(account) || !token) {
      const simId = `sim-x-${crypto.randomUUID().slice(0, 8)}`;
      return {
        ok: true,
        mode: "simulated",
        externalPostId: simId,
        externalUrl: `https://x.com/${account.handle.replace(/^@/, "")}/status/${simId}`,
      };
    }

    try {
      const res = await fetch("https://api.x.com/2/tweets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: draft.body }),
      });
      if (!res.ok) {
        return { ok: false, mode: "published", error: `X publish failed (${res.status}): ${await res.text()}` };
      }
      const data = (await res.json()) as { data?: { id?: string } };
      const postId = data.data?.id;

      // If followUpComment is present (e.g. URL moved to reply to avoid $0.20 link surcharge on main tweet), post it as a reply.
      if (postId && draft.followUpComment) {
        await fetch("https://api.x.com/2/tweets", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: draft.followUpComment,
            reply: { in_reply_to_tweet_id: postId },
          }),
        });
      }

      return {
        ok: true,
        mode: "published",
        externalPostId: postId,
        externalUrl: postId
          ? `https://x.com/${account.handle.replace(/^@/, "")}/status/${postId}`
          : undefined,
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
    const token = this.getToken(account);
    if (isSimulatedAccount(account) || !token) {
      return { ok: true, comments: [] };
    }
    try {
      const userId = getConfigString(account, "userId", "X_USER_ID");
      if (!userId) {
        return { ok: false, comments: [], error: "Missing X userId in account config for mention sync" };
      }
      const res = await fetch(
        `https://api.x.com/2/users/${encodeURIComponent(userId)}/mentions?max_results=10&tweet.fields=created_at,author_id,conversation_id`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) {
        return { ok: false, comments: [], error: `X sync failed (${res.status})` };
      }
      const payload = (await res.json()) as {
        data?: Array<{ id: string; text: string; author_id?: string; conversation_id?: string; created_at?: string }>;
      };
      const comments: ProviderSyncedComment[] = (payload.data ?? []).map((t) => ({
        externalCommentId: t.id,
        externalPostId: t.conversation_id ?? t.id,
        authorHandle: t.author_id ? `@user_${t.author_id}` : "@unknown",
        authorName: t.author_id ? `X User ${t.author_id}` : "X User",
        body: t.text,
        receivedAt: t.created_at ?? new Date().toISOString(),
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
    const token = this.getToken(account);
    if (isSimulatedAccount(account) || !token) {
      return {
        ok: true,
        mode: "simulated",
        externalReplyId: `sim-x-reply-${crypto.randomUUID().slice(0, 8)}`,
      };
    }
    try {
      const res = await fetch("https://api.x.com/2/tweets", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: replyText,
          reply: { in_reply_to_tweet_id: comment.externalCommentId },
        }),
      });
      if (!res.ok) {
        return { ok: false, mode: "replied", error: `X reply failed (${res.status})` };
      }
      const data = (await res.json()) as { data?: { id?: string } };
      return { ok: true, mode: "replied", externalReplyId: data.data?.id };
    } catch (err) {
      return {
        ok: false,
        mode: "replied",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
