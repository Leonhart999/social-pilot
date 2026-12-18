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
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "../platforms";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { PublishMatrix } from "./PublishMatrix";
import { QuotaMeter } from "./QuotaMeter";

export interface OverviewViewProps {
  lang: "zh" | "en";
  uiMode?: "creator" | "pro";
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
  onOpenPromoForPlatform?: (platform: PlatformId) => void;
  onVerifyAccount: (accountId: string) => void;
  onSyncAccount: (accountId: string) => void;
  onVerifyAll: () => void;
  onOpenNewAccount: () => void;
  onOpenNewDraft: () => void;
}

const CREATOR_PLATFORM_COPY: Record<
  "zh" | "en",
  Record<PlatformId, { name: string; desc: string }>
> = {
  zh: {
    bilibili: {
      name: "B站",
      desc: "发视频动态 & 看粉丝评论",
    },
    xiaohongshu: {
      name: "小红书",
      desc: "发图文种草笔记 & 回复粉丝留言",
    },
    wechat_mp: {
      name: "微信公众号",
      desc: "自动排版并存入公众号草稿箱",
    },
    zhihu: {
      name: "知乎",
      desc: "发长文干货分享 & 想法动态",
    },
    x: {
      name: "X",
      desc: "发短动态，视频链接自动放首评",
    },
    bluesky: {
      name: "Bluesky",
      desc: "发海外图文动态 & 粉丝互动",
    },
  },
  en: {
    bilibili: {
      name: "Bilibili",
      desc: "Share video updates & reply to fans",
    },
    xiaohongshu: {
      name: "Xiaohongshu",
      desc: "Post photo notes & engage with comments",
    },
    wechat_mp: {
      name: "WeChat MP",
      desc: "Format articles & save to WeChat Drafts",
    },
    zhihu: {
      name: "Zhihu",
      desc: "Publish long-form posts & quick thoughts",
    },
    x: {
      name: "X",
      desc: "Short updates with link in first reply",
    },
    bluesky: {
      name: "Bluesky",
      desc: "Share posts & connect with your audience",
    },
  },
};

const COPY = {
  zh: {
    // Creator mode
    creatorHeroTitle: "今天想发点什么？",
    creatorHeroSubtitle:
      "填一次视频或图文简介，AI 自动帮你改写成 B站、小红书、公众号等各平台的专属文案。",
    creatorPrimaryCta: "一键发多平台",
    creatorSecondaryCta: "绑定新平台账号",
    onboardingTitle: "三步上手",
    step1Title: "绑定或登录你的平台",
    step1Hint: "连上常用平台即可开始",
    step2Title: "写一次主题，自动生成多平台文案",
    step2Hint: "按各平台习惯自动改写",
    step3Title: "确认内容无误后一键发出",
    step3Hint: "每条内容先预览再发布",
    todoReadyPlatforms: "已就绪平台",
    todoReadyPlatformsSub: (n: number) => (n > 0 ? "点击管理账号与连接" : "去绑定你的第一个平台"),
    todoPendingPublish: "待你确认发布",
    todoPendingPublishSub: (n: number) => (n > 0 ? "有新内容等你点确认" : "目前都已处理完"),
    todoFanComments: "待回复粉丝评论",
    todoFanCommentsSub: (n: number) => (n > 0 ? "AI 已帮你想好草拟回复" : "暂时没有新留言"),
    platformsSectionTitle: "我的内容平台",
    platformsSectionHint: "点「写一条」快速创作，或点「进入」查看该平台的草稿与评论。",
    statusReady: "已就绪",
    statusNotConnected: "未连接",
    metricDrafts: "草稿",
    metricComments: "评论",
    btnWriteOne: "写一条",
    btnEnter: "进入",

    // Pro mode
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
    // Creator mode
    creatorHeroTitle: "What are you sharing today?",
    creatorHeroSubtitle:
      "Describe your video or post once, and AI adapts it into ready-to-post copy for Bilibili, Xiaohongshu, WeChat, and more.",
    creatorPrimaryCta: "Create & Publish",
    creatorSecondaryCta: "Connect New Platform",
    onboardingTitle: "Quick Start",
    step1Title: "Connect or sign in to your platforms",
    step1Hint: "Link the channels you post to",
    step2Title: "Write once, generate posts for every platform",
    step2Hint: "Tailored automatically to each platform",
    step3Title: "Review and publish with one click",
    step3Hint: "You always confirm before anything goes live",
    todoReadyPlatforms: "Ready Platforms",
    todoReadyPlatformsSub: (n: number) => (n > 0 ? "Manage connected accounts" : "Connect your first platform"),
    todoPendingPublish: "Ready to Post",
    todoPendingPublishSub: (n: number) => (n > 0 ? "Waiting for your confirmation" : "All caught up"),
    todoFanComments: "Fan Comments",
    todoFanCommentsSub: (n: number) => (n > 0 ? "AI reply drafts ready to review" : "No new comments yet"),
    platformsSectionTitle: "Your Platforms",
    platformsSectionHint: "Click Write Post to start creating, or Open to manage drafts and comments.",
    statusReady: "Ready",
    statusNotConnected: "Not Connected",
    metricDrafts: "Drafts",
    metricComments: "Comments",
    btnWriteOne: "Write Post",
    btnEnter: "Open",

    // Pro mode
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
  uiMode = "creator",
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
  onOpenPromoForPlatform,
  onVerifyAccount,
  onSyncAccount,
  onVerifyAll,
  onOpenNewAccount,
  onOpenNewDraft,
}: OverviewViewProps) {
  const c = COPY[lang];
  const isBusy = busyKey !== null;
  const isCreator = uiMode !== "pro";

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
    const readyPlatformsCount = ALL_PLATFORMS.filter(
      (pid) =>
        accounts.some((a) => a.platform === pid && a.status === "connected") ||
        bridgePlatforms.includes(pid)
    ).length;

    return {
      accountsConnected,
      accountsTotal,
      readyPlatformsCount,
      draftsPublished,
      draftsTotal,
      pendingApprovals,
      inboxQueue,
      blockedThreats,
      bridgeClients,
      bridgePlatforms,
    };
  }, [dashboard, accounts, drafts, approvals, inbox, bridgeStatus]);

  const toneColor = (tone?: "ok" | "warn" | "danger" | "neutral") => {
    if (tone === "ok") return "var(--ok, #16a34a)";
    if (tone === "warn") return "var(--warn, #d97706)";
    if (tone === "danger") return "var(--danger, #dc2626)";
    return "var(--text-primary, var(--text))";
  };

  if (isCreator) {
    const platformCopy = CREATOR_PLATFORM_COPY[lang];
    const onboardingSteps = [
      {
        num: 1,
        title: c.step1Title,
        hint: c.step1Hint,
        done: metrics.readyPlatformsCount > 0,
        onClick: onOpenNewAccount,
      },
      {
        num: 2,
        title: c.step2Title,
        hint: c.step2Hint,
        done: metrics.draftsTotal > 0,
        onClick: () => onNavigate("promo"),
      },
      {
        num: 3,
        title: c.step3Title,
        hint: c.step3Hint,
        done: metrics.draftsPublished > 0,
        onClick: () => onNavigate("approvals"),
      },
    ];

    const todoCards = [
      {
        key: "ready-platforms",
        label: c.todoReadyPlatforms,
        value: `${metrics.readyPlatformsCount} / ${ALL_PLATFORMS.length}`,
        sub: c.todoReadyPlatformsSub(metrics.readyPlatformsCount),
        tone: (metrics.readyPlatformsCount > 0 ? "ok" : "neutral") as "ok" | "warn" | "neutral",
        onClick: () => onNavigate("settings"),
      },
      {
        key: "pending-publish",
        label: c.todoPendingPublish,
        value: String(metrics.pendingApprovals),
        sub: c.todoPendingPublishSub(metrics.pendingApprovals),
        tone: (metrics.pendingApprovals > 0 ? "warn" : "ok") as "ok" | "warn" | "neutral",
        onClick: () => onNavigate("approvals"),
      },
      {
        key: "fan-comments",
        label: c.todoFanComments,
        value: String(metrics.inboxQueue),
        sub: c.todoFanCommentsSub(metrics.inboxQueue),
        tone: (metrics.inboxQueue > 0 ? "warn" : "neutral") as "ok" | "warn" | "neutral",
        onClick: () => onNavigate("inbox"),
      },
    ];

    return (
      <div className="mac-stack" style={{ gap: 18 }}>
        {/* 1. Hero Action Banner */}
        <section
          className="mac-card"
          style={{
            padding: "24px 26px",
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <h1 className="page-title" style={{ margin: 0, fontSize: 24 }}>
              {c.creatorHeroTitle}
            </h1>
            <p className="page-subtitle" style={{ margin: 0, fontSize: 14, maxWidth: 680 }}>
              {c.creatorHeroSubtitle}
            </p>
          </div>
          <div className="mac-row" style={{ gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="mac-btn primary"
              style={{ height: 38, padding: "0 18px", fontSize: 14 }}
              onClick={() => onNavigate("promo")}
            >
              <Icons.Sparkles size={15} />
              <span>{c.creatorPrimaryCta}</span>
            </button>
            <button
              type="button"
              className="mac-btn"
              style={{ height: 38, padding: "0 16px", fontSize: 14 }}
              disabled={isBusy}
              onClick={onOpenNewAccount}
            >
              <PlusIcon size={15} />
              <span>{c.creatorSecondaryCta}</span>
            </button>
          </div>
        </section>

        {/* 2. 3-Step Quick Onboarding Strip */}
        <section aria-label={c.onboardingTitle}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 12,
            }}
          >
            {onboardingSteps.map((step) => (
              <button
                key={step.num}
                type="button"
                onClick={step.onClick}
                className="mac-card"
                style={{
                  textAlign: "left",
                  cursor: "pointer",
                  padding: "14px 16px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  background: "var(--bg-card, var(--bg-surface))",
                  border: "1px solid var(--border-subtle, var(--border))",
                  color: "var(--text-primary, var(--text))",
                }}
              >
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    flexShrink: 0,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12.5,
                    fontWeight: 600,
                    background: step.done
                      ? "var(--ok, #16a34a)"
                      : "var(--bg-subtle, var(--bg-surface-subtle))",
                    color: step.done ? "#ffffff" : "var(--text-secondary)",
                    border: step.done
                      ? "none"
                      : "1px solid var(--border-subtle, var(--border))",
                  }}
                >
                  {step.done ? <Icons.Check size={14} /> : step.num}
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <strong style={{ fontSize: 13.5, lineHeight: 1.35 }}>{step.title}</strong>
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{step.hint}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 3. 3 Big Clickable Todo Cards */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
          }}
        >
          {todoCards.map((card) => (
            <button
              key={card.key}
              type="button"
              onClick={card.onClick}
              className="kpi-tile"
              style={{
                textAlign: "left",
                cursor: "pointer",
                padding: "18px 20px",
                background: "var(--bg-card, var(--bg-surface))",
                border: "1px solid var(--border-subtle, var(--border))",
                color: "var(--text-primary, var(--text))",
              }}
            >
              <span className="kpi-tile-label" style={{ fontSize: 13 }}>
                {card.label}
              </span>
              <span
                className="kpi-tile-value"
                style={{
                  fontSize: 28,
                  fontVariantNumeric: "tabular-nums",
                  color: toneColor(card.tone),
                }}
              >
                {card.value}
              </span>
              <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{card.sub}</span>
            </button>
          ))}
        </section>

        {/* 4. Clean 6-Platform Card Grid */}
        <section className="mac-stack-sm">
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{c.platformsSectionTitle}</h2>
            <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              {c.platformsSectionHint}
            </span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: 14,
            }}
          >
            {ALL_PLATFORMS.map((pid) => {
              const meta = PLATFORM_META[pid];
              const pCopy = platformCopy[pid];
              const account = accounts.find((a) => a.platform === pid);
              const isReady =
                account?.status === "connected" || metrics.bridgePlatforms.includes(pid);
              const draftCount = drafts.filter((d) => d.platform === pid).length;
              const commentCount = inbox.filter((item) => item.platform === pid).length;

              return (
                <article
                  key={pid}
                  className="mac-card"
                  style={{
                    padding: "16px 18px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 14,
                    background: "var(--bg-card, var(--bg-surface))",
                    border: "1px solid var(--border-subtle, var(--border))",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div className="mac-between">
                      <div className="mac-row" style={{ gap: 10 }}>
                        <span
                          className={`platform-squircle ${pid === "x" ? "platform-squircle-x" : ""}`}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            ...(pid === "x"
                              ? {}
                              : { background: meta.tintLight, color: meta.accent }),
                          }}
                        >
                          <PlatformIcon platform={pid} size={18} />
                        </span>
                        <strong style={{ fontSize: 15 }}>{pCopy.name}</strong>
                      </div>
                      <span className={`mac-pill ${isReady ? "ok" : "neutral"}`}>
                        <span className={`status-dot ${isReady ? "ok" : ""}`} />
                        {isReady ? c.statusReady : c.statusNotConnected}
                      </span>
                    </div>

                    <p
                      style={{
                        margin: 0,
                        fontSize: 13,
                        color: "var(--text-secondary)",
                        lineHeight: 1.45,
                      }}
                    >
                      {pCopy.desc}
                    </p>

                    <div
                      className="mac-row"
                      style={{
                        gap: 14,
                        fontSize: 12.5,
                        color: "var(--text-muted)",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      <span>
                        {c.metricDrafts}: <strong style={{ color: "var(--text-primary, var(--text))" }}>{draftCount}</strong>
                      </span>
                      <span>
                        {c.metricComments}: <strong style={{ color: "var(--text-primary, var(--text))" }}>{commentCount}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="mac-row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className="mac-btn primary"
                      style={{ flex: 1, height: 32 }}
                      onClick={() =>
                        onOpenPromoForPlatform
                          ? onOpenPromoForPlatform(pid)
                          : onNavigate("promo")
                      }
                    >
                      <FileEditIcon size={13} />
                      <span>{c.btnWriteOne}</span>
                    </button>
                    <button
                      type="button"
                      className="mac-btn"
                      style={{ flex: 1, height: 32 }}
                      onClick={() => onSelectPlatform(pid)}
                    >
                      <span>{c.btnEnter}</span>
                      <Icons.ArrowRight size={13} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // Pro Mode: Full power-user dashboard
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
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))",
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
