import { MessageCircle, Share, ThumbsUp } from "lucide-react";
import { TOKENS, renderHighlightedBody, AvatarCircle, MediaPlaceholderStrip, ActionIconRow } from "./elements";
import type { PreviewModel } from "./model";

export function BilibiliPreview({
  title, body, mediaPaths, lang, meta, resolvedAuthor, cleanTags, bodyPlaceholder, nowLabel,
  frameStyle, previewHeader,
}: PreviewModel) {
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
            { label: lang === "zh" ? "转发" : "Share", icon: <Share size={14} strokeWidth={1.75} aria-hidden="true" /> },
            { label: lang === "zh" ? "评论" : "Comment", icon: <MessageCircle size={14} strokeWidth={1.75} aria-hidden="true" /> },
            { label: lang === "zh" ? "点赞" : "Like", icon: <ThumbsUp size={14} strokeWidth={1.75} aria-hidden="true" /> },
          ]}
        />
      </div>
    </div>
  );
}
