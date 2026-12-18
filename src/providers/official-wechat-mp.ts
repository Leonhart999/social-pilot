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

interface CachedAccessToken {
  accessToken: string;
  expiresAt: number;
}

const TOKEN_REFRESH_BUFFER_MS = 120_000;
const DEFAULT_TOKEN_TTL_SECONDS = 7200;

/**
 * WeChat Official Account provider.
 * Personal & unverified accounts lost `freepublish` API permission in July 2025,
 * so live operations strictly push to the Draft Box (`draft/add`) for manual one-click publish.
 */
export class OfficialWeChatMpProvider implements SocialProvider {
  readonly platform = "wechat_mp" as const;
  readonly channel = "official_api" as const;
  private tokenCache = new Map<string, CachedAccessToken>();

  private getCreds(account: SocialAccount): { appId?: string; appSecret?: string; thumbMediaId?: string } {
    return {
      appId: getConfigString(account, "appId", "WECHAT_MP_APP_ID"),
      appSecret: getConfigString(account, "appSecret", "WECHAT_MP_APP_SECRET"),
      thumbMediaId: getConfigString(account, "thumbMediaId", "WECHAT_MP_THUMB_MEDIA_ID"),
    };
  }

  private tokenCacheKey(appId: string, appSecret: string): string {
    return `${appId}:${appSecret}`;
  }

  private async fetchAccessToken(appId: string, appSecret: string): Promise<string> {
    const cacheKey = this.tokenCacheKey(appId, appSecret);
    const cached = this.tokenCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt - TOKEN_REFRESH_BUFFER_MS) {
      return cached.accessToken;
    }

    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${encodeURIComponent(
      appId
    )}&secret=${encodeURIComponent(appSecret)}`;
    const res = await fetch(url);
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      errmsg?: string;
      errcode?: number;
    };
    if (!data.access_token) {
      throw new Error(`WeChat MP token error (${data.errcode ?? res.status}): ${data.errmsg ?? "unknown"}`);
    }
    const expiresInSeconds =
      typeof data.expires_in === "number" && data.expires_in > 0
        ? data.expires_in
        : DEFAULT_TOKEN_TTL_SECONDS;
    this.tokenCache.set(cacheKey, {
      accessToken: data.access_token,
      expiresAt: Date.now() + expiresInSeconds * 1000,
    });
    return data.access_token;
  }

  async checkAuth(account: SocialAccount): Promise<ProviderAuthResult> {
    const { appId, appSecret } = this.getCreds(account);
    if (isSimulatedAccount(account) || !appId || !appSecret) {
      return {
        ok: true,
        status: "connected",
        handle: account.handle,
        displayName: `${account.displayName} (Simulated Draft Box)`,
      };
    }
    try {
      await this.fetchAccessToken(appId, appSecret);
      return { ok: true, status: "connected", handle: account.handle, displayName: account.displayName };
    } catch (err) {
      return {
        ok: false,
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async publishPost(account: SocialAccount, draft: PostDraft): Promise<ProviderPublishResult> {
    const { appId, appSecret, thumbMediaId } = this.getCreds(account);
    if (isSimulatedAccount(account) || !appId || !appSecret) {
      return {
        ok: true,
        mode: "simulated",
        externalPostId: `sim-wx-draft-${crypto.randomUUID().slice(0, 8)}`,
        externalUrl: "https://mp.weixin.qq.com/",
      };
    }
    try {
      const token = await this.fetchAccessToken(appId, appSecret);
      const res = await fetch(
        `https://api.weixin.qq.com/cgi-bin/draft/add?access_token=${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            articles: [
              {
                title: (draft.title ?? "Untitled Draft").slice(0, 64),
                author: account.displayName,
                digest: draft.body.slice(0, 120),
                content: `<p>${draft.body.replace(/\n/g, "</p><p>")}</p>`,
                thumb_media_id: thumbMediaId ?? "",
                need_open_comment: 1,
              },
            ],
          }),
        }
      );
      const data = (await res.json()) as { media_id?: string; errmsg?: string; errcode?: number };
      if (!data.media_id) {
        if (data.errcode === 40001 || data.errcode === 42001 || data.errcode === 40014) {
          this.tokenCache.delete(this.tokenCacheKey(appId, appSecret));
        }
        return {
          ok: false,
          mode: "draft_pushed",
          error: `WeChat draft/add failed (${data.errcode ?? res.status}): ${data.errmsg ?? "unknown"}`,
        };
      }
      return {
        ok: true,
        mode: "draft_pushed",
        externalPostId: data.media_id,
        externalUrl: "https://mp.weixin.qq.com/",
      };
    } catch (err) {
      return {
        ok: false,
        mode: "draft_pushed",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async syncComments(): Promise<{
    ok: boolean;
    comments: ProviderSyncedComment[];
    error?: string;
  }> {
    return {
      ok: true,
      comments: [],
    };
  }

  async replyComment(): Promise<ProviderReplyResult> {
    return {
      ok: false,
      mode: "replied",
      error: "WeChat Official Account comment reply API is not available for personal subscription accounts.",
    };
  }
}
