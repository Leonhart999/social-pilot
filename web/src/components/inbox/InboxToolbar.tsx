import { Search } from "lucide-react";
import type { PlatformId } from "../../api";
import { needsReply } from "../../workspace";
import { ALL_PLATFORMS, Icons, PlatformIcon } from "../../platforms";
import { formatPlatformName } from "../../i18n";
import { STATUS_OPTIONS } from "./labels";
import type { useInbox } from "./useInbox";

function SearchIcon({ size = 14 }: { size?: number }) {
  return <Search size={size} strokeWidth={1.9} aria-hidden="true" />;
}

type Props = ReturnType<typeof useInbox>["toolbar"];

export function InboxToolbar({
  lang, accounts, inbox, busyKey, onTriageAll, autoExecuteL0, onSyncAccount, isPro, c,
  proCopy, isBusy, search, setSearch, platformFilter, setPlatformFilter, statusFilter,
  setStatusFilter, injectionOnly, setInjectionOnly, creatorFilter, setCreatorFilter,
  setSyncAccountId, effectiveSyncAccountId, injectionCount, showBlockedFilterButton,
}: Props) {
  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
        </div>
        <div className="mac-row">
          {accounts.length > 0 && (
            <div className="mac-row" style={{ gap: 6 }}>
              <select
                className="mac-input"
                aria-label={c.syncAccount}
                style={{ width: 170, height: 32, padding: "4px 9px" }}
                value={effectiveSyncAccountId}
                onChange={(e) => setSyncAccountId(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {formatPlatformName(lang, acc.platform)} · {acc.handle}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="mac-btn"
                disabled={isBusy || !effectiveSyncAccountId}
                onClick={() => void onSyncAccount(effectiveSyncAccountId).catch(() => {})}
              >
                <Icons.Refresh size={13} />
                <span>{c.syncAccount}</span>
              </button>
            </div>
          )}

          {isPro && autoExecuteL0 && <span className="mac-pill warn">{proCopy.autoL0}</span>}
          <button
            type="button"
            className="mac-btn primary"
            disabled={isBusy}
            onClick={() => void onTriageAll(isPro ? autoExecuteL0 : false).catch(() => {})}
          >
            <Icons.ShieldCheck size={14} />
            <span>{busyKey === "triage-all" ? c.triagingAll : c.triageAll}</span>
          </button>
        </div>
      </div>

      {!isPro ? <div className="mac-between creator-filters">
        <div className="mac-segmented">
          {(["pending", "replied", "all"] as const).map(value => {
            const count = inbox.filter(c => (platformFilter === "all" || c.platform === platformFilter) && needsReply(c)).length;
            return <button key={value} className={`seg-btn ${creatorFilter === value ? "active" : ""}`} aria-pressed={creatorFilter === value} onClick={() => setCreatorFilter(value)}>
              {value === "pending" ? (lang === "zh" ? "待回复" : "Needs reply") : c.statusLabels[value]}
              {value === "pending" && count > 0 && <span className="seg-count">{count}</span>}
            </button>;
          })}
        </div>
        <div className="mac-row">
          <input className="mac-input" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={c.searchPlaceholder} aria-label={c.searchPlaceholder}/>
          <select className="mac-input" aria-label={c.platformAria} value={platformFilter} onChange={e => setPlatformFilter(e.target.value as PlatformId | "all")}>
            <option value="all">{lang === "zh" ? "全部平台" : "All platforms"}</option>
            {ALL_PLATFORMS.filter(id => platformFilter === id || inbox.some(c => c.platform === id)).map(id => <option key={id} value={id}>{formatPlatformName(lang, id)}</option>)}
          </select>
        </div>
      </div> : (
      <div
        className="mac-card mac-stack-sm"
        style={{
          background: "var(--bg-card, var(--bg-surface))",
          border: "1px solid var(--border-subtle, var(--border))",
        }}
      >
        <div className="mac-row" style={{ gap: 10 }}>
          <div style={{ position: "relative", flex: 1, minWidth: 220 }}>
            <span
              style={{
                position: "absolute",
                left: 10,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
                display: "inline-flex",
                pointerEvents: "none",
              }}
            >
              <SearchIcon size={14} />
            </span>
            <input
              type="search"
              className="mac-input"
              style={{ paddingLeft: 32 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={c.searchPlaceholder}
              aria-label={c.searchPlaceholder}
            />
          </div>

          {showBlockedFilterButton && (
            <button
              type="button"
              className={`mac-btn ${injectionOnly ? "danger" : ""}`}
              aria-pressed={injectionOnly}
              onClick={() => setInjectionOnly((v) => !v)}
            >
              <Icons.ShieldAlert size={14} />
              <span>{c.blockedOnly}</span>
              <span
                className={`mac-pill ${injectionCount > 0 ? "danger" : "neutral"}`}
                style={{ fontVariantNumeric: "tabular-nums", padding: "0 6px" }}
              >
                {injectionCount}
              </span>
            </button>
          )}
        </div>

        {/* Platform Filter Pills */}
        <div className="mac-segmented" role="tablist" aria-label={c.platformAria} style={{ flexWrap: "wrap" }}>
          <button
            type="button"
            role="tab"
            aria-selected={platformFilter === "all"}
            className={`seg-btn ${platformFilter === "all" ? "active" : ""}`}
            onClick={() => setPlatformFilter("all")}
          >
            {c.all}{" "}
            <span className="seg-count" style={{ fontVariantNumeric: "tabular-nums" }}>
              {inbox.length}
            </span>
          </button>
          {ALL_PLATFORMS.map((pid) => {
            const count = inbox.filter((item) => item.platform === pid).length;
            return (
              <button
                key={pid}
                type="button"
                role="tab"
                aria-selected={platformFilter === pid}
                className={`seg-btn ${platformFilter === pid ? "active" : ""}`}
                onClick={() => setPlatformFilter(pid)}
              >
                <PlatformIcon platform={pid} size={12} />
                <span>{formatPlatformName(lang, pid)}</span>
                <span className="seg-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status Filter Pills */}
        <div className="mac-row" style={{ gap: 6 }}>
          {STATUS_OPTIONS.map((st) => {
            const count =
              st === "all" ? inbox.length : inbox.filter((item) => item.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                className={`mac-btn ${active ? "primary" : "subtle"}`}
                style={{ height: 27, padding: "0 10px", fontSize: 12 }}
                aria-pressed={active}
                onClick={() => setStatusFilter(st)}
              >
                <span>{c.statusLabels[st]}</span>
                <span style={{ opacity: 0.8, fontVariantNumeric: "tabular-nums" }}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>)}
    </>
  );
}
