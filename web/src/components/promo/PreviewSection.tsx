import { formatPlatformName } from "../../i18n";
import { PlatformIcon } from "../../platforms";
import { PlatformPreview } from "../PlatformPreview";
import type { usePromoStudioView } from "./usePromoStudioView";

type Props = ReturnType<typeof usePromoStudioView>["previewSection"];

export function PreviewSection({
  c, previewMode, setPreviewMode, latestDraftForPreview, targetPlatforms,
  effectivePreviewPlatform, setPreviewPlatform, lang, previewSource, activePersona,
}: Props) {
  return (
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
                <span>{formatPlatformName(lang, pid)}</span>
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
  );
}
