import type { PlatformCapabilities, PlatformId } from "./types.js";

export const MANUAL_REVIEW_WARNING = "Review and submit manually in the platform editor.";
const linkNotice = "Check the site's external link policy before including a URL in the body.";

function browserDraft(
  platform: PlatformId,
  displayName: string,
  maxTitleLength: number | null,
  maxBodyLength: number,
  notes: string,
  options: { video?: boolean; warnLinks?: boolean; closedTag?: boolean } = {}
): PlatformCapabilities {
  return {
    platform, displayName, maxTitleLength, maxBodyLength,
    region: "cn",
    defaultChannel: "browser_bridge",
    supportsDirectPublish: false,
    draftOnlyByDefault: true,
    supportsCommentSync: true,
    supportsCommentReply: true,
    supportsImages: true,
    supportsVideo: !!options.video,
    tagFormat: options.closedTag ? "#tag#" : "#tag",
    dailyPostQuota: maxBodyLength > 2000 ? 5 : 10,
    dailyReplyQuota: 30,
    linkWarning: options.warnLinks ? linkNotice : null,
    notes: `${notes} Fill only; confirm posts and replies on the site. Lengths are local drafting limits.`,
  };
}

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
    notes:
      "Uses embedded browser / bridge. Horizontal (16:9) video covers should be checked for feed crop. Avoid logging into multiple web sessions simultaneously.",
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
    notes: "Uses embedded browser / bridge",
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
    notes: "Uses embedded browser / bridge",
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
  weibo: browserDraft("weibo", "Weibo", null, 2000, "Use the home feed composer and #topic# syntax.", { video: true, closedTag: true }),
  douyin: browserDraft("douyin", "Douyin", 30, 1000, "Upload a video first, then fill its title and caption.", { video: true, warnLinks: true }),
  kuaishou: browserDraft("kuaishou", "Kuaishou", null, 500, "Upload a video first. Use a single short caption.", { video: true, warnLinks: true }),
  wechat_channels: browserDraft("wechat_channels", "WeChat Channels", 16, 1000, "Upload a video in Channels Assistant. Use a short title and description.", { video: true, warnLinks: true }),
  toutiao: browserDraft("toutiao", "Toutiao", 30, 20000, "Use the article editor, not the short feed composer.", { warnLinks: true, closedTag: true }),
  baijiahao: browserDraft("baijiahao", "Baijiahao", 30, 20000, "Use the article editor and choose a cover manually.", { warnLinks: true }),
  douban: browserDraft("douban", "Douban", null, 2000, "Use the broadcast composer on the home page."),
  tieba: browserDraft("tieba", "Baidu Tieba", 30, 10000, "Enter the destination forum and open a new topic first.", { warnLinks: true, closedTag: true }),
  csdn: browserDraft("csdn", "CSDN", 100, 20000, "Use the Markdown editor. Select categories and tags on the site."),
  juejin: browserDraft("juejin", "Juejin", 80, 20000, "Use the Markdown editor. Select a category and tags on the site."),
};

export const ALL_PLATFORMS: PlatformId[] = Object.keys(PLATFORM_RULES) as PlatformId[];

export function getPlatformRule(platform: PlatformId): PlatformCapabilities {
  return PLATFORM_RULES[platform];
}

export function requiresBrowserHandoff(platform: PlatformId): boolean {
  const rule = getPlatformRule(platform);
  return rule.defaultChannel === "browser_bridge" && !rule.supportsDirectPublish;
}

export function formatPostBody(platform: PlatformId, body: string, tags: string[]): string {
  const format = getPlatformRule(platform).tagFormat;
  if (!format) return body;
  const suffix = tags.map((tag) => tag.trim().replace(/^#+|#+$/g, ""))
    .filter(Boolean).map((tag) => format.replace("tag", () => tag)).join(" ");
  return suffix ? `${body.trimEnd()}\n\n${suffix}` : body;
}

export function draftFields(platform: PlatformId, title: string | null, body: string) {
  if (requiresBrowserHandoff(platform) && getPlatformRule(platform).maxTitleLength === null) {
    const heading = title?.trim();
    return { title: null, body: heading && body !== heading ? `${heading}\n\n${body}` : body };
  }
  return { title, body };
}

export function draftLengthErrors(platform: PlatformId, title: string | null, body: string, tags: string[] = []): string[] {
  const rule = PLATFORM_RULES[platform];
  const warnings: string[] = [];
  body = formatPostBody(platform, draftFields(platform, title, body).body, tags);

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
  return warnings;
}

export function validateDraftAgainstPlatform(
  platform: PlatformId,
  title: string | null,
  body: string,
  tags: string[] = []
): string[] {
  const rule = PLATFORM_RULES[platform];
  const warnings = draftLengthErrors(platform, title, body, tags);
  if (rule.linkWarning && /https?:\/\/\S+/i.test(body)) {
    warnings.push(rule.linkWarning);
  }
  if (requiresBrowserHandoff(platform)) {
    warnings.push(MANUAL_REVIEW_WARNING);
  } else if (rule.draftOnlyByDefault) {
    warnings.push(
      `${rule.displayName} operates in draft-only mode; publishing will push to Draft Box for manual confirmation.`
    );
  }

  return warnings;
}
