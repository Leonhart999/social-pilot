import React, { useEffect, useId, useMemo, useState } from "react";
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
            title: "1. 连接你的平台",
            detail:
              hasAccount || hasBridge
                ? `已就绪 ${connectedAccountsCount} 个账号，浏览器小助手连通 ${connectedTabs.length} 个网页。`
                : "装好浏览器小助手（支持 B站、小红书、知乎），或绑定 X / 公众号账号。",
          },
          {
            id: "compose",
            done: hasDraft,
            title: "2. 写一次内容，多平台同步改写",
            detail: hasDraft
              ? `已生成 ${summary?.draftsTotal ?? 0} 篇平台文案草稿。`
              : "去「一键发多平台」填一次视频标题和简介，AI 自动帮你改成各平台习惯的风格。",
          },
          {
            id: "review",
            done: hasPublished,
            title: "3. 确认后再发送，安全不翻车",
            detail: hasPublished
              ? `已安全发出 ${summary?.draftsPublished ?? 0} 条内容。`
              : (summary?.pendingApprovals ?? 0) > 0
                ? `当前有 ${summary?.pendingApprovals ?? 0} 条内容在「待确认发布」等你点头。`
                : "所有文案和粉丝回复都会先放到「待确认发布」，你点头后才会真正发出去。",
          },
        ];
      }

      return [
        {
          id: "connect",
          done: hasAccount || hasBridge,
          title: "1. Connect your platforms",
          detail:
            hasAccount || hasBridge
              ? `${connectedAccountsCount} account${connectedAccountsCount === 1 ? "" : "s"} ready · ${connectedTabs.length} browser tab${connectedTabs.length === 1 ? "" : "s"} connected.`
              : "Install the Browser Helper (for Bilibili, Xiaohongshu, Zhihu), or link your X / WeChat account.",
        },
        {
          id: "compose",
          done: hasDraft,
          title: "2. Write once, adapt for every platform",
          detail: hasDraft
            ? `${summary?.draftsTotal ?? 0} content draft${summary?.draftsTotal === 1 ? "" : "s"} created.`
            : "Open Create & Publish, enter your video title and summary once, and let AI rewrite it for each platform.",
        },
        {
          id: "review",
          done: hasPublished,
          title: "3. Confirm before anything goes live",
          detail: hasPublished
            ? `${summary?.draftsPublished ?? 0} post${summary?.draftsPublished === 1 ? "" : "s"} published safely.`
            : (summary?.pendingApprovals ?? 0) > 0
              ? `${summary?.pendingApprovals ?? 0} item${summary?.pendingApprovals === 1 ? "" : "s"} waiting in Ready to Post.`
              : "Every post and fan reply waits in Ready to Post until you give the go-ahead.",
        },
      ];
    }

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
  }, [isPro, locale, connectedAccountsCount, bridgeClientsCount, connectedTabs.length, summary]);

  const completedCount = steps.filter((s) => s.done).length;
  const progressPct = Math.round((completedCount / steps.length) * 100);

  if (!open) return null;

  const copy =
    locale === "zh"
      ? {
          title: isPro ? "快速上手与工作区诊断" : "3 分钟上手指南",
          subtitle: isPro
            ? "实时检查账号、浏览器桥接状态，并执行常用快捷操作。"
            : "跟着下面 3 步，轻松把一条视频同步发到多个平台。",
          checklistHeading: isPro ? "配置进度" : "上手清单",
          completedBadge: `${completedCount} / ${steps.length} 已完成`,
          bridgeHeading: isPro ? "Chrome 扩展桥接实时状态" : "浏览器小助手",
          bridgeStatusOnline: isPro
            ? `${bridgeClientsCount} 个客户端在线`
            : `浏览器小助手：已连通 ${connectedTabs.length} 个网页`,
          bridgeStatusOffline: isPro ? "未连接" : "还没连上？按下面步骤安装",
          bridgeNoTabs: isPro
            ? "暂未检测到已登录的社交平台标签页。保持小红书、知乎或 B站页面打开，扩展会自动上报。"
            : "小助手已连上！在浏览器里打开并登录 B站、小红书或知乎网页，这里就会自动显示。",
          installSteps: [
            "1. 打开 Chrome 或 Edge 浏览器，在地址栏输入 chrome://extensions 并开启右上角「开发者模式」",
            "2. 点击「加载已解压的扩展程序」，选择本项目里的 extension 文件夹",
            "3. 登录 B站、小红书或知乎网页，小助手就会自动连通",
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
          subtitle: isPro
            ? "Live onboarding checklist, browser bridge tabs, and backup actions."
            : "Follow these 3 simple steps to share your content across platforms.",
          checklistHeading: isPro ? "Setup Checklist" : "Getting Started",
          completedBadge: `${completedCount} / ${steps.length} Complete`,
          bridgeHeading: isPro ? "Live Chrome Extension Bridge" : "Browser Helper",
          bridgeStatusOnline: isPro
            ? `${bridgeClientsCount} client${bridgeClientsCount === 1 ? "" : "s"} online`
            : `Browser Helper: ${connectedTabs.length} tab${connectedTabs.length === 1 ? "" : "s"} connected`,
          bridgeStatusOffline: isPro ? "Offline" : "Not connected yet? Follow the steps below",
          bridgeNoTabs: isPro
            ? "No logged-in social tabs detected yet. Keep Xiaohongshu, Zhihu, or Bilibili open in Chrome/Edge."
            : "Browser Helper is connected! Open and sign in to Bilibili, Xiaohongshu, or Zhihu in your browser to see them here.",
          installSteps: [
            "1. Open chrome://extensions in Chrome or Edge and turn on Developer Mode",
            "2. Click 'Load unpacked' and choose this project's extension folder",
            "3. Sign in to Bilibili, Xiaohongshu, or Zhihu — it connects automatically",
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
              <span className={`mac-pill ${bridgeClientsCount > 0 ? "ok" : "neutral"}`}>
                <span
                  className={`status-dot ${bridgeClientsCount > 0 ? "ok" : "warn"}`}
                />
                {bridgeClientsCount > 0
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
            ) : bridgeClientsCount === 0 && !isPro ? (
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
