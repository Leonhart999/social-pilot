import React, { useEffect, useId, useMemo, useState } from "react";
import type { PlatformId, PostDraft, SocialAccount } from "../api";
import { type Locale, MESSAGES, translateStatus } from "../i18n";
import { ALL_PLATFORMS, PLATFORM_META, PlatformIcon } from "../platforms";

export interface DraftSavePatch {
  title?: string | null;
  body: string;
  tags: string[];
  mediaPaths: string[];
  followUpComment?: string | null;
}

export interface DraftCreatePayload extends DraftSavePatch {
  platform: PlatformId;
  accountId?: string;
}

export interface DraftEditorModalProps {
  open: boolean;
  draft?: PostDraft | null;
  accounts: SocialAccount[];
  defaultPlatform?: PlatformId;
  locale: Locale;
  busy?: boolean;
  onClose: () => void;
  onSave?: (id: string, patch: DraftSavePatch) => void | Promise<void>;
  onCreate?: (payload: DraftCreatePayload) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
  onResubmit?: (id: string) => void | Promise<void>;
}

interface PlatformComplianceSpec {
  titleMax: number | null;
  bodyMax: number;
  supportsTitle: boolean;
  warnUrlInBody?: boolean;
  draftBoxOnly?: boolean;
}

const PLATFORM_LIMITS: Record<PlatformId, PlatformComplianceSpec> = {
  x: { titleMax: null, bodyMax: 280, supportsTitle: false, warnUrlInBody: true },
  bluesky: { titleMax: null, bodyMax: 300, supportsTitle: false },
  xiaohongshu: { titleMax: 20, bodyMax: 1000, supportsTitle: true },
  zhihu: { titleMax: 100, bodyMax: 20000, supportsTitle: true },
  bilibili: { titleMax: 80, bodyMax: 2000, supportsTitle: true },
  wechat_mp: { titleMax: 64, bodyMax: 20000, supportsTitle: true, draftBoxOnly: true },
};

const PRESET_TOPIC_CHIPS: Record<Locale, string[]> = {
  zh: [
    "#日常Vlog",
    "#干货教程",
    "#数码测评",
    "#好物分享",
    "#开箱",
    "#生活记录",
    "#效率工具",
    "#创作日常",
  ],
  en: [
    "#DailyVlog",
    "#Tutorial",
    "#TechReview",
    "#Favorites",
    "#Unboxing",
    "#Lifestyle",
    "#Productivity",
    "#CreatorLife",
  ],
};

function normalizeTag(raw: string): string {
  const cleaned = raw.trim().replace(/^#+/, "");
  return cleaned ? `#${cleaned}` : "";
}

function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of raw.split(/[\s,，;；]+/)) {
    const normalized = normalizeTag(token);
    if (normalized && !seen.has(normalized.toLowerCase())) {
      seen.add(normalized.toLowerCase());
      result.push(normalized);
    }
  }
  return result;
}

function formatTagsInput(tags: string[]): string {
  return tags.map((tag) => normalizeTag(tag)).filter(Boolean).join(" ");
}

function parseMediaPaths(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function DraftEditorModal({
  open,
  draft = null,
  accounts,
  defaultPlatform = "xiaohongshu",
  locale,
  busy = false,
  onClose,
  onSave,
  onCreate,
  onDelete,
  onResubmit,
}: DraftEditorModalProps) {
  const isEditing = Boolean(draft);
  const t = MESSAGES[locale];
  const titleId = useId();

  const [platform, setPlatform] = useState<PlatformId>(draft?.platform ?? defaultPlatform);
  const [accountId, setAccountId] = useState<string>(draft?.accountId ?? "");
  const [title, setTitle] = useState(draft?.title ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [tagsInput, setTagsInput] = useState(formatTagsInput(draft?.tags ?? []));
  const [followUpComment, setFollowUpComment] = useState(draft?.followUpComment ?? "");
  const [mediaPathsText, setMediaPathsText] = useState((draft?.mediaPaths ?? []).join("\n"));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const platformAccounts = useMemo(
    () => accounts.filter((acc) => acc.platform === platform),
    [accounts, platform],
  );

  useEffect(() => {
    if (!open) return;
    const nextPlatform = draft?.platform ?? defaultPlatform;
    const matchingAccounts = accounts.filter((acc) => acc.platform === nextPlatform);
    setPlatform(nextPlatform);
    setAccountId(draft?.accountId ?? matchingAccounts[0]?.id ?? "");
    setTitle(draft?.title ?? "");
    setBody(draft?.body ?? "");
    setTagsInput(formatTagsInput(draft?.tags ?? []));
    setFollowUpComment(draft?.followUpComment ?? "");
    setMediaPathsText((draft?.mediaPaths ?? []).join("\n"));
    setConfirmDelete(false);
    setValidationError(null);
    // Intentionally omit `accounts` so background refreshes do not wipe unsaved edits;
    // accountId reconciliation is handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draft, defaultPlatform]);

  useEffect(() => {
    if (!open || isEditing) return;
    if (!platformAccounts.some((acc) => acc.id === accountId)) {
      setAccountId(platformAccounts[0]?.id ?? "");
    }
  }, [open, isEditing, platformAccounts, accountId]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onClose]);

  const parsedTags = useMemo(() => parseTagsInput(tagsInput), [tagsInput]);
  const parsedMediaPaths = useMemo(() => parseMediaPaths(mediaPathsText), [mediaPathsText]);

  const limits = PLATFORM_LIMITS[platform];
  const titleLen = title.trim().length;
  const bodyLen = body.length;
  const titleExceeded = limits.titleMax !== null && titleLen > limits.titleMax;
  const titleNearLimit =
    limits.titleMax !== null && !titleExceeded && titleLen >= Math.floor(limits.titleMax * 0.85);
  const bodyExceeded = bodyLen > limits.bodyMax;
  const bodyNearLimit = !bodyExceeded && bodyLen >= Math.floor(limits.bodyMax * 0.85);
  const hasUrlInBody = /https?:\/\/\S+/i.test(body);

  const compliancePills = useMemo(() => {
    const pills: Array<{ tone: "ok" | "warn" | "danger" | "neutral"; text: string }> = [];
    if (locale === "zh") {
      if (limits.titleMax !== null) {
        if (titleExceeded) {
          pills.push({
            tone: "danger",
            text: `标题超出上限（已写 ${titleLen} / ${limits.titleMax} 字）`,
          });
        } else if (titleNearLimit) {
          pills.push({
            tone: "warn",
            text: `标题快到上限了（已写 ${titleLen} / ${limits.titleMax} 字）`,
          });
        }
      }
      if (bodyExceeded) {
        pills.push({
          tone: "danger",
          text: `正文超出字数限制（已写 ${bodyLen} / ${limits.bodyMax} 字）`,
        });
      } else if (bodyNearLimit) {
        pills.push({
          tone: "warn",
          text: `正文快到字数上限了（已写 ${bodyLen} / ${limits.bodyMax} 字）`,
        });
      } else {
        pills.push({
          tone: "ok",
          text: `字数合适（已写 ${bodyLen} / ${limits.bodyMax} 字）`,
        });
      }
      if (limits.warnUrlInBody && hasUrlInBody) {
        pills.push({
          tone: "warn",
          text: "X 正文放链接容易限流，建议移到首评里",
        });
      }
      if (limits.draftBoxOnly) {
        pills.push({
          tone: "neutral",
          text: "公众号仅推送到草稿箱，由你手动群发",
        });
      }
    } else {
      if (limits.titleMax !== null) {
        if (titleExceeded) {
          pills.push({
            tone: "danger",
            text: `Title over limit (${titleLen} / ${limits.titleMax} chars)`,
          });
        } else if (titleNearLimit) {
          pills.push({
            tone: "warn",
            text: `Title almost at limit (${titleLen} / ${limits.titleMax} chars)`,
          });
        }
      }
      if (bodyExceeded) {
        pills.push({
          tone: "danger",
          text: `Post over limit (${bodyLen} / ${limits.bodyMax} chars)`,
        });
      } else if (bodyNearLimit) {
        pills.push({
          tone: "warn",
          text: `Post almost at limit (${bodyLen} / ${limits.bodyMax} chars)`,
        });
      } else {
        pills.push({
          tone: "ok",
          text: `Good length (${bodyLen} / ${limits.bodyMax} chars)`,
        });
      }
      if (limits.warnUrlInBody && hasUrlInBody) {
        pills.push({
          tone: "warn",
          text: "Links in X posts may reduce reach — try moving them to the first comment",
        });
      }
      if (limits.draftBoxOnly) {
        pills.push({
          tone: "neutral",
          text: "WeChat sends to Draft Box only for manual publishing",
        });
      }
    }
    return pills;
  }, [
    locale,
    limits,
    titleLen,
    bodyLen,
    titleExceeded,
    titleNearLimit,
    bodyExceeded,
    bodyNearLimit,
    hasUrlInBody,
  ]);

  if (!open) return null;

  const copy =
    locale === "zh"
      ? {
          titleEdit: "编辑发布内容",
          titleCreate: "新建内容草稿",
          platformLabel: "发布平台",
          accountLabel: "使用账号",
          noAccountOption: "暂未绑定该平台账号（稍后再选）",
          titleLabel: "标题",
          titleOptional: "可选",
          titlePlaceholder: "写一个吸引观众点击的标题...",
          bodyLabel: "正文文案",
          bodyPlaceholder: "写下你想分享的视频简介、图文内容或动态文案...",
          tagsLabel: "话题标签（空格或逗号隔开）",
          tagsPlaceholder: "#日常Vlog #干货教程 #好物分享",
          presetTopics: "常用标签：",
          followUpLabel: "首评补充 / 置顶评论（可选）",
          followUpPlaceholder: "例如：视频里提到的同款链接或补充说明...",
          mediaLabel: "封面图或视频文件路径（每行一个，可选）",
          mediaPlaceholder: "D:\\videos\\cover.png\nD:\\videos\\episode01.mp4",
          mediaCount: (n: number) => `已添加 ${n} 个文件`,
          charCount: (cur: number, max: number) => `已写 ${cur} / ${max} 字`,
          bodyRequired: "正文内容不能为空。",
          cancel: "取消",
          save: "保存修改",
          create: "创建草稿",
          saving: "保存中...",
          resubmit: "保存并提交确认",
          deleteDraft: "删除草稿",
          confirmDelete: "再次点击确认删除",
          cancelDelete: "取消",
        }
      : {
          titleEdit: "Edit Post Content",
          titleCreate: "New Content Draft",
          platformLabel: "Platform",
          accountLabel: "Account",
          noAccountOption: "No account linked yet (choose later)",
          titleLabel: "Title",
          titleOptional: "optional",
          titlePlaceholder: "Write a catchy title for your viewers...",
          bodyLabel: "Post Content",
          bodyPlaceholder: "Write your video description, caption, or post copy...",
          tagsLabel: "Hashtags (space or comma separated)",
          tagsPlaceholder: "#DailyVlog #Tutorial #Favorites",
          presetTopics: "Popular tags:",
          followUpLabel: "First Comment / Pinned Reply (optional)",
          followUpPlaceholder: "e.g. Links or extra notes mentioned in your video...",
          mediaLabel: "Cover Image or Video Paths (one per line, optional)",
          mediaPlaceholder: "D:\\videos\\cover.png\nD:\\videos\\episode01.mp4",
          mediaCount: (n: number) => `${n} file${n === 1 ? "" : "s"}`,
          charCount: (cur: number, max: number) => `${cur} / ${max} chars`,
          bodyRequired: "Post content cannot be empty.",
          cancel: "Cancel",
          save: "Save Changes",
          create: "Create Draft",
          saving: "Saving...",
          resubmit: "Save & Submit for Review",
          deleteDraft: "Delete Draft",
          confirmDelete: "Click again to confirm",
          cancelDelete: "Cancel",
        };

  const togglePresetTag = (chip: string) => {
    const normalized = normalizeTag(chip);
    const exists = parsedTags.some((tag) => tag.toLowerCase() === normalized.toLowerCase());
    const nextTags = exists
      ? parsedTags.filter((tag) => tag.toLowerCase() !== normalized.toLowerCase())
      : [...parsedTags, normalized];
    setTagsInput(formatTagsInput(nextTags));
  };

  const buildPatch = (): DraftSavePatch => ({
    title: title.trim() ? title.trim() : null,
    body,
    tags: parsedTags,
    mediaPaths: parsedMediaPaths,
    followUpComment: followUpComment.trim() ? followUpComment.trim() : null,
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!body.trim()) {
      setValidationError(copy.bodyRequired);
      return;
    }
    setValidationError(null);

    const commonPatch = buildPatch();

    try {
      if (isEditing && draft && onSave) {
        await onSave(draft.id, commonPatch);
      } else if (!isEditing && onCreate) {
        await onCreate({
          platform,
          ...(accountId ? { accountId } : {}),
          ...commonPatch,
        });
      }
    } catch {
      // Error notice is displayed by App; keep modal open with user input intact.
    }
  };

  const handleSaveAndResubmit = async () => {
    if (!draft || !onResubmit) return;
    if (!body.trim()) {
      setValidationError(copy.bodyRequired);
      return;
    }
    setValidationError(null);
    try {
      if (onSave) {
        await onSave(draft.id, buildPatch());
      }
      await onResubmit(draft.id);
    } catch {
      // Error notice is displayed by App.
    }
  };

  const handleDeleteClick = async () => {
    if (!draft || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await onDelete(draft.id);
    } catch {
      // Error notice is displayed by App.
    }
  };

  const meta = PLATFORM_META[platform];

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(0, 0, 0, 0.44)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight: "92vh",
          overflowY: "auto",
          background: "var(--bg-surface)",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.28)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "16px 20px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div className="mac-row" style={{ gap: 12 }}>
            <span
              className="platform-squircle"
              style={{
                background: platform === "x" ? "var(--platform-x-tint)" : meta.tintLight,
                color: platform === "x" ? "var(--platform-x-fg)" : meta.accent,
              }}
            >
              <PlatformIcon platform={platform} size={18} />
            </span>
            <div>
              <div className="mac-row" style={{ gap: 8 }}>
                <h2
                  id={titleId}
                  style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em" }}
                >
                  {isEditing ? copy.titleEdit : copy.titleCreate}
                </h2>
                {draft && (
                  <span className="mac-pill neutral">{translateStatus(t, draft.status)}</span>
                )}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                {t.platforms[platform].name} · {t.platforms[platform].ruleHint}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            aria-label={t.dismiss}
            disabled={busy}
            onClick={onClose}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "16px 20px 20px" }}>
          <div className="mac-stack-sm" style={{ gap: 14 }}>
            {!isEditing && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 12,
                }}
              >
                <div>
                  <label className="mac-label" htmlFor="draft-platform-select">
                    {copy.platformLabel}
                  </label>
                  <select
                    id="draft-platform-select"
                    className="mac-input"
                    value={platform}
                    disabled={busy}
                    onChange={(e) => setPlatform(e.target.value as PlatformId)}
                  >
                    {ALL_PLATFORMS.map((pid) => (
                      <option key={pid} value={pid}>
                        {t.platforms[pid].name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mac-label" htmlFor="draft-account-select">
                    {copy.accountLabel}
                  </label>
                  <select
                    id="draft-account-select"
                    className="mac-input"
                    value={accountId}
                    disabled={busy || platformAccounts.length === 0}
                    onChange={(e) => setAccountId(e.target.value)}
                  >
                    {platformAccounts.length === 0 ? (
                      <option value="">{copy.noAccountOption}</option>
                    ) : (
                      platformAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.displayName} ({acc.handle})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            )}

            <div className="mac-row" style={{ gap: 6, flexWrap: "wrap" }}>
              {compliancePills.map((pill, idx) => (
                <span key={idx} className={`mac-pill ${pill.tone}`}>
                  {pill.text}
                </span>
              ))}
              {draft?.warnings.map((warning, idx) => (
                <span key={`warn-${idx}`} className="mac-pill warn">
                  {warning}
                </span>
              ))}
            </div>

            <div>
              <div className="mac-between" style={{ marginBottom: 5 }}>
                <label className="mac-label" htmlFor="draft-title-input" style={{ marginBottom: 0 }}>
                  {copy.titleLabel}
                  {!limits.supportsTitle && (
                    <span style={{ fontWeight: 400, color: "var(--text-muted)", marginLeft: 6 }}>
                      ({copy.titleOptional})
                    </span>
                  )}
                </label>
                {limits.titleMax !== null && (
                  <span
                    style={{
                      fontSize: 11.5,
                      fontVariantNumeric: "tabular-nums",
                      fontWeight: 600,
                      color: titleExceeded
                        ? "var(--danger-text)"
                        : titleNearLimit
                          ? "var(--warn-text)"
                          : "var(--text-muted)",
                    }}
                  >
                    {copy.charCount(titleLen, limits.titleMax)}
                  </span>
                )}
              </div>
              <input
                id="draft-title-input"
                className="mac-input"
                type="text"
                disabled={busy}
                value={title}
                placeholder={copy.titlePlaceholder}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <div className="mac-between" style={{ marginBottom: 5 }}>
                <label className="mac-label" htmlFor="draft-body-input" style={{ marginBottom: 0 }}>
                  {copy.bodyLabel}
                </label>
                <span
                  style={{
                    fontSize: 11.5,
                    fontVariantNumeric: "tabular-nums",
                    fontWeight: 600,
                    color: bodyExceeded
                      ? "var(--danger-text)"
                      : bodyNearLimit
                        ? "var(--warn-text)"
                        : "var(--text-muted)",
                  }}
                >
                  {copy.charCount(bodyLen, limits.bodyMax)}
                </span>
              </div>
              <textarea
                id="draft-body-input"
                className="mac-input"
                rows={7}
                disabled={busy}
                value={body}
                placeholder={copy.bodyPlaceholder}
                onChange={(e) => setBody(e.target.value)}
                style={{ resize: "vertical", minHeight: 140, lineHeight: 1.55 }}
              />
            </div>

            <div>
              <label className="mac-label" htmlFor="draft-tags-input">
                {copy.tagsLabel}
              </label>
              <input
                id="draft-tags-input"
                className="mac-input"
                type="text"
                disabled={busy}
                value={tagsInput}
                placeholder={copy.tagsPlaceholder}
                onChange={(e) => setTagsInput(e.target.value)}
              />
              <div className="mac-row" style={{ marginTop: 7, gap: 6, flexWrap: "wrap" }}>
                <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  {copy.presetTopics}
                </span>
                {PRESET_TOPIC_CHIPS[locale].map((chip) => {
                  const active = parsedTags.some(
                    (tag) => tag.toLowerCase() === chip.toLowerCase(),
                  );
                  return (
                    <button
                      key={chip}
                      type="button"
                      disabled={busy}
                      onClick={() => togglePresetTag(chip)}
                      style={{
                        border: active
                          ? "1px solid var(--accent)"
                          : "1px solid var(--border-strong)",
                        background: active ? "var(--accent-soft)" : "var(--bg-surface-subtle)",
                        color: active ? "var(--accent-text)" : "var(--text-secondary)",
                        borderRadius: 999,
                        padding: "2px 9px",
                        fontSize: 11.5,
                        fontWeight: active ? 600 : 500,
                        cursor: busy ? "not-allowed" : "pointer",
                      }}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mac-label" htmlFor="draft-followup-input">
                {copy.followUpLabel}
              </label>
              <input
                id="draft-followup-input"
                className="mac-input"
                type="text"
                disabled={busy}
                value={followUpComment}
                placeholder={copy.followUpPlaceholder}
                onChange={(e) => setFollowUpComment(e.target.value)}
              />
            </div>

            <div>
              <div className="mac-between" style={{ marginBottom: 5 }}>
                <label className="mac-label" htmlFor="draft-media-input" style={{ marginBottom: 0 }}>
                  {copy.mediaLabel}
                </label>
                {parsedMediaPaths.length > 0 && (
                  <span className="mac-pill neutral">
                    {copy.mediaCount(parsedMediaPaths.length)}
                  </span>
                )}
              </div>
              <textarea
                id="draft-media-input"
                className="mac-input"
                rows={2}
                disabled={busy}
                value={mediaPathsText}
                placeholder={copy.mediaPlaceholder}
                onChange={(e) => setMediaPathsText(e.target.value)}
                style={{
                  resize: "vertical",
                  fontFamily:
                    '"SF Mono", "JetBrains Mono", "Cascadia Code", Consolas, monospace',
                  fontSize: 12,
                }}
              />
            </div>

            {validationError && <div className="mac-alert danger">{validationError}</div>}

            <div
              className="mac-between"
              style={{
                paddingTop: 12,
                marginTop: 4,
                borderTop: "1px solid var(--border)",
              }}
            >
              <div className="mac-row">
                {isEditing && draft && onDelete && (
                  <>
                    <button
                      type="button"
                      className="mac-btn danger"
                      disabled={busy}
                      onClick={handleDeleteClick}
                    >
                      {confirmDelete ? copy.confirmDelete : copy.deleteDraft}
                    </button>
                    {confirmDelete && (
                      <button
                        type="button"
                        className="mac-btn subtle"
                        disabled={busy}
                        onClick={() => setConfirmDelete(false)}
                      >
                        {copy.cancelDelete}
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="mac-row">
                {isEditing && draft && onResubmit && (
                  <button
                    type="button"
                    className="mac-btn ok"
                    disabled={busy || !body.trim()}
                    onClick={() => void handleSaveAndResubmit()}
                  >
                    {copy.resubmit}
                  </button>
                )}
                <button
                  type="button"
                  className="mac-btn"
                  disabled={busy}
                  onClick={onClose}
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  className="mac-btn primary"
                  disabled={busy || !body.trim()}
                >
                  {busy ? copy.saving : isEditing ? copy.save : copy.create}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default DraftEditorModal;
