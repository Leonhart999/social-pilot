import { ChevronRight, Image as ImageIcon } from "lucide-react";
import { TOKENS } from "./elements";
import type { PreviewModel } from "./model";

export function WechatPreview({
  title, body, mediaPaths, lang, meta, cleanTags, bodyPlaceholder, titlePlaceholder,
  frameStyle, previewHeader,
}: PreviewModel) {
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
          <ImageIcon size={24} strokeWidth={1.7} aria-hidden="true" />
          <span style={{ fontSize: 11, fontWeight: 600 }}>
            {mediaPaths.length > 0
              ? lang === "zh"
                ? `已选 ${mediaPaths.length} 图`
                : `${mediaPaths.length} media`
              : lang === "zh"
                ? "封面 2.35:1"
                : "Cover 2.35:1"}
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
            <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
