import React, { useMemo } from "react";
import type {
  ApprovalItem,
  AuditLogEntry,
  BridgeStatus,
  DashboardSummary,
  InboxComment,
  PlatformId,
  PlatformQuota,
  PostDraft,
  SocialAccount,
} from "../api";
import { Icons } from "../platforms";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { PublishMatrix } from "./PublishMatrix";
import { QuotaMeter } from "./QuotaMeter";

export interface OverviewViewProps {
  lang: "zh" | "en";
  dashboard: DashboardSummary | null;
  accounts: SocialAccount[];
  drafts: PostDraft[];
  inbox: InboxComment[];
  approvals: ApprovalItem[];
  quotas: PlatformQuota[];
  bridgeStatus: BridgeStatus | null;
  audit: AuditLogEntry[];
  busyKey: string | null;
  onSelectPlatform: (platform: PlatformId) => void;
  onNavigate: (tab: "promo" | "inbox" | "approvals" | "settings") => void;
  onVerifyAccount: (accountId: string) => void;
  onSyncAccount: (accountId: string) => void;
  onVerifyAll: () => void;
  onOpenNewAccount: () => void;
  onOpenNewDraft: () => void;
}

const COPY = {
  zh: {
    title: "总览",
    subtitle: "多平台账号状态、发布配额、审批队列与活动热力图一览。",
    verifyAll: "全部校验",
    verifyingAll: "校验中...",
    addAccount: "添加账号",
    newDraft: "新建草稿",
    goPromo: "宣传工坊",
    kpiAccounts: "已连接账号",
    kpiDrafts: "已发布 / 草稿",
    kpiApprovals: "待审批",
    kpiInbox: "收件箱待处理",
    kpiBlocked: "拦截威胁",
    kpiBridge: "桥接客户端",
    activeTabs: (n: number) => `${n} 个活跃平台`,
    allClear: "全部安全",
    needsReview: "待人工复核",
    ready: "运行正常",
    offline: "未连接",
  },
  en: {
    title: "Overview",
    subtitle: "Account connectivity, publishing quotas, approval queue, and recent activity at a glance.",
    verifyAll: "Verify All",
    verifyingAll: "Verifying...",
    addAccount: "Add Account",
    newDraft: "New Draft",
    goPromo: "Promo Studio",
    kpiAccounts: "Accounts Connected",
    kpiDrafts: "Published / Drafts",
    kpiApprovals: "Pending Approvals",
    kpiInbox: "Inbox Queue",
    kpiBlocked: "Blocked Threats",
    kpiBridge: "Bridge Clients",
    activeTabs: (n: number) => `${n} active platform${n === 1 ? "" : "s"}`,
    allClear: "All clear",
    needsReview: "Needs review",
    ready: "Online",
    offline: "Offline",
  },
} as const;

function PlusIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function FileEditIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
    </svg>
  );
}

export function OverviewView({
  lang,
  dashboard,
  accounts,
  drafts,
  inbox,
  approvals,
  quotas,
  bridgeStatus,
  audit,
  busyKey,
  onSelectPlatform,
  onNavigate,
  onVerifyAccount,
  onSyncAccount,
  onVerifyAll,
  onOpenNewAccount,
  onOpenNewDraft,
}: OverviewViewProps) {
  const c = COPY[lang];
  const isBusy = busyKey !== null;

  const metrics = useMemo(() => {
    const accountsConnected =
      dashboard?.accountsConnected ?? accounts.filter((a) => a.status === "connected").length;
    const accountsTotal = dashboard?.accountsTotal ?? accounts.length;
    const draftsPublished =
      dashboard?.draftsPublished ??
      drafts.filter((d) => d.status === "published" || d.status === "draft_pushed").length;
    const draftsTotal = dashboard?.draftsTotal ?? drafts.length;
    const pendingApprovals =
      dashboard?.pendingApprovals ?? approvals.filter((a) => a.status === "pending").length;
    const inboxQueue =
      dashboard?.inboxUnreadOrTriaged ??
      inbox.filter(
        (item) =>
          item.status === "new" ||
          item.status === "triaged" ||
          item.status === "reply_pending_approval"
      ).length;
    const blockedThreats =
      dashboard?.blockedThreats ?? inbox.filter((item) => item.injectionRisk).length;
    const bridgeClients = bridgeStatus?.connectedClients ?? dashboard?.bridgeConnectedClients ?? 0;
    const bridgePlatforms = bridgeStatus?.platforms ?? dashboard?.bridgePlatforms ?? [];
    return {
      accountsConnected,
      accountsTotal,
      draftsPublished,
      draftsTotal,
      pendingApprovals,
      inboxQueue,
      blockedThreats,
      bridgeClients,
      bridgePlatforms,
    };
  }, [dashboard, accounts, drafts, approvals, inbox, bridgeStatus]);

  const kpiCards: Array<{
    key: string;
    label: string;
    value: string;
    sub: string;
    tone?: "ok" | "warn" | "danger" | "neutral";
    onClick: () => void;
  }> = [
    {
      key: "accounts",
      label: c.kpiAccounts,
      value: `${metrics.accountsConnected} / ${metrics.accountsTotal}`,
      sub: metrics.accountsConnected > 0 ? c.ready : c.offline,
      tone: metrics.accountsConnected > 0 ? "ok" : "neutral",
      onClick: () => onNavigate("settings"),
    },
    {
      key: "drafts",
      label: c.kpiDrafts,
      value: `${metrics.draftsPublished} / ${metrics.draftsTotal}`,
      sub: c.goPromo,
      tone: "neutral",
      onClick: () => onNavigate("promo"),
    },
    {
      key: "approvals",
      label: c.kpiApprovals,
      value: String(metrics.pendingApprovals),
      sub: metrics.pendingApprovals > 0 ? c.needsReview : c.allClear,
      tone: metrics.pendingApprovals > 0 ? "warn" : "ok",
      onClick: () => onNavigate("approvals"),
    },
    {
      key: "inbox",
      label: c.kpiInbox,
      value: String(metrics.inboxQueue),
      sub: c.kpiInbox,
      tone: metrics.inboxQueue > 0 ? "warn" : "neutral",
      onClick: () => onNavigate("inbox"),
    },
    {
      key: "blocked",
      label: c.kpiBlocked,
      value: String(metrics.blockedThreats),
      sub: metrics.blockedThreats > 0 ? c.needsReview : c.allClear,
      tone: metrics.blockedThreats > 0 ? "danger" : "ok",
      onClick: () => onNavigate("inbox"),
    },
    {
      key: "bridge",
      label: c.kpiBridge,
      value: String(metrics.bridgeClients),
      sub: c.activeTabs(metrics.bridgePlatforms.length),
      tone: metrics.bridgeClients > 0 ? "ok" : "neutral",
      onClick: () => onNavigate("settings"),
    },
  ];

  const toneColor = (tone?: "ok" | "warn" | "danger" | "neutral") => {
    if (tone === "ok") return "var(--ok, #16a34a)";
    if (tone === "warn") return "var(--warn, #d97706)";
    if (tone === "danger") return "var(--danger, #dc2626)";
    return "var(--text-primary, var(--text))";
  };

  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
          <p className="page-subtitle">{c.subtitle}</p>
        </div>
        <div className="mac-row">
          <button
            type="button"
            className="mac-btn"
            disabled={isBusy}
            onClick={onVerifyAll}
            aria-label={c.verifyAll}
          >
            <Icons.Refresh size={14} />
            <span>{busyKey === "verify-all" ? c.verifyingAll : c.verifyAll}</span>
          </button>
          <button
            type="button"
            className="mac-btn"
            disabled={isBusy}
            onClick={onOpenNewAccount}
            aria-label={c.addAccount}
          >
            <PlusIcon size={14} />
            <span>{c.addAccount}</span>
          </button>
          <button
            type="button"
            className="mac-btn"
            disabled={isBusy}
            onClick={onOpenNewDraft}
            aria-label={c.newDraft}
          >
            <FileEditIcon size={14} />
            <span>{c.newDraft}</span>
          </button>
          <button
            type="button"
            className="mac-btn primary"
            onClick={() => onNavigate("promo")}
            aria-label={c.goPromo}
          >
            <Icons.Sparkles size={14} />
            <span>{c.goPromo}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section
        aria-label={c.title}
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(168px, 1fr))",
          gap: 12,
        }}
      >
        {kpiCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={card.onClick}
            className="kpi-tile"
            style={{
              textAlign: "left",
              cursor: "pointer",
              background: "var(--bg-card, var(--bg-surface))",
              border: "1px solid var(--border-subtle, var(--border))",
              color: "var(--text-primary, var(--text))",
            }}
          >
            <span className="kpi-tile-label">{card.label}</span>
            <span
              className="kpi-tile-value"
              style={{
                fontVariantNumeric: "tabular-nums",
                color: toneColor(card.tone),
              }}
            >
              {card.value}
            </span>
            <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{card.sub}</span>
          </button>
        ))}
      </section>

      {/* Cross-Platform Publish Matrix */}
      <PublishMatrix
        accounts={accounts}
        drafts={drafts}
        quotas={quotas}
        bridgePlatforms={metrics.bridgePlatforms}
        lang={lang}
        onSelectPlatform={onSelectPlatform}
        onVerifyAccount={onVerifyAccount}
        onSyncAccount={onSyncAccount}
      />

      {/* 2-Column Analytics Row: QuotaMeter + ActivityHeatmap */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
          gap: 14,
          alignItems: "start",
        }}
      >
        <QuotaMeter quotas={quotas} lang={lang} onSelectPlatform={onSelectPlatform} />
        <ActivityHeatmap audit={audit} drafts={drafts} lang={lang} weeks={12} />
      </div>
    </div>
  );
}

export default OverviewView;
