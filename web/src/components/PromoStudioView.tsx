import React, { useEffect, useMemo, useState } from "react";
import type { PersonaProfile, PlatformId, PostDraft } from "../api";
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "../platforms";
import { PlatformPreview } from "./PlatformPreview";

export interface PromoStudioViewProps {
  lang: "zh" | "en";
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
    bilibili: "Bilibili",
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
  zh: ["开源项目", "AI工具", "独立开发", "效率工具", "技术分享", "BuildInPublic"],
  en: ["OpenSource", "AI", "DevTools", "BuildInPublic", "IndieDev", "Productivity"],
};

const COPY = {
  zh: {
    title: "宣传工坊",
    subtitle: "一次填写项目简介，按平台规范实时预览并批量生成多平台宣传草稿。",
    briefCardTitle: "宣传需求单",
    labelTitle: "项目 / 内容标题",
    placeholderTitle: "例如：SocialPilot v0.2 发布",
    labelSummary: "核心摘要",
    placeholderSummary: "用 2-3 句话讲清楚解决了什么问题、核心亮点是什么...",
    labelUrl: "项目链接（可选）",
    placeholderUrl: "https://github.com/...",
    labelHighlights: "核心卖点（每行一条）",
    placeholderHighlights: "支持 6 大平台统一分发\n本地浏览器桥接 + 官方 API 双通道\n高风险操作人工审批门控",
    labelPersona: "人设与风格",
    defaultPersonaTag: "默认",
    noPersona: "使用默认系统风格",
    labelTags: "话题标签（预设 + 自定义）",
    customTagPlaceholder: "输入自定义标签后按回车",
    addTag: "添加",
    labelMedia: "配图 / 媒体路径（可选）",
    mediaPlaceholder: "输入本地图片路径或 URL，按回车添加",
    addMedia: "添加路径",
    labelPlatforms: "目标平台",
    selectAll: "全选",
    clear: "清空",
    selectedCount: (n: number) => `已选 ${n} 个平台`,
    generateBtn: "生成多平台草稿",
    generatingBtn: "正在生成...",
    previewTitle: "实时平台预览",
    previewModeBrief: "实时预览",
    previewModeDraft: "最新草稿",
    previewEmptyHint: "请在左侧选择至少一个目标平台以预览效果。",
    draftsTitle: "已生成草稿",
    allPlatforms: "全部",
    emptyDrafts: "暂无草稿，填写左侧宣传需求单后点击生成。",
    charsUnit: (n: number) => `${n} 字`,
    followUpLabel: "跟帖回复：",
    btnEdit: "编辑",
    btnCopy: "复制",
    btnCopied: "已复制",
    btnResubmit: "重提审批",
    btnDelete: "删除",
    openLink: "查看原文",
    statusMap: {
      draft: "草稿",
      pending_approval: "待审批",
      published: "已发布",
      draft_pushed: "已推草稿箱",
      failed: "失败",
      rejected: "已驳回",
    } as Record<string, string>,
  },
  en: {
    title: "Promo Studio",
    subtitle: "Author one project brief, preview native platform formatting live, and generate drafts in batch.",
    briefCardTitle: "Promo Brief",
    labelTitle: "Project / Campaign Title",
    placeholderTitle: "e.g., SocialPilot v0.2 Release",
    labelSummary: "Core Summary",
    placeholderSummary: "Summarize the problem solved and key value in 2-3 concise sentences...",
    labelUrl: "Project URL (optional)",
    placeholderUrl: "https://github.com/...",
    labelHighlights: "Key Highlights (one per line)",
    placeholderHighlights: "Unified publishing across 6 platforms\nOfficial API + Browser Bridge dual channels\nHuman-in-the-loop approval guardrails",
    labelPersona: "Persona & Voice",
    defaultPersonaTag: "Default",
    noPersona: "System default voice",
    labelTags: "Hashtags & Topics (Presets + Custom)",
    customTagPlaceholder: "Add custom tag and press Enter",
    addTag: "Add",
    labelMedia: "Media Paths (optional)",
    mediaPlaceholder: "Paste local image path or URL, press Enter",
    addMedia: "Add Path",
    labelPlatforms: "Target Platforms",
    selectAll: "Select All",
    clear: "Clear",
    selectedCount: (n: number) => `${n} selected`,
    generateBtn: "Generate Drafts",
    generatingBtn: "Generating...",
    previewTitle: "Live Platform Preview",
    previewModeBrief: "Live Brief",
    previewModeDraft: "Latest Draft",
    previewEmptyHint: "Select at least one target platform on the left to preview.",
    draftsTitle: "Generated Drafts",
    allPlatforms: "All",
    emptyDrafts: "No drafts yet. Complete the promo brief and generate drafts.",
    charsUnit: (n: number) => `${n} chars`,
    followUpLabel: "Follow-up reply: ",
    btnEdit: "Edit",
    btnCopy: "Copy",
    btnCopied: "Copied",
    btnResubmit: "Resubmit",
    btnDelete: "Delete",
    openLink: "Open Post",
    statusMap: {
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
    "x",
    "xiaohongshu",
    "zhihu",
    "wechat_mp",
  ]);
  const [previewPlatform, setPreviewPlatform] = useState<PlatformId>("x");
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
    return targetPlatforms[0] ?? "x";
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
        mediaPaths: mediaPaths.length > 0 ? mediaPaths : undefined,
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
          mediaPaths,
        };

  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
          <p className="page-subtitle">{c.subtitle}</p>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* Left Column: Promo Brief Form */}
        <form
          onSubmit={(e) => void handleGenerate(e)}
          className="mac-card mac-stack-sm"
          style={{
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          <div className="mac-between">
            <strong style={{ fontSize: 15 }}>{c.briefCardTitle}</strong>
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
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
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
            </div>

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
            <div className="mac-row" style={{ gap: 6, marginBottom: 8 }}>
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
              <div className="mac-row" style={{ gap: 6, marginTop: 8 }}>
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

          {/* Media Paths List */}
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

          {/* Target Platforms Toggle Pills */}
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
            <div className="mac-row" style={{ gap: 6 }}>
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
                    style={{ height: 32 }}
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
                      <PlatformIcon platform={pid} size={13} />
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
              style={{ width: "100%", height: 36 }}
              disabled={isBusy || !title.trim() || !summary.trim() || targetPlatforms.length === 0}
            >
              <Icons.Sparkles size={14} />
              <span>{busyKey === "generate-promo" ? c.generatingBtn : c.generateBtn}</span>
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
                          <span className="mac-pill neutral">{draft.approvalTier}</span>
                          <span className={`mac-pill ${statusTone}`}>
                            {c.statusMap[draft.status] ?? draft.status}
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
                        <div className="mac-row" style={{ gap: 5 }}>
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
                        <div className="mac-row" style={{ gap: 6 }}>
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
                            <span>{c.btnResubmit}</span>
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
