import crypto from "node:crypto";
import { validateDraftAgainstPlatform } from "../shared/platform-rules.js";
import type {
  InboxComment,
  PlatformId,
  PostDraft,
  ProviderAuthResult,
  ProviderPublishResult,
  ProviderReplyResult,
  ProviderSyncedComment,
  SocialAccount,
} from "../shared/types.js";
import { isSimulatedAccount, type SocialProvider } from "./base.js";
import type { BridgeWsHub } from "./bridge-hub.js";

export class BrowserBridgeProvider implements SocialProvider {
  readonly channel = "browser_bridge" as const;

  constructor(
    readonly platform: PlatformId,
    private readonly bridgeHub: BridgeWsHub
  ) {}

  async checkAuth(account: SocialAccount): Promise<ProviderAuthResult> {
    if (isSimulatedAccount(account)) {
      return {
        ok: true,
        status: "connected",
        handle: account.handle,
        displayName: `${account.displayName} (Simulated Bridge)`,
      };
    }
    try {
      const data = await this.bridgeHub.call<{ loggedIn?: boolean; handle?: string; displayName?: string }>(
        this.platform,
        "checkAuth",
        { accountId: account.id }
      );
      if (data?.loggedIn) {
        return {
          ok: true,
          status: "connected",
          handle: data.handle ?? account.handle,
          displayName: data.displayName ?? account.displayName,
        };
      }
      return {
        ok: false,
        status: "disconnected",
        error: `No logged-in ${this.platform} tab detected in browser extension.`,
      };
    } catch (err) {
      return {
        ok: false,
        status: "disconnected",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async publishPost(account: SocialAccount, draft: PostDraft): Promise<ProviderPublishResult> {
    // Validate hard length constraints before touching the browser tab.
    const warnings = validateDraftAgainstPlatform(this.platform, draft.title, draft.body);
    const lengthViolation = warnings.find((w) => w.includes("exceeds"));
    if (lengthViolation) {
      return { ok: false, mode: "published", error: lengthViolation };
    }

    if (isSimulatedAccount(account)) {
      const simId = `sim-${this.platform}-${crypto.randomUUID().slice(0, 8)}`;
      return {
        ok: true,
        mode: "simulated",
        externalPostId: simId,
        externalUrl: `https://${this.platform}.local/post/${simId}`,
      };
    }

    try {
      const res = await this.bridgeHub.call<{
        externalPostId?: string;
        externalUrl?: string;
        humanHandoffRequired?: boolean;
      }>(this.platform, "publishPost", {
        title: draft.title,
        body: draft.body,
        tags: draft.tags,
        mediaPaths: draft.mediaPaths,
        followUpComment: draft.followUpComment,
      });
      return {
        ok: true,
        mode: res?.humanHandoffRequired ? "draft_pushed" : "published",
        externalPostId: res?.externalPostId,
        externalUrl: res?.externalUrl,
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
    account: SocialAccount,
    cursor?: string
  ): Promise<{ ok: boolean; comments: ProviderSyncedComment[]; nextCursor?: string; error?: string }> {
    if (isSimulatedAccount(account)) {
      return { ok: true, comments: [] };
    }
    try {
      const res = await this.bridgeHub.call<{
        comments?: ProviderSyncedComment[];
        nextCursor?: string;
      }>(this.platform, "syncComments", { cursor });
      return {
        ok: true,
        comments: Array.isArray(res?.comments) ? res.comments : [],
        nextCursor: res?.nextCursor,
      };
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
    if (isSimulatedAccount(account)) {
      return {
        ok: true,
        mode: "simulated",
        externalReplyId: `sim-${this.platform}-reply-${crypto.randomUUID().slice(0, 8)}`,
      };
    }
    try {
      const res = await this.bridgeHub.call<{ externalReplyId?: string }>(
        this.platform,
        "replyComment",
        {
          externalCommentId: comment.externalCommentId,
          externalPostId: comment.externalPostId,
          replyText,
        }
      );
      return {
        ok: true,
        mode: "replied",
        externalReplyId: res?.externalReplyId,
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
