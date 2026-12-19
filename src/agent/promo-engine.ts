import crypto from "node:crypto";
import { evaluatePostGuardrails } from "../shared/guardrails.js";
import { formatPostBody, getPlatformRule } from "../shared/platform-rules.js";
import type {
  PersonaProfile,
  PlatformId,
  PostDraft,
  PromoSourceInput,
} from "../shared/types.js";
import type { LlmClient } from "./llm-client.js";

interface GeneratedPlatformCopy {
  title: string | null;
  body: string;
  tags: string[];
  followUpComment: string | null;
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

const CN_GUIDANCE = {
  weibo: "Write a compact Weibo feed update. Lead with the news, then one or two concrete details.",
  douyin: "Write a short video title and a brief caption describing one specific moment or result.",
  kuaishou: "Write one conversational short video caption. Put the subject in the first line.",
  wechat_channels: "Use a short, descriptive video title and one or two sentences of context for the clip.",
  toutiao: "Write a plain-text article with a factual headline, a news lead and short supporting paragraphs.",
  baijiahao: "Write a plain-text explanatory article. State the subject clearly, then give context and details.",
  douban: "Write a low-key Douban broadcast in short paragraphs. Only include personal opinions in the source.",
  tieba: "Write a specific forum topic title and an opening post with context and numbered details. Do not assume a forum name.",
  csdn: "Write a technical Markdown article. Preserve code fences, commands, versions and constraints exactly.",
  juejin: "Write a developer note in Markdown. Lead with the problem or result, then show the supplied approach and code.",
} satisfies Partial<Record<PlatformId, string>>;

type CnPlatform = keyof typeof CN_GUIDANCE;

function isCnPlatform(platform: PlatformId): platform is CnPlatform {
  return Object.hasOwn(CN_GUIDANCE, platform);
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const bareWebLinks = /https?:\/\/(?:[^\s<>()，。！？；、（）【】\[\]]|\([^\s<>()]*\))+/gi;
const webLinks =
  /\[([^\[\]\n]*)\]\((https?:\/\/(?:[^\s<>()]|\([^\s<>()]*\))+)\)|https?:\/\/(?:[^\s<>()，。！？；、（）【】\[\]]|\([^\s<>()]*\))+/gi;
const stripLinks = (text: string) =>
  text
    .replace(webLinks, (_match, label: string | undefined) =>
      typeof label === "string" ? label.replace(bareWebLinks, "") : ""
    )
    .trim();
const captionLimits: Partial<Record<CnPlatform, number>> = { douyin: 200, kuaishou: 140, wechat_channels: 240 };
const EMPTY_AFTER_LINK_REMOVAL_WARNING = "No usable non-link text remained after removing external links.";
const PREPROCESSOR_DIRECTIVES = new Set([
  "include",
  "define",
  "undef",
  "if",
  "ifdef",
  "ifndef",
  "else",
  "elif",
  "endif",
  "pragma",
  "error",
  "warning",
  "line",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractUrls(text: string): string[] {
  const urls: string[] = [];
  for (const match of text.matchAll(webLinks)) {
    if (match[2]) {
      urls.push(match[2]);
      for (const inner of match[1]!.matchAll(bareWebLinks)) {
        urls.push(inner[0]);
      }
    } else {
      urls.push(match[0]);
    }
  }
  return urls;
}

function findOpenFence(text: string): string | null {
  let open: { char: "`" | "~"; length: number } | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (!open) {
      const m = /^[ ]{0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (m) {
        const marker = m[1]!;
        const info = m[2]!;
        if (marker[0] === "`" && info.includes("`")) continue;
        open = { char: marker[0] as "`" | "~", length: marker.length };
      }
    } else {
      const closeRe = open.char === "`" ? /^[ ]{0,3}(`{3,})[ \t]*$/ : /^[ ]{0,3}(~{3,})[ \t]*$/;
      const cm = closeRe.exec(line);
      if (cm && cm[1]!.length >= open.length) {
        open = null;
      }
    }
  }
  return open ? open.char.repeat(open.length) : null;
}

function cutPrefix(text: string, maxLen: number): string {
  if (maxLen <= 0) return "";
  if (maxLen >= text.length) return text.trimEnd();
  let end = graphemes.segment(text).containing(maxLen)!.index;
  for (const link of text.matchAll(webLinks)) {
    if (link.index >= end) break;
    if (link.index + link[0].length > end) end = link.index;
  }
  return text.slice(0, end).trimEnd();
}

// The editors count UTF-16 units, but a cut must not split a grapheme, URL, or Markdown code fence.
function fitText(text: string, limit: number): string {
  if (text.length <= limit) return text;
  if (limit <= 0) return "";
  const prefix = cutPrefix(text, limit - 1);
  const openFence = findOpenFence(prefix);
  if (openFence) {
    const closing = `\n${openFence}`;
    const shorterBudget = limit - 1 - closing.length;
    if (shorterBudget > 0) {
      const shorter = cutPrefix(text, shorterBudget);
      const shorterFence = findOpenFence(shorter);
      if (shorterFence) {
        const finalClosing = `\n${shorterFence}`;
        if (shorter.length + 1 + finalClosing.length <= limit) {
          return `${shorter}…${finalClosing}`;
        }
      } else {
        return `${shorter}…`;
      }
    }
  }
  return `${prefix}…`;
}

// The Creator and Pro composers send their topic lists as "#a #b" and "Tags: #a #b".
function splitTopics(text: string) {
  const trimmed = text.trimEnd();
  const prefixed = /(?:^|\n)Tags:[ \t]*(#[^\n]+)$/i.exec(trimmed);
  if (prefixed) {
    const tags = prefixed[1]!
      .split(/(?:^|[ \t]+)#/)
      .map((tag) => tag.trim().replace(/#+$/, "").trim())
      .filter(Boolean);
    return {
      text: text.slice(0, prefixed.index).trimEnd(),
      tags,
    };
  }
  const match = /(?:^|\n)(#[^#\s]+#?(?:[ \t]+#[^#\s]+#?)*)$/.exec(trimmed);
  if (!match) return { text, tags: [] };
  const tags = match[1]!.split(/[ \t]+/).map((tag) => tag.replace(/^#+|#+$/g, ""));
  if (tags.length > 0 && tags.every((tag) => PREPROCESSOR_DIRECTIVES.has(tag.toLowerCase()))) {
    return { text, tags: [] };
  }
  return {
    text: text.slice(0, match.index).trimEnd(),
    tags,
  };
}

function sourceContainsTag(content: string, tag: string): boolean {
  if (!tag) return false;
  if (/^[\x00-\x7F]+$/.test(tag)) {
    const escaped = escapeRegExp(tag);
    const prefix = /^[A-Za-z0-9_]/.test(tag) ? "(?<![A-Za-z0-9_])" : "";
    const suffix = /[A-Za-z0-9_]$/.test(tag) ? "(?![A-Za-z0-9_])" : "";
    return new RegExp(`${prefix}${escaped}${suffix}`).test(content);
  }
  return content.includes(tag);
}

function bodyHasTopic(body: string, tag: string): boolean {
  if (!tag) return false;
  const plain = stripLinks(body);
  const escaped = escapeRegExp(tag);
  return new RegExp(`(?<!#)#${escaped}(?:#|(?![\\p{L}\\p{N}_#]))`, "u").test(plain);
}

function prepareCnSource(input: PromoSourceInput, platform: CnPlatform) {
  const raw = splitTopics(input.rawContent ?? "");
  const summary = splitTopics(input.summary);
  const rule = getPlatformRule(platform);
  const captionLimit = captionLimits[platform];
  const tags = [...new Set([...raw.tags, ...summary.tags])];
  return {
    platform,
    input: { ...input, summary: summary.text || input.title, rawContent: raw.text },
    tags,
    guidance: [
      CN_GUIDANCE[platform],
      "Keep the source language and facts. Style examples are not facts. Never invent claims, sales copy, calls to action or hashtags.",
      rule.maxTitleLength === null ? "Return title=null and put the subject in the body." : "Return a single-line title without URLs.",
      captionLimit ? `Keep the caption under ${captionLimit} characters. Do not invent footage.` : "",
      rule.linkWarning ? "Do not include external URLs." : "Keep only complete source URLs, without changing them.",
      `Return bare tags only from the source, or []. Do not repeat them in the body. The editor appends ${rule.tagFormat} topics and counts them toward the body limit.`,
      "Return followUpComment=null. This is a draft for manual review.",
    ].filter(Boolean).join("\n"),
  };
}

function buildCnCopy(input: PromoSourceInput, platform: CnPlatform): GeneratedPlatformCopy {
  const title = input.title.trim();
  const summary = input.summary.trim();
  const lead = summary.startsWith(title) ? summary : `${title}\n${summary}`;
  const points = [...new Set(input.highlights?.map((h) => h.trim()))].filter((h) => h && h !== summary);
  const details = input.rawContent?.trim();
  const list = points.map((h) => `- ${h}`).join("\n");
  const paragraphs = (...parts: (string | undefined)[]) => [...new Set(parts.filter(Boolean))].join("\n\n");
  let body: string;
  switch (platform) {
    case "weibo":
      body = [lead, ...points.slice(0, 2)].join("\n");
      break;
    case "douban":
      body = paragraphs(lead, points[0]);
      break;
    case "douyin":
      body = [points[0], summary].filter(Boolean).join("\n");
      break;
    case "wechat_channels":
      body = paragraphs(summary, points[0]);
      break;
    case "kuaishou":
      body = lead;
      break;
    case "tieba":
      body = paragraphs(summary, points.map((h, i) => `${i + 1}. ${h}`).join("\n"), details);
      break;
    case "toutiao":
      body = paragraphs(summary, points.join("\n\n"), details);
      break;
    case "baijiahao":
      body = paragraphs(summary, details, points.join("\n\n"));
      break;
    case "csdn":
      body = paragraphs(summary, list, details);
      break;
    case "juejin":
      body = paragraphs(`> ${summary.replaceAll("\n", "\n> ")}`, details, list);
      break;
  }
  return { title, body, tags: [], followUpComment: null };
}

function finishCnCopy(source: ReturnType<typeof prepareCnSource>, copy: GeneratedPlatformCopy): GeneratedPlatformCopy {
  const { platform, input } = source;
  const rule = getPlatformRule(platform);
  const content = [input.title, input.summary, ...(input.highlights ?? []), input.rawContent].join("\n");
  const cleanHighlights = (input.highlights ?? []).map((h) => stripLinks(h)).filter(Boolean);
  const cleanRaw = stripLinks(input.rawContent ?? "");
  const heading = stripLinks(typeof copy.title === "string" ? copy.title : "")
    || stripLinks(input.title)
    || stripLinks(input.summary)
    || cleanHighlights[0]
    || cleanRaw.split(/\r?\n/).find((line) => line.trim().length > 0)?.trim()
    || "";
  const title =
    rule.maxTitleLength === null
      ? null
      : heading
        ? fitText(heading.replace(/\s+/g, " "), rule.maxTitleLength)
        : null;
  const generated = splitTopics(copy.body);

  const url = !rule.linkWarning && input.url && /^https?:\/\/\S+$/i.test(input.url) ? input.url : "";
  const links = new Set(extractUrls(content));
  const cleanedBody = generated.text
    .replace(webLinks, (match, label: string | undefined, href: string | undefined) => {
      const link = href ?? match;
      if (!rule.linkWarning && (link === url || links.has(link))) return match;
      if (typeof label === "string") {
        return label.replace(bareWebLinks, (inner) =>
          !rule.linkWarning && (inner === url || links.has(inner)) ? inner : ""
        );
      }
      return "";
    })
    .trim();
  const body =
    cleanedBody
    || stripLinks(input.summary)
    || cleanHighlights.join("\n")
    || cleanRaw
    || heading;

  // Prioritize explicit topics over suggestions; never let a topic list crowd out the post.
  const topics = new Set<string>();
  let remaining = rule.maxBodyLength / 2;
  const addTopic = (rawTag: string) => {
    const tag = rawTag.trim().replace(/^#+|#+$/g, "").replace(/[ \t]+/g, "");
    if (!tag || /[#\s]|:\/\//.test(tag) || topics.has(tag) || bodyHasTopic(body, tag)) return;
    // Only the first topic needs a paragraph break. Others need one space.
    const cost = formatPostBody(platform, "", [tag]).length - (topics.size ? 1 : 0);
    if (cost > remaining) return;
    remaining -= cost;
    topics.add(tag);
  };
  source.tags.forEach(addTopic);
  const suggestions = Array.isArray(copy.tags) ? copy.tags : [];
  for (const item of [...suggestions, ...generated.tags]) {
    if (typeof item !== "string") continue;
    const rawTag = item.trim().replace(/^#+|#+$/g, "");
    if (sourceContainsTag(content, rawTag)) addTopic(rawTag);
  }
  const tags = [...topics];
  const available = rule.maxBodyLength - formatPostBody(platform, "", tags).length;
  const limit = Math.min(captionLimits[platform] ?? available, available);
  let fitted = fitText(body, limit);
  if (url && url.length + 2 < limit && !extractUrls(fitted).includes(url)) {
    fitted = `${fitText(body, limit - url.length - 2)}\n\n${url}`;
  }
  return { title, body: fitted, tags, followUpComment: null };
}

function buildHeuristicCopy(input: PromoSourceInput, platform: PlatformId): GeneratedPlatformCopy {
  if (isCnPlatform(platform)) return buildCnCopy(input, platform);
  const highlights = (input.highlights ?? []).filter((h) => h.trim().length > 0);
  const bulletList = highlights.length
    ? highlights.map((h) => `- ${h}`).join("\n")
    : `- ${input.summary}`;

  switch (platform) {
    case "x": {
      // Keep main X post link-free to avoid Pay-per-use $0.20 URL surcharge and reach throttling; put link in follow-up reply.
      const headline = `${input.title}: ${input.summary}`;
      const extra = highlights[0] ? `\n\nKey highlight: ${highlights[0]}` : "";
      const body = truncateText(`${headline}${extra}`, 275);
      return {
        title: null,
        body,
        tags: ["buildinpublic", "opensource"],
        followUpComment: input.url ? `Full repo & docs here: ${input.url}` : null,
      };
    }
    case "bluesky": {
      const linkLine = input.url ? `\n${input.url}` : "";
      const body = truncateText(`${input.title} — ${input.summary}${linkLine}`, 295);
      return {
        title: null,
        body,
        tags: ["opensource", "devtools"],
        followUpComment: null,
      };
    }
    case "xiaohongshu": {
      const title = truncateText(input.title, 20);
      const body = truncateText(
        `${input.summary}\n\nHighlights:\n${bulletList}\n\nShare your thoughts in the comments if you want the workflow breakdown!`,
        950
      );
      return {
        title,
        body,
        tags: ["AI", "IndieDev", "OpenSource", "Productivity"],
        followUpComment: null,
      };
    }
    case "zhihu": {
      const title = truncateText(`${input.title}: Architecture and Implementation Notes`, 100);
      const body = [
        `## Overview`,
        input.summary,
        "",
        `## Key Highlights`,
        bulletList,
        input.rawContent ? `\n## Technical Details\n${input.rawContent.slice(0, 4000)}` : "",
        input.url ? `\nProject link: ${input.url}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      return {
        title,
        body: truncateText(body, 19500),
        tags: ["SoftwareEngineering", "AI"],
        followUpComment: null,
      };
    }
    case "bilibili": {
      const title = truncateText(`${input.title} | Demo & Architecture Walkthrough`, 80);
      const body = truncateText(`${input.summary}\n\nHighlights:\n${bulletList}`, 1900);
      return {
        title,
        body,
        tags: ["Tech", "AI", "Programming"],
        followUpComment: input.url ? `Pinned link — source code & docs: ${input.url}` : null,
      };
    }
    case "wechat_mp": {
      const title = truncateText(input.title, 64);
      const body = [
        input.summary,
        "",
        "Key Highlights:",
        bulletList,
        input.rawContent ? `\nDetails:\n${input.rawContent.slice(0, 6000)}` : "",
        input.url ? `\nReference: ${input.url}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      return {
        title,
        body: truncateText(body, 19500),
        tags: [],
        followUpComment: null,
      };
    }
  }
}

export class PromoEngine {
  constructor(private readonly llm: LlmClient) {}

  async generateCampaignDrafts(
    input: PromoSourceInput,
    persona: PersonaProfile,
    accountByPlatform: Partial<Record<PlatformId, string>> = {}
  ): Promise<{ campaignId: string; drafts: PostDraft[]; model: string; usedFallback: boolean }> {
    const campaignId = `camp-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const drafts: PostDraft[] = [];
    let lastModel = "mock";
    let anyFallback = false;

    for (const platform of input.targetPlatforms) {
      const rule = getPlatformRule(platform);
      const cn = isCnPlatform(platform) ? prepareCnSource(input, platform) : null;
      const source = cn?.input ?? input;
      const system = [
        `You are a social media content adapter writing as persona "${persona.name}".`,
        `Bio: ${persona.bio}`,
        `Tone guidelines: ${persona.toneGuidelines}`,
        `Target platform: ${rule.displayName} (${platform}).`,
        `Hard limits: maxTitleLength=${rule.maxTitleLength ?? "none"}, maxBodyLength=${rule.maxBodyLength}.`,
        rule.linkWarning ? `Important platform rule: ${rule.linkWarning}` : "",
        cn?.guidance,
        `Return strict JSON only: {"title": string|null, "body": string, "tags": string[], "followUpComment": string|null}.`,
      ]
        .filter(Boolean)
        .join("\n");

      const user = JSON.stringify({
        title: input.title,
        summary: source.summary,
        url: input.url ?? null,
        highlights: input.highlights ?? [],
        tags: cn?.tags,
        rawContentExcerpt: source.rawContent
          ? cn ? fitText(source.rawContent, 4000) : source.rawContent.slice(0, 4000)
          : null,
        styleExamples: persona.styleExamples.slice(0, 3),
      });

      const res = await this.llm.completeJson<GeneratedPlatformCopy>({
        tier: "primary",
        system,
        user,
        fallback: () => buildHeuristicCopy(source, platform),
      });
      lastModel = res.model;
      anyFallback = anyFallback || res.usedFallback;
      let copy = res.data;
      if (cn) {
        if (typeof copy?.body !== "string" || !copy.body.trim()) {
          copy = buildCnCopy(source, cn.platform);
          anyFallback = true;
        }
        copy = finishCnCopy(cn, copy);
      }
      const safeTitle =
        rule.maxTitleLength !== null && copy.title
          ? truncateText(copy.title, rule.maxTitleLength)
          : copy.title;
      const safeBody = truncateText(copy.body, rule.maxBodyLength);

      const guard = evaluatePostGuardrails({
        platform,
        title: safeTitle,
        body: safeBody,
        tags: cn ? copy.tags : undefined,
        customBannedWords: persona.bannedWords,
      });

      const emptyAfterLinkRemoval = !!cn && !safeBody.trim();
      const warnings = [...guard.warnings, ...guard.injectionReasons];
      if (emptyAfterLinkRemoval) {
        warnings.push(EMPTY_AFTER_LINK_REMOVAL_WARNING);
      }
      const approvalTier = emptyAfterLinkRemoval ? "L2_BLOCKED" : guard.tier;

      drafts.push({
        id: `draft-${crypto.randomUUID().slice(0, 8)}`,
        campaignId,
        accountId: accountByPlatform[platform] ?? null,
        platform,
        title: safeTitle,
        body: safeBody,
        tags: Array.isArray(copy.tags) ? copy.tags : [],
        mediaPaths: input.mediaPaths ?? [],
        followUpComment: copy.followUpComment ?? null,
        status: approvalTier === "L2_BLOCKED" ? "rejected" : "pending_approval",
        approvalTier,
        warnings,
        externalPostId: null,
        externalUrl: null,
        scheduledAt: null,
        publishedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    }

    return {
      campaignId,
      drafts,
      model: lastModel,
      usedFallback: anyFallback,
    };
  }
}
