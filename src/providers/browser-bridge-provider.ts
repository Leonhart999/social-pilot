import crypto from "node:crypto";
import { draftFields, requiresBrowserHandoff, draftLengthErrors } from "../shared/platform-rules.js";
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

function expectedHandleParam(platform: PlatformId, account: SocialAccount): { expectedHandle?: string } {
  if (!requiresBrowserHandoff(platform)) return {};
  const handle = account.handle?.trim();
  if (!handle || /^undefined(-\d+)?$/i.test(handle)) return {};
  return { expectedHandle: handle };
}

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
    const [lengthViolation] = draftLengthErrors(this.platform, draft.title, draft.body, draft.tags);
    if (lengthViolation) {
      return { ok: false, mode: "draft_pushed", error: lengthViolation };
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
        drafted?: boolean;
        bodyFilled?: boolean;
        titleFilled?: boolean;
        reason?: string;
      }>(this.platform, "publishPost", {
        ...draftFields(this.platform, draft.title, draft.body),
        tags: draft.tags,
        followUpComment: draft.followUpComment,
        ...expectedHandleParam(this.platform, account),
      });
      const handoff = requiresBrowserHandoff(this.platform) || res?.humanHandoffRequired;
      if (handoff && (!res?.drafted || !res.bodyFilled)) {
        return { ok: false, mode: "draft_pushed", error: res?.reason || "Open an empty post editor and retry." };
      }
      return {
        ok: true,
        mode: handoff ? "draft_pushed" : "published",
        ...(handoff && draft.title && !res?.titleFilled && { needsTitle: true }),
        ...(handoff && draft.mediaPaths.length > 0 && { needsMedia: true }),
        externalPostId: res?.externalPostId,
        externalUrl: res?.externalUrl,
      };
    } catch (err) {
      return {
        ok: false,
        mode: requiresBrowserHandoff(this.platform) ? "draft_pushed" : "published",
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
        reason?: string;
      }>(this.platform, "syncComments", {
        cursor,
        ...expectedHandleParam(this.platform, account),
      });
      if (!Array.isArray(res?.comments)) {
        return { ok: false, comments: [], error: res?.reason || "No comments response from the shared tab." };
      }
      return {
        ok: true,
        comments: res.comments,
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
      const res = await this.bridgeHub.call<{
        externalReplyId?: string;
        humanHandoffRequired?: boolean;
        drafted?: boolean;
        reason?: string;
      }>(
        this.platform,
        "replyComment",
        {
          externalCommentId: comment.externalCommentId,
          externalPostId: comment.externalPostId,
          replyText,
          ...expectedHandleParam(this.platform, account),
        }
      );
      if (requiresBrowserHandoff(this.platform) || res?.humanHandoffRequired) {
        return res?.drafted
          ? { ok: true, mode: "reply_handoff" }
          : { ok: false, mode: "reply_handoff", error: res?.reason || "Open the matching reply editor and retry." };
      }
      return {
        ok: true,
        mode: "replied",
        externalReplyId: res?.externalReplyId,
      };
    } catch (err) {
      return {
        ok: false,
        mode: requiresBrowserHandoff(this.platform) ? "reply_handoff" : "replied",
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
