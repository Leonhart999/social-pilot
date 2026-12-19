import { Triangle } from "lucide-react";
import { TOKENS, AvatarCircle } from "./elements";
import type { PreviewModel } from "./model";

export function ZhihuPreview({
  title, body, lang, meta, resolvedAuthor, normalizedHandle, cleanTags, bodyPlaceholder,
  titlePlaceholder, frameStyle, previewHeader,
}: PreviewModel) {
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
            <Triangle size={10} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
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
