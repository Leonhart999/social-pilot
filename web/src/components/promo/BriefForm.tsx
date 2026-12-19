import { formatPlatformName } from "../../i18n";
import { ALL_PLATFORMS,Icons,PLATFORM_META,PlatformIcon } from "../../platforms";
import { PRESET_TAGS } from "./copy";
import { XIcon } from "./PromoIcons";
import type { usePromoStudioView } from "./usePromoStudioView";

type Props = ReturnType<typeof usePromoStudioView>["briefForm"];

export function BriefForm({
  setPreviewMode, handleGenerate, c, handleFillExample, targetPlatforms, title, setTitle,
  summary, setSummary, url, setUrl, effectivePersonaId, setPersonaId, personas,
  highlightsText, setHighlightsText, lang, tags, toggleTag, customTagInput,
  setCustomTagInput, addCustomTag, setTags, mediaInput, setMediaInput, addMediaPath,
  mediaPaths, setMediaPaths, setTargetPlatforms, togglePlatform, selectedAccounts, isBusy,
  busyKey,
}: Props) {
  return (
    <form
      onChange={() => setPreviewMode("brief")}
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
            {c.proBriefCardTitle}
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
                  aria-label={lang === "zh" ? `移除标签 #${tag}` : `Remove #${tag}`}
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
                    aria-label={lang === "zh" ? `移除媒体 ${mp}` : `Remove ${mp}`}
                  >
                    <XIcon size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>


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
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{formatPlatformName(lang, pid)}{active && selectedAccounts.get(pid) ? ` · ${selectedAccounts.get(pid)?.handle}` : ""}</span>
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
            {busyKey === "generate-promo" ? c.proGeneratingBtn : c.proGenerateBtn}
          </span>
        </button>
      </div>
    </form>
  );
}
