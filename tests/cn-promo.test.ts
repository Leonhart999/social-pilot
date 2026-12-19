import { describe, expect, it, vi } from "vitest";
import { LlmClient } from "../src/agent/llm-client.js";
import { PromoEngine } from "../src/agent/promo-engine.js";
import { formatPostBody, getPlatformRule } from "../src/shared/platform-rules.js";
import type { PersonaProfile, PlatformId, PromoSourceInput } from "../src/shared/types.js";

const platforms: PlatformId[] = [
  "weibo", "douyin", "kuaishou", "wechat_channels", "toutiao",
  "baijiahao", "douban", "tieba", "csdn", "juejin",
];
const persona: PersonaProfile = {
  id: "test", name: "Test", bio: "", toneGuidelines: "Plain and factual",
  styleExamples: [], projectFaq: "", bannedWords: ["restricted"], autoReplyCategories: [],
  isDefault: true, createdAt: "", updatedAt: "",
};
const url = "https://example.org/notes?a=1&b=2#part";
const source: PromoSourceInput = {
  title: "潮汐观测记录",
  summary: "连续七天在同一座桥上记录水位。",
  highlights: ["每天测两次", "有两次遇到下雨"],
  rawContent: "按当地时间记录。\n\nTags: #潮汐 #观测",
  url,
  targetPlatforms: platforms,
};

function offline(input: Partial<PromoSourceInput> = {}) {
  return new PromoEngine(new LlmClient({ mockMode: true })).generateCampaignDrafts({ ...source, ...input }, persona);
}

describe("Chinese browser draft adapters", () => {
  it("adapts a single brief to feeds, captions, forum threads, articles and Markdown without adding claims", async () => {
    const result = await offline();
    expect(result.usedFallback).toBe(true);
    expect(result.drafts.map((d) => d.platform)).toEqual(platforms);
    for (const draft of result.drafts) {
      const { platform, title, body, tags } = draft;
      expect(title).toBe(["weibo", "douban", "kuaishou"].includes(platform) ? null : source.title);
      expect(body).toContain(source.summary);
      expect(tags).toEqual(["潮汐", "观测"]);
      expect(body).not.toMatch(/Tags:|#潮汐|Highlights|OpenSource|AI/);
      expect(draft.followUpComment).toBeNull();
      expect(draft.status).toBe("pending_approval");
      if (["weibo", "douban", "csdn", "juejin"].includes(platform)) expect(body).toContain(url);
      else expect(body).not.toContain("https:");
    }
    const body = (platform: PlatformId) => result.drafts.find((d) => d.platform === platform)!.body;
    expect(body("weibo")).toContain(`${source.title}\n${source.summary}`);
    expect(body("douban")).toContain("\n\n每天测两次");
    expect(body("tieba")).toContain("1. 每天测两次\n2. 有两次遇到下雨");
    for (const id of ["toutiao", "baijiahao"] as const) {
      expect(body(id)).toContain("按当地时间记录。");
      expect(body(id)).toContain("每天测两次\n\n有两次遇到下雨");
    }
    for (const id of ["csdn", "juejin"] as const) expect(body(id)).toContain("- 每天测两次\n- 有两次遇到下雨");
    for (const id of ["douyin", "kuaishou", "wechat_channels"] as const) expect(body(id)).not.toContain("当地时间");
  });

  it("preserves the source language, code blocks and empty topic lists", async () => {
    const rawContent = "```sh\nrecord --samples 2\n```";
    const result = await offline({
      title: "Tide log", summary: "Seven days of data.", highlights: [], rawContent, url: undefined,
    });
    for (const draft of result.drafts) {
      expect(draft.body).toContain("Seven days of data.");
      expect(draft.body).not.toMatch(/\p{Script=Han}/u);
      expect(draft.tags).toEqual([]);
      if (["csdn", "juejin"].includes(draft.platform)) expect(draft.body).toContain(rawContent);
    }
  });

  it("budgets whole Creator topics and source links before cutting long copy at grapheme boundaries", async () => {
    const cluster = "\u{1f469}\u200d\u{1f4bb}";
    const result = await offline({
      title: `A${cluster.repeat(40)}`, summary: `B${cluster.repeat(4500)}`,
      rawContent: "#测量# #日志 #测量", highlights: [],
    });
    for (const { platform, title, body, tags } of result.drafts) {
      const rule = getPlatformRule(platform);
      expect(tags).toEqual(["测量", "日志"]);
      const full = formatPostBody(platform, body, tags);
      expect(full.length).toBeLessThanOrEqual(rule.maxBodyLength);
      const closed = ["weibo", "toutiao", "tieba"].includes(platform);
      expect(full.endsWith(closed ? "\n\n#测量# #日志#" : "\n\n#测量 #日志")).toBe(true);
      if (rule.maxTitleLength != null) expect(title!.length).toBeLessThanOrEqual(rule.maxTitleLength);
      if (["douyin", "kuaishou", "wechat_channels"].includes(platform)) expect(body.length).toBeLessThanOrEqual(240);
      if (!rule.linkWarning) expect(body).toContain(url);
      expect(`${title}${body}`.replaceAll(cluster, "")).not.toMatch(/[\ud800-\udfff\u200d]/);
    }
  });

  it("never leaves partial links or repeats source URLs when shortening a body", async () => {
    const embedded = `https://example.org/${"x".repeat(2000)}`;
    const result = await offline({
      targetPlatforms: ["weibo", "douban"],
      summary: `Full data: ${url}\nRead: ${embedded}`, rawContent: "#data",
    });
    for (const draft of result.drafts) {
      expect(draft.body.match(/https?:\/\/\S+/g)).toEqual([url]);
      expect(draft.body).not.toContain("/xxx");
    }
  });

  it("keeps small topics and usable captions even when another topic cannot fit", async () => {
    const { drafts } = await offline({
      targetPlatforms: ["kuaishou", "douyin", "wechat_channels"],
      summary: "Source [notes](https://example.org/notes).",
      rawContent: `#${"a".repeat(1100)} #notes`, highlights: [],
    });
    for (const draft of drafts) {
      expect(draft.tags).toEqual(["notes"]);
      expect(draft.body).toContain("Source notes.");
      expect(draft.body).not.toContain("https:");
    }
  });

  it("falls back on malformed model copy instead of losing the campaign", async () => {
    const llm = new LlmClient({ mockMode: true });
    vi.spyOn(llm, "completeJson").mockResolvedValue({ model: "stub", usedFallback: false, data: {} });
    const result = await new PromoEngine(llm).generateCampaignDrafts({
      ...source, targetPlatforms: ["csdn"],
    }, persona);
    expect(result.usedFallback).toBe(true);
    expect(result.drafts[0]?.body).toContain(source.summary);
  });

  it("applies native prompts and the same constraints to stubbed model output", async () => {
    const llm = new LlmClient({ mockMode: true });
    const stub = vi.spyOn(llm, "completeJson").mockResolvedValue({
      model: "stub", usedFallback: false,
      data: {
        title: "Tide log ".repeat(8), body: `Tides ${"x".repeat(2100)}\n#data`,
        tags: ["#data", "#Tides#", "advertising"], followUpComment: "Read more!",
      },
    });
    const result = await new PromoEngine(llm).generateCampaignDrafts({
      ...source, title: "Tides", summary: "Measurements", rawContent: "Tags: #data",
    }, persona);
    expect(result.usedFallback).toBe(false);
    for (const [i, draft] of result.drafts.entries()) {
      const { system, user } = stub.mock.calls[i]![0];
      const rule = getPlatformRule(draft.platform);
      expect(system).toContain("source language");
      expect(system).toContain(rule.tagFormat);
      expect(JSON.parse(user).tags).toEqual(["data"]);
      if (rule.maxTitleLength == null) expect(draft.title).toBeNull();
      else expect(draft.title!.length).toBeLessThanOrEqual(rule.maxTitleLength);
      expect(draft.tags).toEqual(["data", "Tides"]);
      expect(draft.followUpComment).toBeNull();
      expect(formatPostBody(draft.platform, draft.body, draft.tags).length).toBeLessThanOrEqual(rule.maxBodyLength);
    }
  });

  it("checks appended topics against guardrails without changing existing platform templates", async () => {
    const { drafts } = await offline({ targetPlatforms: ["weibo", "bluesky"], rawContent: "#restricted" });
    expect(drafts[0]?.status).toBe("rejected");
    expect(drafts[1]).toMatchObject({
      title: null, body: `${source.title} — ${source.summary}\n${url}`,
      tags: ["opensource", "devtools"], status: "pending_approval",
    });
  });

  it("parses valid JSON containing triple-backtick code fences without truncating", () => {
    const client = new LlmClient({ mockMode: true }) as unknown as {
      parseJsonFromText: <T>(raw: string) => T;
    };
    const payload = {
      title: "CSDN Demo",
      body: "示例：\n```ts\nconst x = 1;\n```\n结束。",
      tags: ["TypeScript"],
      followUpComment: null,
    };
    const rawJson = JSON.stringify(payload);
    expect(client.parseJsonFromText(rawJson)).toEqual(payload);
    expect(client.parseJsonFromText(`\`\`\`json\n${rawJson}\n\`\`\``)).toEqual(payload);
  });

  it("recovers non-link text or blocks empty drafts when link removal empties body", async () => {
    const recovered = await offline({
      targetPlatforms: ["douyin"],
      title: "https://example.org/a",
      summary: "https://example.org/b",
      highlights: ["保留下来的要点"],
      rawContent: "",
    });
    expect(recovered.drafts[0]?.status).toBe("pending_approval");
    expect(recovered.drafts[0]?.body).toContain("保留下来的要点");
    expect(recovered.drafts[0]?.body).not.toContain("https://");

    const blocked = await offline({
      targetPlatforms: ["douyin"],
      title: "https://example.org/a",
      summary: "https://example.org/b",
      highlights: ["https://example.org/c"],
      rawContent: "https://example.org/d",
    });
    expect(blocked.drafts[0]?.body).toBe("");
    expect(blocked.drafts[0]?.status).toBe("rejected");
    expect(blocked.drafts[0]?.approvalTier).toBe("L2_BLOCKED");
    expect(blocked.drafts[0]?.warnings).toContain(
      "No usable non-link text remained after removing external links."
    );
  });

  it("preserves text after parenthesized URLs and strips URL-only Markdown link labels", async () => {
    const { drafts } = await offline({
      targetPlatforms: ["douyin"],
      title: "说明",
      summary: "详情(https://example.org)请看第二章。[https://example.org](https://example.org)",
      highlights: [],
      rawContent: "",
    });
    const body = drafts[0]!.body;
    expect(body).toContain("请看第二章。");
    expect(body).not.toContain("https://");
  });

  it("deduplicates source URLs by exact URL match rather than substring match", async () => {
    const { drafts } = await offline({
      targetPlatforms: ["weibo"],
      title: "更新",
      summary: "查看海报 https://example.org/poster",
      highlights: [],
      rawContent: "",
      url: "https://example.org/post",
    });
    const body = drafts[0]!.body;
    expect(body).toContain("https://example.org/poster");
    expect(body).toContain("\n\nhttps://example.org/post");
  });

  it("ignores C/C++ preprocessor directives in splitTopics and supports multi-word Pro tags", async () => {
    const code = "#ifdef DEBUG\nlog();\n#endif";
    const cRes = await offline({
      targetPlatforms: ["csdn"],
      title: "C Macro",
      summary: "Macro example",
      highlights: [],
      rawContent: code,
      url: undefined,
    });
    expect(cRes.drafts[0]?.tags).toEqual([]);
    expect(cRes.drafts[0]?.body).toContain("#endif");

    const proRes = await offline({
      targetPlatforms: ["weibo"],
      title: "旅行",
      summary: "街头记录",
      highlights: [],
      rawContent: "正文\n\nTags: #New York #摄影",
      url: undefined,
    });
    expect(proRes.drafts[0]?.tags).toEqual(["NewYork", "摄影"]);
    expect(proRes.drafts[0]?.body).not.toContain("Tags:");
  });

  it("closes open Markdown code fences when truncating long technical articles", async () => {
    const codeUrl = "https://example.org/code";
    const longCode = `前文说明\n\`\`\`ts\n${"const line = 1234567890;\n".repeat(1200)}\`\`\``;
    const { drafts } = await offline({
      targetPlatforms: ["csdn"],
      title: "长代码测试",
      summary: "摘要",
      highlights: [],
      rawContent: `${longCode}\n\nTags: #代码`,
      url: codeUrl,
    });
    const draft = drafts[0]!;
    const fenceCount = (draft.body.match(/^`{3}/gm) ?? []).length;
    expect(fenceCount % 2).toBe(0);
    expect(draft.body.endsWith(`\n\n${codeUrl}`)).toBe(true);
    const full = formatPostBody("csdn", draft.body, draft.tags);
    expect(full.length).toBeLessThanOrEqual(getPlatformRule("csdn").maxBodyLength);
  });

  it("matches ASCII suggested tags on word boundaries and skips topics already in body", async () => {
    const llm = new LlmClient({ mockMode: true });
    vi.spyOn(llm, "completeJson").mockResolvedValue({
      model: "stub",
      usedFallback: false,
      data: {
        title: "维修记录",
        body: "今天记录了 #潮汐# 变化，device repaired successfully.",
        tags: ["hair", "repaired", "潮汐", "观测"],
        followUpComment: null,
      },
    });
    const result = await new PromoEngine(llm).generateCampaignDrafts(
      {
        ...source,
        title: "维修记录",
        summary: "潮汐观测设备 repaired",
        highlights: [],
        rawContent: "",
        targetPlatforms: ["weibo"],
      },
      persona
    );
    expect(result.drafts[0]?.tags).toEqual(["repaired", "观测"]);
  });
});
