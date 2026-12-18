import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  type ApprovalItem,
  type AuditLogEntry,
  type DashboardSummary,
  type InboxComment,
  type PersonaProfile,
  type PlatformId,
  type PostDraft,
  type SocialAccount,
} from "./api";
import { PlatformModuleView } from "./components/PlatformModuleView";
import { type Locale, MESSAGES, translateStatus } from "./i18n";
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "./platforms";

type WorkspaceTab = "overview" | "promo" | "inbox" | "approvals" | "settings";

type ActiveView =
  | { kind: "workspace"; tab: WorkspaceTab }
  | { kind: "platform"; platform: PlatformId };

function getInitialTheme(): "light" | "dark" {
  try {
    const saved = localStorage.getItem("social-pilot-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem("social-pilot-locale");
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    // ignore storage errors
  }
  return "zh";
}

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">(getInitialTheme);
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const t = MESSAGES[locale];

  const [view, setView] = useState<ActiveView>({ kind: "workspace", tab: "overview" });
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [drafts, setDrafts] = useState<PostDraft[]>([]);
  const [inbox, setInbox] = useState<InboxComment[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [audit, setAudit] = useState<AuditLogEntry[]>([]);
  const [personaDraft, setPersonaDraft] = useState<PersonaProfile | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedMcp, setCopiedMcp] = useState(false);

  // Cross-platform filters for Inbox & Approvals
  const [inboxFilter, setInboxFilter] = useState<PlatformId | "all">("all");
  const [approvalFilter, setApprovalFilter] = useState<PlatformId | "all">("all");

  // Promo form state
  const [promoTitle, setPromoTitle] = useState(() => MESSAGES[getInitialLocale()].defaultPromoTitle);
  const [promoSummary, setPromoSummary] = useState(
    () => MESSAGES[getInitialLocale()].defaultPromoSummary
  );
  const [promoUrl, setPromoUrl] = useState("https://github.com/Leonhart999/social-pilot");
  const [promoHighlights, setPromoHighlights] = useState(
    () => MESSAGES[getInitialLocale()].defaultPromoHighlights
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>([
    "x",
    "xiaohongshu",
    "zhihu",
    "wechat_mp",
  ]);

  // Comment simulation state
  const [simCommentText, setSimCommentText] = useState(
    () => MESSAGES[getInitialLocale()].defaultSimComment
  );
  const [simPlatform, setSimPlatform] = useState<PlatformId>("xiaohongshu");
  const [replyOverrides, setReplyOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("social-pilot-theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    try {
      localStorage.setItem("social-pilot-locale", locale);
    } catch {
      // ignore storage errors
    }
  }, [locale]);

  const refreshAll = useCallback(async () => {
    try {
      const [sum, accs, drs, cmt, appr, aud, pers] = await Promise.all([
        api.getDashboard(),
        api.getAccounts(),
        api.getDrafts(),
        api.getInbox(),
        api.getApprovals(),
        api.getAudit(),
        api.getPersonas(),
      ]);
      setSummary(sum);
      setAccounts(accs);
      setDrafts(drs);
      setInbox(cmt);
      setApprovals(appr);
      setAudit(aud);
      if (pers[0]) {
        setPersonaDraft((prev) => prev ?? pers[0]);
      }
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : String(err), isError: true });
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const runAction = async (fn: () => Promise<string>) => {
    setBusy(true);
    setNotice(null);
    try {
      const msg = await fn();
      setNotice({ text: msg });
      await refreshAll();
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : String(err), isError: true });
    } finally {
      setBusy(false);
    }
  };

  const togglePromoPlatform = (p: PlatformId) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const accountByPlatform = useMemo(() => {
    const map = new Map<PlatformId, SocialAccount>();
    for (const acc of accounts) {
      map.set(acc.platform, acc);
    }
    return map;
  }, [accounts]);

  const pendingApprovals = useMemo(
    () => approvals.filter((a) => a.status === "pending"),
    [approvals]
  );

  const filteredInbox = useMemo(
    () =>
      inbox
        .filter((c) => inboxFilter === "all" || c.platform === inboxFilter)
        .slice()
        .reverse(),
    [inbox, inboxFilter]
  );

  const filteredApprovals = useMemo(
    () =>
      pendingApprovals.filter(
        (a) => approvalFilter === "all" || a.platform === approvalFilter
      ),
    [pendingApprovals, approvalFilter]
  );

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        "social-pilot": {
          command: "node",
          args: ["D:/AI/projects/social-pilot/dist/mcp/server.js"],
          env: {
            SOCIAL_PILOT_DB: "D:/AI/projects/social-pilot/data/social-pilot.sqlite",
          },
        },
      },
    },
    null,
    2
  );

  const openPromoForPlatform = (platform: PlatformId) => {
    setSelectedPlatforms([platform]);
    setView({ kind: "workspace", tab: "promo" });
  };

  const handleCopyMcp = async () => {
    try {
      await navigator.clipboard.writeText(mcpSnippet);
      setCopiedMcp(true);
      setTimeout(() => setCopiedMcp(false), 1800);
    } catch {
      setNotice({ text: t.copyFailed, isError: true });
    }
  };

  const getStatusClass = (status?: SocialAccount["status"]) =>
    status === "connected" ? "ok" : status === "error" ? "danger" : "warn";

  return (
    <div className="mac-app">
      {/* Unified macOS + CC Switch Top Toolbar */}
      <header className="mac-toolbar">
        <div className="toolbar-brand">
          <span className="app-emblem" aria-hidden="true">
            <Icons.Grid size={15} />
          </span>
          <span className="app-title">SocialPilot</span>
          <span className="app-version">{t.appVersion}</span>
        </div>

        {/* CC Switch-inspired Segmented Platform Switcher */}
        <nav className="cc-switcher" aria-label={t.sidebarPlatforms}>
          <button
            className={`cc-switch-pill ${view.kind === "workspace" && view.tab === "overview" ? "active" : ""}`}
            onClick={() => setView({ kind: "workspace", tab: "overview" })}
          >
            <Icons.Grid size={13} />
            <span>{t.all}</span>
          </button>
          {ALL_PLATFORMS.map((pid) => {
            const meta = PLATFORM_META[pid];
            const pText = t.platforms[pid];
            const acc = accountByPlatform.get(pid);
            const active = view.kind === "platform" && view.platform === pid;
            return (
              <button
                key={pid}
                className={`cc-switch-pill ${active ? "active" : ""}`}
                onClick={() => setView({ kind: "platform", platform: pid })}
                title={pText.name}
              >
                <span
                  style={{
                    color: pid === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
                    display: "inline-flex",
                  }}
                >
                  <PlatformIcon platform={pid} size={13} />
                </span>
                <span>{pText.shortName}</span>
                <span className={`status-dot ${getStatusClass(acc?.status)}`} />
              </button>
            );
          })}
        </nav>

        <div className="toolbar-actions">
          <span
            className={`mac-pill ${(summary?.bridgeConnectedClients ?? 0) > 0 ? "ok" : "neutral"}`}
            title={t.browserBridge}
          >
            <Icons.Plug size={12} />
            <span>
              {t.bridgeLabel}: {summary?.bridgeConnectedClients ?? 0}
            </span>
          </span>
          <button
            className="mac-btn subtle"
            style={{ height: 28, padding: "0 9px", fontSize: 12 }}
            aria-label={locale === "zh" ? "Switch to English" : "切换为中文"}
            title={locale === "zh" ? "Switch to English" : "切换为中文"}
            onClick={() => setLocale((l) => (l === "zh" ? "en" : "zh"))}
          >
            {locale === "zh" ? "中 / EN" : "EN / 中"}
          </button>
          <button
            className="icon-btn"
            aria-label={t.refresh}
            title={t.refresh}
            disabled={busy}
            onClick={() => void refreshAll()}
          >
            <Icons.Refresh size={16} />
          </button>
          <button
            className="icon-btn"
            aria-label={theme === "dark" ? t.switchToLight : t.switchToDark}
            title={theme === "dark" ? t.switchToLight : t.switchToDark}
            onClick={() => setTheme((cur) => (cur === "dark" ? "light" : "dark"))}
          >
            {theme === "dark" ? <Icons.Sun size={16} /> : <Icons.Moon size={16} />}
          </button>
          <button
            className={`icon-btn ${view.kind === "workspace" && view.tab === "settings" ? "active" : ""}`}
            aria-label={t.settingsTitle}
            title={t.settingsTitle}
            onClick={() => setView({ kind: "workspace", tab: "settings" })}
          >
            <Icons.Sliders size={16} />
          </button>
        </div>
      </header>

      <div className="mac-body">
        {/* Left macOS Translucent Sidebar */}
        <aside className="mac-sidebar">
          <div className="sidebar-group">
            <div className="sidebar-heading">{t.sidebarWorkspace}</div>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "overview" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "overview" })}
            >
              <span className="sidebar-item-left">
                <Icons.Grid size={15} />
                <span>{t.navOverview}</span>
              </span>
              <span className="sidebar-count">{accounts.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "promo" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "promo" })}
            >
              <span className="sidebar-item-left">
                <Icons.Sparkles size={15} />
                <span>{t.navPromo}</span>
              </span>
              <span className="sidebar-count">{drafts.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "approvals" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "approvals" })}
            >
              <span className="sidebar-item-left">
                <Icons.ShieldCheck size={15} />
                <span>{t.navApprovals}</span>
              </span>
              <span className={`sidebar-count ${pendingApprovals.length ? "warn" : ""}`}>
                {pendingApprovals.length}
              </span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "inbox" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "inbox" })}
            >
              <span className="sidebar-item-left">
                <Icons.Inbox size={15} />
                <span>{t.navInbox}</span>
              </span>
              <span className="sidebar-count">{inbox.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "settings" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "settings" })}
            >
              <span className="sidebar-item-left">
                <Icons.Sliders size={15} />
                <span>{t.navSettings}</span>
              </span>
            </button>
          </div>

          <div className="sidebar-group">
            <div className="sidebar-heading">{t.sidebarPlatforms}</div>
            {ALL_PLATFORMS.map((pid) => {
              const meta = PLATFORM_META[pid];
              const pText = t.platforms[pid];
              const acc = accountByPlatform.get(pid);
              const pendingCount = pendingApprovals.filter((a) => a.platform === pid).length;
              const isSelected = view.kind === "platform" && view.platform === pid;
              return (
                <button
                  key={pid}
                  className={`sidebar-item ${isSelected ? "active" : ""}`}
                  onClick={() => setView({ kind: "platform", platform: pid })}
                >
                  <span className="sidebar-item-left">
                    <span
                      style={{
                        color: pid === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
                        display: "inline-flex",
                      }}
                    >
                      <PlatformIcon platform={pid} size={15} />
                    </span>
                    <span>{pText.name}</span>
                  </span>
                  <span className="mac-row" style={{ gap: 6 }}>
                    {pendingCount > 0 && <span className="sidebar-count warn">{pendingCount}</span>}
                    <span className={`status-dot ${getStatusClass(acc?.status)}`} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="sidebar-footer">
            <div className="sidebar-footer-row">
              <span>{t.aiEngine}</span>
              <strong>{summary ? translateStatus(t, summary.llmMode) : "..."}</strong>
            </div>
            <div className="sidebar-footer-row">
              <span>{t.blockedThreats}</span>
              <strong style={{ color: (summary?.blockedThreats ?? 0) > 0 ? "var(--danger)" : undefined }}>
                {summary?.blockedThreats ?? 0}
              </strong>
            </div>
          </div>
        </aside>

        {/* Main Content Canvas */}
        <main className="mac-main">
          <div className="mac-container">
            {notice && (
              <div className={`mac-toast ${notice.isError ? "error" : ""}`} role="status">
                <span>{notice.text}</span>
                <button
                  className="mac-btn subtle"
                  style={{ height: 24, padding: "0 8px", fontSize: 11 }}
                  onClick={() => setNotice(null)}
                >
                  {t.dismiss}
                </button>
              </div>
            )}

            {/* Single Platform Module Workspace */}
            {view.kind === "platform" && (
              <PlatformModuleView
                platform={view.platform}
                account={accountByPlatform.get(view.platform)}
                drafts={drafts}
                approvals={approvals}
                inbox={inbox}
                audit={audit}
                busy={busy}
                theme={theme}
                locale={locale}
                t={t}
                replyOverrides={replyOverrides}
                setReplyOverrides={setReplyOverrides}
                runAction={runAction}
                onOpenPromoForPlatform={openPromoForPlatform}
              />
            )}

            {/* Overview: KPI Strip + CC Switch Modular Platform Grid */}
            {view.kind === "workspace" && view.tab === "overview" && (
              <div className="mac-stack">
                <div className="page-header">
                  <div>
                    <h1 className="page-title">{t.overviewTitle}</h1>
                    <p className="page-subtitle">{t.overviewSubtitle}</p>
                  </div>
                  <div className="mac-row">
                    <button
                      className="mac-btn"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const res = await api.triageAll(false);
                          return t.noticeTriagedAll(res.processed, res.approvalsCreated, res.blocked);
                        })
                      }
                    >
                      <Icons.ShieldCheck size={14} />
                      <span>{t.triageInboxBtn}</span>
                    </button>
                    <button
                      className="mac-btn primary"
                      onClick={() => setView({ kind: "workspace", tab: "promo" })}
                    >
                      <Icons.Sparkles size={14} />
                      <span>{t.newPromoBtn}</span>
                    </button>
                  </div>
                </div>

                <div className="kpi-strip">
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">{t.kpiConnected}</span>
                    <span className="kpi-tile-value">
                      {summary?.accountsConnected ?? 0} / {summary?.accountsTotal ?? ALL_PLATFORMS.length}
                    </span>
                  </div>
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">{t.kpiPending}</span>
                    <span
                      className="kpi-tile-value"
                      style={{ color: (summary?.pendingApprovals ?? 0) > 0 ? "var(--warn)" : undefined }}
                    >
                      {summary?.pendingApprovals ?? 0}
                    </span>
                  </div>
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">{t.kpiPublished}</span>
                    <span className="kpi-tile-value">{summary?.draftsPublished ?? 0}</span>
                  </div>
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">{t.kpiBlocked}</span>
                    <span
                      className="kpi-tile-value"
                      style={{ color: (summary?.blockedThreats ?? 0) > 0 ? "var(--danger)" : undefined }}
                    >
                      {summary?.blockedThreats ?? 0}
                    </span>
                  </div>
                </div>

                <div className="platform-grid">
                  {ALL_PLATFORMS.map((pid) => {
                    const meta = PLATFORM_META[pid];
                    const pText = t.platforms[pid];
                    const acc = accountByPlatform.get(pid);
                    const pDrafts = drafts.filter((d) => d.platform === pid).length;
                    const pInbox = inbox.filter((c) => c.platform === pid).length;
                    const pPending = pendingApprovals.filter((a) => a.platform === pid).length;
                    const statusCls = getStatusClass(acc?.status);

                    return (
                      <article
                        key={pid}
                        className={`platform-module-card ${acc?.status === "connected" ? "connected" : ""}`}
                      >
                        <div className="mac-between">
                          <div className="mac-row" style={{ gap: 11 }}>
                            <div
                              className="platform-squircle"
                              style={{
                                background: theme === "dark" ? meta.tintDark : meta.tintLight,
                                color: pid === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
                              }}
                            >
                              <PlatformIcon platform={pid} size={18} />
                            </div>
                            <div>
                              <div className="platform-card-title">{pText.name}</div>
                              <div className="platform-card-sub">
                                {acc ? `${acc.displayName} · ${acc.handle}` : t.notConfigured}
                              </div>
                            </div>
                          </div>
                          <span className={`mac-pill ${statusCls}`}>
                            <span className={`status-dot ${statusCls}`} />
                            {translateStatus(t, acc?.status ?? "offline")}
                          </span>
                        </div>

                        <div className="mac-row" style={{ gap: 6 }}>
                          <span className={`mac-pill ${meta.channelType === "official_api" ? "accent" : "neutral"}`}>
                            {meta.channelType === "official_api" ? t.officialApi : t.browserBridge}
                          </span>
                        </div>

                        <div className="platform-rule-line">{pText.ruleHint}</div>

                        <div className="platform-card-metrics">
                          <div className="metric-chip">
                            <span>{t.metricDrafts}</span>
                            <strong>{pDrafts}</strong>
                          </div>
                          <div className="metric-chip">
                            <span>{t.metricInbox}</span>
                            <strong>{pInbox}</strong>
                          </div>
                          <div className="metric-chip">
                            <span>{t.metricPending}</span>
                            <strong style={{ color: pPending ? "var(--warn)" : undefined }}>
                              {pPending}
                            </strong>
                          </div>
                        </div>

                        {acc?.lastError && <div className="mac-alert danger">{acc.lastError}</div>}

                        <div className="platform-card-footer">
                          <div className="mac-row" style={{ gap: 6 }}>
                            {acc && (
                              <>
                                <button
                                  className="mac-btn subtle"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await api.verifyAccount(acc.id);
                                      return t.noticeVerified(pText.name);
                                    })
                                  }
                                >
                                  {t.btnVerify}
                                </button>
                                <button
                                  className="mac-btn subtle"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await api.syncComments(acc.id);
                                      return t.noticeSynced(pText.name);
                                    })
                                  }
                                >
                                  {t.btnSync}
                                </button>
                              </>
                            )}
                          </div>
                          <button
                            className="mac-btn primary"
                            onClick={() => setView({ kind: "platform", platform: pid })}
                          >
                            <span>{t.btnOpen}</span>
                            <Icons.ArrowRight size={13} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Work-to-Promo Studio */}
            {view.kind === "workspace" && view.tab === "promo" && (
              <div className="mac-stack">
                <div className="page-header">
                  <div>
                    <h1 className="page-title">{t.promoTitle}</h1>
                    <p className="page-subtitle">{t.promoSubtitle}</p>
                  </div>
                </div>

                <div className="mac-card mac-stack-sm">
                  <div>
                    <label className="mac-label">{t.labelProjectTitle}</label>
                    <input
                      className="mac-input"
                      value={promoTitle}
                      onChange={(e) => setPromoTitle(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">{t.labelCoreSummary}</label>
                    <textarea
                      className="mac-input"
                      rows={3}
                      value={promoSummary}
                      onChange={(e) => setPromoSummary(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">{t.labelProjectUrl}</label>
                    <input
                      className="mac-input"
                      value={promoUrl}
                      onChange={(e) => setPromoUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">{t.labelHighlights}</label>
                    <textarea
                      className="mac-input"
                      rows={3}
                      value={promoHighlights}
                      onChange={(e) => setPromoHighlights(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">{t.labelTargetPlatforms}</label>
                    <div className="mac-row">
                      {ALL_PLATFORMS.map((p) => {
                        const pText = t.platforms[p];
                        const active = selectedPlatforms.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            className={`mac-btn ${active ? "primary" : ""}`}
                            onClick={() => togglePromoPlatform(p)}
                          >
                            <PlatformIcon platform={p} size={13} />
                            <span>{pText.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div style={{ paddingTop: 4 }}>
                    <button
                      className="mac-btn primary"
                      disabled={busy || selectedPlatforms.length === 0}
                      onClick={() =>
                        void runAction(async () => {
                          const res = await api.generatePromo({
                            title: promoTitle,
                            summary: promoSummary,
                            url: promoUrl,
                            highlights: promoHighlights
                              .split("\n")
                              .map((l) => l.trim())
                              .filter(Boolean),
                            targetPlatforms: selectedPlatforms,
                          });
                          return t.noticeGeneratedDrafts(
                            res.drafts.length,
                            res.model,
                            res.approvals.length
                          );
                        })
                      }
                    >
                      <Icons.Sparkles size={14} />
                      <span>{t.btnGenerateDrafts}</span>
                    </button>
                  </div>
                </div>

                <div className="mac-grid-2">
                  {drafts
                    .slice()
                    .reverse()
                    .map((d) => {
                      const meta = PLATFORM_META[d.platform];
                      const pText = t.platforms[d.platform];
                      return (
                        <article key={d.id} className="mac-card mac-stack-sm">
                          <div className="mac-between">
                            <div className="mac-row">
                              <span
                                style={{
                                  color: d.platform === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
                                  display: "inline-flex",
                                }}
                              >
                                <PlatformIcon platform={d.platform} size={15} />
                              </span>
                              <strong>{pText.name}</strong>
                            </div>
                            <div className="mac-row">
                              <span className="mac-pill neutral">{d.approvalTier}</span>
                              <span
                                className={`mac-pill ${
                                  d.status === "published" || d.status === "draft_pushed" ? "ok" : "warn"
                                }`}
                              >
                                {translateStatus(t, d.status)}
                              </span>
                            </div>
                          </div>
                          {d.title && (
                            <div className="draft-title">
                              {d.title} <span className="mac-muted">({t.charsUnit(d.title.length)})</span>
                            </div>
                          )}
                          <div className="draft-body">{d.body}</div>
                          {d.followUpComment && (
                            <div className="mac-callout">
                              <strong>{t.followUpReply}</strong>
                              {d.followUpComment}
                            </div>
                          )}
                          {d.warnings.length > 0 && (
                            <div className="mac-alert warn">{d.warnings.join(" | ")}</div>
                          )}
                        </article>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Unified Inbox */}
            {view.kind === "workspace" && view.tab === "inbox" && (
              <div className="mac-stack">
                <div className="page-header">
                  <div>
                    <h1 className="page-title">{t.inboxTitle}</h1>
                    <p className="page-subtitle">{t.inboxSubtitle}</p>
                  </div>
                  <button
                    className="mac-btn primary"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        const res = await api.triageAll(false);
                        return t.noticeTriagedAll(res.processed, res.approvalsCreated, res.blocked);
                      })
                    }
                  >
                    <Icons.ShieldCheck size={14} />
                    <span>{t.btnTriageAll}</span>
                  </button>
                </div>

                {/* Platform Filter Bar */}
                <div className="mac-segmented" role="tablist" aria-label={t.inboxTitle}>
                  <button
                    className={`seg-btn ${inboxFilter === "all" ? "active" : ""}`}
                    onClick={() => setInboxFilter("all")}
                  >
                    {t.all} <span className="seg-count">{inbox.length}</span>
                  </button>
                  {ALL_PLATFORMS.map((p) => (
                    <button
                      key={p}
                      className={`seg-btn ${inboxFilter === p ? "active" : ""}`}
                      onClick={() => setInboxFilter(p)}
                    >
                      {t.platforms[p].shortName}{" "}
                      <span className="seg-count">
                        {inbox.filter((c) => c.platform === p).length}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="mac-card mac-stack-sm">
                  <div className="mac-label" style={{ marginBottom: 0 }}>
                    {t.simulateGlobalTitle}
                  </div>
                  <div className="mac-row">
                    <select
                      className="mac-input"
                      style={{ width: 170 }}
                      value={simPlatform}
                      onChange={(e) => setSimPlatform(e.target.value as PlatformId)}
                    >
                      {ALL_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {t.platforms[p].name}
                        </option>
                      ))}
                    </select>
                    <input
                      className="mac-input"
                      style={{ flex: 1 }}
                      value={simCommentText}
                      onChange={(e) => setSimCommentText(e.target.value)}
                      placeholder={t.simulateGlobalPlaceholder}
                    />
                    <button
                      className="mac-btn primary"
                      disabled={busy || !simCommentText.trim()}
                      onClick={() =>
                        void runAction(async () => {
                          const c = await api.ingestComment({
                            accountId: `demo-${simPlatform}`,
                            platform: simPlatform,
                            externalCommentId: `sim-${Date.now()}`,
                            externalPostId: "demo-post",
                            externalPostTitle: "SocialPilot v0.1",
                            authorHandle: "@fan_tester",
                            authorName: "Fan Tester",
                            body: simCommentText,
                          });
                          await api.triageOne(c.id);
                          return t.noticeIngestedOne(t.platforms[simPlatform].name);
                        })
                      }
                    >
                      {t.btnIngestTriage}
                    </button>
                  </div>
                </div>

                <div className="mac-stack-sm">
                  {filteredInbox.length === 0 ? (
                    <div className="mac-card mac-empty">{t.emptyFilteredInbox}</div>
                  ) : (
                    filteredInbox.map((c) => {
                      const pText = t.platforms[c.platform];
                      return (
                        <article key={c.id} className="mac-card mac-stack-sm">
                          <div className="mac-between">
                            <div className="mac-row">
                              <strong>{c.authorName}</strong>
                              <span className="mac-muted">{c.authorHandle}</span>
                              <span className="mac-pill accent">
                                <PlatformIcon platform={c.platform} size={11} />
                                {pText.shortName}
                              </span>
                              {c.category && <span className="mac-pill neutral">{c.category}</span>}
                            </div>
                            <div className="mac-row">
                              <span
                                className={`mac-pill ${
                                  c.approvalTier === "L2_BLOCKED"
                                    ? "danger"
                                    : c.approvalTier === "L0_AUTO"
                                      ? "ok"
                                      : "warn"
                                }`}
                              >
                                {c.approvalTier}
                              </span>
                              <span className="mac-pill neutral">{translateStatus(t, c.status)}</span>
                            </div>
                          </div>
                          <div style={{ fontSize: 14 }}>{c.body}</div>
                          {c.injectionRisk && (
                            <div className="mac-alert danger">
                              {t.injectionBlockedPrefix}
                              {c.injectionReason ?? t.injectionFallbackReason}
                            </div>
                          )}
                          {c.suggestedReply && (
                            <div className="mac-callout">
                              <strong>{t.aiSuggestedReply}</strong>
                              {c.suggestedReply}
                            </div>
                          )}
                          {c.repliedText && (
                            <div className="mac-pill ok" style={{ alignSelf: "flex-start" }}>
                              {t.repliedPrefix}
                              {c.repliedText}
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Approval Queue & Audit Log */}
            {view.kind === "workspace" && view.tab === "approvals" && (
              <div className="mac-stack">
                <div className="page-header">
                  <div>
                    <h1 className="page-title">{t.approvalsTitle}</h1>
                    <p className="page-subtitle">{t.approvalsSubtitle}</p>
                  </div>
                </div>

                <div className="mac-segmented" role="tablist" aria-label={t.approvalsTitle}>
                  <button
                    className={`seg-btn ${approvalFilter === "all" ? "active" : ""}`}
                    onClick={() => setApprovalFilter("all")}
                  >
                    {t.all} <span className="seg-count">{pendingApprovals.length}</span>
                  </button>
                  {ALL_PLATFORMS.map((p) => (
                    <button
                      key={p}
                      className={`seg-btn ${approvalFilter === p ? "active" : ""}`}
                      onClick={() => setApprovalFilter(p)}
                    >
                      {t.platforms[p].shortName}{" "}
                      <span className="seg-count">
                        {pendingApprovals.filter((a) => a.platform === p).length}
                      </span>
                    </button>
                  ))}
                </div>

                {filteredApprovals.length === 0 ? (
                  <div className="mac-card mac-empty">{t.emptyApprovals}</div>
                ) : (
                  filteredApprovals.map((item) => {
                    const pText = t.platforms[item.platform];
                    const actionLabel = t.actionTypeMap[item.actionType] ?? item.actionType;
                    const defaultReply =
                      typeof item.payloadJson.replyText === "string" ? item.payloadJson.replyText : "";
                    const overrideVal = replyOverrides[item.id] ?? defaultReply;
                    return (
                      <article key={item.id} className="mac-card mac-stack-sm">
                        <div className="mac-between">
                          <div className="mac-row">
                            <span className="mac-pill accent">
                              <PlatformIcon platform={item.platform} size={11} />
                              {pText.name}
                            </span>
                            <span className="mac-pill neutral">{actionLabel}</span>
                            <span className="mac-pill warn">{item.tier}</span>
                          </div>
                          <span className="mac-muted" style={{ fontSize: 12 }}>
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div>{item.summary}</div>
                        {item.actionType === "reply_comment" && (
                          <div>
                            <label className="mac-label">{t.editableReplyLabel}</label>
                            <textarea
                              className="mac-input"
                              rows={2}
                              value={overrideVal}
                              onChange={(e) =>
                                setReplyOverrides((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                            />
                          </div>
                        )}
                        {item.warnings.length > 0 && (
                          <div className="mac-alert warn">{item.warnings.join(" | ")}</div>
                        )}
                        <div className="mac-row">
                          <button
                            className="mac-btn ok"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await api.approveAction(
                                  item.id,
                                  "Approved via Web Console",
                                  item.actionType === "reply_comment" ? overrideVal : undefined
                                );
                                return t.noticeExecuted(actionLabel, pText.name);
                              })
                            }
                          >
                            <Icons.Check size={14} />
                            <span>{t.btnApproveExecute}</span>
                          </button>
                          <button
                            className="mac-btn danger"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await api.rejectAction(item.id, "Rejected via Web Console");
                                return t.noticeRejected(item.id);
                              })
                            }
                          >
                            {t.btnReject}
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}

                <div className="mac-card mac-stack-sm">
                  <div className="mac-between">
                    <div className="mac-row">
                      <Icons.Clock size={15} />
                      <strong>{t.recentAuditTitle}</strong>
                    </div>
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      {t.showingLatest(Math.min(audit.length, 25))}
                    </span>
                  </div>
                  {audit.length === 0 ? (
                    <div className="mac-muted">{t.emptyAudit}</div>
                  ) : (
                    audit.slice(0, 25).map((entry) => (
                      <div key={entry.id} className="audit-row">
                        <div className="mac-row">
                          <span className={`mac-pill ${entry.status === "ok" ? "ok" : "danger"}`}>
                            {translateStatus(t, entry.status)}
                          </span>
                          <strong style={{ fontSize: 13 }}>{entry.action}</strong>
                          {entry.platform && (
                            <span className="mac-pill neutral">
                              {t.platforms[entry.platform].shortName}
                            </span>
                          )}
                          <span className="mac-muted" style={{ fontSize: 12 }}>
                            {t.byActor(entry.actor)}
                          </span>
                        </div>
                        <span className="mac-muted" style={{ fontSize: 12 }}>
                          {new Date(entry.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Persona, Guardrails & MCP Settings */}
            {view.kind === "workspace" && view.tab === "settings" && (
              <div className="mac-stack">
                <div className="page-header">
                  <div>
                    <h1 className="page-title">{t.settingsHeading}</h1>
                    <p className="page-subtitle">{t.settingsSubtitle}</p>
                  </div>
                </div>

                {personaDraft && (
                  <div className="mac-card mac-stack-sm">
                    <strong>{t.activePersona(personaDraft.name)}</strong>
                    <div>
                      <label className="mac-label">{t.labelPersonaName}</label>
                      <input
                        className="mac-input"
                        value={personaDraft.name}
                        onChange={(e) => setPersonaDraft({ ...personaDraft, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mac-label">{t.labelBio}</label>
                      <input
                        className="mac-input"
                        value={personaDraft.bio}
                        onChange={(e) => setPersonaDraft({ ...personaDraft, bio: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mac-label">{t.labelTone}</label>
                      <textarea
                        className="mac-input"
                        rows={2}
                        value={personaDraft.toneGuidelines}
                        onChange={(e) =>
                          setPersonaDraft({ ...personaDraft, toneGuidelines: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="mac-label">{t.labelFaq}</label>
                      <textarea
                        className="mac-input"
                        rows={3}
                        value={personaDraft.projectFaq}
                        onChange={(e) =>
                          setPersonaDraft({ ...personaDraft, projectFaq: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="mac-label">{t.labelBannedWords}</label>
                      <input
                        className="mac-input"
                        value={personaDraft.bannedWords.join(", ")}
                        onChange={(e) =>
                          setPersonaDraft({
                            ...personaDraft,
                            bannedWords: e.target.value
                              .split(",")
                              .map((w) => w.trim())
                              .filter(Boolean),
                          })
                        }
                      />
                    </div>
                    <div style={{ paddingTop: 4 }}>
                      <button
                        className="mac-btn primary"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await api.updatePersona(personaDraft.id, personaDraft);
                            return t.noticeSavedPersona;
                          })
                        }
                      >
                        {t.btnSavePersona}
                      </button>
                    </div>
                  </div>
                )}

                <div className="mac-card mac-stack-sm">
                  <div className="mac-between">
                    <strong>{t.mcpCardTitle}</strong>
                    <button className="mac-btn subtle" onClick={() => void handleCopyMcp()}>
                      {copiedMcp ? <Icons.Check size={14} /> : <Icons.Copy size={14} />}
                      <span>{copiedMcp ? t.copied : t.copyJson}</span>
                    </button>
                  </div>
                  <p className="mac-muted" style={{ margin: 0 }}>
                    {t.mcpCardDesc}
                  </p>
                  <pre className="mac-code">{mcpSnippet}</pre>
                </div>

                <div className="mac-card mac-stack-sm">
                  <strong>{t.extCardTitle}</strong>
                  <p className="mac-muted" style={{ margin: 0 }}>
                    {t.extCardDescPrefix}
                    <code>chrome://extensions</code> / <code>edge://extensions</code>
                    {t.extCardDescMid}
                    <code>D:\AI\projects\social-pilot\extension</code>
                    {t.extCardDescSuffix}
                  </p>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
