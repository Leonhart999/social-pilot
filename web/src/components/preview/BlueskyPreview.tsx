import { Heart, MessageCircle, Repeat2 } from "lucide-react";
import { TOKENS, renderHighlightedBody, AvatarCircle, CharCounterRing, MediaPlaceholderStrip, ActionIconRow } from "./elements";
import type { PreviewModel } from "./model";

export function BlueskyPreview({
  body, mediaPaths, lang, meta, resolvedAuthor, normalizedHandle, cleanTags, bodyPlaceholder,
  nowLabel, frameStyle, previewHeader,
}: PreviewModel) {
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
            { label: lang === "zh" ? "回复" : "Reply", icon: <MessageCircle size={14} strokeWidth={1.75} aria-hidden="true" /> },
            { label: lang === "zh" ? "转帖" : "Repost", icon: <Repeat2 size={14} strokeWidth={1.75} aria-hidden="true" /> },
            { label: lang === "zh" ? "点赞" : "Like", icon: <Heart size={14} strokeWidth={1.75} aria-hidden="true" /> },
          ]}
        />
      </div>
    </div>
  );
}
