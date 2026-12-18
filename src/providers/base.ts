import type {
  AuthChannel,
  InboxComment,
  PlatformId,
  PostDraft,
  ProviderAuthResult,
  ProviderPublishResult,
  ProviderReplyResult,
  ProviderSyncedComment,
  SocialAccount,
} from "../shared/types.js";

export interface SocialProvider {
  readonly platform: PlatformId;
  readonly channel: AuthChannel;

  checkAuth(account: SocialAccount): Promise<ProviderAuthResult>;
  publishPost(account: SocialAccount, draft: PostDraft): Promise<ProviderPublishResult>;
  syncComments(
    account: SocialAccount,
    cursor?: string
  ): Promise<{ ok: boolean; comments: ProviderSyncedComment[]; nextCursor?: string; error?: string }>;
  replyComment(
    account: SocialAccount,
    comment: InboxComment,
    replyText: string
  ): Promise<ProviderReplyResult>;
}

export function isSimulatedAccount(account: SocialAccount): boolean {
  return account.configJson.simulate === true || account.configJson.demo === true;
}

export function getConfigString(account: SocialAccount, key: string, envFallback?: string): string | undefined {
  const val = account.configJson[key];
  if (typeof val === "string" && val.trim().length > 0) {
    return val.trim();
  }
  if (envFallback) {
    const envVal = process.env[envFallback];
    if (typeof envVal === "string" && envVal.trim().length > 0) {
      return envVal.trim();
    }
  }
  return undefined;
}
