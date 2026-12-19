import { ALL_PLATFORMS, Icons, PlatformIcon } from "../../platforms";
import { formatPlatformName } from "../../i18n";
import type { useApprovals } from "./useApprovals";

type Props = ReturnType<typeof useApprovals>["toolbar"];

export function ApprovalToolbar({
  lang, approvals, isPro, c, proCopy, isBusy, setStatusTab, platformFilter, setPlatformFilter,
  setSelectedIds, batchNote, setBatchNote, visibleTabs, effectiveStatusTab, counts,
  visiblePendingIds, activeSelectedIds, allVisiblePendingSelected, toggleSelectAllVisible,
  handleBatch,
}: Props) {
  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
        </div>
      </div>

      {/* Status Filter Tabs + Platform Filter */}
      <div
        className="mac-card mac-stack-sm"
        style={{
          background: "var(--bg-card, var(--bg-surface))",
          border: "1px solid var(--border-subtle, var(--border))",
        }}
      >
        <div className="mac-between">
          <div className="mac-segmented" role="tablist" aria-label={c.title} style={{ flexWrap: "wrap" }}>
            {visibleTabs.filter(tab => isPro || tab === "pending" || tab === "all" || counts[tab] || effectiveStatusTab === tab).map((tab) => {
              const highlightFailed = !isPro && tab === "failed" && counts.failed > 0;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={effectiveStatusTab === tab}
                  className={`seg-btn ${effectiveStatusTab === tab ? "active" : ""}`}
                  style={
                    highlightFailed && effectiveStatusTab !== tab
                      ? { color: "var(--danger, #dc2626)" }
                      : undefined
                  }
                  onClick={() => { setSelectedIds([]); setStatusTab(tab); }}
                >
                  <span>{c.tabLabels[tab]}</span>
                  <span
                    className="seg-count"
                    style={{
                      fontVariantNumeric: "tabular-nums",
                      ...(highlightFailed
                        ? { color: "var(--danger, #dc2626)", fontWeight: 600 }
                        : {}),
                    }}
                  >
                    {counts[tab]}
                  </span>
                </button>
              );
            })}
          </div>

          {isPro && visiblePendingIds.length > 0 && (
            <label
              className="mac-row"
              style={{
                gap: 6,
                fontSize: 12.5,
                color: "var(--text-secondary)",
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              <input
                type="checkbox"
                checked={allVisiblePendingSelected}
                onChange={toggleSelectAllVisible}
              />
              <span>{c.selectAllPending}</span>
            </label>
          )}
        </div>

        <div className="mac-row" style={{ gap: 6 }}>
          <button
            type="button"
            className={`mac-btn ${platformFilter === "all" ? "primary" : "subtle"}`}
            style={{ height: 27, padding: "0 10px", fontSize: 12 }}
            onClick={() => { setSelectedIds([]); setPlatformFilter("all"); }}
          >
            {c.allPlatforms}
          </button>
          {ALL_PLATFORMS.filter(pid => isPro || approvals.some(a => a.platform === pid)).map((pid) => {
            const active = platformFilter === pid;
            return (
              <button
                key={pid}
                type="button"
                className={`mac-btn ${active ? "primary" : "subtle"}`}
                style={{ height: 27, padding: "0 10px", fontSize: 12 }}
                onClick={() => { setSelectedIds([]); setPlatformFilter(pid); }}
              >
                <PlatformIcon platform={pid} size={11} />
                <span>{formatPlatformName(lang, pid)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Batch Action Bar */}
      {isPro && activeSelectedIds.length > 0 && (
        <div
          className="mac-card mac-between"
          role="region"
          aria-label={c.selectedCount(activeSelectedIds.length)}
          style={{
            position: "sticky",
            top: 8,
            zIndex: 10,
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--accent)",
          }}
        >
          <div className="mac-row" style={{ gap: 10, flex: 1 }}>
            <span className="mac-pill accent" style={{ fontVariantNumeric: "tabular-nums" }}>
              {c.selectedCount(activeSelectedIds.length)}
            </span>
            {isPro && (
              <input
                className="mac-input"
                style={{ maxWidth: 320, height: 32 }}
                value={batchNote}
                onChange={(e) => setBatchNote(e.target.value)}
                placeholder={proCopy.batchNotePlaceholder}
                aria-label={proCopy.batchNotePlaceholder}
              />
            )}
          </div>
          <div className="mac-row" style={{ gap: 6 }}>
            <button
              type="button"
              className="mac-btn ok"
              disabled={isBusy}
              onClick={() => void handleBatch("approve")}
            >
              <Icons.Check size={13} />
              <span>{c.batchApprove}</span>
            </button>
            <button
              type="button"
              className="mac-btn danger"
              disabled={isBusy}
              onClick={() => void handleBatch("reject")}
            >
              <span>{c.batchReject}</span>
            </button>
            <button
              type="button"
              className="mac-btn subtle"
              disabled={isBusy}
              onClick={() => setSelectedIds([])}
            >
              <span>{c.clearSelection}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
