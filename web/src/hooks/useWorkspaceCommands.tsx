import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { CommandItem } from "../components/CommandPalette";
import { ALL_PLATFORMS, Icons, PlatformIcon } from "../platforms";
import type { useAppPreferences } from "./useAppPreferences";
import type { useWorkspaceData } from "./useWorkspaceData";
import type { usePlatformAccounts } from "./usePlatformAccounts";
import type { useWorkspaceNavigation } from "./useWorkspaceNavigation";
import type { useContentActions } from "./useContentActions";

export function useWorkspaceCommands(
  preferences: ReturnType<typeof useAppPreferences>,
  data: ReturnType<typeof useWorkspaceData>,
  platforms: ReturnType<typeof usePlatformAccounts>,
  navigation: ReturnType<typeof useWorkspaceNavigation>,
  content: ReturnType<typeof useContentActions>,
) {
  const {
    setThemeMode, resolvedTheme, setLocale, density, setDensity, uiMode,
    setUiMode, setSidebarCollapsed, t, isZh, isPro,
  } = preferences;
  const { inbox, runAction, handleExportWorkspace, pendingApprovals } = data;
  const { setAccountModalState, handleVerifyAll } = platforms;
  const { navigateWorkspace, navigatePlatform } = navigation;
  const { setDraftModalState } = content;

  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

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
        if (isPro && tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
          setSidebarCollapsed((c) => !c);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isPro]);

  // Spotlight Command Palette items
  const nav = isPro
    ? { home: isZh ? "总览" : "Overview", create: isZh ? "宣传工坊" : "Promo Studio", approve: isZh ? "审批队列" : "Approvals", inbox: isZh ? "收件箱" : "Inbox" }
    : { home: isZh ? "我的平台" : "My platforms", create: isZh ? "创作" : "Create", approve: isZh ? "待确认" : "Review", inbox: t.navInbox };
  const commandItems = useMemo<CommandItem[]>(() => {
    const workspaceItems: CommandItem[] = [
      {
        id: "ws-overview",
        group: "workspace",
        label: nav.home,
        keywords: ["overview", "home", "dashboard", "首页", "概览"],
        icon: <Icons.Grid size={14} />,
        onSelect: () => navigateWorkspace("overview"),
      },
      {
        id: "ws-promo",
        group: "workspace",
        label: nav.create,
        keywords: ["promo", "draft", "publish", "发新内容", "草稿"],
        icon: <Icons.Sparkles size={14} />,
        onSelect: () => navigateWorkspace("promo"),
      },
      {
        id: "ws-approvals",
        group: "workspace",
        label: nav.approve,
        subtitle: isZh
          ? `${pendingApprovals.length} 待确认`
          : `${pendingApprovals.length} pending`,
        keywords: ["approval", "queue", "review", "待确认", "发布"],
        icon: <Icons.ShieldCheck size={14} />,
        onSelect: () => navigateWorkspace("approvals"),
      },
      {
        id: "ws-inbox",
        group: "workspace",
        label: nav.inbox,
        subtitle: isZh ? `${inbox.length} 条评论` : `${inbox.length} comments`,
        keywords: ["inbox", "comment", "triage", "粉丝", "评论"],
        icon: <Icons.Inbox size={14} />,
        onSelect: () => navigateWorkspace("inbox"),
      },
      {
        id: "ws-settings",
        group: "workspace",
        label: t.navSettings,
        keywords: ["settings", "persona", "theme", "设置", "说话风格"],
        icon: <Icons.Sliders size={14} />,
        onSelect: () => navigateWorkspace("settings"),
      },
    ];

    const platformItems: CommandItem[] = ALL_PLATFORMS.map((pid) => ({
      id: `plat-${pid}`,
      group: "platforms",
      label: t.platforms[pid].name,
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
        label: isZh ? "校验全部账号" : "Verify All Accounts",
        keywords: ["verify", "check", "auth", "检查", "连接"],
        onSelect: () => void handleVerifyAll().catch(() => {}),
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
        label: isZh ? "使用指南" : "Quick Guide",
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
        label: isZh ? "Switch to English" : "切换为中文",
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
    handleVerifyAll,
    handleExportWorkspace,
    resolvedTheme,
    density,
    uiMode,
  ]);

  const isMac = window.socialPilotDesktop?.platform === "darwin" || /Mac/i.test(navigator.platform);
  const shortcut = isMac ? "⌘K" : "Ctrl+K";

  return {
    cmdkOpen, setCmdkOpen, guideOpen, setGuideOpen, nav, commandItems, shortcut,
  };
}
