import React from "react";
import type { PlatformId } from "../api";
import { PLATFORM_META, PlatformIcon } from "../platforms";

export interface PlatformPreviewProps {
  platform: PlatformId;
  title?: string | null;
  body: string;
  tags?: string[];
  mediaPaths?: string[];
  authorName?: string;
  authorHandle?: string;
  lang: "zh" | "en";
}

const PLATFORM_ZH_NAMES: Record<PlatformId, string> = {
  x: "X (Twitter)",
  bluesky: "Bluesky",
  xiaohongshu: "小红书",
  zhihu: "知乎",
  bilibili: "哔哩哔哩",
  wechat_mp: "微信公众号",
};

const TOKENS = {
  bgCard: "var(--bg-card, var(--bg-surface, #ffffff))",
  bgSubtle: "var(--bg-subtle, var(--bg-surface-subtle, #f4f4f5))",
  borderSubtle: "var(--border-subtle, var(--border, rgba(0, 0, 0, 0.08)))",
  borderStrong: "var(--border-strong, rgba(0, 0, 0, 0.14))",
  textPrimary: "var(--text-primary, var(--text, #18181b))",
  textSecondary: "var(--text-secondary, #52525b)",
  textMuted: "var(--text-muted, #71717a)",
  accent: "var(--accent, #2563eb)",
  accentSoft: "var(--accent-soft, rgba(37, 99, 235, 0.10))",
  accentText: "var(--accent-text, #005bb5)",
  ok: "var(--ok, #16a34a)",
  warn: "var(--warn, #d97706)",
  danger: "var(--danger, #dc2626)",
  radiusSm: "var(--radius-sm, 6px)",
  radiusMd: "var(--radius-md, 10px)",
  radiusLg: "var(--radius-lg, 14px)",
};

function renderHighlightedBody(text: string, accentColor: string): React.ReactNode {
  const parts = text.split(/(#[^\s#]+|@[a-zA-Z0-9._-]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("#") || part.startsWith("@")) {
      return (
        <span key={idx} style={{ color: accentColor, fontWeight: 500 }}>
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function AvatarCircle({
  name,
  accent,
  size = 36,
}: {
  name: string;
  accent: string;
  size?: number;
}) {
  const initial = (name.trim().charAt(0) || "S").toUpperCase();
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: accent,
        color: "#ffffff",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: Math.round(size * 0.42),
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {initial}
    </span>
  );
}

function CharCounterRing({
  length,
  limit,
}: {
  length: number;
  limit: number;
}) {
  const ratio = limit > 0 ? length / limit : 0;
  const clamped = Math.min(1, Math.max(0, ratio));
  const over = length > limit;
  const near = !over && ratio >= 0.85;
  const color = over ? TOKENS.danger : near ? TOKENS.warn : TOKENS.accent;
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontSize: 11,
        fontWeight: 600,
        fontVariantNumeric: "tabular-nums",
        color: over ? TOKENS.danger : near ? TOKENS.warn : TOKENS.textMuted,
      }}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke={TOKENS.borderSubtle}
          strokeWidth="2.2"
        />
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 10 10)"
        />
      </svg>
      <span>
        {length} / {limit}
      </span>
    </span>
  );
}

function MediaPlaceholderStrip({
  mediaPaths,
  lang,
}: {
  mediaPaths: string[];
  lang: "zh" | "en";
}) {
  if (mediaPaths.length === 0) return null;
  const shown = mediaPaths.slice(0, 3);
  const extra = mediaPaths.length - shown.length;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          shown.length === 1 ? "1fr" : shown.length === 2 ? "1fr 1fr" : "1fr 1fr 1fr",
        gap: 6,
      }}
    >
      {shown.map((path, i) => {
        const filename = path.split(/[\\/]/).pop() || path;
        return (
          <div
            key={`${path}-${i}`}
            style={{
              height: shown.length === 1 ? 132 : 84,
              borderRadius: TOKENS.radiusSm,
              background: TOKENS.bgSubtle,
              border: `1px solid ${TOKENS.borderSubtle}`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              padding: 8,
              color: TOKENS.textMuted,
              fontSize: 11,
              overflow: "hidden",
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path d="M21 16l-5-5-6 6-3-3-4 4" />
            </svg>
            <span
              style={{
                maxWidth: "100%",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={path}
            >
              {i === shown.length - 1 && extra > 0
                ? lang === "zh"
                  ? `+${extra} 个附件`
                  : `+${extra} more`
                : filename}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ActionIconRow({
  items,
}: {
  items: Array<{ label: string; path: string }>;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 8,
        borderTop: `1px solid ${TOKENS.borderSubtle}`,
        color: TOKENS.textMuted,
        fontSize: 11,
      }}
    >
      {items.map((item) => (
        <span
          key={item.label}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
          }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={item.path} />
          </svg>
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}

export function PlatformPreview({
  platform,
  title,
  body,
  tags = [],
  mediaPaths = [],
  authorName,
  authorHandle,
  lang,
}: PlatformPreviewProps) {
  const meta = PLATFORM_META[platform];
  const platformLabel = lang === "zh" ? PLATFORM_ZH_NAMES[platform] : meta.name;
  const resolvedAuthor =
    authorName?.trim() || (lang === "zh" ? "SocialPilot 创作者" : "SocialPilot Creator");
  const resolvedHandle =
    authorHandle?.trim() ||
    (platform === "bluesky" ? "@creator.bsky.social" : "@socialpilot");
  const normalizedHandle = resolvedHandle.startsWith("@")
    ? resolvedHandle
    : `@${resolvedHandle}`;
  const cleanTags = tags.map((t) => t.replace(/^#+/, "").trim()).filter(Boolean);
  const bodyPlaceholder =
    lang === "zh" ? "在此输入正文以实时预览平台排版效果..." : "Type post body to preview native layout...";
  const titlePlaceholder =
    lang === "zh" ? "未填写标题" : "Untitled post";
  const nowLabel = lang === "zh" ? "刚刚" : "Just now";

  const frameStyle: React.CSSProperties = {
    background: TOKENS.bgCard,
    border: `1px solid ${TOKENS.borderSubtle}`,
    borderRadius: TOKENS.radiusLg,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  };

  const previewHeader = (rightSlot?: React.ReactNode) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        padding: "8px 12px",
        background: TOKENS.bgSubtle,
        borderBottom: `1px solid ${TOKENS.borderSubtle}`,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          fontSize: 11,
          fontWeight: 600,
          color: TOKENS.textSecondary,
        }}
      >
        <span
          style={{
            color:
              platform === "x"
                ? "var(--platform-x-fg)"
                : platform === "zhihu"
                  ? TOKENS.accentText
                  : meta.accent,
            display: "inline-flex",
          }}
        >
          <PlatformIcon platform={platform} size={13} />
        </span>
        <span>
          {platformLabel} · {lang === "zh" ? "原生预览" : "Native Preview"}
        </span>
      </div>
      {rightSlot}
    </div>
  );

  // 1. X (Twitter)
  if (platform === "x") {
    const tagSuffix =
      cleanTags.length > 0 && !cleanTags.every((t) => body.includes(`#${t}`))
        ? cleanTags
        : [];
    return (
      <div style={frameStyle}>
        {previewHeader(<CharCounterRing length={body.length} limit={280} />)}
        <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <AvatarCircle name={resolvedAuthor} accent={meta.accent} size={38} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: TOKENS.textPrimary }}>
                {resolvedAuthor}
              </div>
              <div style={{ fontSize: 12, color: TOKENS.textMuted }}>
                {normalizedHandle} · {nowLabel}
              </div>
            </div>
          </div>

          <div
            style={{
              fontSize: 14,
              lineHeight: 1.5,
              color: body ? TOKENS.textPrimary : TOKENS.textMuted,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {body ? renderHighlightedBody(body, TOKENS.accentText) : bodyPlaceholder}
          </div>

          {tagSuffix.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 13 }}>
              {tagSuffix.map((tag) => (
                <span key={tag} style={{ color: TOKENS.accentText, fontWeight: 500 }}>
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <MediaPlaceholderStrip mediaPaths={mediaPaths} lang={lang} />

          <ActionIconRow
            items={[
              { label: lang === "zh" ? "回复" : "Reply", path: "M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 20l1.4-4.2A8.4 8.4 0 1 1 21 11.5Z" },
              { label: lang === "zh" ? "转发" : "Repost", path: "M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" },
              { label: lang === "zh" ? "喜欢" : "Like", path: "M12 20.5s-7.5-4.7-9.2-9.2C1.6 8.2 3.8 5 7 5c1.9 0 3.6 1 5 2.7C13.4 6 15.1 5 17 5c3.2 0 5.4 3.2 4.2 6.3-1.7 4.5-9.2 9.2-9.2 9.2Z" },
              { label: lang === "zh" ? "分享" : "Share", path: "M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" },
            ]}
          />
        </div>
      </div>
    );
  }

  // 2. Bluesky
  if (platform === "bluesky") {
    return (
      <div style={frameStyle}>
        {previewHeader(<CharCounterRing length={body.length} limit={300} />)}
        <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <AvatarCircle name={resolvedAuthor} accent={meta.accent} size={38} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: TOKENS.textPrimary }}>
                {resolvedAuthor}
              </div>
              <div style={{ fontSize: 12, color: TOKENS.textMuted }}>
                {normalizedHandle} · {nowLabel}
              </div>
            </div>
          </div>

          <div
            style={{
              fontSize: 14,
              lineHeight: 1.5,
              color: body ? TOKENS.textPrimary : TOKENS.textMuted,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {body ? renderHighlightedBody(body, meta.accent) : bodyPlaceholder}
          </div>

          {cleanTags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {cleanTags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: meta.accent,
                    background: meta.tintLight,
                    padding: "2px 8px",
                    borderRadius: 999,
                  }}
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <MediaPlaceholderStrip mediaPaths={mediaPaths} lang={lang} />

          <ActionIconRow
            items={[
              { label: lang === "zh" ? "回复" : "Reply", path: "M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 20l1.4-4.2A8.4 8.4 0 1 1 21 11.5Z" },
              { label: lang === "zh" ? "转帖" : "Repost", path: "M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" },
              { label: lang === "zh" ? "点赞" : "Like", path: "M12 20.5s-7.5-4.7-9.2-9.2C1.6 8.2 3.8 5 7 5c1.9 0 3.6 1 5 2.7C13.4 6 15.1 5 17 5c3.2 0 5.4 3.2 4.2 6.3-1.7 4.5-9.2 9.2-9.2 9.2Z" },
            ]}
          />
        </div>
      </div>
    );
  }

  // 3. Xiaohongshu (RedNote)
  if (platform === "xiaohongshu") {
    const titleLen = (title ?? "").length;
    const titleOver = titleLen > 20;
    return (
      <div style={frameStyle}>
        {previewHeader(
          <span
            style={{
              fontSize: 11,
              fontVariantNumeric: "tabular-nums",
              color: titleOver ? TOKENS.danger : TOKENS.textMuted,
              fontWeight: 600,
            }}
          >
            {lang === "zh" ? "标题" : "Title"} {titleLen}/20
          </span>,
        )}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(128px, 160px) 1fr",
            gap: 14,
            padding: 14,
            alignItems: "start",
          }}
        >
          {/* 3:4 Cover Placeholder */}
          <div
            style={{
              aspectRatio: "3 / 4",
              width: "100%",
              borderRadius: TOKENS.radiusMd,
              background: `linear-gradient(155deg, ${meta.tintLight} 0%, ${TOKENS.bgSubtle} 100%)`,
              border: `1px solid ${TOKENS.borderSubtle}`,
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              padding: 10,
              color: meta.accent,
              textAlign: "center",
            }}
          >
            {mediaPaths.length > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  padding: "2px 7px",
                  borderRadius: 999,
                  background: "rgba(0, 0, 0, 0.58)",
                  color: "#ffffff",
                  fontSize: 10,
                  fontWeight: 600,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                1 / {mediaPaths.length}
              </span>
            )}
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2.5" />
              <circle cx="8.5" cy="9.5" r="1.5" />
              <path d="M21 16l-5-5-6 6-3-3-4 4" />
            </svg>
            <span style={{ fontSize: 11, fontWeight: 600 }}>
              {lang === "zh" ? "3:4 笔记封面" : "3:4 Note Cover"}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
            <div
              style={{
                fontSize: 15,
                fontWeight: 700,
                lineHeight: 1.35,
                color: title ? TOKENS.textPrimary : TOKENS.textMuted,
              }}
            >
              {title || titlePlaceholder}
            </div>

            <div
              style={{
                fontSize: 13,
                lineHeight: 1.55,
                color: body ? TOKENS.textSecondary : TOKENS.textMuted,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                maxHeight: 120,
                overflow: "hidden",
              }}
            >
              {body || bodyPlaceholder}
            </div>

            {cleanTags.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {cleanTags.map((tag) => (
                  <span
                    key={tag}
                    style={{
                      fontSize: 11,
                      fontWeight: 500,
                      color: meta.accent,
                      background: meta.tintLight,
                      padding: "2px 8px",
                      borderRadius: 999,
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div
              style={{
                marginTop: "auto",
                paddingTop: 8,
                borderTop: `1px solid ${TOKENS.borderSubtle}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: 11,
                color: TOKENS.textMuted,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <AvatarCircle name={resolvedAuthor} accent={meta.accent} size={20} />
                <span style={{ color: TOKENS.textSecondary, fontWeight: 500 }}>
                  {resolvedAuthor}
                </span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8.2 3.8 5 7 5c1.9 0 3.6 1 5 2.7C13.4 6 15.1 5 17 5c3.2 0 5.4 3.2 4.2 6.3-1.7 4.5-9.2 9.2-9.2 9.2Z" />
                </svg>
                <span>{lang === "zh" ? "赞" : "Like"}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. Zhihu
  if (platform === "zhihu") {
    return (
      <div style={frameStyle}>
        {previewHeader(
          <span style={{ fontSize: 11, color: TOKENS.textMuted, fontVariantNumeric: "tabular-nums" }}>
            {body.length} {lang === "zh" ? "字" : "chars"}
          </span>,
        )}
        <div style={{ padding: 15, display: "flex", flexDirection: "column", gap: 10 }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              lineHeight: 1.35,
              color: title ? TOKENS.textPrimary : TOKENS.textMuted,
            }}
          >
            {title || titlePlaceholder}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <AvatarCircle name={resolvedAuthor} accent={meta.accent} size={24} />
            <span style={{ fontSize: 12, fontWeight: 600, color: TOKENS.textPrimary }}>
              {resolvedAuthor}
            </span>
            <span style={{ fontSize: 11, color: TOKENS.textMuted }}>{normalizedHandle}</span>
          </div>

          <div
            style={{
              fontSize: 13,
              lineHeight: 1.65,
              color: body ? TOKENS.textSecondary : TOKENS.textMuted,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              maxHeight: 150,
              overflow: "hidden",
            }}
          >
            {body || bodyPlaceholder}
          </div>

          {cleanTags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {cleanTags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: 11,
                    fontWeight: 500,
                    color: TOKENS.accentText,
                    background: TOKENS.accentSoft,
                    padding: "3px 9px",
                    borderRadius: 999,
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              paddingTop: 8,
              borderTop: `1px solid ${TOKENS.borderSubtle}`,
              fontSize: 11,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 10px",
                borderRadius: TOKENS.radiusSm,
                background: TOKENS.accentSoft,
                color: TOKENS.accentText,
                fontWeight: 600,
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 4l9 14H3L12 4Z" />
              </svg>
              <span>{lang === "zh" ? "赞同" : "Upvote"}</span>
            </span>
            <span style={{ color: TOKENS.textMuted }}>
              {lang === "zh" ? "评论 · 收藏 · 分享" : "Comment · Save · Share"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // 5. Bilibili
  if (platform === "bilibili") {
    return (
      <div style={frameStyle}>
        {previewHeader(
          <span style={{ fontSize: 11, color: TOKENS.textMuted, fontVariantNumeric: "tabular-nums" }}>
            {body.length} {lang === "zh" ? "字" : "chars"}
          </span>,
        )}
        <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <AvatarCircle name={resolvedAuthor} accent={meta.accent} size={36} />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: meta.accent }}>
                  {resolvedAuthor}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 600,
                    padding: "1px 6px",
                    borderRadius: 4,
                    background: meta.tintLight,
                    color: meta.accent,
                  }}
                >
                  UP
                </span>
              </div>
              <div style={{ fontSize: 11, color: TOKENS.textMuted }}>
                {nowLabel} · {lang === "zh" ? "动态投稿" : "Dynamic Post"}
              </div>
            </div>
          </div>

          {title && (
            <div style={{ fontSize: 15, fontWeight: 700, color: TOKENS.textPrimary }}>
              {title}
            </div>
          )}

          <div
            style={{
              fontSize: 13.5,
              lineHeight: 1.55,
              color: body ? TOKENS.textPrimary : TOKENS.textMuted,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {body ? renderHighlightedBody(body, meta.accent) : bodyPlaceholder}
          </div>

          {cleanTags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {cleanTags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: 11,
                    fontWeight: 500,
                    color: meta.accent,
                    background: meta.tintLight,
                    padding: "2px 8px",
                    borderRadius: 999,
                  }}
                >
                  #{tag}#
                </span>
              ))}
            </div>
          )}

          <MediaPlaceholderStrip mediaPaths={mediaPaths} lang={lang} />

          <ActionIconRow
            items={[
              { label: lang === "zh" ? "转发" : "Share", path: "M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" },
              { label: lang === "zh" ? "评论" : "Comment", path: "M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 20l1.4-4.2A8.4 8.4 0 1 1 21 11.5Z" },
              { label: lang === "zh" ? "点赞" : "Like", path: "M7 11v9H4v-9h3Zm2 9h8.2a2 2 0 0 0 1.9-1.5l1.3-5.2A2 2 0 0 0 18.5 11H14l.8-3.6a1.7 1.7 0 0 0-3.2-1L9 11v9Z" },
            ]}
          />
        </div>
      </div>
    );
  }

  // 6. WeChat MP
  const digest = body.trim().slice(0, 110) + (body.trim().length > 110 ? "..." : "");
  return (
    <div style={frameStyle}>
      {previewHeader(
        <span style={{ fontSize: 11, color: meta.accent, fontWeight: 600 }}>
          {lang === "zh" ? "草稿箱推送" : "Draft Box Push"}
        </span>,
      )}
      <div style={{ display: "flex", flexDirection: "column" }}>
        {/* Cover banner */}
        <div
          style={{
            height: 120,
            background: `linear-gradient(135deg, ${meta.tintLight} 0%, ${TOKENS.bgSubtle} 100%)`,
            borderBottom: `1px solid ${TOKENS.borderSubtle}`,
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            color: meta.accent,
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 16l-5-5-6 6-3-3-4 4" />
          </svg>
          <span style={{ fontSize: 11, fontWeight: 600 }}>
            {mediaPaths.length > 0
              ? lang === "zh"
                ? `封面图已选 (${mediaPaths.length} 个媒体)`
                : `Cover ready (${mediaPaths.length} media)`
              : lang === "zh"
                ? "公众号头图封面 (2.35:1)"
                : "Official Account Cover (2.35:1)"}
          </span>
        </div>

        <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          <div
            style={{
              fontSize: 15.5,
              fontWeight: 700,
              lineHeight: 1.4,
              color: title ? TOKENS.textPrimary : TOKENS.textMuted,
            }}
          >
            {title || titlePlaceholder}
          </div>

          <div
            style={{
              fontSize: 12.5,
              lineHeight: 1.6,
              color: digest ? TOKENS.textSecondary : TOKENS.textMuted,
            }}
          >
            {digest || bodyPlaceholder}
          </div>

          {cleanTags.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {cleanTags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: 11,
                    color: TOKENS.textSecondary,
                    background: TOKENS.bgSubtle,
                    border: `1px solid ${TOKENS.borderSubtle}`,
                    padding: "2px 7px",
                    borderRadius: TOKENS.radiusSm,
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div
            style={{
              marginTop: 4,
              paddingTop: 10,
              borderTop: `1px solid ${TOKENS.borderSubtle}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 12,
              color: TOKENS.textMuted,
            }}
          >
            <span>{lang === "zh" ? "阅读全文" : "Read more"}</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PlatformPreview;
