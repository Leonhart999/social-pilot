import {
translateStatus
} from "../../i18n";
import { DownloadIcon } from "./AppearanceIcons";
import type { useSettingsView } from "./useSettingsView";

type Props = ReturnType<typeof useSettingsView>["appearanceSection"];

export function AppearanceSection({
  t, onOpenGuide, lang, c, theme, onChangeTheme, isPro, density, onChangeDensity,
  onChangeLang, dashboard, isBusy, onExportWorkspace,
}: Props) {
  return (
    <div className="mac-stack">
      <div className="mac-between">
        <strong>SocialPilot {t.appVersion}</strong>
        <button className="mac-btn" onClick={onOpenGuide}>{lang === "zh" ? "使用指南" : "Quick guide"}</button>
      </div>

      <section
        className="mac-card mac-stack-sm"
        style={{
          background: "var(--bg-card, var(--bg-surface))",
          border: "1px solid var(--border-subtle, var(--border))",
        }}
      >
        <strong style={{ fontSize: 15 }}>{c.appearanceTitle}</strong>

        <div className="mac-between">
          <span style={{ fontSize: 13.5, fontWeight: 500 }}>{c.labelTheme}</span>
          <div className="mac-segmented" role="radiogroup" aria-label={c.labelTheme}>
            {(["light", "dark", "system"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={theme === mode}
                className={`seg-btn ${theme === mode ? "active" : ""}`}
                onClick={() => onChangeTheme(mode)}
              >
                {mode === "light"
                  ? c.themeLight
                  : mode === "dark"
                    ? c.themeDark
                    : c.themeSystem}
              </button>
            ))}
          </div>
        </div>

        {isPro && (
          <div className="mac-between">
            <span style={{ fontSize: 13.5, fontWeight: 500 }}>{c.labelDensity}</span>
            <div className="mac-segmented" role="radiogroup" aria-label={c.labelDensity}>
              {(["comfortable", "compact"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={density === d}
                  className={`seg-btn ${density === d ? "active" : ""}`}
                  onClick={() => onChangeDensity(d)}
                >
                  {d === "comfortable" ? c.densityComfortable : c.densityCompact}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mac-between">
          <span style={{ fontSize: 13.5, fontWeight: 500 }}>{c.labelLanguage}</span>
          <div className="mac-segmented" role="radiogroup" aria-label={c.labelLanguage}>
            <button
              type="button"
              role="radio"
              aria-checked={lang === "zh"}
              className={`seg-btn ${lang === "zh" ? "active" : ""}`}
              onClick={() => onChangeLang("zh")}
            >
              简体中文
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={lang === "en"}
              className={`seg-btn ${lang === "en" ? "active" : ""}`}
              onClick={() => onChangeLang("en")}
            >
              English
            </button>
          </div>
        </div>
      </section>

      {isPro && (
        <section
          className="mac-card mac-stack-sm"
          style={{
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          <strong style={{ fontSize: 15 }}>{c.runtimeTitle}</strong>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 10,
            }}
          >
            <div className="metric-chip">
              <span>{c.runtimeMode}</span>
              <strong>
                {dashboard?.llmMode ? translateStatus(t, dashboard.llmMode) : "-"}
              </strong>
            </div>
            <div className="metric-chip">
              <span>{c.runtimePrimary}</span>
              <strong style={{ fontSize: 13, wordBreak: "break-all" }}>
                {dashboard?.primaryModel ?? "-"}
              </strong>
            </div>
            <div className="metric-chip">
              <span>{c.runtimeTriage}</span>
              <strong style={{ fontSize: 13, wordBreak: "break-all" }}>
                {dashboard?.triageModel ?? "-"}
              </strong>
            </div>
          </div>
        </section>
      )}

      <section
        className="mac-card mac-between"
        style={{
          background: "var(--bg-card, var(--bg-surface))",
          border: "1px solid var(--border-subtle, var(--border))",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <strong style={{ fontSize: 15 }}>{c.exportTitle}</strong>
        <button
          type="button"
          className="mac-btn primary"
          disabled={isBusy}
          onClick={() => void onExportWorkspace().catch(() => {})}
        >
          <DownloadIcon size={14} />
          <span>{c.exportBtn}</span>
        </button>
      </section>
    </div>
  );
}
