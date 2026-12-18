import React, { useEffect, useMemo, useState } from "react";
import type { PersonaProfile, PlatformId, PostDraft } from "../api";
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "../platforms";
import { PlatformPreview } from "./PlatformPreview";

export interface PromoStudioViewProps {
  lang: "zh" | "en";
  uiMode?: "creator" | "pro";
  personas: PersonaProfile[];
  drafts: PostDraft[];
  busyKey: string | null;
  initialPlatform?: PlatformId | null;
  onGeneratePromo: (payload: {
    title: string;
    summary: string;
    url?: string;
    highlights?: string[];
    rawContent?: string;
    mediaPaths?: string[];
    personaId?: string;
    targetPlatforms: PlatformId[];
  }) => Promise<void>;
  onEditDraft: (draft: PostDraft) => void;
  onDeleteDraft: (draftId: string) => Promise<void>;
  onResubmitDraft: (draftId: string) => Promise<void>;
  onCopyText: (text: string) => void;
}

const PLATFORM_LABELS: Record<"zh" | "en", Record<PlatformId, string>> = {
  zh: {
    x: "X",
    bluesky: "Bluesky",
    xiaohongshu: "小红书",
    zhihu: "知乎",
    bilibili: "B站",
    wechat_mp: "微信公众号",
  },
  en: {
    x: "X",
    bluesky: "Bluesky",
    xiaohongshu: "Xiaohongshu",
    zhihu: "Zhihu",
    bilibili: "Bilibili",
    wechat_mp: "WeChat MP",
  },
};

const PRESET_TAGS: Record<"zh" | "en", string[]> = {
  zh: ["日常Vlog", "干货教程", "数码测评", "好物分享", "开箱", "效率工具", "创作日常", "生活记录"],
  en: [
    "DailyVlog",
    "Tutorial",
    "TechReview",
    "GearShare",
    "Unboxing",
    "Productivity",
    "CreatorLife",
    "Lifestyle",
  ],
};

const VIDEO_EXAMPLE: Record<
  "zh" | "en",
  { title: string; summary: string; url: string; highlights: string; tags: string[] }
> = {
  zh: {
    title: "周末爆改我的剪辑桌面！2000元打造高颜值创作角",
    summary:
      "花了两天把杂乱的书桌重新整理了一遍，理线、补光灯和副屏支架全安排上，剪片效率直接翻倍，好物清单和避坑经验都在视频里。",
    url: "https://www.bilibili.com/video/BV1xx411c7mD",
    highlights:
      "预算控制在 2000 元以内，性价比拉满\n隐藏式理线方案，桌面彻底告别杂乱\n附完整好物清单与布光思路",
    tags: ["日常Vlog", "好物分享", "创作日常"],
  },
  en: {
    title: "Weekend Desk Makeover! Building a Creator Corner Under $300",
    summary:
      "Spent two days turning my cluttered editing desk into a clean filming space with hidden cable trays, soft key lighting, and a dual-monitor arm.",
    url: "https://youtube.com/watch?v=example",
    highlights:
      "Full setup kept under $300\nHidden under-desk cable management\nLighting layout and full gear list included",
    tags: ["DailyVlog", "GearShare", "CreatorLife"],
  },
};

const COPY = {
  zh: {
    // Creator mode copy
    title: "一键发多平台",
    subtitle: "写一次视频或图文介绍，自动按各平台习惯改写标题、正文和标签，生成后先给你预览确认再发。",
    briefCardTitle: "填写本期内容",
    tryExampleBtn: "填入视频示例",
    labelTitle: "视频 / 内容标题",
    placeholderTitle: "例如：周末爆改我的剪辑桌面！2000元打造高颜值创作角",
    labelSummary: "一句话介绍这期内容",
    placeholderSummary: "说说这期视频拍了什么、观众看完能收获什么...",
    labelUrl: "视频链接（选填）",
    placeholderUrl: "https://www.bilibili.com/video/...",
    urlHelper: "发到 X 时会自动放进首条评论，避免被平台限流",
    labelHighlights: "核心看点（每行一条，选填）",
    placeholderHighlights: "预算控制在 2000 元以内\n隐藏式理线方案，桌面不再杂乱\n附完整好物清单与布光思路",
    labelPersona: "选择说话风格",
    defaultPersonaTag: "默认",
    noPersona: "使用默认风格",
    labelTags: "常用话题标签",
    customTagPlaceholder: "输入自定义标签后按回车",
    addTag: "添加",
    labelMedia: "配图 / 媒体路径（可选）",
    mediaPlaceholder: "输入本地图片路径或 URL，按回车添加",
    addMedia: "添加路径",
    labelPlatforms: "要发到哪些平台？",
    selectAll: "全选",
    clear: "清空",
    selectedCount: (n: number) => `已选 ${n} 个平台`,
    generateBtn: "帮我生成各平台文案",
    generatingBtn: "正在生成各平台文案...",
    previewTitle: "效果预览",
    previewModeBrief: "实时预览",
    previewModeDraft: "最新草稿",
    previewEmptyHint: "请在左侧选择至少一个想发的平台，这里会实时展示预览效果。",
    draftsTitle: "已生成的草稿",
    allPlatforms: "全部",
    emptyDrafts: "还没有草稿，填完左侧内容点「帮我生成各平台文案」试试吧。",
    charsUnit: (n: number) => `${n} 字`,
    followUpLabel: "首条评论补充：",
    btnEdit: "修改",
    btnCopy: "复制文案",
    btnCopied: "已复制",
    btnResubmit: "重新提交",
    btnDelete: "删除",
    openLink: "查看已发内容",
    statusMap: {
      draft: "草稿",
      pending_approval: "待你确认",
      published: "已发布",
      draft_pushed: "已存草稿箱",
      failed: "发送失败",
      rejected: "已取消",
    } as Record<string, string>,

    // Pro mode overrides
    proTitle: "宣传工坊",
    proSubtitle: "一次填写项目简介，按平台规范实时预览并批量生成多平台宣传草稿。",
    proBriefCardTitle: "宣传需求单",
    proGenerateBtn: "生成多平台草稿",
    proGeneratingBtn: "正在生成...",
    proBtnResubmit: "重提审批",
    proStatusMap: {
      draft: "草稿",
      pending_approval: "待审批",
      published: "已发布",
      draft_pushed: "已推草稿箱",
      failed: "失败",
      rejected: "已驳回",
    } as Record<string, string>,
  },
  en: {
    // Creator mode copy
    title: "Create & Publish Everywhere",
    subtitle:
      "Describe your video or post once. We automatically adapt titles, body copy, and tags for each platform so you can preview before posting.",
    briefCardTitle: "What Are You Sharing?",
    tryExampleBtn: "Try Video Example",
    labelTitle: "Video / Post Title",
    placeholderTitle: "e.g., Weekend Desk Makeover! Building a Creator Corner Under $300",
    labelSummary: "Quick Summary",
    placeholderSummary: "Describe what you filmed and what viewers will learn or enjoy...",
    labelUrl: "Video Link (optional)",
    placeholderUrl: "https://youtube.com/watch?v=...",
    urlHelper: "On X, links are placed in the first reply automatically to protect reach.",
    labelHighlights: "Key Highlights (one per line, optional)",
    placeholderHighlights: "Full setup under $300\nClean under-desk cable management\nFull gear list included",
    labelPersona: "Voice & Style",
    defaultPersonaTag: "Default",
    noPersona: "Default style",
    labelTags: "Popular Hashtags",
    customTagPlaceholder: "Add a custom tag and press Enter",
    addTag: "Add",
    labelMedia: "Media Paths (optional)",
    mediaPlaceholder: "Paste local image path or URL, press Enter",
    addMedia: "Add Path",
    labelPlatforms: "Which platforms to publish to?",
    selectAll: "Select All",
    clear: "Clear",
    selectedCount: (n: number) => `${n} selected`,
    generateBtn: "Generate Posts for Selected Platforms",
    generatingBtn: "Generating posts...",
    previewTitle: "Live Preview",
    previewModeBrief: "Live Preview",
    previewModeDraft: "Latest Draft",
    previewEmptyHint: "Select at least one platform on the left to see how your post will look.",
    draftsTitle: "Generated Drafts",
    allPlatforms: "All",
    emptyDrafts: "No drafts yet. Fill in your video details on the left and click Generate.",
    charsUnit: (n: number) => `${n} chars`,
    followUpLabel: "First reply: ",
    btnEdit: "Edit",
    btnCopy: "Copy Text",
    btnCopied: "Copied",
    btnResubmit: "Resubmit",
    btnDelete: "Delete",
    openLink: "Open Post",
    statusMap: {
      draft: "Draft",
      pending_approval: "Ready to Review",
      published: "Published",
      draft_pushed: "Saved to Drafts",
      failed: "Failed",
      rejected: "Cancelled",
    } as Record<string, string>,

    // Pro mode overrides
    proTitle: "Promo Studio",
    proSubtitle: "Author one project brief, preview native platform formatting live, and generate drafts in batch.",
    proBriefCardTitle: "Promo Brief",
    proGenerateBtn: "Generate Drafts",
    proGeneratingBtn: "Generating...",
    proBtnResubmit: "Resubmit",
    proStatusMap: {
      draft: "Draft",
      pending_approval: "Pending Approval",
      published: "Published",
      draft_pushed: "Pushed to Drafts",
      failed: "Failed",
      rejected: "Rejected",
    } as Record<string, string>,
  },
} as const;

function TrashIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </svg>
  );
}

function EditIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
    </svg>
  );
}

function XIcon({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function PromoStudioView({
  lang,
  uiMode = "creator",
  personas,
  drafts,
  busyKey,
  initialPlatform = null,
  onGeneratePromo,
  onEditDraft,
  onDeleteDraft,
  onResubmitDraft,
  onCopyText,
}: PromoStudioViewProps) {
  const c = COPY[lang];
  const pNames = PLATFORM_LABELS[lang];
  const isBusy = busyKey !== null;
  const isPro = uiMode === "pro";

  const defaultPersonaId = useMemo(
    () => personas.find((p) => p.isDefault)?.id ?? personas[0]?.id ?? "",
    [personas]
  );

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [url, setUrl] = useState("");
  const [highlightsText, setHighlightsText] = useState("");
  const [personaId, setPersonaId] = useState<string>("");
  const [tags, setTags] = useState<string[]>(() => [PRESET_TAGS[lang][0], PRESET_TAGS[lang][1]]);
  const [customTagInput, setCustomTagInput] = useState("");
  const [mediaPaths, setMediaPaths] = useState<string[]>([]);
  const [mediaInput, setMediaInput] = useState("");
  const [targetPlatforms, setTargetPlatforms] = useState<PlatformId[]>([
    "bilibili",
    "xiaohongshu",
    "wechat_mp",
    "x",
  ]);
  const [previewPlatform, setPreviewPlatform] = useState<PlatformId>("bilibili");
  const [previewMode, setPreviewMode] = useState<"brief" | "draft">("brief");
  const [draftFilter, setDraftFilter] = useState<PlatformId | "all">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialPlatform) {
      setTargetPlatforms([initialPlatform]);
      setPreviewPlatform(initialPlatform);
    }
  }, [initialPlatform]);

  const effectivePersonaId = personaId || defaultPersonaId;
  const activePersona = useMemo(
    () => personas.find((p) => p.id === effectivePersonaId) ?? null,
    [personas, effectivePersonaId]
  );

  const effectivePreviewPlatform: PlatformId = useMemo(() => {
    if (targetPlatforms.includes(previewPlatform)) return previewPlatform;
    return targetPlatforms[0] ?? "bilibili";
  }, [targetPlatforms, previewPlatform]);

  const parsedHighlights = useMemo(
    () =>
      highlightsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    [highlightsText]
  );

  const livePreviewBody = useMemo(() => {
    const parts: string[] = [];
    if (summary.trim()) parts.push(summary.trim());
    if (parsedHighlights.length > 0) {
      parts.push(parsedHighlights.map((h) => `- ${h}`).join("\n"));
    }
    if (url.trim()) parts.push(url.trim());
    return parts.join("\n\n");
  }, [summary, parsedHighlights, url]);

  const sortedDrafts = useMemo(
    () =>
      drafts
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [drafts]
  );

  const filteredDrafts = useMemo(
    () =>
      draftFilter === "all"
        ? sortedDrafts
        : sortedDrafts.filter((d) => d.platform === draftFilter),
    [sortedDrafts, draftFilter]
  );

  const latestDraftForPreview = useMemo(
    () => sortedDrafts.find((d) => d.platform === effectivePreviewPlatform) ?? null,
    [sortedDrafts, effectivePreviewPlatform]
  );

  const normalizeTag = (raw: string) => raw.trim().replace(/^#+/, "");

  const toggleTag = (raw: string) => {
    const clean = normalizeTag(raw);
    if (!clean) return;
    setTags((prev) =>
      prev.includes(clean) ? prev.filter((item) => item !== clean) : [...prev, clean]
    );
  };

  const addCustomTag = () => {
    const clean = normalizeTag(customTagInput);
    if (!clean) return;
    setTags((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setCustomTagInput("");
  };

  const addMediaPath = () => {
    const clean = mediaInput.trim();
    if (!clean) return;
    setMediaPaths((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setMediaInput("");
  };

  const togglePlatform = (pid: PlatformId) => {
    setTargetPlatforms((prev) => {
      const next = prev.includes(pid) ? prev.filter((item) => item !== pid) : [...prev, pid];
      if (!prev.includes(pid)) {
        setPreviewPlatform(pid);
      }
      return next;
    });
  };

  const handleFillExample = () => {
    const example = VIDEO_EXAMPLE[lang];
    setTitle(example.title);
    setSummary(example.summary);
    setUrl(example.url);
    setHighlightsText(example.highlights);
    setTags(example.tags);
    if (targetPlatforms.length === 0) {
      setTargetPlatforms(["bilibili", "xiaohongshu", "wechat_mp", "x"]);
      setPreviewPlatform("bilibili");
    }
    setPreviewMode("brief");
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim() || targetPlatforms.length === 0) return;
    const rawContent = tags.length > 0 ? `Tags: ${tags.map((t) => `#${t}`).join(" ")}` : undefined;
    try {
      await onGeneratePromo({
        title: title.trim(),
        summary: summary.trim(),
        url: url.trim() || undefined,
        highlights: parsedHighlights.length > 0 ? parsedHighlights : undefined,
        rawContent,
        mediaPaths: isPro && mediaPaths.length > 0 ? mediaPaths : undefined,
        personaId: effectivePersonaId || undefined,
        targetPlatforms,
      });
    } catch {
      // Error notice is displayed by App; preserve form state.
    }
  };

  const handleCopyDraft = (draft: PostDraft) => {
    const chunks = [
      draft.title ? draft.title : "",
      draft.body,
      draft.tags.length > 0 ? draft.tags.map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" ") : "",
    ].filter(Boolean);
    onCopyText(chunks.join("\n\n"));
    setCopiedId(draft.id);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === draft.id ? null : cur));
    }, 1600);
  };

  const previewSource =
    previewMode === "draft" && latestDraftForPreview
      ? {
          title: latestDraftForPreview.title,
          body: latestDraftForPreview.body,
          tags: latestDraftForPreview.tags,
          mediaPaths: latestDraftForPreview.mediaPaths ?? [],
        }
      : {
          title: title.trim() || null,
          body: livePreviewBody,
          tags,
          mediaPaths: isPro ? mediaPaths : [],
        };

  const statusLabels = isPro ? c.proStatusMap : c.statusMap;
  const showPersonaSelector = isPro || personas.length > 0;

  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isPro ? c.proTitle : c.title}</h1>
          <p className="page-subtitle">{isPro ? c.proSubtitle : c.subtitle}</p>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* Left Column: Brief Form */}
        <form
          onSubmit={(e) => void handleGenerate(e)}
          className="mac-card mac-stack-sm"
          style={{
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          <div className="mac-between">
            <div className="mac-row" style={{ gap: 8 }}>
              <strong style={{ fontSize: 15 }}>
                {isPro ? c.proBriefCardTitle : c.briefCardTitle}
              </strong>
              <button
                type="button"
                className="mac-btn subtle"
                style={{ height: 26, padding: "0 10px", fontSize: 12 }}
                onClick={handleFillExample}
              >
                <Icons.Sparkles size={12} />
                <span>{c.tryExampleBtn}</span>
              </button>
            </div>
            <span className="mac-pill neutral" style={{ fontVariantNumeric: "tabular-nums" }}>
              {c.selectedCount(targetPlatforms.length)}
            </span>
          </div>

          <div>
            <label className="mac-label" htmlFor="promo-title">
              {c.labelTitle}
            </label>
            <input
              id="promo-title"
              className="mac-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={c.placeholderTitle}
              required
            />
          </div>

          <div>
            <label className="mac-label" htmlFor="promo-summary">
              {c.labelSummary}
            </label>
            <textarea
              id="promo-summary"
              className="mac-input"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={c.placeholderSummary}
              required
            />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: showPersonaSelector
                ? "repeat(auto-fit, minmax(200px, 1fr))"
                : "1fr",
              gap: 10,
            }}
          >
            <div>
              <label className="mac-label" htmlFor="promo-url">
                {c.labelUrl}
              </label>
              <input
                id="promo-url"
                className="mac-input"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={c.placeholderUrl}
              />
              <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
                {c.urlHelper}
              </div>
            </div>

            {showPersonaSelector && (
              <div>
                <label className="mac-label" htmlFor="promo-persona">
                  {c.labelPersona}
                </label>
                <select
                  id="promo-persona"
                  className="mac-input"
                  value={effectivePersonaId}
                  onChange={(e) => setPersonaId(e.target.value)}
                >
                  {personas.length === 0 && <option value="">{c.noPersona}</option>}
                  {personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.isDefault ? ` (${c.defaultPersonaTag})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="mac-label" htmlFor="promo-highlights">
              {c.labelHighlights}
            </label>
            <textarea
              id="promo-highlights"
              className="mac-input"
              rows={3}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              placeholder={c.placeholderHighlights}
            />
          </div>

          {/* Hybrid Hashtag / Topic Chip Input */}
          <div>
            <label className="mac-label" htmlFor="promo-custom-tag">
              {c.labelTags}
            </label>
            <div className="mac-row" style={{ gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
              {PRESET_TAGS[lang].map((preset) => {
                const active = tags.includes(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => toggleTag(preset)}
                    className={`mac-pill ${active ? "accent" : "neutral"}`}
                    style={{
                      border: active
                        ? "1px solid var(--accent)"
                        : "1px solid var(--border-subtle, var(--border))",
                      cursor: "pointer",
                    }}
                    aria-pressed={active}
                  >
                    #{preset}
                  </button>
                );
              })}
            </div>
            <div className="mac-row" style={{ gap: 6 }}>
              <input
                id="promo-custom-tag"
                className="mac-input"
                style={{ flex: 1 }}
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomTag();
                  }
                }}
                placeholder={c.customTagPlaceholder}
              />
              <button type="button" className="mac-btn subtle" onClick={addCustomTag}>
                {c.addTag}
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mac-row" style={{ gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="mac-pill accent"
                    style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((item) => item !== tag))}
                      aria-label={`Remove #${tag}`}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "inherit",
                        padding: 0,
                        display: "inline-flex",
                        cursor: "pointer",
                      }}
                    >
                      <XIcon size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Media Paths List (Pro Mode only) */}
          {isPro && (
            <div>
              <label className="mac-label" htmlFor="promo-media-path">
                {c.labelMedia}
              </label>
              <div className="mac-row" style={{ gap: 6 }}>
                <input
                  id="promo-media-path"
                  className="mac-input"
                  style={{ flex: 1 }}
                  value={mediaInput}
                  onChange={(e) => setMediaInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addMediaPath();
                    }
                  }}
                  placeholder={c.mediaPlaceholder}
                />
                <button type="button" className="mac-btn subtle" onClick={addMediaPath}>
                  {c.addMedia}
                </button>
              </div>
              {mediaPaths.length > 0 && (
                <div className="mac-stack-sm" style={{ marginTop: 8, gap: 6 }}>
                  {mediaPaths.map((mp) => (
                    <div
                      key={mp}
                      className="mac-between"
                      style={{
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: "var(--bg-subtle, var(--bg-surface-subtle))",
                        border: "1px solid var(--border-subtle, var(--border))",
                        fontSize: 12,
                      }}
                    >
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {mp}
                      </span>
                      <button
                        type="button"
                        className="mac-btn subtle"
                        style={{ height: 24, padding: "0 8px", fontSize: 11 }}
                        onClick={() => setMediaPaths((prev) => prev.filter((item) => item !== mp))}
                        aria-label={`Remove ${mp}`}
                      >
                        <XIcon size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Target Platforms Toggle Cards */}
          <div>
            <div className="mac-between" style={{ marginBottom: 6 }}>
              <label className="mac-label" style={{ marginBottom: 0 }}>
                {c.labelPlatforms}
              </label>
              <div className="mac-row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="mac-btn subtle"
                  style={{ height: 24, padding: "0 8px", fontSize: 11.5 }}
                  onClick={() => setTargetPlatforms([...ALL_PLATFORMS])}
                >
                  {c.selectAll}
                </button>
                <button
                  type="button"
                  className="mac-btn subtle"
                  style={{ height: 24, padding: "0 8px", fontSize: 11.5 }}
                  onClick={() => setTargetPlatforms([])}
                >
                  {c.clear}
                </button>
              </div>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(126px, 1fr))",
                gap: 8,
              }}
            >
              {ALL_PLATFORMS.map((pid) => {
                const active = targetPlatforms.includes(pid);
                const meta = PLATFORM_META[pid];
                return (
                  <button
                    key={pid}
                    type="button"
                    className={`mac-btn ${active ? "primary" : ""}`}
                    onClick={() => togglePlatform(pid)}
                    aria-pressed={active}
                    style={{
                      height: 36,
                      justifyContent: "flex-start",
                      padding: "0 12px",
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        color: active
                          ? "#ffffff"
                          : pid === "x"
                            ? "var(--platform-x-fg)"
                            : meta.accent,
                        display: "inline-flex",
                      }}
                    >
                      <PlatformIcon platform={pid} size={14} />
                    </span>
                    <span>{pNames[pid]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ paddingTop: 4 }}>
            <button
              type="submit"
              className="mac-btn primary"
              style={{ width: "100%", height: 40, fontSize: 14 }}
              disabled={isBusy || !title.trim() || !summary.trim() || targetPlatforms.length === 0}
            >
              <Icons.Sparkles size={15} />
              <span>
                {busyKey === "generate-promo"
                  ? isPro
                    ? c.proGeneratingBtn
                    : c.generatingBtn
                  : isPro
                    ? c.proGenerateBtn
                    : c.generateBtn}
              </span>
            </button>
          </div>
        </form>

        {/* Right Column: Live PlatformPreview + Generated Drafts */}
        <div className="mac-stack">
          <section
            className="mac-card mac-stack-sm"
            style={{
              background: "var(--bg-card, var(--bg-surface))",
              border: "1px solid var(--border-subtle, var(--border))",
            }}
          >
            <div className="mac-between">
              <strong style={{ fontSize: 15 }}>{c.previewTitle}</strong>
              <div className="mac-segmented" role="tablist" aria-label={c.previewTitle}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewMode === "brief"}
                  className={`seg-btn ${previewMode === "brief" ? "active" : ""}`}
                  onClick={() => setPreviewMode("brief")}
                >
                  {c.previewModeBrief}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={previewMode === "draft"}
                  disabled={!latestDraftForPreview}
                  className={`seg-btn ${previewMode === "draft" ? "active" : ""}`}
                  onClick={() => setPreviewMode("draft")}
                >
                  {c.previewModeDraft}
                </button>
              </div>
            </div>

            {targetPlatforms.length === 0 ? (
              <div className="mac-empty">{c.previewEmptyHint}</div>
            ) : (
              <>
                <div className="mac-segmented" role="tablist" style={{ flexWrap: "wrap" }}>
                  {targetPlatforms.map((pid) => (
                    <button
                      key={pid}
                      type="button"
                      role="tab"
                      aria-selected={effectivePreviewPlatform === pid}
                      className={`seg-btn ${effectivePreviewPlatform === pid ? "active" : ""}`}
                      onClick={() => setPreviewPlatform(pid)}
                    >
                      <PlatformIcon platform={pid} size={12} />
                      <span>{pNames[pid]}</span>
                    </button>
                  ))}
                </div>

                <PlatformPreview
                  platform={effectivePreviewPlatform}
                  title={previewSource.title}
                  body={previewSource.body}
                  tags={previewSource.tags}
                  mediaPaths={previewSource.mediaPaths}
                  authorName={activePersona?.name ?? "SocialPilot"}
                  authorHandle={
                    activePersona
                      ? `@${activePersona.name.toLowerCase().replace(/\s+/g, "_")}`
                      : "@socialpilot"
                  }
                  lang={lang}
                />
              </>
            )}
          </section>

          {/* Generated Drafts List */}
          <section
            className="mac-card mac-stack-sm"
            style={{
              background: "var(--bg-card, var(--bg-surface))",
              border: "1px solid var(--border-subtle, var(--border))",
            }}
          >
            <div className="mac-between">
              <strong style={{ fontSize: 15 }}>
                {c.draftsTitle}{" "}
                <span className="mac-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                  ({filteredDrafts.length})
                </span>
              </strong>
            </div>

            <div className="mac-segmented" role="tablist" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                role="tab"
                aria-selected={draftFilter === "all"}
                className={`seg-btn ${draftFilter === "all" ? "active" : ""}`}
                onClick={() => setDraftFilter("all")}
              >
                {c.allPlatforms}{" "}
                <span className="seg-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {sortedDrafts.length}
                </span>
              </button>
              {ALL_PLATFORMS.map((pid) => {
                const count = sortedDrafts.filter((d) => d.platform === pid).length;
                if (count === 0) return null;
                return (
                  <button
                    key={pid}
                    type="button"
                    role="tab"
                    aria-selected={draftFilter === pid}
                    className={`seg-btn ${draftFilter === pid ? "active" : ""}`}
                    onClick={() => setDraftFilter(pid)}
                  >
                    {pNames[pid]}{" "}
                    <span className="seg-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {filteredDrafts.length === 0 ? (
              <div className="mac-empty">{c.emptyDrafts}</div>
            ) : (
              <div className="mac-stack-sm">
                {filteredDrafts.map((draft) => {
                  const meta = PLATFORM_META[draft.platform];
                  const statusTone =
                    draft.status === "published" || draft.status === "draft_pushed"
                      ? "ok"
                      : draft.status === "failed" || draft.status === "rejected"
                        ? "danger"
                        : "warn";
                  return (
                    <article
                      key={draft.id}
                      className="mac-stack-sm"
                      style={{
                        padding: 13,
                        borderRadius: 10,
                        background: "var(--bg-subtle, var(--bg-surface-subtle))",
                        border: "1px solid var(--border-subtle, var(--border))",
                      }}
                    >
                      <div className="mac-between">
                        <div className="mac-row" style={{ gap: 6 }}>
                          <span
                            style={{
                              color: draft.platform === "x" ? "var(--platform-x-fg)" : meta.accent,
                              display: "inline-flex",
                            }}
                          >
                            <PlatformIcon platform={draft.platform} size={14} />
                          </span>
                          <strong style={{ fontSize: 13.5 }}>{pNames[draft.platform]}</strong>
                          {isPro && <span className="mac-pill neutral">{draft.approvalTier}</span>}
                          <span className={`mac-pill ${statusTone}`}>
                            {statusLabels[draft.status] ?? draft.status}
                          </span>
                        </div>
                        <span
                          className="mac-muted"
                          style={{ fontSize: 11.5, fontVariantNumeric: "tabular-nums" }}
                        >
                          {new Date(draft.createdAt).toLocaleString()}
                        </span>
                      </div>

                      {draft.title && (
                        <div className="draft-title">
                          {draft.title}{" "}
                          <span className="mac-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                            ({c.charsUnit(draft.title.length)})
                          </span>
                        </div>
                      )}

                      <div className="draft-body">{draft.body}</div>

                      {draft.tags.length > 0 && (
                        <div className="mac-row" style={{ gap: 5, flexWrap: "wrap" }}>
                          {draft.tags.map((tag) => (
                            <span key={tag} className="mac-pill neutral">
                              {tag.startsWith("#") ? tag : `#${tag}`}
                            </span>
                          ))}
                        </div>
                      )}

                      {draft.followUpComment && (
                        <div className="mac-callout">
                          <strong>{c.followUpLabel}</strong>
                          {draft.followUpComment}
                        </div>
                      )}

                      {draft.warnings.length > 0 && (
                        <div className="mac-alert warn">{draft.warnings.join(" | ")}</div>
                      )}

                      <div className="mac-between" style={{ paddingTop: 4 }}>
                        <div className="mac-row" style={{ gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="mac-btn subtle"
                            disabled={isBusy}
                            onClick={() => onEditDraft(draft)}
                          >
                            <EditIcon size={13} />
                            <span>{c.btnEdit}</span>
                          </button>
                          <button
                            type="button"
                            className="mac-btn subtle"
                            onClick={() => handleCopyDraft(draft)}
                          >
                            {copiedId === draft.id ? <Icons.Check size={13} /> : <Icons.Copy size={13} />}
                            <span>{copiedId === draft.id ? c.btnCopied : c.btnCopy}</span>
                          </button>
                          <button
                            type="button"
                            className="mac-btn subtle"
                            disabled={isBusy}
                            onClick={() => void onResubmitDraft(draft.id).catch(() => {})}
                          >
                            <Icons.Refresh size={13} />
                            <span>{isPro ? c.proBtnResubmit : c.btnResubmit}</span>
                          </button>
                          {draft.externalUrl && (
                            <a
                              href={draft.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mac-btn subtle"
                              style={{ textDecoration: "none" }}
                            >
                              <Icons.ArrowRight size={13} />
                              <span>{c.openLink}</span>
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          className="mac-btn danger"
                          disabled={isBusy}
                          onClick={() => void onDeleteDraft(draft.id).catch(() => {})}
                          aria-label={c.btnDelete}
                        >
                          <TrashIcon size={13} />
                          <span>{c.btnDelete}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default PromoStudioView;
