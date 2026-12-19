import {
formatPlatformName
} from "../../i18n";
import { Icons,PlatformIcon } from "../../platforms";
import { BookIcon } from "./AppearanceIcons";
import { sanitizeDetailText } from "./copy";
import type { useSettingsView } from "./useSettingsView";

type Props = ReturnType<typeof useSettingsView>["bridgeSection"];

export function BridgeSection({
  hasEmbeddedDesktop, c, onOpenGuide, embeddedState, lang, bridgeStatus, allBridgeTabs,
  isPro,
}: Props) {
  return (
    <div className="mac-stack">
      {hasEmbeddedDesktop && (
        <section
          className="mac-card mac-stack-sm"
          style={{
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          <div className="mac-between" style={{ gap: 10, flexWrap: "wrap" }}>
            <div className="mac-row" style={{ gap: 8, flexWrap: "wrap" }}>
              <strong style={{ fontSize: 15 }}>{c.embeddedActiveTitle}</strong>
              <span className="mac-pill ok">
                <span className="status-dot ok" />
                {c.embeddedActiveBadge}
              </span>
            </div>
            <button type="button" className="mac-btn primary" onClick={onOpenGuide}>
              <BookIcon size={14} />
              <span>{c.openGuide}</span>
            </button>
          </div>

          <p className="mac-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}>
            {c.embeddedActiveDesc}
          </p>

          {embeddedState && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 10,
              }}
            >
              <div className="metric-chip">
                <span>{c.embeddedCurrentLabel}</span>
                <strong>
                  {embeddedState.activePlatform
                    ? formatPlatformName(lang, embeddedState.activePlatform)
                    : "-"}
                </strong>
              </div>
              <div className="metric-chip">
                <span>{c.embeddedLoadedLabel}</span>
                <div className="mac-row" style={{ gap: 5, marginTop: 3, flexWrap: "wrap" }}>
                  {embeddedState.loadedPlatforms.length === 0 ? (
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      {c.embeddedNoneLoaded}
                    </span>
                  ) : (
                    embeddedState.loadedPlatforms.map((pid) => (
                      <span key={pid} className="mac-pill ok">
                        {formatPlatformName(lang, pid)}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {(() => {
        const externalBridgeContent = (
          <div className="mac-stack-sm">
            {!hasEmbeddedDesktop && (
              <div className="mac-between" style={{ gap: 10, flexWrap: "wrap" }}>
                <div className="mac-row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 15 }}>{c.bridgeTitle}</strong>
                  <span
                    className={`mac-pill ${
                      (bridgeStatus?.connectedClients ?? 0) > 0 ? "ok" : "neutral"
                    }`}
                  >
                    <span
                      className={`status-dot ${
                        (bridgeStatus?.connectedClients ?? 0) > 0 ? "ok" : "warn"
                      }`}
                    />
                    {(bridgeStatus?.connectedClients ?? 0) > 0
                      ? c.bridgeReadyText(
                          bridgeStatus?.connectedClients ?? 0,
                          allBridgeTabs.length,
                        )
                      : c.bridgeOfflineText}
                  </span>
                </div>
                <button type="button" className="mac-btn primary" onClick={onOpenGuide}>
                  <BookIcon size={14} />
                  <span>{c.openGuide}</span>
                </button>
              </div>
            )}

            {/* 3-step visual setup guide */}
            <div
              style={{
                padding: "12px 14px",
                borderRadius: 10,
                background: "var(--bg-subtle, var(--bg-surface-subtle))",
                border: "1px solid var(--border-subtle, var(--border))",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <strong style={{ fontSize: 13 }}>{c.bridgeStepsTitle}</strong>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 10,
                }}
              >
                {c.bridgeSteps.map((step) => (
                  <div
                    key={step.num}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 9,
                      background: "var(--bg-card, var(--bg-surface))",
                      border: "1px solid var(--border-subtle, var(--border))",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <div className="mac-row" style={{ gap: 7 }}>
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: "50%",
                          background: "var(--accent-soft)",
                          color: "var(--accent-text)",
                          fontSize: 11.5,
                          fontWeight: 700,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {step.num}
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 600 }}>{step.title}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 10,
              }}
            >
              <div className="metric-chip">
                <span>{c.connectedClients}</span>
                <strong style={{ fontVariantNumeric: "tabular-nums" }}>
                  {bridgeStatus?.connectedClients ?? 0}
                </strong>
              </div>
              <div className="metric-chip">
                <span>{c.activePlatforms}</span>
                <div className="mac-row" style={{ gap: 5, marginTop: 3, flexWrap: "wrap" }}>
                  {(bridgeStatus?.platforms ?? []).length === 0 ? (
                    <span className="mac-muted">-</span>
                  ) : (
                    (bridgeStatus?.platforms ?? []).map((pid) => (
                      <span key={pid} className="mac-pill ok">
                        <PlatformIcon platform={pid} size={11} />
                        {formatPlatformName(lang, pid)}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {(bridgeStatus?.clients ?? []).length === 0 ? (
              <div className="mac-empty">{c.noBridgeClients}</div>
            ) : isPro ? (
              <div className="mac-stack-sm">
                {(bridgeStatus?.clients ?? []).map((client) => (
                  <article
                    key={client.clientId}
                    className="mac-stack-sm"
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: "var(--bg-subtle, var(--bg-surface-subtle))",
                      border: "1px solid var(--border-subtle, var(--border))",
                    }}
                  >
                    <div className="mac-between">
                      <div className="mac-row" style={{ gap: 8 }}>
                        <Icons.Plug size={14} />
                        <strong style={{ fontSize: 13.5 }}>{client.clientId}</strong>
                      </div>
                      <div
                        className="mac-row mac-muted"
                        style={{ gap: 10, fontSize: 11.5, fontVariantNumeric: "tabular-nums" }}
                      >
                        <span>
                          {c.clientConnectedAt}
                          {new Date(client.connectedAt).toLocaleTimeString()}
                        </span>
                        {client.lastPingAt && (
                          <span>
                            {c.clientLastPing}
                            {new Date(client.lastPingAt).toLocaleTimeString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="mac-label">{c.activeTabs}</div>
                      {client.tabs.length === 0 ? (
                        <div className="mac-muted" style={{ fontSize: 12 }}>
                          {c.noTabs}
                        </div>
                      ) : (
                        <div className="mac-stack-sm" style={{ gap: 6 }}>
                          {client.tabs.map((tab) => (
                            <div
                              key={`${client.clientId}-${tab.tabId}`}
                              className="mac-between"
                              style={{
                                padding: "6px 10px",
                                borderRadius: 8,
                                background: "var(--bg-card, var(--bg-surface))",
                                border: "1px solid var(--border-subtle, var(--border))",
                                fontSize: 12,
                              }}
                            >
                              <div className="mac-row" style={{ gap: 6, minWidth: 0 }}>
                                <span className="mac-pill accent">
                                  <PlatformIcon platform={tab.platform} size={11} />
                                  {formatPlatformName(lang, tab.platform)}
                                </span>
                                <span
                                  style={{
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    color: "var(--text-primary, var(--text))",
                                  }}
                                >
                                  {sanitizeDetailText(lang, tab.title || tab.url)}
                                </span>
                              </div>
                              <span
                                className="mac-muted"
                                style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}
                              >
                                #{tab.tabId}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mac-stack-sm">
                <div className="mac-label">{c.activeTabs}</div>
                {allBridgeTabs.length === 0 ? (
                  <div className="mac-muted" style={{ fontSize: 12.5 }}>
                    {c.noTabs}
                  </div>
                ) : (
                  <div className="mac-stack-sm" style={{ gap: 6 }}>
                    {allBridgeTabs.map((tab, idx) => (
                      <div
                        key={`${tab.platform}-${tab.tabId}-${idx}`}
                        className="mac-between"
                        style={{
                          padding: "8px 11px",
                          borderRadius: 8,
                          background: "var(--bg-subtle, var(--bg-surface-subtle))",
                          border: "1px solid var(--border-subtle, var(--border))",
                          fontSize: 12.5,
                          gap: 10,
                        }}
                      >
                        <div className="mac-row" style={{ gap: 8, minWidth: 0 }}>
                          <span className="mac-pill accent">
                            <PlatformIcon platform={tab.platform} size={11} />
                            {formatPlatformName(lang, tab.platform)}
                          </span>
                          <span
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              color: "var(--text-primary, var(--text))",
                            }}
                            title={sanitizeDetailText(lang, tab.title || tab.url)}
                          >
                            {sanitizeDetailText(lang, tab.title || tab.url)}
                          </span>
                        </div>
                        <span className="mac-pill ok" style={{ flexShrink: 0 }}>
                          {c.tabConnectedBadge}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );

        if (hasEmbeddedDesktop) {
          return (
            <details
              className="mac-card"
              style={{
                background: "var(--bg-card, var(--bg-surface))",
                border: "1px solid var(--border-subtle, var(--border))",
              }}
            >
              <summary
                style={{
                  cursor: "pointer",
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  userSelect: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span>{c.externalBridgeFallbackTitle}</span>
                <span
                  className={`mac-pill ${
                    (bridgeStatus?.connectedClients ?? 0) > 0 ? "ok" : "neutral"
                  }`}
                >
                  {(bridgeStatus?.connectedClients ?? 0) > 0
                    ? c.bridgeReadyText(
                        bridgeStatus?.connectedClients ?? 0,
                        allBridgeTabs.length,
                      )
                    : c.bridgeOfflineText}
                </span>
              </summary>
              <div style={{ marginTop: 14 }}>{externalBridgeContent}</div>
            </details>
          );
        }

        return (
          <section
            className="mac-card mac-stack-sm"
            style={{
              background: "var(--bg-card, var(--bg-surface))",
              border: "1px solid var(--border-subtle, var(--border))",
            }}
          >
            {externalBridgeContent}
          </section>
        );
      })()}
    </div>
  );
}
