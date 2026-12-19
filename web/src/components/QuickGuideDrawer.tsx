import React, { useEffect, useId, useMemo, useState } from "react";
import { X } from "lucide-react";
import type { BridgeStatus, DashboardSummary, PlatformId, SocialAccount } from "../api";
import { type Locale, MESSAGES } from "../i18n";
import { Icons, PLATFORM_META, PlatformIcon } from "../platforms";

export interface QuickGuideDrawerProps {
  open: boolean;
  locale: Locale;
  uiMode?: "creator" | "pro";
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
  uiMode = "creator",
  summary = null,
  accounts,
  bridgeStatus = null,
  onClose,
  onOpenSettings,
  onOpenAddAccount,
  onExportWorkspace,
}: QuickGuideDrawerProps) {
  const isPro = uiMode === "pro";
  const hasEmbeddedDesktop = Boolean(
    typeof window !== "undefined" && window.socialPilotDesktop?.embeddedBrowser,
  );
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

    if (!isPro) {
      if (locale === "zh") {
        return [
          {
            id: "connect",
            done: hasAccount || hasBridge,
            title: "1. 连接平台",
            detail:
              hasAccount || hasBridge
                ? hasEmbeddedDesktop
                  ? `${connectedAccountsCount} 账号已连接`
                  : `${connectedAccountsCount} 账号 · ${connectedTabs.length} 网页`
                : hasEmbeddedDesktop
                  ? "选择左侧平台，在网页中登录"
                  : "安装小助手或绑定账号",
          },
          {
            id: "compose",
            done: hasDraft,
            title: "2. 生成多平台文案",
            detail: hasDraft
              ? `${summary?.draftsTotal ?? 0} 篇草稿`
              : "一键生成各平台文案",
          },
          {
            id: "review",
            done: hasPublished,
            title: "3. 确认并发布",
            detail: hasPublished
              ? `已发布 ${summary?.draftsPublished ?? 0} 条`
              : (summary?.pendingApprovals ?? 0) > 0
                ? `${summary?.pendingApprovals ?? 0} 条待确认`
                : "预览确认后发布",
          },
        ];
      }

      return [
        {
          id: "connect",
          done: hasAccount || hasBridge,
          title: "1. Connect platforms",
          detail:
            hasAccount || hasBridge
              ? hasEmbeddedDesktop
                ? `${connectedAccountsCount} accounts connected`
                : `${connectedAccountsCount} accounts · ${connectedTabs.length} tabs`
              : hasEmbeddedDesktop
                ? "Choose a platform in the sidebar and sign in"
                : "Install Helper or link account",
        },
        {
          id: "compose",
          done: hasDraft,
          title: "2. Generate drafts",
          detail: hasDraft
            ? `${summary?.draftsTotal ?? 0} drafts`
            : "Adapt once for all platforms",
        },
        {
          id: "review",
          done: hasPublished,
          title: "3. Review & publish",
          detail: hasPublished
            ? `${summary?.draftsPublished ?? 0} published`
            : (summary?.pendingApprovals ?? 0) > 0
              ? `${summary?.pendingApprovals ?? 0} pending`
              : "Confirm before posting",
        },
      ];
    }

    if (locale === "zh") {
      return [
        {
          id: "account",
          done: hasAccount,
          title: "1. 绑定社交账号",
          detail: hasAccount
            ? `已连接 ${connectedAccountsCount} 个账号`
            : hasEmbeddedDesktop
              ? "官方 API 或内置网页"
              : "官方 API 或浏览器桥接",
        },
        {
          id: "bridge",
          done: hasEmbeddedDesktop ? hasAccount || hasBridge : hasBridge,
          title: hasEmbeddedDesktop ? "2. 登录内置网页" : "2. 连接浏览器桥接",
          detail: hasEmbeddedDesktop
            ? "在左侧打开平台「内置网页」标签页直接登录"
            : hasBridge
              ? `${bridgeClientsCount} 客户端 · ${connectedTabs.length} 标签页`
              : "加载 extension/ 目录",
        },
        {
          id: "draft",
          done: hasDraft,
          title: "3. 创建首篇草稿",
          detail: hasDraft
            ? `${summary?.draftsTotal ?? 0} 篇草稿`
            : "在宣传工坊或平台模块创建",
        },
        {
          id: "publish",
          done: hasPublished,
          title: "4. 审批并发布",
          detail: hasPublished
            ? `已发布 ${summary?.draftsPublished ?? 0} 条`
            : (summary?.pendingApprovals ?? 0) > 0
              ? `${summary?.pendingApprovals ?? 0} 项待审批`
              : "L0/L1/L2 审批后执行",
        },
      ];
    }

    return [
      {
        id: "account",
        done: hasAccount,
        title: "1. Connect account",
        detail: hasAccount
          ? `${connectedAccountsCount} connected`
          : hasEmbeddedDesktop
            ? "Official API or Built-in Web"
            : "Official API or Browser Bridge",
      },
      {
        id: "bridge",
        done: hasEmbeddedDesktop ? hasAccount || hasBridge : hasBridge,
        title: hasEmbeddedDesktop ? "2. Sign in via Built-in Web" : "2. Connect bridge",
        detail: hasEmbeddedDesktop
          ? "Open a platform's Built-in Web tab on the left and sign in"
          : hasBridge
            ? `${bridgeClientsCount} online · ${connectedTabs.length} tabs`
            : "Load unpacked extension/",
      },
      {
        id: "draft",
        done: hasDraft,
        title: "3. Create draft",
        detail: hasDraft
          ? `${summary?.draftsTotal ?? 0} drafts`
          : "Author in Promo Studio",
      },
      {
        id: "publish",
        done: hasPublished,
        title: "4. Approve & publish",
        detail: hasPublished
          ? `${summary?.draftsPublished ?? 0} published`
          : (summary?.pendingApprovals ?? 0) > 0
            ? `${summary?.pendingApprovals ?? 0} pending`
            : "L0/L1/L2 approval guard",
      },
    ];
  }, [
    isPro,
    locale,
    hasEmbeddedDesktop,
    connectedAccountsCount,
    bridgeClientsCount,
    connectedTabs.length,
    summary,
  ]);

  const completedCount = steps.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  if (!open) return null;

  const copy =
    locale === "zh"
      ? {
          title: isPro ? "快速上手与工作区诊断" : "3 分钟上手指南",
          checklistHeading: isPro ? "配置进度" : "上手清单",
          completedBadge: `${completedCount} / ${steps.length} 已完成`,
          bridgeHeading: hasEmbeddedDesktop
            ? "内置桌面浏览器"
            : isPro
              ? "Chrome 扩展桥接实时状态"
              : "浏览器小助手",
          bridgeStatusOnline: hasEmbeddedDesktop
            ? "已启用"
            : isPro
              ? `${bridgeClientsCount} 个客户端在线`
              : `已连通 ${connectedTabs.length} 个网页`,
          bridgeStatusOffline: "未连接",
          bridgeNoTabs: hasEmbeddedDesktop
            ? "在左侧选择平台，在网页中登录"
            : "打开已登录的平台网页即可识别",
          installSteps: hasEmbeddedDesktop
            ? [
                "1. 在左侧栏选择任意社交平台（如 B站、小红书、知乎）",
                "2. 点击登录，在打开的平台网页中登录账号",
                "3. 登录后即可在工作台校验账号、同步评论与发布内容",
              ]
            : [
                "1. 打开 chrome://extensions 开启开发者模式",
                "2. 加载已解压扩展：选择 extension 目录",
                "3. 登录平台网页自动连通",
              ],
          quickActionsHeading: "快捷操作",
          addAccount: isPro ? "添加社交账号" : "去绑定账号",
          openSettings: isPro ? "打开人设与 MCP 设置" : "打开设置",
          exportBackup: isPro ? "导出工作区备份 (JSON)" : "导出我的数据备份",
          exporting: "正在导出...",
          tabFallback: "已连通网页",
          tabReadyLabel: "已连通",
        }
      : {
          title: isPro ? "Quick Guide & Workspace Health" : "Quick Start Guide",
          checklistHeading: isPro ? "Setup Checklist" : "Getting Started",
          completedBadge: `${completedCount} / ${steps.length} Complete`,
          bridgeHeading: hasEmbeddedDesktop
            ? "Built-in Desktop Browser"
            : isPro
              ? "Live Chrome Extension Bridge"
              : "Browser Helper",
          bridgeStatusOnline: hasEmbeddedDesktop
            ? "Active"
            : isPro
              ? `${bridgeClientsCount} client${bridgeClientsCount === 1 ? "" : "s"} online`
              : `${connectedTabs.length} tab${connectedTabs.length === 1 ? "" : "s"} connected`,
          bridgeStatusOffline: "Offline",
          bridgeNoTabs: hasEmbeddedDesktop
            ? "Select a platform in the sidebar to sign in"
            : "Open a logged-in platform tab",
          installSteps: hasEmbeddedDesktop
            ? [
                "1. Select a platform from the left sidebar (e.g. Bilibili, Xiaohongshu, Zhihu)",
                "2. Sign in on the platform page",
                "3. Verify accounts, sync comments, and publish right inside the app",
              ]
            : [
                "1. Open chrome://extensions, enable Developer Mode",
                "2. Load unpacked extension/ folder",
                "3. Sign in to platform tabs",
              ],
          quickActionsHeading: "Quick Actions",
          addAccount: isPro ? "Add Social Account" : "Connect Account",
          openSettings: isPro ? "Open Persona & MCP Settings" : "Open Settings",
          exportBackup: isPro ? "Export Workspace Backup (JSON)" : "Export My Data Backup",
          exporting: "Exporting...",
          tabFallback: "Connected tab",
          tabReadyLabel: "Connected",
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
          <h2
            id={titleId}
            style={{ margin: 0, fontSize: 16.5, fontWeight: 700, letterSpacing: "-0.02em" }}
          >
            {copy.title}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t.dismiss}
            onClick={onClose}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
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
          {/* Checklist + Progress Bar */}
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
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--text-muted)",
                        marginTop: 2,
                        lineHeight: 1.5,
                      }}
                    >
                      {step.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Live Browser Helper Status Card */}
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
            <div className="mac-between" style={{ flexWrap: "wrap", gap: 6 }}>
              <div className="mac-row" style={{ gap: 7 }}>
                <Icons.Plug size={15} />
                <span style={{ fontSize: 13, fontWeight: 700 }}>{copy.bridgeHeading}</span>
              </div>
              <span
                className={`mac-pill ${hasEmbeddedDesktop || bridgeClientsCount > 0 ? "ok" : "neutral"}`}
              >
                <span
                  className={`status-dot ${hasEmbeddedDesktop || bridgeClientsCount > 0 ? "ok" : "warn"}`}
                />
                {hasEmbeddedDesktop || bridgeClientsCount > 0
                  ? copy.bridgeStatusOnline
                  : copy.bridgeStatusOffline}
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
                          {isPro
                            ? `${t.platforms[tab.platform].shortName} · #${tab.tabId} · ${tab.url}`
                            : `${t.platforms[tab.platform].shortName} · ${copy.tabReadyLabel}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : hasEmbeddedDesktop || (bridgeClientsCount === 0 && !isPro) ? (
              <div
                className="mac-stack-sm"
                style={{
                  gap: 6,
                  fontSize: 12,
                  color: "var(--text-secondary)",
                  lineHeight: 1.55,
                  padding: "8px 10px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                }}
              >
                {copy.installSteps.map((stepText, idx) => (
                  <div key={idx}>{stepText}</div>
                ))}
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
