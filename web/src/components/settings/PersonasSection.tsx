import {
formatCommentCategory
} from "../../i18n";
import { Icons } from "../../platforms";
import { emptyPersonaForm } from "./personaForm";
import type { useSettingsView } from "./useSettingsView";

const AUTO_REPLY_PRESETS = ["praise", "question", "bug_report", "feature_request", "general"] as const;

type Props = ReturnType<typeof useSettingsView>["personasSection"];

export function PersonasSection({
  c, isBusy, setCreatingNewPersona, setPersonaForm, setPersonaDirtyId, personas,
  creatingNewPersona, activePersona, setSelectedPersonaId, handleSavePersona, effectiveForm,
  updateFormField, isPro, toggleAutoReplyCategory, lang, onDeletePersona,
}: Props) {
  return (
    <div className="mac-stack">
      <section
        className="mac-card mac-stack-sm"
        style={{
          background: "var(--bg-card, var(--bg-surface))",
          border: "1px solid var(--border-subtle, var(--border))",
        }}
      >
        <div className="mac-between">
          <strong style={{ fontSize: 15 }}>{c.personasTitle}</strong>
          <button
            type="button"
            className="mac-btn primary"
            disabled={isBusy}
            onClick={() => {
              setCreatingNewPersona(true);
              setPersonaForm(emptyPersonaForm());
              setPersonaDirtyId(null);
            }}
          >
            {c.newPersona}
          </button>
        </div>

        <div className="mac-row" style={{ gap: 8, flexWrap: "wrap" }}>
          {personas.map((p) => {
            const active = !creatingNewPersona && activePersona?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`mac-btn ${active ? "primary" : ""}`}
                onClick={() => {
                  setCreatingNewPersona(false);
                  setSelectedPersonaId(p.id);
                  setPersonaDirtyId(null);
                }}
              >
                <span>{p.name}</span>
                {p.isDefault && (
                  <span
                    className="mac-pill neutral"
                    style={{
                      padding: "0 6px",
                      fontSize: 10.5,
                      background: active ? "rgba(255,255,255,0.2)" : undefined,
                      color: active ? "#ffffff" : undefined,
                    }}
                  >
                    {c.defaultBadge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {(creatingNewPersona || activePersona) && (
        <form
          onSubmit={(e) => void handleSavePersona(e)}
          className="mac-card mac-stack-sm"
          style={{
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          <div className="mac-between">
            <strong style={{ fontSize: 15 }}>
              {creatingNewPersona ? c.creatingPersona : c.personaEditorTitle}
            </strong>
            {creatingNewPersona && personas.length > 0 && (
              <button
                type="button"
                className="mac-btn subtle"
                onClick={() => setCreatingNewPersona(false)}
              >
                {c.cancel}
              </button>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 10,
            }}
          >
            <div>
              <label className="mac-label" htmlFor="persona-name">
                {c.labelName}
              </label>
              <input
                id="persona-name"
                className="mac-input"
                value={effectiveForm.name}
                placeholder={c.placeholderName}
                onChange={(e) => updateFormField("name", e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mac-label" htmlFor="persona-bio">
                {c.labelBio}
              </label>
              <input
                id="persona-bio"
                className="mac-input"
                value={effectiveForm.bio}
                placeholder={c.placeholderBio}
                onChange={(e) => updateFormField("bio", e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="mac-label" htmlFor="persona-tone">
              {c.labelTone}
            </label>
            <textarea
              id="persona-tone"
              className="mac-input"
              rows={2}
              value={effectiveForm.toneGuidelines}
              placeholder={c.placeholderTone}
              onChange={(e) => updateFormField("toneGuidelines", e.target.value)}
            />
          </div>

          <div>
            <label className="mac-label" htmlFor="persona-faq">
              {c.labelFaq}
            </label>
            <textarea
              id="persona-faq"
              className="mac-input"
              rows={3}
              value={effectiveForm.projectFaq}
              placeholder={c.placeholderFaq}
              onChange={(e) => updateFormField("projectFaq", e.target.value)}
            />
          </div>

          <div>
            <label className="mac-label" htmlFor="persona-examples">
              {c.labelStyleExamples}
            </label>
            <textarea
              id="persona-examples"
              className="mac-input"
              rows={3}
              value={effectiveForm.styleExamplesText}
              placeholder={c.placeholderStyleExamples}
              onChange={(e) => updateFormField("styleExamplesText", e.target.value)}
            />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: isPro
                ? "repeat(auto-fit, minmax(220px, 1fr))"
                : "minmax(0, 1fr)",
              gap: 10,
            }}
          >
            <div>
              <label className="mac-label" htmlFor="persona-banned">
                {c.labelBannedWords}
              </label>
              <input
                id="persona-banned"
                className="mac-input"
                value={effectiveForm.bannedWordsText}
                placeholder={c.placeholderBannedWords}
                onChange={(e) => updateFormField("bannedWordsText", e.target.value)}
              />
            </div>
            {isPro && (
              <div>
                <label className="mac-label" htmlFor="persona-autoreply">
                  {c.labelAutoReplyCats}
                </label>
                <input
                  id="persona-autoreply"
                  className="mac-input"
                  value={effectiveForm.autoReplyCategoriesText}
                  onChange={(e) =>
                    updateFormField("autoReplyCategoriesText", e.target.value)
                  }
                />
              </div>
            )}
          </div>

          <div>
            {!isPro && <div className="mac-label">{c.labelAutoReplyCats}</div>}
            <div className="mac-row" style={{ gap: 6, flexWrap: "wrap" }}>
              {AUTO_REPLY_PRESETS.map((cat) => {
                const active = effectiveForm.autoReplyCategoriesText
                  .split(/[,，]/)
                  .map((s) => s.trim())
                  .includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`mac-pill ${active ? "accent" : "neutral"}`}
                    style={{ border: "none", cursor: "pointer" }}
                    onClick={() => toggleAutoReplyCategory(cat)}
                  >
                    {formatCommentCategory(lang, cat)}
                  </button>
                );
              })}
            </div>
          </div>

          <label
            className="mac-row"
            style={{ gap: 6, fontSize: 13, cursor: "pointer", userSelect: "none" }}
          >
            <input
              type="checkbox"
              checked={effectiveForm.isDefault}
              onChange={(e) => updateFormField("isDefault", e.target.checked)}
            />
            <span>{c.labelIsDefault}</span>
          </label>

          <div className="mac-between" style={{ paddingTop: 6 }}>
            <button
              type="submit"
              className="mac-btn primary"
              disabled={isBusy || !effectiveForm.name.trim()}
            >
              <Icons.Check size={14} />
              <span>{creatingNewPersona ? c.createPersona : c.savePersona}</span>
            </button>

            {!creatingNewPersona && activePersona && (
              <button
                type="button"
                className="mac-btn danger"
                disabled={isBusy || personas.length <= 1}
                onClick={() => {
                  const targetId = activePersona.id;
                  void onDeletePersona(targetId)
                    .then(() => {
                      setPersonaDirtyId(null);
                    })
                    .catch(() => {});
                }}
              >
                {c.deletePersona}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
