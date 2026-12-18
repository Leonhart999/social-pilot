import crypto from "node:crypto";
import { evaluatePostGuardrails } from "../shared/guardrails.js";
import { getPlatformRule } from "../shared/platform-rules.js";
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

function buildHeuristicCopy(input: PromoSourceInput, platform: PlatformId): GeneratedPlatformCopy {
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
      const system = [
        `You are a social media content adapter writing as persona "${persona.name}".`,
        `Bio: ${persona.bio}`,
        `Tone guidelines: ${persona.toneGuidelines}`,
        `Target platform: ${rule.displayName} (${platform}).`,
        `Hard limits: maxTitleLength=${rule.maxTitleLength ?? "none"}, maxBodyLength=${rule.maxBodyLength}.`,
        rule.linkWarning ? `Important platform rule: ${rule.linkWarning}` : "",
        `Return strict JSON only: {"title": string|null, "body": string, "tags": string[], "followUpComment": string|null}.`,
      ]
        .filter(Boolean)
        .join("\n");

      const user = JSON.stringify({
        title: input.title,
        summary: input.summary,
        url: input.url ?? null,
        highlights: input.highlights ?? [],
        rawContentExcerpt: input.rawContent ? input.rawContent.slice(0, 4000) : null,
        styleExamples: persona.styleExamples.slice(0, 3),
      });

      const res = await this.llm.completeJson<GeneratedPlatformCopy>({
        tier: "primary",
        system,
        user,
        fallback: () => buildHeuristicCopy(input, platform),
      });
      lastModel = res.model;
      anyFallback = anyFallback || res.usedFallback;

      const copy = res.data;
      const safeTitle =
        rule.maxTitleLength !== null && copy.title
          ? truncateText(copy.title, rule.maxTitleLength)
          : copy.title;
      const safeBody = truncateText(copy.body, rule.maxBodyLength);

      const guard = evaluatePostGuardrails({
        platform,
        title: safeTitle,
        body: safeBody,
        customBannedWords: persona.bannedWords,
      });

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
        status: guard.tier === "L2_BLOCKED" ? "rejected" : "pending_approval",
        approvalTier: guard.tier,
        warnings: [...guard.warnings, ...guard.injectionReasons],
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
