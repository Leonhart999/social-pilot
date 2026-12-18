import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  type ApprovalItem,
  type AuditLogEntry,
  type BridgeStatus,
  type DashboardSummary,
  type InboxComment,
  type PersonaProfile,
  type PlatformId,
  type PlatformQuota,
  type PostDraft,
  type SocialAccount,
} from "./api";
import { AccountModal, type AccountModalSavePayload } from "./components/AccountModal";
import { ApprovalsView } from "./components/ApprovalsView";
import { CommandPalette, type CommandItem } from "./components/CommandPalette";
import {
  DraftEditorModal,
  type DraftCreatePayload,
  type DraftSavePatch,
} from "./components/DraftEditorModal";
import { InboxView } from "./components/InboxView";
import { OverviewView } from "./components/OverviewView";
import { PlatformModuleView } from "./components/PlatformModuleView";
import { PromoStudioView } from "./components/PromoStudioView";
import { QuickGuideDrawer } from "./components/QuickGuideDrawer";
import { SettingsView } from "./components/SettingsView";
import { type Locale, MESSAGES, translateStatus } from "./i18n";
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "./platforms";

type WorkspaceTab = "overview" | "promo" | "inbox" | "approvals" | "settings";
type ThemeMode = "light" | "dark" | "system";
type DensityMode = "compact" | "comfortable";
export type UiMode = "creator" | "pro";

type ActiveView =
  | { kind: "workspace"; tab: WorkspaceTab }
  | { kind: "platform"; platform: PlatformId };

declare global {
  interface Window {
    socialPilotDesktop?: {
      runtime: string;
      getInfo?: () => Promise<Record<string, unknown>>;
      openExternal?: (url: string) => Promise<void>;
      copyText?: (text: string) => Promise<void>;
    };
  }
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem("social-pilot-theme");
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    // ignore storage errors
  }
  return "system";
}

function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "light" || mode === "dark") return mode;
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
  ) {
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

function getInitialDensity(): DensityMode {
  try {
    const saved = localStorage.getItem("social-pilot-density");
    if (saved === "compact" || saved === "comfortable") return saved;
  } catch {
    // ignore storage errors
  }
  return "comfortable";
}

function getInitialUiMode(): UiMode {
  try {
    const saved = localStorage.getItem("social-pilot-ui-mode");
    if (saved === "creator" || saved === "pro") return saved;
  } catch {
    // ignore storage errors
  }
  return "creator";
}

function getInitialSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem("social-pilot-sidebar-collapsed") === "1";
  } catch {
    return false;
  }
}

export function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialTheme);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    resolveTheme(getInitialTheme())
  );
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [density, setDensity] = useState<DensityMode>(getInitialDensity);
  const [uiMode, setUiMode] = useState<UiMode>(getInitialUiMode);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    getInitialSidebarCollapsed
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const t = MESSAGES[locale];
  const isZh = locale === "zh";
  const isPro = uiMode === "pro";

  const [view, setView] = useState<ActiveView>({ kind: "workspace", tab: "overview" });
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [personas, setPersonas] = useState<PersonaProfile[]>([]);
  const [drafts, setDrafts] = useState<PostDraft[]>([]);
  const [inbox, setInbox] = useState<InboxComment[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [audit, setAudit] = useState<AuditLogEntry[]>([]);
  const [quotas, setQuotas] = useState<PlatformQuota[]>([]);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus | null>(null);

  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const busy = busyKey !== null;

  const [replyOverrides, setReplyOverrides] = useState<Record<string, string>>({});
  const [promoInitialPlatform, setPromoInitialPlatform] = useState<PlatformId | null>(null);

  // Overlay states
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [accountModalState, setAccountModalState] = useState<{
    open: boolean;
    account?: SocialAccount | null;
    defaultPlatform?: PlatformId;
  }>({ open: false });
  const [draftModalState, setDraftModalState] = useState<{
    open: boolean;
    draft?: PostDraft | null;
    defaultPlatform?: PlatformId;
  }>({ open: false });

  // Flicker-free theme application (CC-Switch .theme-switching guard)
  const applyThemeWithGuard = useCallback((nextResolved: "light" | "dark") => {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", nextResolved);
    setResolvedTheme(nextResolved);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove("theme-switching");
      });
    });
  }, []);

  useEffect(() => {
    applyThemeWithGuard(resolveTheme(themeMode));
    try {
      localStorage.setItem("social-pilot-theme", themeMode);
    } catch {
      // ignore
    }
    if (themeMode !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) =>
      applyThemeWithGuard(e.matches ? "dark" : "light");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [themeMode, applyThemeWithGuard]);

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    try {
      localStorage.setItem("social-pilot-locale", locale);
    } catch {
      // ignore
    }
  }, [locale]);

  useEffect(() => {
    document.documentElement.setAttribute("data-density", density);
    try {
      localStorage.setItem("social-pilot-density", density);
    } catch {
      // ignore
    }
  }, [density]);

  useEffect(() => {
    document.documentElement.setAttribute("data-ui-mode", uiMode);
    try {
      localStorage.setItem("social-pilot-ui-mode", uiMode);
    } catch {
      // ignore
    }
  }, [uiMode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "social-pilot-sidebar-collapsed",
        sidebarCollapsed ? "1" : "0"
      );
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  const refreshAll = useCallback(async () => {
    try {
      const [sum, accs, drs, cmt, appr, aud, pers, qts, bridge] = await Promise.all([
        api.getDashboard(),
        api.getAccounts(),
        api.getDrafts(),
        api.getInbox(),
        api.getApprovals(),
        api.getAudit(),
        api.getPersonas(),
        api.getQuotas().catch(() => [] as PlatformQuota[]),
        api.getBridgeStatus().catch(() => null as BridgeStatus | null),
      ]);
      setSummary(sum);
      setAccounts(accs);
      setDrafts(drs);
      setInbox(cmt);
      setApprovals(appr);
      setAudit(aud);
      setPersonas(pers);
      setQuotas(qts);
      setBridgeStatus(bridge);
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : String(err),
        isError: true,
      });
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Global keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+B)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((open) => !open);
      } else if (
        (e.metaKey || e.ctrlKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "b"
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
          setSidebarCollapsed((c) => !c);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const runAction = useCallback(
    async (fn: () => Promise<string>, key = "global") => {
      setBusyKey(key);
      setNotice(null);
      try {
        const msg = await fn();
        setNotice({ text: msg });
        await refreshAll();
      } catch (err) {
        setNotice({
          text: err instanceof Error ? err.message : String(err),
          isError: true,
        });
        throw err;
      } finally {
        setBusyKey(null);
      }
    },
    [refreshAll]
  );

  const handleCopyText = useCallback(
    async (text: string) => {
      try {
        if (window.socialPilotDesktop?.copyText) {
          await window.socialPilotDesktop.copyText(text);
        } else {
          await navigator.clipboard.writeText(text);
        }
        setNotice({ text: t.copied });
      } catch {
        setNotice({ text: t.copyFailed, isError: true });
      }
    },
    [t.copied, t.copyFailed]
  );

  const handleExportWorkspace = useCallback(async () => {
    await runAction(async () => {
      const data = await api.exportWorkspace();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `socialpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return isZh
        ? "已导出备份文件。"
        : "Backup file downloaded.";
    }, "export");
  }, [runAction, isZh]);

  const accountByPlatform = useMemo(() => {
    const map = new Map<PlatformId, SocialAccount>();
    for (const acc of accounts) {
      map.set(acc.platform, acc);
    }
    return map;
  }, [accounts]);

  const quotaByPlatform = useMemo(() => {
    const map = new Map<PlatformId, PlatformQuota>();
    for (const q of quotas) {
      map.set(q.platform, q);
    }
    return map;
  }, [quotas]);

  const pendingApprovals = useMemo(
    () => approvals.filter((a) => a.status === "pending"),
    [approvals]
  );

  const getStatusClass = (status?: SocialAccount["status"]) =>
    status === "connected" ? "ok" : status === "error" ? "danger" : "warn";

  const navigateWorkspace = useCallback((tab: WorkspaceTab) => {
    setPromoInitialPlatform(null);
    setView({ kind: "workspace", tab });
    setMobileNavOpen(false);
  }, []);

  const openPromoForPlatform = useCallback((platform: PlatformId) => {
    setPromoInitialPlatform(platform);
    setView({ kind: "workspace", tab: "promo" });
    setMobileNavOpen(false);
  }, []);

  const navigatePlatform = useCallback((platform: PlatformId) => {
    setPromoInitialPlatform(null);
    setView({ kind: "platform", platform });
    setMobileNavOpen(false);
  }, []);

  // Handlers for AccountModal & DraftEditorModal
  const handleSaveAccount = useCallback(
    async (payload: AccountModalSavePayload) => {
      await runAction(async () => {
        await api.upsertAccount(payload);
        setAccountModalState({ open: false });
        return isZh
          ? `已保存账号 ${payload.displayName}。`
          : `Saved account ${payload.displayName}.`;
      }, "save-account");
    },
    [runAction, isZh]
  );

  const handleDeleteAccount = useCallback(
    async (id: string) => {
      await runAction(async () => {
        await api.deleteAccount(id);
        setAccountModalState({ open: false });
        return isZh ? "已删除该账号配置。" : "Account deleted.";
      }, `delete-account-${id}`);
    },
    [runAction, isZh]
  );

  const handleSaveDraft = useCallback(
    async (id: string, patch: DraftSavePatch) => {
      await runAction(async () => {
        await api.updateDraft(id, patch);
        setDraftModalState({ open: false });
        return isZh ? "草稿已保存。" : "Draft saved.";
      }, `save-draft-${id}`);
    },
    [runAction, isZh]
  );

  const handleCreateDraft = useCallback(
    async (payload: DraftCreatePayload) => {
      await runAction(async () => {
        await api.createDraft(payload);
        setDraftModalState({ open: false });
        return isZh ? "草稿已保存，并放入「待确认发布」。" : "Draft saved and added to Ready to Post.";
      }, "create-draft");
    },
    [runAction, isZh]
  );

  const handleDeleteDraft = useCallback(
    async (id: string) => {
      await runAction(async () => {
        await api.deleteDraft(id);
        setDraftModalState({ open: false });
        return isZh ? "草稿已删除。" : "Draft deleted.";
      }, `delete-draft-${id}`);
    },
    [runAction, isZh]
  );

  const handleResubmitDraft = useCallback(
    async (id: string) => {
      await runAction(async () => {
        await api.resubmitDraft(id);
        setDraftModalState({ open: false });
        return isZh ? "已重新放入「待确认发布」。" : "Added back to Ready to Post.";
      }, `resubmit-draft-${id}`);
    },
    [runAction, isZh]
  );

  // Spotlight Command Palette items
  const commandItems = useMemo<CommandItem[]>(() => {
    const workspaceItems: CommandItem[] = [
      {
        id: "ws-overview",
        group: "workspace",
        label: t.navOverview,
        subtitle: isZh ? "查看平台状态与待办事项" : "Platform status & creator overview",
        keywords: ["overview", "home", "dashboard", "首页", "概览"],
        icon: <Icons.Grid size={14} />,
        onSelect: () => navigateWorkspace("overview"),
      },
      {
        id: "ws-promo",
        group: "workspace",
        label: t.navPromo,
        subtitle: isZh ? "写一次内容，自动改写发往多个平台" : "Write once and adapt for every platform",
        keywords: ["promo", "draft", "publish", "发新内容", "草稿"],
        icon: <Icons.Sparkles size={14} />,
        onSelect: () => navigateWorkspace("promo"),
      },
      {
        id: "ws-approvals",
        group: "workspace",
        label: t.navApprovals,
        subtitle: isZh
          ? `当前待确认 ${pendingApprovals.length} 项`
          : `${pendingApprovals.length} items ready to review`,
        keywords: ["approval", "queue", "review", "待确认", "发布"],
        icon: <Icons.ShieldCheck size={14} />,
        onSelect: () => navigateWorkspace("approvals"),
      },
      {
        id: "ws-inbox",
        group: "workspace",
        label: t.navInbox,
        subtitle: isZh ? `共 ${inbox.length} 条粉丝评论` : `${inbox.length} fan comments`,
        keywords: ["inbox", "comment", "triage", "粉丝", "评论"],
        icon: <Icons.Inbox size={14} />,
        onSelect: () => navigateWorkspace("inbox"),
      },
      {
        id: "ws-settings",
        group: "workspace",
        label: t.navSettings,
        subtitle: isZh ? "账号连接、说话风格、小助手与外观" : "Accounts, Voice & Style, Helper & Theme",
        keywords: ["settings", "persona", "theme", "设置", "说话风格"],
        icon: <Icons.Sliders size={14} />,
        onSelect: () => navigateWorkspace("settings"),
      },
    ];

    const platformItems: CommandItem[] = ALL_PLATFORMS.map((pid) => ({
      id: `plat-${pid}`,
      group: "platforms",
      label: t.platforms[pid].name,
      subtitle: t.platforms[pid].ruleHint,
      keywords: [pid, t.platforms[pid].name, t.platforms[pid].shortName],
      icon: <PlatformIcon platform={pid} size={14} />,
      onSelect: () => navigatePlatform(pid),
    }));

    const actionItems: CommandItem[] = [
      {
        id: "act-add-account",
        group: "actions",
        label: isZh ? "新增社交账号" : "Add Social Account",
        keywords: ["add", "account", "connect", "新增", "账号"],
        onSelect: () => setAccountModalState({ open: true, account: null }),
      },
      {
        id: "act-new-draft",
        group: "actions",
        label: isZh ? "新建自定义草稿" : "Create New Draft",
        keywords: ["new", "draft", "post", "新建", "草稿"],
        onSelect: () => setDraftModalState({ open: true, draft: null }),
      },
      {
        id: "act-verify-all",
        group: "actions",
        label: isZh ? "检查所有账号连接状态" : "Check All Account Connections",
        keywords: ["verify", "check", "auth", "检查", "连接"],
        onSelect: () =>
          void runAction(async () => {
            const results = await api.verifyAllAccounts();
            const okCount = results.filter((r) => r.ok).length;
            return isZh
              ? `连接检查完成：${okCount} / ${results.length} 个账号正常。`
              : `Checked all accounts: ${okCount} / ${results.length} connected.`;
          }, "verify-all").catch(() => {}),
      },
      {
        id: "act-triage-all",
        group: "actions",
        label: t.btnTriageAll,
        keywords: ["triage", "inbox", "ai", "回复", "评论"],
        onSelect: () =>
          void runAction(async () => {
            const res = await api.triageAll(false);
            return t.noticeTriagedAll(res.processed, res.approvalsCreated, res.blocked);
          }, "triage-all").catch(() => {}),
      },
      {
        id: "act-export",
        group: "actions",
        label: isZh ? "导出数据备份" : "Export Backup",
        keywords: ["export", "backup", "导出", "备份"],
        onSelect: () => void handleExportWorkspace().catch(() => {}),
      },
      {
        id: "act-guide",
        group: "actions",
        label: isZh ? "打开使用指南与浏览器小助手" : "Open Guide & Browser Helper",
        keywords: ["guide", "help", "helper", "指南", "怎么用", "小助手"],
        onSelect: () => setGuideOpen(true),
      },
      {
        id: "act-toggle-theme",
        group: "actions",
        label: resolvedTheme === "dark" ? t.switchToLight : t.switchToDark,
        keywords: ["theme", "dark", "light", "主题", "深色", "浅色"],
        onSelect: () =>
          setThemeMode(resolvedTheme === "dark" ? "light" : "dark"),
      },
      {
        id: "act-toggle-ui-mode",
        group: "actions",
        label:
          uiMode === "creator"
            ? isZh
              ? "切换为专业模式"
              : "Switch to Pro Mode"
            : isZh
              ? "切换为简洁模式"
              : "Switch to Simple Mode",
        keywords: ["mode", "creator", "pro", "simple", "简洁", "专业", "模式"],
        onSelect: () =>
          setUiMode((m) => (m === "creator" ? "pro" : "creator")),
      },
      {
        id: "act-toggle-density",
        group: "actions",
        label:
          density === "compact"
            ? isZh
              ? "切换为舒适密度"
              : "Switch to Comfortable Density"
            : isZh
              ? "切换为紧凑密度"
              : "Switch to Compact Density",
        keywords: ["density", "compact", "comfortable", "密度"],
        onSelect: () =>
          setDensity((d) => (d === "compact" ? "comfortable" : "compact")),
      },
      {
        id: "act-toggle-lang",
        group: "actions",
        label: isZh ? "Switch UI Language to English" : "切换界面语言为简体中文",
        keywords: ["language", "locale", "zh", "en", "语言"],
        onSelect: () => setLocale((l) => (l === "zh" ? "en" : "zh")),
      },
    ];

    return [...workspaceItems, ...platformItems, ...actionItems];
  }, [
    t,
    isZh,
    pendingApprovals.length,
    inbox.length,
    navigateWorkspace,
    navigatePlatform,
    runAction,
    handleExportWorkspace,
    resolvedTheme,
    density,
    uiMode,
  ]);

  const currentViewTitle = useMemo(() => {
    if (view.kind === "platform") {
      return t.platforms[view.platform].name;
    }
    switch (view.tab) {
      case "overview":
        return t.navOverview;
      case "promo":
        return t.navPromo;
      case "approvals":
        return t.navApprovals;
      case "inbox":
        return t.navInbox;
      case "settings":
        return t.navSettings;
    }
  }, [view, t]);

  const bridgeClientsCount =
    bridgeStatus?.connectedClients ?? summary?.bridgeConnectedClients ?? 0;
  const effectiveCollapsed = sidebarCollapsed && !mobileNavOpen;

  return (
    <div className="mac-app">
      {/* Unified 52px Top Toolbar */}
      <header className="mac-toolbar">
        <div className="toolbar-brand">
          <button
            className="icon-btn mobile-nav-btn"
            aria-label={isZh ? "打开导航菜单" : "Open navigation menu"}
            onClick={() => setMobileNavOpen((o) => !o)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <span className="app-emblem" aria-hidden="true">
            <Icons.Grid size={15} />
          </span>
          <span className="app-title">SocialPilot</span>
          {isPro ? (
            <span className="app-version">{t.appVersion}</span>
          ) : (
            <span className="toolbar-subtitle-badge">
              {isZh ? "创作者工作台" : "Creator Studio"}
            </span>
          )}
        </div>

        {/* Pro Mode: Segmented Platform Switcher | Creator Mode: Clean Page Title */}
        {isPro ? (
          <nav className="cc-switcher" aria-label={t.sidebarPlatforms}>
            <button
              className={`cc-switch-pill ${view.kind === "workspace" && view.tab === "overview" ? "active" : ""}`}
              onClick={() => navigateWorkspace("overview")}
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
                  onClick={() => navigatePlatform(pid)}
                  title={pText.name}
                >
                  <span
                    style={{
                      color: pid === "x" && resolvedTheme === "dark" ? "#f5f5f7" : meta.accent,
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
        ) : (
          <div className="toolbar-page-title">{currentViewTitle}</div>
        )}

        <div className="toolbar-actions">
          {!isPro && (
            <button
              className="mac-btn primary toolbar-new-post-btn"
              style={{ height: 30, padding: "0 12px", fontSize: 12 }}
              onClick={() => navigateWorkspace("promo")}
            >
              {isZh ? "+ 发新内容" : "+ New Post"}
            </button>
          )}
          {isPro && (
            <button
              className="mac-btn subtle toolbar-cmdk-btn"
              style={{ height: 28, padding: "0 10px", fontSize: 12, gap: 6 }}
              aria-label={isZh ? "打开命令面板 (Ctrl+K)" : "Open command palette (Ctrl+K)"}
              title={isZh ? "命令面板 (Ctrl+K)" : "Command Palette (Ctrl+K)"}
              onClick={() => setCmdkOpen(true)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <kbd style={{ fontSize: 11, opacity: 0.75 }}>⌘K</kbd>
            </button>
          )}
          <button
            className={`mac-pill toolbar-bridge-btn ${bridgeClientsCount > 0 ? "ok" : "neutral"}`}
            style={{ cursor: "pointer", border: "none", height: 28, padding: "0 10px" }}
            title={
              isPro
                ? isZh
                  ? "查看浏览器桥接与新手引导"
                  : "Browser Bridge & Quick Guide"
                : isZh
                  ? "查看浏览器小助手连接状态"
                  : "Check Browser Helper connection"
            }
            onClick={() => setGuideOpen(true)}
          >
            <Icons.Plug size={12} />
            <span className="toolbar-btn-label">
              {isPro
                ? `${t.bridgeLabel}: ${bridgeClientsCount}`
                : bridgeClientsCount > 0
                  ? isZh
                    ? "小助手已连接"
                    : "Helper Connected"
                  : isZh
                    ? "连接浏览器小助手"
                    : "Connect Helper"}
            </span>
          </button>
          {!isPro && (
            <button
              className="mac-btn subtle toolbar-guide-btn"
              style={{ height: 28, padding: "0 10px", fontSize: 12 }}
              onClick={() => setGuideOpen(true)}
            >
              {isZh ? "怎么用" : "Guide"}
            </button>
          )}
          <button
            className="mac-btn subtle toolbar-lang-btn"
            style={{ height: 28, padding: "0 9px", fontSize: 12 }}
            aria-label={isZh ? "Switch to English" : "切换为中文"}
            title={isZh ? "Switch to English" : "切换为中文"}
            onClick={() => setLocale((l) => (l === "zh" ? "en" : "zh"))}
          >
            {isZh ? "中 / EN" : "EN / 中"}
          </button>
          {isPro && (
            <button
              className="icon-btn"
              aria-label={t.refresh}
              title={t.refresh}
              disabled={busy}
              onClick={() => void refreshAll()}
            >
              <Icons.Refresh size={16} />
            </button>
          )}
          <button
            className="icon-btn"
            aria-label={resolvedTheme === "dark" ? t.switchToLight : t.switchToDark}
            title={resolvedTheme === "dark" ? t.switchToLight : t.switchToDark}
            onClick={() =>
              setThemeMode(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            {resolvedTheme === "dark" ? <Icons.Sun size={16} /> : <Icons.Moon size={16} />}
          </button>
          <button
            className={`icon-btn ${view.kind === "workspace" && view.tab === "settings" ? "active" : ""}`}
            aria-label={t.settingsTitle}
            title={t.settingsTitle}
            onClick={() => navigateWorkspace("settings")}
          >
            <Icons.Sliders size={16} />
          </button>
        </div>
      </header>

      <div className="mac-body">
        {mobileNavOpen && (
          <div
            className="mobile-sidebar-backdrop"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        {/* Collapsible 4-Zone Left Sidebar */}
        <aside
          className={`mac-sidebar scroll-stable ${sidebarCollapsed ? "collapsed" : ""} ${
            mobileNavOpen ? "mobile-open" : ""
          }`}
        >
          <div className="sidebar-group">
            <div className="sidebar-heading">
              <span>{t.sidebarWorkspace}</span>
            </div>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "overview" ? "active" : ""}`}
              title={t.navOverview}
              onClick={() => navigateWorkspace("overview")}
            >
              <span className="sidebar-item-left">
                <Icons.Grid size={15} />
                <span className="sidebar-label">{t.navOverview}</span>
              </span>
              <span className="sidebar-count">{accounts.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "promo" ? "active" : ""}`}
              title={t.navPromo}
              onClick={() => navigateWorkspace("promo")}
            >
              <span className="sidebar-item-left">
                <Icons.Sparkles size={15} />
                <span className="sidebar-label">{t.navPromo}</span>
              </span>
              <span className="sidebar-count">{drafts.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "approvals" ? "active" : ""}`}
              title={t.navApprovals}
              onClick={() => navigateWorkspace("approvals")}
            >
              <span className="sidebar-item-left">
                <Icons.ShieldCheck size={15} />
                <span className="sidebar-label">{t.navApprovals}</span>
              </span>
              {pendingApprovals.length > 0 && effectiveCollapsed ? (
                <span className="sidebar-alert-dot" />
              ) : (
                <span className={`sidebar-count ${pendingApprovals.length ? "warn" : ""}`}>
                  {pendingApprovals.length}
                </span>
              )}
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "inbox" ? "active" : ""}`}
              title={t.navInbox}
              onClick={() => navigateWorkspace("inbox")}
            >
              <span className="sidebar-item-left">
                <Icons.Inbox size={15} />
                <span className="sidebar-label">{t.navInbox}</span>
              </span>
              <span className="sidebar-count">{inbox.length}</span>
            </button>
            <button
              className={`sidebar-item ${view.kind === "workspace" && view.tab === "settings" ? "active" : ""}`}
              title={t.navSettings}
              onClick={() => navigateWorkspace("settings")}
            >
              <span className="sidebar-item-left">
                <Icons.Sliders size={15} />
                <span className="sidebar-label">{t.navSettings}</span>
              </span>
            </button>
          </div>

          <div className="sidebar-group">
            <div className="sidebar-heading">
              <span>{t.sidebarPlatforms}</span>
            </div>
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
                  title={pText.name}
                  onClick={() => navigatePlatform(pid)}
                >
                  <span className="sidebar-item-left">
                    <span
                      style={{
                        color:
                          pid === "x" && resolvedTheme === "dark"
                            ? "#f5f5f7"
                            : meta.accent,
                        display: "inline-flex",
                      }}
                    >
                      <PlatformIcon platform={pid} size={15} />
                    </span>
                    <span className="sidebar-label">{pText.name}</span>
                  </span>
                  <span className="mac-row" style={{ gap: 6 }}>
                    {pendingCount > 0 && !effectiveCollapsed && (
                      <span className="sidebar-count warn">{pendingCount}</span>
                    )}
                    <span className={`status-dot ${getStatusClass(acc?.status)}`} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="sidebar-footer">
            {!effectiveCollapsed && isPro && (
              <>
                <div className="sidebar-footer-row">
                  <span>{t.aiEngine}</span>
                  <strong>{summary ? translateStatus(t, summary.llmMode) : "..."}</strong>
                </div>
                <div className="sidebar-footer-row">
                  <span>{t.blockedThreats}</span>
                  <strong
                    style={{
                      color: (summary?.blockedThreats ?? 0) > 0 ? "var(--danger)" : undefined,
                    }}
                  >
                    {summary?.blockedThreats ?? 0}
                  </strong>
                </div>
              </>
            )}
            {!effectiveCollapsed && (
              <div
                className="creator-mode-toggle"
                role="group"
                aria-label={isZh ? "界面模式切换" : "Interface mode"}
              >
                <button
                  type="button"
                  className={`creator-mode-btn ${uiMode === "creator" ? "active" : ""}`}
                  onClick={() => setUiMode("creator")}
                >
                  {isZh ? "简洁模式" : "Simple"}
                </button>
                <button
                  type="button"
                  className={`creator-mode-btn ${uiMode === "pro" ? "active" : ""}`}
                  onClick={() => setUiMode("pro")}
                >
                  {isZh ? "专业模式" : "Pro"}
                </button>
              </div>
            )}
            <div className="sidebar-footer-actions">
              <button
                className="mac-btn subtle"
                style={{ width: "100%", justifyContent: "center", fontSize: 12 }}
                title={
                  mobileNavOpen
                    ? isZh
                      ? "收起导航菜单"
                      : "Close navigation menu"
                    : effectiveCollapsed
                      ? isZh
                        ? "展开侧边栏 (Ctrl+B)"
                        : "Expand sidebar (Ctrl+B)"
                      : isZh
                        ? "折叠侧边栏 (Ctrl+B)"
                        : "Collapse sidebar (Ctrl+B)"
                }
                onClick={() => {
                  if (mobileNavOpen) {
                    setMobileNavOpen(false);
                  } else {
                    setSidebarCollapsed((c) => !c);
                  }
                }}
              >
                {effectiveCollapsed ? "»" : isZh ? "« 收起导航" : "« Collapse"}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Canvas */}
        <main className="mac-main scroll-stable">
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

            {view.kind === "platform" && (
              <PlatformModuleView
                platform={view.platform}
                account={accountByPlatform.get(view.platform)}
                quota={quotaByPlatform.get(view.platform)}
                drafts={drafts}
                approvals={approvals}
                inbox={inbox}
                audit={audit}
                busy={busy}
                theme={resolvedTheme}
                locale={locale}
                t={t}
                uiMode={uiMode}
                replyOverrides={replyOverrides}
                setReplyOverrides={setReplyOverrides}
                runAction={runAction}
                onOpenPromoForPlatform={openPromoForPlatform}
                onEditAccount={(acc) =>
                  setAccountModalState({ open: true, account: acc })
                }
                onAddAccount={(pid) =>
                  setAccountModalState({ open: true, account: null, defaultPlatform: pid })
                }
                onEditDraft={(d) => setDraftModalState({ open: true, draft: d })}
                onNewDraft={(pid) =>
                  setDraftModalState({ open: true, draft: null, defaultPlatform: pid })
                }
                onDeleteDraft={handleDeleteDraft}
                onResubmitDraft={handleResubmitDraft}
                onCopyText={(text) => void handleCopyText(text)}
              />
            )}

            {view.kind === "workspace" && view.tab === "overview" && (
              <OverviewView
                lang={locale}
                uiMode={uiMode}
                dashboard={summary}
                accounts={accounts}
                drafts={drafts}
                inbox={inbox}
                approvals={approvals}
                quotas={quotas}
                bridgeStatus={bridgeStatus}
                audit={audit}
                busyKey={busyKey}
                onSelectPlatform={navigatePlatform}
                onNavigate={navigateWorkspace}
                onOpenPromoForPlatform={openPromoForPlatform}
                onVerifyAccount={(id) => {
                  const acc = accounts.find((a) => a.id === id);
                  void runAction(async () => {
                    await api.verifyAccount(id);
                    return t.noticeVerified(
                      acc ? t.platforms[acc.platform].name : id
                    );
                  }, `verify-${id}`).catch(() => {});
                }}
                onSyncAccount={(id) => {
                  const acc = accounts.find((a) => a.id === id);
                  void runAction(async () => {
                    await api.syncComments(id);
                    return t.noticeSynced(
                      acc ? t.platforms[acc.platform].name : id
                    );
                  }, `sync-${id}`).catch(() => {});
                }}
                onVerifyAll={() =>
                  void runAction(async () => {
                    const results = await api.verifyAllAccounts();
                    const okCount = results.filter((r) => r.ok).length;
                    return isZh
                      ? `连接检查完成：${okCount} / ${results.length} 个账号正常。`
                      : `Checked all accounts: ${okCount} / ${results.length} connected.`;
                  }, "verify-all").catch(() => {})
                }
                onOpenNewAccount={() =>
                  setAccountModalState({ open: true, account: null })
                }
                onOpenNewDraft={() =>
                  setDraftModalState({ open: true, draft: null })
                }
              />
            )}

            {view.kind === "workspace" && view.tab === "promo" && (
              <PromoStudioView
                lang={locale}
                uiMode={uiMode}
                personas={personas}
                drafts={drafts}
                busyKey={busyKey}
                initialPlatform={promoInitialPlatform}
                onGeneratePromo={async (payload) => {
                  await runAction(async () => {
                    const res = await api.generatePromo(payload);
                    return t.noticeGeneratedDrafts(
                      res.drafts.length,
                      res.model,
                      res.approvals.length
                    );
                  }, "generate-promo");
                }}
                onEditDraft={(draft) =>
                  setDraftModalState({ open: true, draft })
                }
                onDeleteDraft={handleDeleteDraft}
                onResubmitDraft={handleResubmitDraft}
                onCopyText={(text) => void handleCopyText(text)}
              />
            )}

            {view.kind === "workspace" && view.tab === "inbox" && (
              <InboxView
                lang={locale}
                uiMode={uiMode}
                accounts={accounts}
                inbox={inbox}
                busyKey={busyKey}
                onTriageAll={async (autoExecuteL0) => {
                  await runAction(async () => {
                    const res = await api.triageAll(autoExecuteL0);
                    return t.noticeTriagedAll(
                      res.processed,
                      res.approvalsCreated,
                      res.blocked
                    );
                  }, "triage-all");
                }}
                onTriageOne={async (id) => {
                  await runAction(async () => {
                    await api.triageOne(id);
                    return isZh ? "AI 已整理并拟好这条评论的回复。" : "AI drafted a reply for this comment.";
                  }, `triage-${id}`);
                }}
                onUpdateComment={async (id, patch) => {
                  await runAction(async () => {
                    await api.updateInboxComment(id, patch);
                    return isZh ? "已更新评论状态。" : "Comment updated.";
                  }, `update-comment-${id}`);
                }}
                onIngestComment={async (payload) => {
                  await runAction(async () => {
                    const c = await api.ingestComment(payload);
                    await api.triageOne(c.id);
                    const p = payload.platform as PlatformId;
                    return t.noticeIngestedOne(
                      p && t.platforms[p] ? t.platforms[p].name : String(p ?? "")
                    );
                  }, "ingest-comment");
                }}
                onSyncAccount={async (accountId) => {
                  const acc = accounts.find((a) => a.id === accountId);
                  await runAction(async () => {
                    await api.syncComments(accountId);
                    return t.noticeSynced(
                      acc ? t.platforms[acc.platform].name : accountId
                    );
                  }, `sync-${accountId}`);
                }}
              />
            )}

            {view.kind === "workspace" && view.tab === "approvals" && (
              <ApprovalsView
                lang={locale}
                uiMode={uiMode}
                approvals={approvals}
                busyKey={busyKey}
                onApprove={async (id, note, overrideReplyText) => {
                  const item = approvals.find((a) => a.id === id);
                  await runAction(async () => {
                    await api.approveAction(
                      id,
                      note ?? "Approved via Web Console",
                      overrideReplyText
                    );
                    const actionLabel = item
                      ? (t.actionTypeMap[item.actionType] ?? item.actionType)
                      : "action";
                    const pName = item ? t.platforms[item.platform].name : "";
                    return t.noticeExecuted(actionLabel, pName);
                  }, `approve-${id}`);
                }}
                onReject={async (id, note) => {
                  await runAction(async () => {
                    await api.rejectAction(id, note ?? "Rejected via Web Console");
                    return t.noticeRejected(id);
                  }, `reject-${id}`);
                }}
                onBatchDecide={async (ids, decision, note) => {
                  await runAction(async () => {
                    const res = await api.batchDecideApprovals(ids, decision, note);
                    return isZh
                      ? `批量处理完成：成功 ${res.succeeded.length} 项，未完成 ${res.failed.length} 项。`
                      : `Batch complete: ${res.succeeded.length} succeeded, ${res.failed.length} failed.`;
                  }, "batch-approvals");
                }}
                onRetry={async (id) => {
                  await runAction(async () => {
                    await api.retryApproval(id);
                    return isZh ? "已重新尝试发送。" : "Retried sending.";
                  }, `retry-${id}`);
                }}
              />
            )}

            {view.kind === "workspace" && view.tab === "settings" && (
              <SettingsView
                lang={locale}
                theme={themeMode}
                density={density}
                uiMode={uiMode}
                accounts={accounts}
                personas={personas}
                bridgeStatus={bridgeStatus}
                audit={audit}
                dashboard={summary}
                busyKey={busyKey}
                onChangeLang={setLocale}
                onChangeTheme={setThemeMode}
                onChangeDensity={setDensity}
                onChangeUiMode={setUiMode}
                onAddAccount={() =>
                  setAccountModalState({ open: true, account: null })
                }
                onEditAccount={(account) =>
                  setAccountModalState({ open: true, account })
                }
                onDeleteAccount={handleDeleteAccount}
                onVerifyAccount={async (id) => {
                  const acc = accounts.find((a) => a.id === id);
                  await runAction(async () => {
                    await api.verifyAccount(id);
                    return t.noticeVerified(
                      acc ? t.platforms[acc.platform].name : id
                    );
                  }, `verify-${id}`);
                }}
                onVerifyAll={async () => {
                  await runAction(async () => {
                    const results = await api.verifyAllAccounts();
                    const okCount = results.filter((r) => r.ok).length;
                    return isZh
                      ? `连接检查完成：${okCount} / ${results.length} 个账号正常。`
                      : `Checked all accounts: ${okCount} / ${results.length} connected.`;
                  }, "verify-all");
                }}
                onCreatePersona={async (payload) => {
                  await runAction(async () => {
                    await api.createPersona(payload);
                    return isZh ? "已添加新的说话风格。" : "Voice style created.";
                  }, "create-persona");
                }}
                onUpdatePersona={async (id, patch) => {
                  await runAction(async () => {
                    await api.updatePersona(id, patch);
                    return t.noticeSavedPersona;
                  }, `update-persona-${id}`);
                }}
                onDeletePersona={async (id) => {
                  await runAction(async () => {
                    await api.deletePersona(id);
                    return isZh ? "已删除该说话风格。" : "Voice style deleted.";
                  }, `delete-persona-${id}`);
                }}
                onExportWorkspace={handleExportWorkspace}
                onOpenGuide={() => setGuideOpen(true)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Overlays: AccountModal, DraftEditorModal, CommandPalette, QuickGuideDrawer */}
      <AccountModal
        open={accountModalState.open}
        initialAccount={accountModalState.account}
        defaultPlatform={accountModalState.defaultPlatform}
        locale={locale}
        uiMode={uiMode}
        busy={busy}
        onClose={() => setAccountModalState({ open: false })}
        onSave={handleSaveAccount}
        onDelete={handleDeleteAccount}
      />

      <DraftEditorModal
        open={draftModalState.open}
        draft={draftModalState.draft}
        accounts={accounts}
        defaultPlatform={draftModalState.defaultPlatform}
        locale={locale}
        busy={busy}
        onClose={() => setDraftModalState({ open: false })}
        onSave={handleSaveDraft}
        onCreate={handleCreateDraft}
        onDelete={handleDeleteDraft}
        onResubmit={handleResubmitDraft}
      />

      <CommandPalette
        open={cmdkOpen}
        locale={locale}
        items={commandItems}
        onClose={() => setCmdkOpen(false)}
      />

      <QuickGuideDrawer
        open={guideOpen}
        locale={locale}
        uiMode={uiMode}
        summary={summary}
        accounts={accounts}
        bridgeStatus={bridgeStatus}
        onClose={() => setGuideOpen(false)}
        onOpenSettings={() => {
          setGuideOpen(false);
          navigateWorkspace("settings");
        }}
        onOpenAddAccount={(pid) => {
          setGuideOpen(false);
          setAccountModalState({ open: true, account: null, defaultPlatform: pid });
        }}
        onExportWorkspace={handleExportWorkspace}
      />
    </div>
  );
}
