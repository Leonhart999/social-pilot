import type { PlatformCapabilities, PlatformId } from "./types.js";

export const PLATFORM_RULES: Record<PlatformId, PlatformCapabilities> = {
  x: {
    platform: "x",
    displayName: "X (Twitter)",
    region: "global",
    defaultChannel: "official_api",
    supportsDirectPublish: true,
    draftOnlyByDefault: false,
    supportsCommentSync: true,
    supportsCommentReply: true,
    supportsImages: true,
    supportsVideo: true,
    maxTitleLength: null,
    maxBodyLength: 280,
    dailyPostQuota: 25,
    dailyReplyQuota: 40,
    linkWarning:
      "X Pay-per-use API charges $0.20 for posts containing a URL (vs $0.015 without). Prefer putting links in the follow-up reply.",
    notes: "Uses X API v2 (OAuth 1.0a / Bearer). Cache reads locally to control Pay-per-use cost.",
  },
  bluesky: {
    platform: "bluesky",
    displayName: "Bluesky",
    region: "global",
    defaultChannel: "official_api",
    supportsDirectPublish: true,
    draftOnlyByDefault: false,
    supportsCommentSync: true,
    supportsCommentReply: true,
    supportsImages: true,
    supportsVideo: false,
    maxTitleLength: null,
    maxBodyLength: 300,
    dailyPostQuota: 40,
    dailyReplyQuota: 80,
    linkWarning: null,
    notes: "Open ATProto API with App Password authentication. No API usage fees.",
  },
  xiaohongshu: {
    platform: "xiaohongshu",
    displayName: "Xiaohongshu",
    region: "cn",
    defaultChannel: "browser_bridge",
    supportsDirectPublish: true,
    draftOnlyByDefault: false,
    supportsCommentSync: true,
    supportsCommentReply: true,
    supportsImages: true,
    supportsVideo: true,
    maxTitleLength: 20,
    maxBodyLength: 1000,
    dailyPostQuota: 10,
    dailyReplyQuota: 30,
    linkWarning:
      "Xiaohongshu penalizes external URLs and direct off-platform funneling. Remove raw links from body text.",
    notes: "Uses local browser extension bridge. Avoid logging into multiple web sessions simultaneously.",
  },
  zhihu: {
    platform: "zhihu",
    displayName: "Zhihu",
    region: "cn",
    defaultChannel: "browser_bridge",
    supportsDirectPublish: true,
    draftOnlyByDefault: false,
    supportsCommentSync: true,
    supportsCommentReply: true,
    supportsImages: true,
    supportsVideo: false,
    maxTitleLength: 100,
    maxBodyLength: 20000,
    dailyPostQuota: 5,
    dailyReplyQuota: 30,
    linkWarning: null,
    notes: "Uses local browser extension bridge for article publishing and comment replies.",
  },
  bilibili: {
    platform: "bilibili",
    displayName: "Bilibili",
    region: "cn",
    defaultChannel: "browser_bridge",
    supportsDirectPublish: true,
    draftOnlyByDefault: false,
    supportsCommentSync: true,
    supportsCommentReply: true,
    supportsImages: true,
    supportsVideo: true,
    maxTitleLength: 80,
    maxBodyLength: 2000,
    dailyPostQuota: 5,
    dailyReplyQuota: 40,
    linkWarning: null,
    notes: "Uses local browser extension bridge for dynamic posts, video descriptions, and comment replies.",
  },
  wechat_mp: {
    platform: "wechat_mp",
    displayName: "WeChat Official Account",
    region: "cn",
    defaultChannel: "official_api",
    supportsDirectPublish: false,
    draftOnlyByDefault: true,
    supportsCommentSync: false,
    supportsCommentReply: false,
    supportsImages: true,
    supportsVideo: false,
    maxTitleLength: 64,
    maxBodyLength: 20000,
    dailyPostQuota: 3,
    dailyReplyQuota: 0,
    linkWarning: null,
    notes:
      "Personal and unverified accounts cannot call freepublish since July 2025. Pushes to Draft Box for manual one-click publish.",
  },
};

export const ALL_PLATFORMS: PlatformId[] = Object.keys(PLATFORM_RULES) as PlatformId[];

export function getPlatformRule(platform: PlatformId): PlatformCapabilities {
  return PLATFORM_RULES[platform];
}

export function validateDraftAgainstPlatform(
  platform: PlatformId,
  title: string | null,
  body: string
): string[] {
  const rule = PLATFORM_RULES[platform];
  const warnings: string[] = [];

  if (rule.maxTitleLength !== null && title && title.length > rule.maxTitleLength) {
    warnings.push(
      `Title length (${title.length}) exceeds ${rule.displayName} limit of ${rule.maxTitleLength} characters.`
    );
  }
  if (body.length > rule.maxBodyLength) {
    warnings.push(
      `Body length (${body.length}) exceeds ${rule.displayName} limit of ${rule.maxBodyLength} characters.`
    );
  }
  if (rule.linkWarning && /https?:\/\/\S+/i.test(body)) {
    warnings.push(rule.linkWarning);
  }
  if (rule.draftOnlyByDefault) {
    warnings.push(
      `${rule.displayName} operates in draft-only mode; publishing will push to Draft Box for manual confirmation.`
    );
  }

  return warnings;
}
