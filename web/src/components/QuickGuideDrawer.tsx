import React, { useEffect, useId, useMemo, useState } from "react";
import type { BridgeStatus, DashboardSummary, PlatformId, SocialAccount } from "../api";
import { type Locale, MESSAGES } from "../i18n";
import { Icons, PLATFORM_META, PlatformIcon } from "../platforms";

export interface QuickGuideDrawerProps {
  open: boolean;
  locale: Locale;
  summary?: DashboardSummary | null;
  accounts: SocialAccount[];
  bridgeStatus?: BridgeStatus | null;
  onClose: () => void;
  onOpenSettings?: () => void;
  onOpenAddAccount?: (platform?: PlatformId) => void;
  onExportWorkspace?: () => void | Promise<void>;
}

export function QuickGuideDrawer({
  open,
  locale,
  summary = null,
  accounts,
  bridgeStatus = null,
  onClose,
  onOpenSettings,
  onOpenAddAccount,
  onExportWorkspace,
}: QuickGuideDrawerProps) {
  const t = MESSAGES[locale];
  const titleId = useId();
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const connectedAccountsCount = useMemo(() => {
    const fromList = accounts.filter((a) => a.status === "connected").length;
    return Math.max(fromList, summary?.accountsConnected ?? 0);
  }, [accounts, summary]);

  const bridgeClientsCount =
    bridgeStatus?.connectedClients ?? summary?.bridgeConnectedClients ?? 0;

  const connectedTabs = useMemo(
    () => (bridgeStatus?.clients ?? []).flatMap((client) => client.tabs),
    [bridgeStatus],
  );

  const steps = useMemo(() => {
    const hasAccount = connectedAccountsCount > 0;
    const hasBridge = bridgeClientsCount > 0;
    const hasDraft = (summary?.draftsTotal ?? 0) > 0;
    const hasPublished = (summary?.draftsPublished ?? 0) > 0;

    if (locale === "zh") {
      return [
        {
          id: "account",
          done: hasAccount,
          title: "1. 绑定至少 1 个社交平台账号",
          detail: hasAccount
            ? `已连接 ${connectedAccountsCount} 个账号`
            : "支持 X / Bluesky / 公众号官方 API 或小红书 / 知乎 / B站浏览器桥接",
        },
        {
          id: "bridge",
          done: hasBridge,
          title: "2. 连接 Chrome / Edge 浏览器桥接插件",
          detail: hasBridge
            ? `已接入 ${bridgeClientsCount} 个扩展客户端，检测到 ${connectedTabs.length} 个登录标签页`
            : "在 chrome://extensions 加载 extension/ 目录即可复用本地登录态",
        },
        {
          id: "draft",
          done: hasDraft,
          title: "3. 生成或创建首篇平台原生草稿",
          detail: hasDraft
            ? `工作区已有 ${summary?.draftsTotal ?? 0} 篇草稿`
            : "前往「作品宣发工坊」或任意平台模块新建草稿",
        },
        {
          id: "publish",
          done: hasPublished,
          title: "4. 审批并发布 / 推送首条内容",
          detail: hasPublished
            ? `已完成 ${summary?.draftsPublished ?? 0} 次发布或草稿箱推送`
            : (summary?.pendingApprovals ?? 0) > 0
              ? `当前有 ${summary?.pendingApprovals ?? 0} 项待审批操作等待确认`
              : "所有对外发帖与回复均经 L0/L1/L2 审批护栏确认后执行",
        },
      ];
    }

    return [
      {
        id: "account",
        done: hasAccount,
        title: "1. Connect at least 1 social account",
        detail: hasAccount
          ? `${connectedAccountsCount} account${connectedAccountsCount === 1 ? "" : "s"} connected`
          : "Configure Official API (X, Bluesky, WeChat MP) or Browser Bridge (XHS, Zhihu, Bilibili)",
      },
      {
        id: "bridge",
        done: hasBridge,
        title: "2. Connect the Chrome / Edge Bridge extension",
        detail: hasBridge
          ? `${bridgeClientsCount} client${bridgeClientsCount === 1 ? "" : "s"} online · ${connectedTabs.length} active tab${connectedTabs.length === 1 ? "" : "s"}`
          : "Load the unpacked extension/ folder in chrome://extensions to reuse logged-in tabs",
      },
      {
        id: "draft",
        done: hasDraft,
        title: "3. Generate or create your first draft",
        detail: hasDraft
          ? `${summary?.draftsTotal ?? 0} draft${summary?.draftsTotal === 1 ? "" : "s"} in workspace`
          : "Use Work-to-Promo Studio or any platform module to author a post",
      },
      {
        id: "publish",
        done: hasPublished,
        title: "4. Approve and publish your first post",
        detail: hasPublished
          ? `${summary?.draftsPublished ?? 0} published or pushed to Draft Box`
          : (summary?.pendingApprovals ?? 0) > 0
            ? `${summary?.pendingApprovals ?? 0} pending approval${summary?.pendingApprovals === 1 ? "" : "s"} awaiting review`
            : "Every outbound post passes through L0/L1/L2 human-in-the-loop approval",
      },
    ];
  }, [locale, connectedAccountsCount, bridgeClientsCount, connectedTabs.length, summary]);

  const completedCount = steps.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  if (!open) return null;

  const copy =
    locale === "zh"
      ? {
          title: "快速上手与工作区诊断",
          subtitle: "实时检查账号、浏览器桥接状态，并执行常用快捷操作。",
          checklistHeading: "配置进度",
          completedBadge: `${completedCount} / ${steps.length} 已完成`,
          bridgeHeading: "Chrome 扩展桥接实时状态",
          bridgeOnline: (n: number) => `${n} 个客户端在线`,
          bridgeOffline: "未连接",
          bridgeNoTabs:
            "暂未检测到已登录的社交平台标签页。保持小红书、知乎或 B站页面打开，扩展会自动上报。",
          quickActionsHeading: "快捷操作",
          addAccount: "添加社交账号",
          openSettings: "打开人设与 MCP 设置",
          exportBackup: "导出工作区备份 (JSON)",
          exporting: "正在导出...",
          tabFallback: "已连接标签页",
        }
      : {
          title: "Quick Guide & Workspace Health",
          subtitle: "Live onboarding checklist, browser bridge tabs, and backup actions.",
          checklistHeading: "Setup Checklist",
          completedBadge: `${completedCount} / ${steps.length} Complete`,
          bridgeHeading: "Live Chrome Extension Bridge",
          bridgeOnline: (n: number) => `${n} client${n === 1 ? "" : "s"} online`,
          bridgeOffline: "Offline",
          bridgeNoTabs:
            "No logged-in social tabs detected yet. Keep Xiaohongshu, Zhihu, or Bilibili open in Chrome/Edge.",
          quickActionsHeading: "Quick Actions",
          addAccount: "Add Social Account",
          openSettings: "Open Persona & MCP Settings",
          exportBackup: "Export Workspace Backup (JSON)",
          exporting: "Exporting...",
          tabFallback: "Connected tab",
        };

  const handleExport = async () => {
    if (!onExportWorkspace || exporting) return;
    setExporting(true);
    try {
      await onExportWorkspace();
    } catch {
      // Error notice is displayed by App.
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 110,
        background: "rgba(0, 0, 0, 0.38)",
        backdropFilter: "blur(5px)",
        WebkitBackdropFilter: "blur(5px)",
        display: "flex",
        justifyContent: "flex-end",
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          width: "100%",
          maxWidth: 440,
          height: "100%",
          background: "var(--bg-surface)",
          borderLeft: "1px solid var(--border-strong)",
          boxShadow: "-12px 0 42px rgba(0, 0, 0, 0.22)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            padding: "18px 20px 14px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div>
            <h2
              id={titleId}
              style={{ margin: 0, fontSize: 16.5, fontWeight: 700, letterSpacing: "-0.02em" }}
            >
              {copy.title}
            </h2>
            <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label={t.dismiss}
            onClick={onClose}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "16px 20px 24px",
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          {/* 4-step Checklist + Progress Bar */}
          <section className="mac-stack-sm">
            <div className="mac-between">
              <span style={{ fontSize: 13, fontWeight: 700 }}>{copy.checklistHeading}</span>
              <span className={`mac-pill ${completedCount === steps.length ? "ok" : "accent"}`}>
                {copy.completedBadge}
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPct}
              style={{
                width: "100%",
                height: 7,
                borderRadius: 999,
                background: "var(--bg-segment-track)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${progressPct}%`,
                  height: "100%",
                  borderRadius: 999,
                  background: completedCount === steps.length ? "var(--ok)" : "var(--accent)",
                  transition: "width 240ms ease",
                }}
              />
            </div>

            <div className="mac-stack-sm" style={{ gap: 8 }}>
              {steps.map((step) => (
                <div
                  key={step.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border)",
                    background: step.done ? "var(--ok-soft)" : "var(--bg-surface-subtle)",
                  }}
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: 1,
                      background: step.done ? "var(--ok)" : "var(--bg-surface)",
                      border: step.done ? "none" : "1.5px solid var(--border-strong)",
                      color: "#ffffff",
                    }}
                  >
                    {step.done && <Icons.Check size={12} />}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: step.done ? "var(--ok-text)" : "var(--text)",
                      }}
                    >
                      {step.title}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {step.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Live Chrome Extension Bridge Tabs */}
          <section
            style={{
              padding: "13px 14px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border)",
              background: "var(--bg-surface-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div className="mac-between">
              <div className="mac-row" style={{ gap: 7 }}>
                <Icons.Plug size={15} />
                <span style={{ fontSize: 13, fontWeight: 700 }}>{copy.bridgeHeading}</span>
              </div>
              <span className={`mac-pill ${bridgeClientsCount > 0 ? "ok" : "neutral"}`}>
                <span
                  className={`status-dot ${bridgeClientsCount > 0 ? "ok" : "warn"}`}
                />
                {bridgeClientsCount > 0
                  ? copy.bridgeOnline(bridgeClientsCount)
                  : copy.bridgeOffline}
              </span>
            </div>

            {connectedTabs.length > 0 ? (
              <div className="mac-stack-sm" style={{ gap: 7 }}>
                {connectedTabs.map((tab) => {
                  const meta = PLATFORM_META[tab.platform];
                  return (
                    <div
                      key={`${tab.platform}-${tab.tabId}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 10px",
                        borderRadius: "var(--radius-sm)",
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 7,
                          background:
                            tab.platform === "x" ? "var(--platform-x-tint)" : meta.tintLight,
                          color:
                            tab.platform === "x" ? "var(--platform-x-fg)" : meta.accent,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <PlatformIcon platform={tab.platform} size={14} />
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={tab.title || tab.url}
                        >
                          {tab.title || copy.tabFallback}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: "var(--text-muted)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={tab.url}
                        >
                          {t.platforms[tab.platform].shortName} · #{tab.tabId} · {tab.url}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
                {copy.bridgeNoTabs}
              </div>
            )}
          </section>

          {/* Quick Actions & Export */}
          <section className="mac-stack-sm">
            <span style={{ fontSize: 13, fontWeight: 700 }}>{copy.quickActionsHeading}</span>
            <div className="mac-stack-sm" style={{ gap: 8 }}>
              {onOpenAddAccount && (
                <button
                  type="button"
                  className="mac-btn primary"
                  style={{ width: "100%", justifyContent: "space-between" }}
                  onClick={() => {
                    onClose();
                    onOpenAddAccount();
                  }}
                >
                  <span>{copy.addAccount}</span>
                  <Icons.ArrowRight size={14} />
                </button>
              )}

              {onOpenSettings && (
                <button
                  type="button"
                  className="mac-btn"
                  style={{ width: "100%", justifyContent: "space-between" }}
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                >
                  <span>{copy.openSettings}</span>
                  <Icons.Sliders size={14} />
                </button>
              )}

              {onExportWorkspace && (
                <button
                  type="button"
                  className="mac-btn subtle"
                  disabled={exporting}
                  style={{ width: "100%", justifyContent: "space-between" }}
                  onClick={handleExport}
                >
                  <span>{exporting ? copy.exporting : copy.exportBackup}</span>
                  <Icons.Copy size={14} />
                </button>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}

export default QuickGuideDrawer;
