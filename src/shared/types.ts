export type PlatformId =
  | "x"
  | "bluesky"
  | "xiaohongshu"
  | "zhihu"
  | "bilibili"
  | "wechat_mp";

export type AuthChannel = "official_api" | "browser_bridge";

export type AccountStatus = "connected" | "disconnected" | "expired" | "error";

export type ApprovalTier = "L0_AUTO" | "L1_APPROVAL" | "L2_BLOCKED";

export type DraftStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "published"
  | "draft_pushed"
  | "rejected"
  | "failed";

export type CommentCategory =
  | "praise"
  | "question"
  | "bug_report"
  | "feature_request"
  | "troll"
  | "spam"
  | "injection_suspect"
  | "other";

export type CommentStatus =
  | "new"
  | "triaged"
  | "reply_pending_approval"
  | "replied"
  | "ignored"
  | "blocked";

export type ApprovalActionType = "publish_post" | "reply_comment";

export type ApprovalStatus = "pending" | "approved" | "rejected" | "executed" | "failed";

export interface PlatformCapabilities {
  platform: PlatformId;
  displayName: string;
  region: "global" | "cn";
  defaultChannel: AuthChannel;
  supportsDirectPublish: boolean;
  draftOnlyByDefault: boolean;
  supportsCommentSync: boolean;
  supportsCommentReply: boolean;
  supportsImages: boolean;
  supportsVideo: boolean;
  maxTitleLength: number | null;
  maxBodyLength: number;
  dailyPostQuota: number;
  dailyReplyQuota: number;
  linkWarning: string | null;
  notes: string;
}

export interface SocialAccount {
  id: string;
  platform: PlatformId;
  handle: string;
  displayName: string;
  channel: AuthChannel;
  status: AccountStatus;
  /** Non-secret metadata or credential reference (never raw passwords). */
  configJson: Record<string, unknown>;
  lastVerifiedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PersonaProfile {
  id: string;
  name: string;
  bio: string;
  toneGuidelines: string;
  styleExamples: string[];
  projectFaq: string;
  bannedWords: string[];
  autoReplyCategories: CommentCategory[];
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PromoSourceInput {
  title: string;
  summary: string;
  url?: string;
  rawContent?: string;
  highlights?: string[];
  mediaPaths?: string[];
  targetPlatforms: PlatformId[];
  personaId?: string;
}

export interface PostDraft {
  id: string;
  campaignId: string | null;
  accountId: string | null;
  platform: PlatformId;
  title: string | null;
  body: string;
  tags: string[];
  mediaPaths: string[];
  /** Optional first reply (e.g., placing links in reply on X to avoid link surcharge/throttling). */
  followUpComment: string | null;
  status: DraftStatus;
  approvalTier: ApprovalTier;
  warnings: string[];
  externalPostId: string | null;
  externalUrl: string | null;
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InboxComment {
  id: string;
  accountId: string;
  platform: PlatformId;
  externalCommentId: string;
  externalPostId: string;
  externalPostTitle: string | null;
  authorHandle: string;
  authorName: string;
  body: string;
  category: CommentCategory | null;
  sentiment: "positive" | "neutral" | "negative" | null;
  injectionRisk: boolean;
  injectionReason: string | null;
  suggestedReply: string | null;
  approvalTier: ApprovalTier;
  status: CommentStatus;
  repliedText: string | null;
  repliedAt: string | null;
  receivedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalItem {
  id: string;
  actionType: ApprovalActionType;
  targetId: string;
  platform: PlatformId;
  accountId: string | null;
  tier: ApprovalTier;
  status: ApprovalStatus;
  summary: string;
  payloadJson: Record<string, unknown>;
  warnings: string[];
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
  executedAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  actor: "user" | "agent" | "system" | "bridge";
  action: string;
  platform: PlatformId | null;
  targetId: string | null;
  status: "ok" | "blocked" | "error";
  detailJson: Record<string, unknown>;
  createdAt: string;
}

export interface GuardrailCheckResult {
  allowed: boolean;
  tier: ApprovalTier;
  injectionDetected: boolean;
  injectionReasons: string[];
  bannedWordMatches: string[];
  warnings: string[];
}

export interface ProviderAuthResult {
  ok: boolean;
  status: AccountStatus;
  handle?: string;
  displayName?: string;
  error?: string;
}

export interface ProviderPublishResult {
  ok: boolean;
  mode: "published" | "draft_pushed" | "simulated";
  externalPostId?: string;
  externalUrl?: string;
  error?: string;
}

export interface ProviderSyncedComment {
  externalCommentId: string;
  externalPostId: string;
  externalPostTitle?: string;
  authorHandle: string;
  authorName: string;
  body: string;
  receivedAt: string;
}

export interface ProviderReplyResult {
  ok: boolean;
  mode: "replied" | "simulated";
  externalReplyId?: string;
  error?: string;
}
