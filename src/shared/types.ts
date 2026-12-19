export type PlatformId =
  | "x"
  | "bluesky"
  | "xiaohongshu"
  | "zhihu"
  | "bilibili"
  | "wechat_mp"
  | "weibo"
  | "douyin"
  | "kuaishou"
  | "wechat_channels"
  | "toutiao"
  | "baijiahao"
  | "douban"
  | "tieba"
  | "csdn"
  | "juejin";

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
  | "reply_handoff"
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
  tagFormat?: "#tag" | "#tag#";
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
  accountByPlatform?: Partial<Record<PlatformId, string>>;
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
  needsTitle?: boolean;
  needsMedia?: boolean;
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
  mode: "replied" | "reply_handoff" | "simulated";
  externalReplyId?: string;
  error?: string;
}

export interface EmbeddedFillOptions {
  title?: string | null;
  body?: string;
  tags?: string[];
  mediaPaths?: string[];
  coverPath?: string | null;
  cover43Path?: string | null;
  category?: string | null;
  copyright?: "original" | "repost";
  sourceUrl?: string | null;
  autoSubmit?: boolean;
}

export interface EmbeddedFillResult {
  ok: boolean;
  titleFilled?: boolean;
  bodyFilled?: boolean;
  tagsFilled?: number;
  coverInjected?: boolean;
  cover43Injected?: boolean;
  coverReason?: string;
  copyrightSet?: boolean;
  categorySelected?: boolean;
  submitted?: boolean;
  mediaInjected?: number;
  mediaReason?: string;
  url?: string;
  error?: string;
}

export type DesktopFillDraftInput = EmbeddedFillOptions;
export type DesktopFillDraftResult = EmbeddedFillResult;

export interface EmbeddedReadPageOptions {
  selector?: string;
  maxTextLength?: number;
  includeImages?: boolean;
  includeLinks?: boolean;
  includeInteractive?: boolean;
  includeHtml?: boolean;
}

export interface EmbeddedReadPageResult {
  ok: boolean;
  url?: string;
  title?: string;
  meta?: Record<string, string>;
  text?: string;
  totalTextLength?: number;
  truncated?: boolean;
  images?: Array<{ src: string; alt: string; width: number; height: number }>;
  links?: Array<{ text: string; href: string }>;
  interactive?: Array<{
    tag: string;
    role: string | null;
    type: string | null;
    text: string;
    placeholder: string | null;
    ariaLabel: string | null;
    selector: string;
  }>;
  html?: string;
  error?: string;
}

export interface EmbeddedScreenshotOptions {
  format?: "png" | "jpeg";
  quality?: number;
  savePath?: string;
  includeBase64?: boolean;
}

export interface EmbeddedScreenshotResult {
  ok: boolean;
  url?: string;
  format?: "png" | "jpeg";
  mimeType?: string;
  width?: number;
  height?: number;
  byteLength?: number;
  savePath?: string;
  base64?: string;
  error?: string;
}

export interface EmbeddedInteractAction {
  type: "click" | "type" | "scroll" | "wait" | "press";
  selector?: string;
  text?: string;
  index?: number;
  clear?: boolean;
  pressEnter?: boolean;
  x?: number;
  y?: number;
  deltaY?: number;
  to?: "top" | "bottom";
  timeoutMs?: number;
  key?: string;
}

type MaybePromise<T> = T | Promise<T>;

export interface EmbeddedBrowserAdapter {
  getState: () => unknown;
  openPlatform: (
    platform: PlatformId,
    targetUrl?: string,
    accountKey?: string
  ) => Promise<{ ok: boolean; url?: string; error?: string }>;
  checkAuth: (
    platform: PlatformId,
    accountKey?: string
  ) => Promise<{
    ok: boolean;
    loggedIn: boolean;
    loaded?: boolean;
    handle?: string | null;
    url?: string;
    error?: string;
  }>;
  fillDraft: (
    platform: PlatformId,
    draft: DesktopFillDraftInput,
    accountKey?: string
  ) => Promise<DesktopFillDraftResult>;
  syncComments?: (
    platform: PlatformId,
    accountKey?: string
  ) => Promise<{
    ok: boolean;
    comments: Array<{
      platform: PlatformId;
      externalCommentId: string;
      externalPostId: string;
      externalPostTitle?: string;
      authorHandle: string;
      authorName: string;
      body: string;
      receivedAt: string;
    }>;
    error?: string;
  }>;
  replyComment?: (
    platform: PlatformId,
    target: {
      externalPostId?: string;
      externalCommentId?: string;
      authorName?: string;
    },
    replyText: string,
    accountKey?: string
  ) => Promise<{ ok: boolean; mode?: string; url?: string; error?: string }>;
  navigate?: (
    platform: PlatformId,
    targetUrl: string,
    accountKey?: string
  ) => MaybePromise<{ ok: boolean; error?: string }>;
  reload?: (
    platform: PlatformId,
    accountKey?: string
  ) => MaybePromise<{ ok: boolean; error?: string }>;
  goBack?: (
    platform: PlatformId,
    accountKey?: string
  ) => MaybePromise<{ ok: boolean; error?: string }>;
  goForward?: (
    platform: PlatformId,
    accountKey?: string
  ) => MaybePromise<{ ok: boolean; error?: string }>;
  setZoom?: (
    platform: PlatformId,
    factorOrAuto: number | "auto",
    accountKey?: string
  ) => MaybePromise<{ ok: boolean; zoomFactor?: number; zoomMode?: string; error?: string }>;
  hide?: () => MaybePromise<{ ok: boolean; error?: string }>;
  hibernate?: (
    platform: PlatformId,
    accountKey?: string
  ) => MaybePromise<{ ok: boolean; state?: unknown; error?: string }>;
  readPage?: (
    platform: PlatformId,
    options?: EmbeddedReadPageOptions,
    accountKey?: string
  ) => Promise<EmbeddedReadPageResult>;
  captureScreenshot?: (
    platform: PlatformId,
    options?: EmbeddedScreenshotOptions,
    accountKey?: string
  ) => Promise<EmbeddedScreenshotResult>;
  interact?: (
    platform: PlatformId,
    action: EmbeddedInteractAction,
    accountKey?: string
  ) => Promise<Record<string, unknown> & { ok: boolean; error?: string }>;
  evaluate?: (
    platform: PlatformId,
    script: string,
    accountKey?: string
  ) => Promise<{ ok: boolean; url?: string; value?: unknown; error?: string }>;
}
