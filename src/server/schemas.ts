import { z } from "zod";
import { ALL_PLATFORMS, requiresBrowserHandoff } from "../shared/platform-rules.js";
import type { PlatformId } from "../shared/types.js";

export const PlatformEnum = z.enum(ALL_PLATFORMS as [PlatformId, ...PlatformId[]]);

export const PromoRequestSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  url: z.string().url().optional().or(z.literal("")),
  rawContent: z.string().optional(),
  highlights: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  targetPlatforms: z.array(PlatformEnum).min(1),
  accountByPlatform: z.record(PlatformEnum, z.string().min(1)).optional(),
  personaId: z.string().optional(),
});

export const CommentCategoryEnum = z.enum([
  "praise",
  "question",
  "bug_report",
  "feature_request",
  "troll",
  "spam",
  "injection_suspect",
  "other",
]);

export const CommentStatusEnum = z.enum([
  "new",
  "triaged",
  "reply_pending_approval",
  "reply_handoff",
  "replied",
  "ignored",
  "blocked",
]);

export const AccountUpsertSchema = z.object({
  id: z.string().optional(),
  platform: PlatformEnum,
  handle: z.string().min(1),
  displayName: z.string().min(1),
  channel: z.enum(["official_api", "browser_bridge"]).optional(),
  configJson: z.record(z.unknown()).optional(),
}).refine((input) => input.channel !== "official_api" || !requiresBrowserHandoff(input.platform), {
  message: "This platform requires the browser bridge or embedded desktop browser.",
  path: ["channel"],
});

export const PersonaCreateSchema = z.object({
  name: z.string().min(1),
  bio: z.string().default(""),
  toneGuidelines: z.string().default(""),
  styleExamples: z.array(z.string()).default([]),
  projectFaq: z.string().default(""),
  bannedWords: z.array(z.string()).default([]),
  autoReplyCategories: z.array(CommentCategoryEnum).default(["praise"]),
  isDefault: z.boolean().default(false),
});

export const PersonaUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  bio: z.string().optional(),
  toneGuidelines: z.string().optional(),
  styleExamples: z.array(z.string()).optional(),
  projectFaq: z.string().optional(),
  bannedWords: z.array(z.string()).optional(),
  autoReplyCategories: z.array(CommentCategoryEnum).optional(),
  isDefault: z.boolean().optional(),
});

export const DraftCreateSchema = z.object({
  platform: PlatformEnum,
  accountId: z.string().min(1).optional(),
  title: z.string().nullable().optional(),
  body: z.string().min(1),
  tags: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  followUpComment: z.string().nullable().optional(),
});

export const DraftUpdateSchema = z.object({
  title: z.string().nullable().optional(),
  body: z.string().min(1).optional(),
  tags: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  followUpComment: z.string().nullable().optional(),
  accountId: z.string().nullable().optional(),
});

export const InboxIngestSchema = z.object({
  accountId: z.string().min(1),
  platform: PlatformEnum,
  externalCommentId: z.string().min(1),
  externalPostId: z.string().min(1),
  externalPostTitle: z.string().nullable().optional(),
  authorHandle: z.string().min(1),
  authorName: z.string().min(1),
  body: z.string().min(1),
  receivedAt: z.string().optional(),
});

export const InboxUpdateSchema = z.object({
  status: CommentStatusEnum.optional(),
  manualReply: z.string().optional(),
});

export const InboxTriageSchema = z.object({
  autoExecuteL0: z.boolean().optional(),
});

export const ApprovalApproveSchema = z.object({
  decisionNote: z.string().optional(),
  overrideReplyText: z.string().optional(),
});

export const ApprovalRejectSchema = z.object({
  decisionNote: z.string().optional(),
});

export const ApprovalBatchSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  decision: z.enum(["approve", "reject"]),
  decisionNote: z.string().optional(),
});

export const DesktopOpenSchema = z.object({
  url: z.string().url().optional(),
  accountKey: z.string().optional(),
});

export const DesktopAccountKeySchema = z.object({
  accountKey: z.string().optional(),
});

export const DesktopNavigateSchema = z.object({
  url: z.string().url(),
  accountKey: z.string().optional(),
});

export const DesktopZoomSchema = z.object({
  factor: z.union([z.literal("auto"), z.number().min(0.25).max(3)]),
  accountKey: z.string().optional(),
});

export const DesktopReadPageSchema = z.object({
  selector: z.string().optional(),
  maxTextLength: z.number().int().min(200).max(100000).optional(),
  includeImages: z.boolean().optional(),
  includeLinks: z.boolean().optional(),
  includeInteractive: z.boolean().optional(),
  includeHtml: z.boolean().optional(),
  accountKey: z.string().optional(),
});

export const DesktopScreenshotSchema = z.object({
  format: z.enum(["png", "jpeg"]).optional(),
  quality: z.number().int().min(10).max(100).optional(),
  savePath: z.string().optional(),
  includeBase64: z.boolean().optional(),
  accountKey: z.string().optional(),
});

export const DesktopInteractSchema = z.object({
  type: z.enum(["click", "type", "scroll", "wait", "press"]),
  selector: z.string().optional(),
  text: z.string().optional(),
  index: z.number().int().min(0).optional(),
  clear: z.boolean().optional(),
  pressEnter: z.boolean().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  deltaY: z.number().optional(),
  to: z.enum(["top", "bottom"]).optional(),
  timeoutMs: z.number().int().min(100).max(30000).optional(),
  key: z.string().optional(),
  accountKey: z.string().optional(),
});

export const DesktopEvaluateSchema = z.object({
  script: z.string().min(1),
  accountKey: z.string().optional(),
});

export const DesktopReplyCommentSchema = z.object({
  externalPostId: z.string().optional(),
  externalCommentId: z.string().optional(),
  authorName: z.string().optional(),
  replyText: z.string().min(1),
  accountKey: z.string().optional(),
});

export const DesktopFillSchema = z.object({
  draftId: z.string().min(1).optional(),
  title: z.string().nullable().optional(),
  body: z.string().optional(),
  tags: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  coverPath: z.string().nullable().optional(),
  cover43Path: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  copyright: z.enum(["original", "repost"]).optional(),
  sourceUrl: z.string().nullable().optional(),
  autoSubmit: z.boolean().optional(),
  openIfNeeded: z.boolean().optional(),
  accountKey: z.string().optional(),
});
