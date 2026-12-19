import { Heart, Image as ImageIcon } from "lucide-react";
import { TOKENS, AvatarCircle } from "./elements";
import type { PreviewModel } from "./model";

export function RedNotePreview({
  title, body, mediaPaths, lang, meta, resolvedAuthor, cleanTags, bodyPlaceholder,
  titlePlaceholder, frameStyle, previewHeader,
}: PreviewModel) {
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
          <ImageIcon size={24} strokeWidth={1.7} aria-hidden="true" />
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
              <Heart size={13} strokeWidth={1.8} aria-hidden="true" />
              <span>{lang === "zh" ? "赞" : "Like"}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
