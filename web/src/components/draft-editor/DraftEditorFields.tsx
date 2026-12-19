import type { PlatformId } from "../../api";
import { MANUAL_REVIEW_WARNING } from "../../../../src/shared/platform-rules";
import { formatWarningText } from "../../i18n";
import { ALL_PLATFORMS } from "../../platforms";
import { PRESET_TOPIC_CHIPS } from "./copy";
import type { useDraftEditor } from "./useDraftEditor";

type Props = NonNullable<ReturnType<typeof useDraftEditor>>["fields"];

export function DraftEditorFields({
  draft, locale, busy, isEditing, t, platform, setPlatform, accountId, setAccountId, title,
  setTitle, body, setBody, tagsInput, setTagsInput, followUpComment, setFollowUpComment,
  mediaPathsText, setMediaPathsText, validationError, platformAccounts, parsedTags,
  parsedMediaPaths, limits, titleLen, bodyLen, titleExceeded, titleNearLimit, bodyExceeded,
  bodyNearLimit, compliancePills, copy, togglePresetTag,
}: Props) {
  return (
    <>
      {(!isEditing || !draft?.accountId) && (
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
              disabled={busy || isEditing}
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
              {isEditing && platformAccounts.length > 0 && <option value="">{locale === "zh" ? "选择目标账号" : "Select an account"}</option>}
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

      {(compliancePills.length > 0 || (draft?.warnings.length ?? 0) > 0) && (
        <div className="mac-row" style={{ gap: 6, flexWrap: "wrap" }}>
          {compliancePills.map((pill, idx) => (
            <span key={idx} className={`mac-pill ${pill.tone}`}>
              {pill.text}
            </span>
          ))}
          {draft?.warnings.filter((warning) => warning !== MANUAL_REVIEW_WARNING).map((warning, idx) => (
            <span key={`warn-${idx}`} className="mac-pill warn">
              {formatWarningText(locale, warning)}
            </span>
          ))}
        </div>
      )}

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
    </>
  );
}
