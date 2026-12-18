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

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">(getInitialTheme);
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
  const [promoTitle, setPromoTitle] = useState("SocialPilot v0.1 — Local-First AI Social Control Plane");
  const [promoSummary, setPromoSummary] = useState(
    "Manage X, Bluesky, Xiaohongshu, Zhihu, Bilibili, and WeChat MP from one local SQLite hub with MCP and prompt-injection guardrails."
  );
  const [promoUrl, setPromoUrl] = useState("https://github.com/Leonhart999/social-pilot");
  const [promoHighlights, setPromoHighlights] = useState(
    "Dual-channel Official OAuth + Chrome Extension Bridge\nBuilt-in L0/L1/L2 Human-in-the-Loop Approval Queue\nUnified MCP Server for Claude Code and OpenClaw"
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>([
    "x",
    "xiaohongshu",
    "zhihu",
    "wechat_mp",
  ]);

  // Comment simulation state
  const [simCommentText, setSimCommentText] = useState(
    "Does this work with Xiaohongshu without Docker or server IPs?"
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
      setNotice({ text: "Copy failed — select and copy the JSON snippet manually.", isError: true });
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
          <span className="app-version">v0.1</span>
        </div>

        {/* CC Switch-inspired Segmented Platform Switcher */}
        <nav className="cc-switcher" aria-label="Platform module switcher">
          <button
            className={`cc-switch-pill ${view.kind === "workspace" && view.tab === "overview" ? "active" : ""}`}
            onClick={() => setView({ kind: "workspace", tab: "overview" })}
          >
            <Icons.Grid size={13} />
            <span>All</span>
          </button>
          {ALL_PLATFORMS.map((pid) => {
            const meta = PLATFORM_META[pid];
            const acc = accountByPlatform.get(pid);
            const active = view.kind === "platform" && view.platform === pid;
            return (
              <button
                key={pid}
                className={`cc-switch-pill ${active ? "active" : ""}`}
                onClick={() => setView({ kind: "platform", platform: pid })}
                title={meta.name}
              >
                <span
                  style={{
                    color: pid === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
                    display: "inline-flex",
                  }}
                >
                  <PlatformIcon platform={pid} size={13} />
                </span>
                <span>{meta.shortName}</span>
                <span className={`status-dot ${getStatusClass(acc?.status)}`} />
              </button>
            );
          })}
        </nav>

        <div className="toolbar-actions">
          <span
            className={`mac-pill ${(summary?.bridgeConnectedClients ?? 0) > 0 ? "ok" : "neutral"}`}
            title="Connected Chrome/Edge Bridge Extensions"
          >
            <Icons.Plug size={12} />
            <span>Bridge: {summary?.bridgeConnectedClients ?? 0}</span>
          </span>
          <button
            className="icon-btn"
            aria-label="Refresh data"
            title="Refresh"
            disabled={busy}
            onClick={() => void refreshAll()}
          >
            <Icons.Refresh size={16} />
          </button>
          <button
            className="icon-btn"
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Light Mode" : "Dark Mode"}
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          >
            {theme === "dark" ? <Icons.Sun size={16} /> : <Icons.Moon size={16} />}
          </button>
          <button
            className={`icon-btn ${view.kind === "workspace" && view.tab === "settings" ? "active" : ""}`}
            aria-label="Persona and MCP settings"
            title="Persona & MCP"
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
            <div className="sidebar-heading">Workspace</div>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "overview" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "overview" })}
            >
              <span className="sidebar-item-left">
                <Icons.Grid size={15} />
                <span>Overview</span>
              </span>
              <span className="sidebar-count">{accounts.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "promo" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "promo" })}
            >
              <span className="sidebar-item-left">
                <Icons.Sparkles size={15} />
                <span>Work-to-Promo</span>
              </span>
              <span className="sidebar-count">{drafts.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "approvals" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "approvals" })}
            >
              <span className="sidebar-item-left">
                <Icons.ShieldCheck size={15} />
                <span>Approval Queue</span>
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
                <span>Unified Inbox</span>
              </span>
              <span className="sidebar-count">{inbox.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "settings" ? "active" : ""}`}
              onClick={() => setView({ kind: "workspace", tab: "settings" })}
            >
              <span className="sidebar-item-left">
                <Icons.Sliders size={15} />
                <span>Persona &amp; MCP</span>
              </span>
            </button>
          </div>

          <div className="sidebar-group">
            <div className="sidebar-heading">Platform Modules</div>
            {ALL_PLATFORMS.map((pid) => {
              const meta = PLATFORM_META[pid];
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
                    <span>{meta.name}</span>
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
              <span>AI Engine</span>
              <strong>{summary?.llmMode ?? "..."}</strong>
            </div>
            <div className="sidebar-footer-row">
              <span>Blocked Threats</span>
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
                  Dismiss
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
                    <h1 className="page-title">Platform Modules</h1>
                    <p className="page-subtitle">
                      Switch into any social platform module or run cross-platform workflows.
                    </p>
                  </div>
                  <div className="mac-row">
                    <button
                      className="mac-btn"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const res = await api.triageAll(false);
                          return `Triaged ${res.processed} comments: ${res.approvalsCreated} queued, ${res.blocked} blocked.`;
                        })
                      }
                    >
                      <Icons.ShieldCheck size={14} />
                      <span>Triage Inbox</span>
                    </button>
                    <button
                      className="mac-btn primary"
                      onClick={() => setView({ kind: "workspace", tab: "promo" })}
                    >
                      <Icons.Sparkles size={14} />
                      <span>New Promo Draft</span>
                    </button>
                  </div>
                </div>

                <div className="kpi-strip">
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">Connected Modules</span>
                    <span className="kpi-tile-value">
                      {summary?.accountsConnected ?? 0} / {summary?.accountsTotal ?? ALL_PLATFORMS.length}
                    </span>
                  </div>
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">Pending Approvals</span>
                    <span
                      className="kpi-tile-value"
                      style={{ color: (summary?.pendingApprovals ?? 0) > 0 ? "var(--warn)" : undefined }}
                    >
                      {summary?.pendingApprovals ?? 0}
                    </span>
                  </div>
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">Published / Pushed</span>
                    <span className="kpi-tile-value">{summary?.draftsPublished ?? 0}</span>
                  </div>
                  <div className="kpi-tile">
                    <span className="kpi-tile-label">Blocked Injections</span>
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
                              <div className="platform-card-title">{meta.name}</div>
                              <div className="platform-card-sub">
                                {acc ? `${acc.displayName} · ${acc.handle}` : "Not configured"}
                              </div>
                            </div>
                          </div>
                          <span className={`mac-pill ${statusCls}`}>
                            <span className={`status-dot ${statusCls}`} />
                            {acc?.status ?? "offline"}
                          </span>
                        </div>

                        <div className="mac-row" style={{ gap: 6 }}>
                          <span className={`mac-pill ${meta.channelType === "official_api" ? "accent" : "neutral"}`}>
                            {meta.channelType === "official_api" ? "Official API" : "Browser Bridge"}
                          </span>
                        </div>

                        <div className="platform-rule-line">{meta.ruleHint}</div>

                        <div className="platform-card-metrics">
                          <div className="metric-chip">
                            <span>Drafts</span>
                            <strong>{pDrafts}</strong>
                          </div>
                          <div className="metric-chip">
                            <span>Inbox</span>
                            <strong>{pInbox}</strong>
                          </div>
                          <div className="metric-chip">
                            <span>Pending</span>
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
                                      return `Verified auth status for ${meta.name}.`;
                                    })
                                  }
                                >
                                  Verify
                                </button>
                                <button
                                  className="mac-btn subtle"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await api.syncComments(acc.id);
                                      return `Synced comments for ${meta.name}.`;
                                    })
                                  }
                                >
                                  Sync
                                </button>
                              </>
                            )}
                          </div>
                          <button
                            className="mac-btn primary"
                            onClick={() => setView({ kind: "platform", platform: pid })}
                          >
                            <span>Open</span>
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
                    <h1 className="page-title">Work-to-Promo Studio</h1>
                    <p className="page-subtitle">
                      Adapt one project release or article into platform-native drafts with automatic compliance rules.
                    </p>
                  </div>
                </div>

                <div className="mac-card mac-stack-sm">
                  <div>
                    <label className="mac-label">Project / Release Title</label>
                    <input
                      className="mac-input"
                      value={promoTitle}
                      onChange={(e) => setPromoTitle(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">Core Summary</label>
                    <textarea
                      className="mac-input"
                      rows={3}
                      value={promoSummary}
                      onChange={(e) => setPromoSummary(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">
                      Project URL (auto-moved to follow-up reply on X to avoid link surcharge)
                    </label>
                    <input
                      className="mac-input"
                      value={promoUrl}
                      onChange={(e) => setPromoUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">Highlights (one per line)</label>
                    <textarea
                      className="mac-input"
                      rows={3}
                      value={promoHighlights}
                      onChange={(e) => setPromoHighlights(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mac-label">Target Platform Modules</label>
                    <div className="mac-row">
                      {ALL_PLATFORMS.map((p) => {
                        const meta = PLATFORM_META[p];
                        const active = selectedPlatforms.includes(p);
                        return (
                          <button
                            key={p}
                            type="button"
                            className={`mac-btn ${active ? "primary" : ""}`}
                            onClick={() => togglePromoPlatform(p)}
                          >
                            <PlatformIcon platform={p} size={13} />
                            <span>{meta.name}</span>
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
                          return `Generated ${res.drafts.length} platform-native drafts (${res.model}) and queued ${res.approvals.length} for L1 approval.`;
                        })
                      }
                    >
                      <Icons.Sparkles size={14} />
                      <span>Generate Platform-Native Drafts</span>
                    </button>
                  </div>
                </div>

                <div className="mac-grid-2">
                  {drafts
                    .slice()
                    .reverse()
                    .map((d) => {
                      const meta = PLATFORM_META[d.platform];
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
                              <strong>{meta.name}</strong>
                            </div>
                            <div className="mac-row">
                              <span className="mac-pill neutral">{d.approvalTier}</span>
                              <span
                                className={`mac-pill ${
                                  d.status === "published" || d.status === "draft_pushed" ? "ok" : "warn"
                                }`}
                              >
                                {d.status}
                              </span>
                            </div>
                          </div>
                          {d.title && (
                            <div className="draft-title">
                              {d.title} <span className="mac-muted">({d.title.length} chars)</span>
                            </div>
                          )}
                          <div className="draft-body">{d.body}</div>
                          {d.followUpComment && (
                            <div className="mac-callout">
                              <strong>Follow-up reply:</strong> {d.followUpComment}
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
                    <h1 className="page-title">Unified Comment Inbox</h1>
                    <p className="page-subtitle">
                      Fan comments across all modules with prompt-injection screening and L0/L1/L2 routing.
                    </p>
                  </div>
                  <button
                    className="mac-btn primary"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        const res = await api.triageAll(false);
                        return `Triaged ${res.processed} comments: ${res.approvalsCreated} reply drafts queued, ${res.blocked} blocked.`;
                      })
                    }
                  >
                    <Icons.ShieldCheck size={14} />
                    <span>Triage All New Comments</span>
                  </button>
                </div>

                {/* Platform Filter Bar */}
                <div className="mac-segmented" role="tablist" aria-label="Filter inbox by platform">
                  <button
                    className={`seg-btn ${inboxFilter === "all" ? "active" : ""}`}
                    onClick={() => setInboxFilter("all")}
                  >
                    All <span className="seg-count">{inbox.length}</span>
                  </button>
                  {ALL_PLATFORMS.map((p) => (
                    <button
                      key={p}
                      className={`seg-btn ${inboxFilter === p ? "active" : ""}`}
                      onClick={() => setInboxFilter(p)}
                    >
                      {PLATFORM_META[p].shortName}{" "}
                      <span className="seg-count">
                        {inbox.filter((c) => c.platform === p).length}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="mac-card mac-stack-sm">
                  <div className="mac-label" style={{ marginBottom: 0 }}>
                    Simulate Incoming Fan Comment (Test Guardrail &amp; Triage)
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
                          {PLATFORM_META[p].name}
                        </option>
                      ))}
                    </select>
                    <input
                      className="mac-input"
                      style={{ flex: 1 }}
                      value={simCommentText}
                      onChange={(e) => setSimCommentText(e.target.value)}
                      placeholder="Enter a test comment or prompt injection attempt..."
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
                          return `Ingested and triaged test comment on ${PLATFORM_META[simPlatform].name}.`;
                        })
                      }
                    >
                      Ingest &amp; Triage
                    </button>
                  </div>
                </div>

                <div className="mac-stack-sm">
                  {filteredInbox.length === 0 ? (
                    <div className="mac-card mac-empty">No comments match this filter.</div>
                  ) : (
                    filteredInbox.map((c) => {
                      const meta = PLATFORM_META[c.platform];
                      return (
                        <article key={c.id} className="mac-card mac-stack-sm">
                          <div className="mac-between">
                            <div className="mac-row">
                              <strong>{c.authorName}</strong>
                              <span className="mac-muted">{c.authorHandle}</span>
                              <span className="mac-pill accent">
                                <PlatformIcon platform={c.platform} size={11} />
                                {meta.shortName}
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
                              <span className="mac-pill neutral">{c.status}</span>
                            </div>
                          </div>
                          <div style={{ fontSize: 14 }}>{c.body}</div>
                          {c.injectionRisk && (
                            <div className="mac-alert danger">
                              Prompt Injection Blocked: {c.injectionReason ?? "Suspicious instruction pattern"}
                            </div>
                          )}
                          {c.suggestedReply && (
                            <div className="mac-callout">
                              <strong>AI Suggested Reply:</strong> {c.suggestedReply}
                            </div>
                          )}
                          {c.repliedText && (
                            <div className="mac-pill ok" style={{ alignSelf: "flex-start" }}>
                              Replied: {c.repliedText}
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
                    <h1 className="page-title">Approval Queue &amp; Audit Trail</h1>
                    <p className="page-subtitle">
                      Review and approve outbound posts and fan replies before execution.
                    </p>
                  </div>
                </div>

                <div className="mac-segmented" role="tablist" aria-label="Filter approvals by platform">
                  <button
                    className={`seg-btn ${approvalFilter === "all" ? "active" : ""}`}
                    onClick={() => setApprovalFilter("all")}
                  >
                    All <span className="seg-count">{pendingApprovals.length}</span>
                  </button>
                  {ALL_PLATFORMS.map((p) => (
                    <button
                      key={p}
                      className={`seg-btn ${approvalFilter === p ? "active" : ""}`}
                      onClick={() => setApprovalFilter(p)}
                    >
                      {PLATFORM_META[p].shortName}{" "}
                      <span className="seg-count">
                        {pendingApprovals.filter((a) => a.platform === p).length}
                      </span>
                    </button>
                  ))}
                </div>

                {filteredApprovals.length === 0 ? (
                  <div className="mac-card mac-empty">
                    No pending approvals. Generate drafts or triage comments to queue actions.
                  </div>
                ) : (
                  filteredApprovals.map((item) => {
                    const meta = PLATFORM_META[item.platform];
                    const defaultReply =
                      typeof item.payloadJson.replyText === "string" ? item.payloadJson.replyText : "";
                    const overrideVal = replyOverrides[item.id] ?? defaultReply;
                    return (
                      <article key={item.id} className="mac-card mac-stack-sm">
                        <div className="mac-between">
                          <div className="mac-row">
                            <span className="mac-pill accent">
                              <PlatformIcon platform={item.platform} size={11} />
                              {meta.name}
                            </span>
                            <span className="mac-pill neutral">{item.actionType}</span>
                            <span className="mac-pill warn">{item.tier}</span>
                          </div>
                          <span className="mac-muted" style={{ fontSize: 12 }}>
                            {new Date(item.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div>{item.summary}</div>
                        {item.actionType === "reply_comment" && (
                          <div>
                            <label className="mac-label">Editable Reply Text</label>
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
                                return `Executed ${item.actionType} on ${meta.name}.`;
                              })
                            }
                          >
                            <Icons.Check size={14} />
                            <span>Approve &amp; Execute</span>
                          </button>
                          <button
                            className="mac-btn danger"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await api.rejectAction(item.id, "Rejected via Web Console");
                                return `Rejected ${item.id}.`;
                              })
                            }
                          >
                            Reject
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
                      <strong>Recent Immutable Audit Log</strong>
                    </div>
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      Showing latest {Math.min(audit.length, 25)}
                    </span>
                  </div>
                  {audit.length === 0 ? (
                    <div className="mac-muted">No audit entries yet.</div>
                  ) : (
                    audit.slice(0, 25).map((entry) => (
                      <div key={entry.id} className="audit-row">
                        <div className="mac-row">
                          <span className={`mac-pill ${entry.status === "ok" ? "ok" : "danger"}`}>
                            {entry.status}
                          </span>
                          <strong style={{ fontSize: 13 }}>{entry.action}</strong>
                          {entry.platform && (
                            <span className="mac-pill neutral">
                              {PLATFORM_META[entry.platform].shortName}
                            </span>
                          )}
                          <span className="mac-muted" style={{ fontSize: 12 }}>
                            by {entry.actor}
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
                    <h1 className="page-title">Persona, Guardrails &amp; MCP</h1>
                    <p className="page-subtitle">
                      Configure brand voice, safety policies, MCP client integration, and the local browser bridge.
                    </p>
                  </div>
                </div>

                {personaDraft && (
                  <div className="mac-card mac-stack-sm">
                    <strong>Active Persona: {personaDraft.name}</strong>
                    <div>
                      <label className="mac-label">Persona Name</label>
                      <input
                        className="mac-input"
                        value={personaDraft.name}
                        onChange={(e) => setPersonaDraft({ ...personaDraft, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mac-label">Bio</label>
                      <input
                        className="mac-input"
                        value={personaDraft.bio}
                        onChange={(e) => setPersonaDraft({ ...personaDraft, bio: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mac-label">Tone Guidelines</label>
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
                      <label className="mac-label">
                        Project FAQ / Grounding Facts (used by Comment Reply Agent)
                      </label>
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
                      <label className="mac-label">Custom Banned Words (comma-separated)</label>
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
                            return "Saved persona & guardrail settings.";
                          })
                        }
                      >
                        Save Persona
                      </button>
                    </div>
                  </div>
                )}

                <div className="mac-card mac-stack-sm">
                  <div className="mac-between">
                    <strong>Connect Claude Code / Codex / OpenClaw via Unified MCP</strong>
                    <button className="mac-btn subtle" onClick={() => void handleCopyMcp()}>
                      {copiedMcp ? <Icons.Check size={14} /> : <Icons.Copy size={14} />}
                      <span>{copiedMcp ? "Copied" : "Copy JSON"}</span>
                    </button>
                  </div>
                  <p className="mac-muted" style={{ margin: 0 }}>
                    Add this snippet to your MCP configuration to let AI agents adapt projects, read comments, and queue posts directly:
                  </p>
                  <pre className="mac-code">{mcpSnippet}</pre>
                </div>

                <div className="mac-card mac-stack-sm">
                  <strong>Chrome / Edge Browser Bridge Extension</strong>
                  <p className="mac-muted" style={{ margin: 0 }}>
                    Open <code>chrome://extensions</code> (or <code>edge://extensions</code>), enable Developer Mode, click{" "}
                    <strong>Load unpacked</strong>, and select <code>D:\AI\projects\social-pilot\extension</code>. Keep your
                    Xiaohongshu, Zhihu, or Bilibili tab logged in — the extension connects automatically to{" "}
                    <code>ws://127.0.0.1:4318/bridge</code>.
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
