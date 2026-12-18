import React, { useMemo, useState } from "react";
import type {
  AuditLogEntry,
  BridgeStatus,
  DashboardSummary,
  PersonaProfile,
  PlatformId,
  SocialAccount,
} from "../api";
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "../platforms";

export interface SettingsViewProps {
  lang: "zh" | "en";
  theme: "light" | "dark" | "system";
  density: "comfortable" | "compact";
  uiMode?: "creator" | "pro";
  accounts: SocialAccount[];
  personas: PersonaProfile[];
  bridgeStatus: BridgeStatus | null;
  audit: AuditLogEntry[];
  dashboard: DashboardSummary | null;
  busyKey: string | null;
  onChangeLang: (lang: "zh" | "en") => void;
  onChangeTheme: (theme: "light" | "dark" | "system") => void;
  onChangeDensity: (density: "comfortable" | "compact") => void;
  onChangeUiMode?: (mode: "creator" | "pro") => void;
  onAddAccount: () => void;
  onEditAccount: (account: SocialAccount) => void;
  onDeleteAccount: (id: string) => Promise<void>;
  onVerifyAccount: (id: string) => Promise<void>;
  onVerifyAll: () => Promise<void>;
  onCreatePersona: (payload: Omit<PersonaProfile, "id">) => Promise<void>;
  onUpdatePersona: (id: string, patch: Partial<PersonaProfile>) => Promise<void>;
  onDeletePersona: (id: string) => Promise<void>;
  onExportWorkspace: () => Promise<void>;
  onOpenGuide: () => void;
}

type SettingsSection = "accounts" | "personas" | "bridge" | "appearance" | "audit";

const PLATFORM_LABELS: Record<"zh" | "en", Record<PlatformId, string>> = {
  zh: {
    x: "X",
    bluesky: "Bluesky",
    xiaohongshu: "小红书",
    zhihu: "知乎",
    bilibili: "B站",
    wechat_mp: "微信公众号",
  },
  en: {
    x: "X",
    bluesky: "Bluesky",
    xiaohongshu: "Xiaohongshu",
    zhihu: "Zhihu",
    bilibili: "Bilibili",
    wechat_mp: "WeChat MP",
  },
};

const AUTO_REPLY_PRESETS = ["praise", "question", "bug_report", "feature_request", "general"] as const;

const AUTO_REPLY_LABELS: Record<"zh" | "en", Record<string, string>> = {
  zh: {
    praise: "夸赞鼓励",
    question: "提问咨询",
    bug_report: "问题反馈",
    feature_request: "建议点子",
    general: "日常闲聊",
  },
  en: {
    praise: "Compliments",
    question: "Questions",
    bug_report: "Issue Reports",
    feature_request: "Suggestions",
    general: "Casual Chat",
  },
};

function buildCopy(lang: "zh" | "en", isPro: boolean) {
  if (lang === "zh") {
    return {
      title: "账号与设置",
      subtitle: isPro
        ? "管理多平台账号、说话风格、浏览器小助手、界面偏好与开发者日志。"
        : "管理你的平台账号、说话风格、浏览器小助手和界面偏好。",
      nav: {
        accounts: "我的平台账号",
        personas: "我的说话风格",
        bridge: "浏览器小助手",
        appearance: "界面与备份",
        audit: "操作记录 & 开发者",
      } as Record<SettingsSection, string>,
      // Accounts
      accountsTitle: "我的平台账号",
      addAccount: "绑定新账号",
      verifyAll: isPro ? "全部校验" : "全部检查",
      emptyAccounts: "还没有绑定任何平台账号，点击右上角「绑定新账号」开始吧。",
      channelOfficial: isPro ? "官方 API" : "账号直连",
      channelBridge: isPro ? "浏览器桥接" : "浏览器小助手",
      lastVerified: isPro ? "上次校验：" : "上次检查：",
      neverVerified: isPro ? "从未校验" : "还未检查",
      btnVerify: isPro ? "校验" : "检查连接",
      btnEdit: "编辑",
      btnDelete: "删除",
      confirmDelete: "确认删除",
      cancel: "取消",
      accountStatus: {
        connected: isPro ? "已连接" : "已就绪",
        disconnected: "未连接",
        expired: isPro ? "已过期" : "登录已过期",
        error: isPro ? "异常" : "连接异常",
      } as Record<SocialAccount["status"], string>,
      // Personas
      personasTitle: "我的说话风格",
      newPersona: "新建风格",
      defaultBadge: "默认",
      personaEditorTitle: "编辑说话风格",
      creatingPersona: "新建说话风格",
      labelName: "风格名称",
      placeholderName: "例如：日常科普博主",
      labelBio: "你的自我介绍",
      placeholderBio: "例如：爱分享数码好物和效率工具的 B站 UP主",
      labelTone: "平时怎么跟粉丝说话",
      placeholderTone: "例如：轻松自然像朋友聊天，少说官话，多用生活里的例子",
      labelFaq: "粉丝常问的问题和标准回答",
      placeholderFaq: "例如：问：剪辑软件用的什么？答：平时主要用剪映和达芬奇。",
      labelStyleExamples: "平时常说的口头禅或例句（每行一条）",
      placeholderStyleExamples: "例如：这期视频干货满满，建议先收藏再看！",
      labelBannedWords: "不希望 AI 说出口的词",
      placeholderBannedWords: "用逗号隔开，例如：家人们, 绝绝子, 闭眼入",
      labelAutoReplyCats: isPro
        ? "自动回复分类（逗号分隔）"
        : "哪些评论可以让 AI 先草拟回复",
      labelIsDefault: "设为默认说话风格",
      savePersona: "保存风格",
      createPersona: "创建风格",
      deletePersona: "删除风格",
      // Bridge
      bridgeTitle: "浏览器小助手",
      openGuide: "查看上手指南",
      bridgeReadyText: (clients: number, tabs: number) =>
        `已连通 ${clients} 个浏览器窗口 · ${tabs} 个平台网页`,
      bridgeOfflineText: "未连接",
      connectedClients: isPro ? "已连接客户端" : "已连接浏览器",
      activePlatforms: "已连通平台",
      bridgeStepsTitle: "3 步连通 B站 / 小红书 / 知乎",
      bridgeSteps: [
        {
          num: "1",
          title: "打开 Chrome / Edge 扩展管理",
          desc: "在浏览器地址栏输入 chrome://extensions，打开右上角「开发者模式」。",
        },
        {
          num: "2",
          title: "加载插件文件夹",
          desc: "点击「加载已解压的扩展程序」，选择本项目目录下的 extension 文件夹。",
        },
        {
          num: "3",
          title: "登录平台网页即可自动连通",
          desc: "正常打开并登录 B站、小红书或知乎网页，小助手会自动识别并连通。",
        },
      ],
      noBridgeClients: "还没有检测到浏览器小助手连接。按上面的 3 个步骤安装后，这里会自动亮起。",
      clientConnectedAt: "连接时间：",
      clientLastPing: "最近心跳：",
      activeTabs: "已连通的平台网页",
      noTabs: "暂未打开已登录的平台网页，去浏览器打开 B站 / 小红书 / 知乎即可识别。",
      tabConnectedBadge: "已连通",
      // Appearance & Backup
      modeCardTitle: "界面模式",
      modeCardDesc: "按你的使用习惯选择界面复杂度，随时可以切换。",
      modeCreatorTitle: "简洁创作者模式（推荐）",
      modeCreatorDesc: "隐藏技术术语和开发调试项，专注发内容、改文案和回粉丝评论。",
      modeProTitle: "专业 / 开发者模式",
      modeProDesc: "显示更多技术参数、模型运行状态、模拟测试工具和完整操作记录。",
      modeActiveBadge: "当前使用",
      appearanceTitle: "外观与语言",
      labelTheme: "主题颜色",
      themeLight: "浅色",
      themeDark: "深色",
      themeSystem: "跟随系统",
      labelDensity: "界面密度",
      densityComfortable: "舒适",
      densityCompact: "紧凑",
      labelLanguage: "界面语言",
      runtimeTitle: "模型运行信息（开发者）",
      runtimeMode: "运行模式",
      runtimePrimary: "主生成模型",
      runtimeTriage: "审核模型",
      exportTitle: "数据备份",
      exportDesc: isPro
        ? "导出当前所有账号配置（不含敏感密钥）、说话风格、草稿与统计摘要为 JSON 文件。"
        : "把你的账号列表、说话风格和所有草稿保存成一份本地备份文件，方便留底或迁移。",
      exportBtn: "导出我的数据备份",
      // Audit (Pro only)
      auditTitle: "操作记录 & 开发者日志",
      auditSearch: "搜索操作、执行者、目标或详情...",
      allPlatforms: "全部平台",
      allStatuses: "全部状态",
      emptyAudit: "暂无匹配的操作记录。",
      colTime: "时间",
      colStatus: "状态",
      colAction: "操作",
      colPlatform: "平台",
      colActor: "执行者",
      colDetail: "详情",
    };
  }

  return {
    title: "Settings",
    subtitle: isPro
      ? "Manage social accounts, voice & style, Browser Helper, appearance, and developer activity logs."
      : "Manage your accounts, voice & style, Browser Helper, and preferences.",
    nav: {
      accounts: "My Accounts",
      personas: "My Voice & Style",
      bridge: "Browser Helper",
      appearance: "Appearance & Backup",
      audit: "Activity & Developer",
    } as Record<SettingsSection, string>,
    // Accounts
    accountsTitle: "My Accounts",
    addAccount: "Connect Account",
    verifyAll: isPro ? "Verify All" : "Check All",
    emptyAccounts: "No accounts connected yet. Click 'Connect Account' above to add one.",
    channelOfficial: isPro ? "Official API" : "Direct Account",
    channelBridge: isPro ? "Browser Bridge" : "Browser Helper",
    lastVerified: isPro ? "Verified: " : "Last checked: ",
    neverVerified: isPro ? "Never verified" : "Not checked yet",
    btnVerify: isPro ? "Verify" : "Check",
    btnEdit: "Edit",
    btnDelete: "Delete",
    confirmDelete: "Confirm Delete",
    cancel: "Cancel",
    accountStatus: {
      connected: isPro ? "Connected" : "Ready",
      disconnected: "Not Connected",
      expired: "Expired",
      error: isPro ? "Error" : "Issue",
    } as Record<SocialAccount["status"], string>,
    // Personas
    personasTitle: "My Voice & Style",
    newPersona: "New Style",
    defaultBadge: "Default",
    personaEditorTitle: "Edit Voice & Style",
    creatingPersona: "Create New Voice & Style",
    labelName: "Style Name",
    placeholderName: "e.g. Tech & Vlog Creator",
    labelBio: "About You",
    placeholderBio: "e.g. Tech reviewer sharing everyday gear and workflow tips",
    labelTone: "How You Talk to Fans",
    placeholderTone: "e.g. Friendly, conversational, no corporate buzzwords",
    labelFaq: "Common Fan Questions & Answers",
    placeholderFaq: "e.g. Q: What camera do you use? A: Sony A7IV with a 35mm lens.",
    labelStyleExamples: "Sample Lines You Might Write (one per line)",
    placeholderStyleExamples: "e.g. Tested this for two weeks — here is what actually stood out.",
    labelBannedWords: "Words AI Should Never Say",
    placeholderBannedWords: "Comma-separated, e.g. game-changer, synergy",
    labelAutoReplyCats: isPro
      ? "Auto-Reply Categories (comma-separated)"
      : "Comment Types AI Can Draft Replies For",
    labelIsDefault: "Use as default voice & style",
    savePersona: "Save Style",
    createPersona: "Create Style",
    deletePersona: "Delete Style",
    // Bridge
    bridgeTitle: "Browser Helper",
    openGuide: "Quick Start Guide",
    bridgeReadyText: (clients: number, tabs: number) =>
      `${clients} browser${clients === 1 ? "" : "s"} connected · ${tabs} platform tab${tabs === 1 ? "" : "s"}`,
    bridgeOfflineText: "Not Connected",
    connectedClients: isPro ? "Connected Clients" : "Connected Browsers",
    activePlatforms: "Connected Platforms",
    bridgeStepsTitle: "Connect Bilibili, Xiaohongshu & Zhihu in 3 Steps",
    bridgeSteps: [
      {
        num: "1",
        title: "Open Chrome / Edge Extensions",
        desc: "Go to chrome://extensions in your browser and enable Developer Mode.",
      },
      {
        num: "2",
        title: "Load the Extension Folder",
        desc: "Click 'Load unpacked' and select this project's extension folder.",
      },
      {
        num: "3",
        title: "Sign In to Your Platforms",
        desc: "Stay logged in on Bilibili, Xiaohongshu, or Zhihu — it connects automatically.",
      },
    ],
    noBridgeClients:
      "Browser Helper is not connected yet. Follow the 3 steps above and it will light up automatically.",
    clientConnectedAt: "Connected: ",
    clientLastPing: "Last ping: ",
    activeTabs: "Connected Platform Tabs",
    noTabs: "No logged-in platform tabs detected yet. Open Bilibili, Xiaohongshu, or Zhihu in your browser.",
    tabConnectedBadge: "Connected",
    // Appearance & Backup
    modeCardTitle: "Interface Mode",
    modeCardDesc: "Choose how simple or detailed you want the workspace to be. Switch anytime.",
    modeCreatorTitle: "Simple Creator Mode (Recommended)",
    modeCreatorDesc: "Clean, jargon-free workspace focused on creating posts and replying to fans.",
    modeProTitle: "Pro / Developer Mode",
    modeProDesc: "Shows model details, test controls, advanced request details, and full activity logs.",
    modeActiveBadge: "Active",
    appearanceTitle: "Appearance & Language",
    labelTheme: "Theme",
    themeLight: "Light",
    themeDark: "Dark",
    themeSystem: "System",
    labelDensity: "Density",
    densityComfortable: "Comfortable",
    densityCompact: "Compact",
    labelLanguage: "Language",
    runtimeTitle: "Model Runtime (Developer)",
    runtimeMode: "Mode",
    runtimePrimary: "Primary Model",
    runtimeTriage: "Review Model",
    exportTitle: "Data Backup",
    exportDesc: isPro
      ? "Export accounts, voice profiles, drafts, and summary data as a portable JSON backup."
      : "Save a local backup of your accounts, voice styles, and drafts anytime.",
    exportBtn: "Export My Data Backup",
    // Audit (Pro only)
    auditTitle: "Activity & Developer Log",
    auditSearch: "Search action, actor, target, or details...",
    allPlatforms: "All Platforms",
    allStatuses: "All Statuses",
    emptyAudit: "No activity entries match your filters.",
    colTime: "Time",
    colStatus: "Status",
    colAction: "Action",
    colPlatform: "Platform",
    colActor: "Actor",
    colDetail: "Details",
  };
}

interface PersonaFormState {
  name: string;
  bio: string;
  toneGuidelines: string;
  projectFaq: string;
  styleExamplesText: string;
  bannedWordsText: string;
  autoReplyCategoriesText: string;
  isDefault: boolean;
}

function toPersonaForm(p: PersonaProfile): PersonaFormState {
  return {
    name: p.name,
    bio: p.bio,
    toneGuidelines: p.toneGuidelines,
    projectFaq: p.projectFaq,
    styleExamplesText: p.styleExamples.join("\n"),
    bannedWordsText: p.bannedWords.join(", "),
    autoReplyCategoriesText: p.autoReplyCategories.join(", "),
    isDefault: p.isDefault,
  };
}

function emptyPersonaForm(): PersonaFormState {
  return {
    name: "",
    bio: "",
    toneGuidelines: "",
    projectFaq: "",
    styleExamplesText: "",
    bannedWordsText: "",
    autoReplyCategoriesText: "praise, question",
    isDefault: false,
  };
}

function parsePersonaForm(form: PersonaFormState): Omit<PersonaProfile, "id"> {
  return {
    name: form.name.trim(),
    bio: form.bio.trim(),
    toneGuidelines: form.toneGuidelines.trim(),
    projectFaq: form.projectFaq.trim(),
    styleExamples: form.styleExamplesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    bannedWords: form.bannedWordsText
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean),
    autoReplyCategories: form.autoReplyCategoriesText
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean),
    isDefault: form.isDefault,
  };
}

function DownloadIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5M12 15V3" />
    </svg>
  );
}

function BookIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </svg>
  );
}

export function SettingsView({
  lang,
  theme,
  density,
  uiMode = "creator",
  accounts,
  personas,
  bridgeStatus,
  audit,
  dashboard,
  busyKey,
  onChangeLang,
  onChangeTheme,
  onChangeDensity,
  onChangeUiMode,
  onAddAccount,
  onEditAccount,
  onDeleteAccount,
  onVerifyAccount,
  onVerifyAll,
  onCreatePersona,
  onUpdatePersona,
  onDeletePersona,
  onExportWorkspace,
  onOpenGuide,
}: SettingsViewProps) {
  const isPro = uiMode === "pro";
  const c = buildCopy(lang, isPro);
  const pNames = PLATFORM_LABELS[lang];
  const catLabels = AUTO_REPLY_LABELS[lang];
  const isBusy = busyKey !== null;

  const [section, setSection] = useState<SettingsSection>("accounts");
  const activeSection: SettingsSection = !isPro && section === "audit" ? "accounts" : section;
  const [confirmDeleteAccId, setConfirmDeleteAccId] = useState<string | null>(null);

  // Voice & style management state
  const [creatingNewPersona, setCreatingNewPersona] = useState(false);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(() => personas[0]?.id ?? "");
  const [personaForm, setPersonaForm] = useState<PersonaFormState>(() =>
    personas[0] ? toPersonaForm(personas[0]) : emptyPersonaForm()
  );
  const [personaDirtyId, setPersonaDirtyId] = useState<string | null>(null);

  const activePersona = useMemo(() => {
    if (creatingNewPersona) return null;
    return personas.find((p) => p.id === selectedPersonaId) ?? personas[0] ?? null;
  }, [creatingNewPersona, personas, selectedPersonaId]);

  const effectiveForm = useMemo(() => {
    if (creatingNewPersona) return personaForm;
    if (!activePersona) return personaForm;
    if (personaDirtyId === activePersona.id) return personaForm;
    return toPersonaForm(activePersona);
  }, [creatingNewPersona, activePersona, personaDirtyId, personaForm]);

  const updateFormField = <K extends keyof PersonaFormState>(
    field: K,
    value: PersonaFormState[K]
  ) => {
    const base = effectiveForm;
    setPersonaForm({ ...base, [field]: value });
    if (!creatingNewPersona && activePersona) {
      setPersonaDirtyId(activePersona.id);
    }
  };

  // Audit filter state (Pro mode)
  const [auditPlatform, setAuditPlatform] = useState<PlatformId | "all">("all");
  const [auditStatus, setAuditStatus] = useState<string>("all");
  const [auditSearch, setAuditSearch] = useState("");

  const auditStatuses = useMemo(() => {
    const set = new Set<string>(["ok", "error", "blocked"]);
    for (const entry of audit) {
      if (entry.status) set.add(entry.status);
    }
    return Array.from(set);
  }, [audit]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return audit.filter((entry) => {
      if (auditPlatform !== "all" && entry.platform !== auditPlatform) return false;
      if (auditStatus !== "all" && entry.status !== auditStatus) return false;
      if (q) {
        const hay = [
          entry.action,
          entry.actor,
          entry.targetId ?? "",
          entry.platform ?? "",
          JSON.stringify(entry.detailJson),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [audit, auditPlatform, auditStatus, auditSearch]);

  const allBridgeTabs = useMemo(
    () => (bridgeStatus?.clients ?? []).flatMap((client) => client.tabs),
    [bridgeStatus],
  );

  const handleSavePersona = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = parsePersonaForm(effectiveForm);
    if (!payload.name) return;
    try {
      if (creatingNewPersona) {
        await onCreatePersona(payload);
        setCreatingNewPersona(false);
        setPersonaDirtyId(null);
      } else if (activePersona) {
        await onUpdatePersona(activePersona.id, payload);
        setPersonaDirtyId(null);
      }
    } catch {
      // Error notice is displayed by App; preserve unsaved edits.
    }
  };

  const toggleAutoReplyCategory = (cat: string) => {
    const current = effectiveForm.autoReplyCategoriesText
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const next = current.includes(cat) ? current.filter((x) => x !== cat) : [...current, cat];
    updateFormField("autoReplyCategoriesText", next.join(", "));
  };

  const navItems: Array<{ id: SettingsSection; label: string; count?: number }> = [
    { id: "accounts", label: c.nav.accounts, count: accounts.length },
    { id: "personas", label: c.nav.personas, count: personas.length },
    { id: "bridge", label: c.nav.bridge, count: allBridgeTabs.length },
    { id: "appearance", label: c.nav.appearance },
    ...(isPro ? [{ id: "audit" as const, label: c.nav.audit, count: audit.length }] : []),
  ];

  const accountStatusTone = (status: SocialAccount["status"]) => {
    if (status === "connected") return "ok";
    if (status === "error") return "danger";
    return "warn";
  };

  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
          <p className="page-subtitle">{c.subtitle}</p>
        </div>
      </div>

      <div className="settings-layout-grid">
        {/* Left Settings Directory Sub-Nav */}
        <nav
          aria-label={c.title}
          className="mac-card mac-stack-sm"
          style={{
            padding: 10,
            gap: 4,
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-item ${active ? "active" : ""}`}
                onClick={() => setSection(item.id)}
                aria-current={active ? "page" : undefined}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="sidebar-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Section Panel */}
        <div className="mac-stack" style={{ minWidth: 0 }}>
          {/* ACCOUNTS SECTION */}
          {activeSection === "accounts" && (
            <section
              className="mac-card mac-stack-sm"
              style={{
                background: "var(--bg-card, var(--bg-surface))",
                border: "1px solid var(--border-subtle, var(--border))",
              }}
            >
              <div className="mac-between">
                <strong style={{ fontSize: 15 }}>{c.accountsTitle}</strong>
                <div className="mac-row" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className="mac-btn"
                    disabled={isBusy || accounts.length === 0}
                    onClick={() => void onVerifyAll().catch(() => {})}
                  >
                    <Icons.Refresh size={13} />
                    <span>{c.verifyAll}</span>
                  </button>
                  <button
                    type="button"
                    className="mac-btn primary"
                    disabled={isBusy}
                    onClick={onAddAccount}
                  >
                    <span>{c.addAccount}</span>
                  </button>
                </div>
              </div>

              {accounts.length === 0 ? (
                <div className="mac-empty">{c.emptyAccounts}</div>
              ) : (
                <div className="mac-stack-sm">
                  {accounts.map((acc) => {
                    const meta = PLATFORM_META[acc.platform];
                    const tone = accountStatusTone(acc.status);
                    const confirming = confirmDeleteAccId === acc.id;
                    return (
                      <article
                        key={acc.id}
                        className="mac-stack-sm"
                        style={{
                          padding: 13,
                          borderRadius: 10,
                          background: "var(--bg-subtle, var(--bg-surface-subtle))",
                          border: "1px solid var(--border-subtle, var(--border))",
                        }}
                      >
                        <div className="mac-between" style={{ gap: 10, flexWrap: "wrap" }}>
                          <div className="mac-row" style={{ gap: 10 }}>
                            <span
                              className="platform-squircle"
                              style={{
                                background:
                                  acc.platform === "x"
                                    ? "var(--platform-x-tint)"
                                    : meta.tintLight,
                                color:
                                  acc.platform === "x"
                                    ? "var(--platform-x-fg)"
                                    : meta.accent,
                              }}
                            >
                              <PlatformIcon platform={acc.platform} size={17} />
                            </span>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 14 }}>
                                {acc.displayName}{" "}
                                <span className="mac-muted" style={{ fontWeight: 400 }}>
                                  {acc.handle}
                                </span>
                              </div>
                              <div className="mac-row" style={{ gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                                <span className="mac-pill neutral">{pNames[acc.platform]}</span>
                                <span
                                  className={`mac-pill ${
                                    acc.channel === "official_api" ? "accent" : "neutral"
                                  }`}
                                >
                                  {acc.channel === "official_api"
                                    ? c.channelOfficial
                                    : c.channelBridge}
                                </span>
                                <span className={`mac-pill ${tone}`}>
                                  <span className={`status-dot ${tone}`} />
                                  {c.accountStatus[acc.status]}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mac-row" style={{ gap: 6 }}>
                            <button
                              type="button"
                              className="mac-btn subtle"
                              disabled={isBusy}
                              onClick={() => void onVerifyAccount(acc.id).catch(() => {})}
                            >
                              {c.btnVerify}
                            </button>
                            <button
                              type="button"
                              className="mac-btn subtle"
                              disabled={isBusy}
                              onClick={() => onEditAccount(acc)}
                            >
                              {c.btnEdit}
                            </button>
                            {confirming ? (
                              <>
                                <button
                                  type="button"
                                  className="mac-btn danger"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setConfirmDeleteAccId(null);
                                    void onDeleteAccount(acc.id).catch(() => {});
                                  }}
                                >
                                  {c.confirmDelete}
                                </button>
                                <button
                                  type="button"
                                  className="mac-btn subtle"
                                  onClick={() => setConfirmDeleteAccId(null)}
                                >
                                  {c.cancel}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="mac-btn danger"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteAccId(acc.id)}
                              >
                                {c.btnDelete}
                              </button>
                            )}
                          </div>
                        </div>

                        <div
                          className="mac-muted"
                          style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}
                        >
                          {c.lastVerified}
                          {acc.lastVerifiedAt
                            ? new Date(acc.lastVerifiedAt).toLocaleString()
                            : c.neverVerified}
                        </div>

                        {acc.lastError && <div className="mac-alert danger">{acc.lastError}</div>}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* PERSONAS / VOICE & STYLE SECTION */}
          {activeSection === "personas" && (
            <div className="mac-stack">
              <section
                className="mac-card mac-stack-sm"
                style={{
                  background: "var(--bg-card, var(--bg-surface))",
                  border: "1px solid var(--border-subtle, var(--border))",
                }}
              >
                <div className="mac-between">
                  <strong style={{ fontSize: 15 }}>{c.personasTitle}</strong>
                  <button
                    type="button"
                    className="mac-btn primary"
                    disabled={isBusy}
                    onClick={() => {
                      setCreatingNewPersona(true);
                      setPersonaForm(emptyPersonaForm());
                      setPersonaDirtyId(null);
                    }}
                  >
                    {c.newPersona}
                  </button>
                </div>

                <div className="mac-row" style={{ gap: 8, flexWrap: "wrap" }}>
                  {personas.map((p) => {
                    const active = !creatingNewPersona && activePersona?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`mac-btn ${active ? "primary" : ""}`}
                        onClick={() => {
                          setCreatingNewPersona(false);
                          setSelectedPersonaId(p.id);
                          setPersonaDirtyId(null);
                        }}
                      >
                        <span>{p.name}</span>
                        {p.isDefault && (
                          <span
                            className="mac-pill neutral"
                            style={{
                              padding: "0 6px",
                              fontSize: 10.5,
                              background: active ? "rgba(255,255,255,0.2)" : undefined,
                              color: active ? "#ffffff" : undefined,
                            }}
                          >
                            {c.defaultBadge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {(creatingNewPersona || activePersona) && (
                <form
                  onSubmit={(e) => void handleSavePersona(e)}
                  className="mac-card mac-stack-sm"
                  style={{
                    background: "var(--bg-card, var(--bg-surface))",
                    border: "1px solid var(--border-subtle, var(--border))",
                  }}
                >
                  <div className="mac-between">
                    <strong style={{ fontSize: 15 }}>
                      {creatingNewPersona ? c.creatingPersona : c.personaEditorTitle}
                    </strong>
                    {creatingNewPersona && personas.length > 0 && (
                      <button
                        type="button"
                        className="mac-btn subtle"
                        onClick={() => setCreatingNewPersona(false)}
                      >
                        {c.cancel}
                      </button>
                    )}
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 10,
                    }}
                  >
                    <div>
                      <label className="mac-label" htmlFor="persona-name">
                        {c.labelName}
                      </label>
                      <input
                        id="persona-name"
                        className="mac-input"
                        value={effectiveForm.name}
                        placeholder={c.placeholderName}
                        onChange={(e) => updateFormField("name", e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="mac-label" htmlFor="persona-bio">
                        {c.labelBio}
                      </label>
                      <input
                        id="persona-bio"
                        className="mac-input"
                        value={effectiveForm.bio}
                        placeholder={c.placeholderBio}
                        onChange={(e) => updateFormField("bio", e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mac-label" htmlFor="persona-tone">
                      {c.labelTone}
                    </label>
                    <textarea
                      id="persona-tone"
                      className="mac-input"
                      rows={2}
                      value={effectiveForm.toneGuidelines}
                      placeholder={c.placeholderTone}
                      onChange={(e) => updateFormField("toneGuidelines", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mac-label" htmlFor="persona-faq">
                      {c.labelFaq}
                    </label>
                    <textarea
                      id="persona-faq"
                      className="mac-input"
                      rows={3}
                      value={effectiveForm.projectFaq}
                      placeholder={c.placeholderFaq}
                      onChange={(e) => updateFormField("projectFaq", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="mac-label" htmlFor="persona-examples">
                      {c.labelStyleExamples}
                    </label>
                    <textarea
                      id="persona-examples"
                      className="mac-input"
                      rows={3}
                      value={effectiveForm.styleExamplesText}
                      placeholder={c.placeholderStyleExamples}
                      onChange={(e) => updateFormField("styleExamplesText", e.target.value)}
                    />
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: isPro
                        ? "repeat(auto-fit, minmax(220px, 1fr))"
                        : "minmax(0, 1fr)",
                      gap: 10,
                    }}
                  >
                    <div>
                      <label className="mac-label" htmlFor="persona-banned">
                        {c.labelBannedWords}
                      </label>
                      <input
                        id="persona-banned"
                        className="mac-input"
                        value={effectiveForm.bannedWordsText}
                        placeholder={c.placeholderBannedWords}
                        onChange={(e) => updateFormField("bannedWordsText", e.target.value)}
                      />
                    </div>
                    {isPro && (
                      <div>
                        <label className="mac-label" htmlFor="persona-autoreply">
                          {c.labelAutoReplyCats}
                        </label>
                        <input
                          id="persona-autoreply"
                          className="mac-input"
                          value={effectiveForm.autoReplyCategoriesText}
                          onChange={(e) =>
                            updateFormField("autoReplyCategoriesText", e.target.value)
                          }
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    {!isPro && <div className="mac-label">{c.labelAutoReplyCats}</div>}
                    <div className="mac-row" style={{ gap: 6, flexWrap: "wrap" }}>
                      {AUTO_REPLY_PRESETS.map((cat) => {
                        const active = effectiveForm.autoReplyCategoriesText
                          .split(/[,，]/)
                          .map((s) => s.trim())
                          .includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            className={`mac-pill ${active ? "accent" : "neutral"}`}
                            style={{ border: "none", cursor: "pointer" }}
                            onClick={() => toggleAutoReplyCategory(cat)}
                          >
                            {isPro ? `${catLabels[cat] ?? cat} (${cat})` : (catLabels[cat] ?? cat)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label
                    className="mac-row"
                    style={{ gap: 6, fontSize: 13, cursor: "pointer", userSelect: "none" }}
                  >
                    <input
                      type="checkbox"
                      checked={effectiveForm.isDefault}
                      onChange={(e) => updateFormField("isDefault", e.target.checked)}
                    />
                    <span>{c.labelIsDefault}</span>
                  </label>

                  <div className="mac-between" style={{ paddingTop: 6 }}>
                    <button
                      type="submit"
                      className="mac-btn primary"
                      disabled={isBusy || !effectiveForm.name.trim()}
                    >
                      <Icons.Check size={14} />
                      <span>{creatingNewPersona ? c.createPersona : c.savePersona}</span>
                    </button>

                    {!creatingNewPersona && activePersona && (
                      <button
                        type="button"
                        className="mac-btn danger"
                        disabled={isBusy || personas.length <= 1}
                        onClick={() => {
                          const targetId = activePersona.id;
                          void onDeletePersona(targetId)
                            .then(() => {
                              setPersonaDirtyId(null);
                            })
                            .catch(() => {});
                        }}
                      >
                        {c.deletePersona}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

          {/* BROWSER HELPER / BRIDGE SECTION */}
          {activeSection === "bridge" && (
            <section
              className="mac-card mac-stack-sm"
              style={{
                background: "var(--bg-card, var(--bg-surface))",
                border: "1px solid var(--border-subtle, var(--border))",
              }}
            >
              <div className="mac-between" style={{ gap: 10, flexWrap: "wrap" }}>
                <div className="mac-row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 15 }}>{c.bridgeTitle}</strong>
                  <span
                    className={`mac-pill ${
                      (bridgeStatus?.connectedClients ?? 0) > 0 ? "ok" : "neutral"
                    }`}
                  >
                    <span
                      className={`status-dot ${
                        (bridgeStatus?.connectedClients ?? 0) > 0 ? "ok" : "warn"
                      }`}
                    />
                    {(bridgeStatus?.connectedClients ?? 0) > 0
                      ? c.bridgeReadyText(
                          bridgeStatus?.connectedClients ?? 0,
                          allBridgeTabs.length,
                        )
                      : c.bridgeOfflineText}
                  </span>
                </div>
                <button type="button" className="mac-btn primary" onClick={onOpenGuide}>
                  <BookIcon size={14} />
                  <span>{c.openGuide}</span>
                </button>
              </div>

              {/* 3-step visual setup guide */}
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "var(--bg-subtle, var(--bg-surface-subtle))",
                  border: "1px solid var(--border-subtle, var(--border))",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <strong style={{ fontSize: 13 }}>{c.bridgeStepsTitle}</strong>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 10,
                  }}
                >
                  {c.bridgeSteps.map((step) => (
                    <div
                      key={step.num}
                      style={{
                        padding: "10px 12px",
                        borderRadius: 9,
                        background: "var(--bg-card, var(--bg-surface))",
                        border: "1px solid var(--border-subtle, var(--border))",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <div className="mac-row" style={{ gap: 7 }}>
                        <span
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: "50%",
                            background: "var(--accent-soft)",
                            color: "var(--accent-text)",
                            fontSize: 11.5,
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {step.num}
                        </span>
                        <span style={{ fontSize: 12.5, fontWeight: 600 }}>{step.title}</span>
                      </div>
                      <p
                        className="mac-muted"
                        style={{ margin: 0, fontSize: 12, lineHeight: 1.5 }}
                      >
                        {step.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 10,
                }}
              >
                <div className="metric-chip">
                  <span>{c.connectedClients}</span>
                  <strong style={{ fontVariantNumeric: "tabular-nums" }}>
                    {bridgeStatus?.connectedClients ?? 0}
                  </strong>
                </div>
                <div className="metric-chip">
                  <span>{c.activePlatforms}</span>
                  <div className="mac-row" style={{ gap: 5, marginTop: 3, flexWrap: "wrap" }}>
                    {(bridgeStatus?.platforms ?? []).length === 0 ? (
                      <span className="mac-muted">-</span>
                    ) : (
                      (bridgeStatus?.platforms ?? []).map((pid) => (
                        <span key={pid} className="mac-pill ok">
                          <PlatformIcon platform={pid} size={11} />
                          {pNames[pid]}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {(bridgeStatus?.clients ?? []).length === 0 ? (
                <div className="mac-empty">{c.noBridgeClients}</div>
              ) : isPro ? (
                <div className="mac-stack-sm">
                  {(bridgeStatus?.clients ?? []).map((client) => (
                    <article
                      key={client.clientId}
                      className="mac-stack-sm"
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        background: "var(--bg-subtle, var(--bg-surface-subtle))",
                        border: "1px solid var(--border-subtle, var(--border))",
                      }}
                    >
                      <div className="mac-between">
                        <div className="mac-row" style={{ gap: 8 }}>
                          <Icons.Plug size={14} />
                          <strong style={{ fontSize: 13.5 }}>{client.clientId}</strong>
                        </div>
                        <div
                          className="mac-row mac-muted"
                          style={{ gap: 10, fontSize: 11.5, fontVariantNumeric: "tabular-nums" }}
                        >
                          <span>
                            {c.clientConnectedAt}
                            {new Date(client.connectedAt).toLocaleTimeString()}
                          </span>
                          {client.lastPingAt && (
                            <span>
                              {c.clientLastPing}
                              {new Date(client.lastPingAt).toLocaleTimeString()}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="mac-label">{c.activeTabs}</div>
                        {client.tabs.length === 0 ? (
                          <div className="mac-muted" style={{ fontSize: 12 }}>
                            {c.noTabs}
                          </div>
                        ) : (
                          <div className="mac-stack-sm" style={{ gap: 6 }}>
                            {client.tabs.map((tab) => (
                              <div
                                key={`${client.clientId}-${tab.tabId}`}
                                className="mac-between"
                                style={{
                                  padding: "6px 10px",
                                  borderRadius: 8,
                                  background: "var(--bg-card, var(--bg-surface))",
                                  border: "1px solid var(--border-subtle, var(--border))",
                                  fontSize: 12,
                                }}
                              >
                                <div className="mac-row" style={{ gap: 6, minWidth: 0 }}>
                                  <span className="mac-pill accent">
                                    <PlatformIcon platform={tab.platform} size={11} />
                                    {pNames[tab.platform]}
                                  </span>
                                  <span
                                    style={{
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                      color: "var(--text-primary, var(--text))",
                                    }}
                                  >
                                    {tab.title || tab.url}
                                  </span>
                                </div>
                                <span
                                  className="mac-muted"
                                  style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}
                                >
                                  #{tab.tabId}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mac-stack-sm">
                  <div className="mac-label">{c.activeTabs}</div>
                  {allBridgeTabs.length === 0 ? (
                    <div className="mac-muted" style={{ fontSize: 12.5 }}>
                      {c.noTabs}
                    </div>
                  ) : (
                    <div className="mac-stack-sm" style={{ gap: 6 }}>
                      {allBridgeTabs.map((tab, idx) => (
                        <div
                          key={`${tab.platform}-${tab.tabId}-${idx}`}
                          className="mac-between"
                          style={{
                            padding: "8px 11px",
                            borderRadius: 8,
                            background: "var(--bg-subtle, var(--bg-surface-subtle))",
                            border: "1px solid var(--border-subtle, var(--border))",
                            fontSize: 12.5,
                            gap: 10,
                          }}
                        >
                          <div className="mac-row" style={{ gap: 8, minWidth: 0 }}>
                            <span className="mac-pill accent">
                              <PlatformIcon platform={tab.platform} size={11} />
                              {pNames[tab.platform]}
                            </span>
                            <span
                              style={{
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                color: "var(--text-primary, var(--text))",
                              }}
                              title={tab.title || tab.url}
                            >
                              {tab.title || tab.url}
                            </span>
                          </div>
                          <span className="mac-pill ok" style={{ flexShrink: 0 }}>
                            {c.tabConnectedBadge}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* APPEARANCE & BACKUP SECTION */}
          {activeSection === "appearance" && (
            <div className="mac-stack">
              {/* UI Mode Switcher Card */}
              <section
                className="mac-card mac-stack-sm"
                style={{
                  background: "var(--bg-card, var(--bg-surface))",
                  border: "1px solid var(--border-subtle, var(--border))",
                }}
              >
                <div>
                  <strong style={{ fontSize: 15 }}>{c.modeCardTitle}</strong>
                  <p className="mac-muted" style={{ margin: "3px 0 0", fontSize: 12.5 }}>
                    {c.modeCardDesc}
                  </p>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 10,
                  }}
                >
                  {(
                    [
                      {
                        id: "creator" as const,
                        title: c.modeCreatorTitle,
                        desc: c.modeCreatorDesc,
                      },
                      {
                        id: "pro" as const,
                        title: c.modeProTitle,
                        desc: c.modeProDesc,
                      },
                    ] as const
                  ).map((option) => {
                    const selected = uiMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={!onChangeUiMode}
                        onClick={() => onChangeUiMode?.(option.id)}
                        style={{
                          textAlign: "left",
                          padding: "12px 14px",
                          borderRadius: 10,
                          border: selected
                            ? "1.5px solid var(--accent)"
                            : "1px solid var(--border-strong)",
                          background: selected
                            ? "var(--accent-soft)"
                            : "var(--bg-subtle, var(--bg-surface-subtle))",
                          color: "var(--text)",
                          cursor: onChangeUiMode ? "pointer" : "default",
                          display: "flex",
                          flexDirection: "column",
                          gap: 5,
                          transition: "border-color 140ms ease, background 140ms ease",
                        }}
                      >
                        <div className="mac-between" style={{ gap: 8 }}>
                          <span
                            style={{
                              fontSize: 13.5,
                              fontWeight: 700,
                              color: selected ? "var(--accent-text)" : "var(--text)",
                            }}
                          >
                            {option.title}
                          </span>
                          {selected && (
                            <span className="mac-pill accent" style={{ flexShrink: 0 }}>
                              {c.modeActiveBadge}
                            </span>
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: 12,
                            lineHeight: 1.5,
                            color: "var(--text-muted)",
                          }}
                        >
                          {option.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section
                className="mac-card mac-stack-sm"
                style={{
                  background: "var(--bg-card, var(--bg-surface))",
                  border: "1px solid var(--border-subtle, var(--border))",
                }}
              >
                <strong style={{ fontSize: 15 }}>{c.appearanceTitle}</strong>

                <div className="mac-between">
                  <span style={{ fontSize: 13.5, fontWeight: 500 }}>{c.labelTheme}</span>
                  <div className="mac-segmented" role="radiogroup" aria-label={c.labelTheme}>
                    {(["light", "dark", "system"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={theme === mode}
                        className={`seg-btn ${theme === mode ? "active" : ""}`}
                        onClick={() => onChangeTheme(mode)}
                      >
                        {mode === "light"
                          ? c.themeLight
                          : mode === "dark"
                            ? c.themeDark
                            : c.themeSystem}
                      </button>
                    ))}
                  </div>
                </div>

                {isPro && (
                  <div className="mac-between">
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>{c.labelDensity}</span>
                    <div className="mac-segmented" role="radiogroup" aria-label={c.labelDensity}>
                      {(["comfortable", "compact"] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          role="radio"
                          aria-checked={density === d}
                          className={`seg-btn ${density === d ? "active" : ""}`}
                          onClick={() => onChangeDensity(d)}
                        >
                          {d === "comfortable" ? c.densityComfortable : c.densityCompact}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mac-between">
                  <span style={{ fontSize: 13.5, fontWeight: 500 }}>{c.labelLanguage}</span>
                  <div className="mac-segmented" role="radiogroup" aria-label={c.labelLanguage}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={lang === "zh"}
                      className={`seg-btn ${lang === "zh" ? "active" : ""}`}
                      onClick={() => onChangeLang("zh")}
                    >
                      简体中文
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={lang === "en"}
                      className={`seg-btn ${lang === "en" ? "active" : ""}`}
                      onClick={() => onChangeLang("en")}
                    >
                      English
                    </button>
                  </div>
                </div>
              </section>

              {isPro && (
                <section
                  className="mac-card mac-stack-sm"
                  style={{
                    background: "var(--bg-card, var(--bg-surface))",
                    border: "1px solid var(--border-subtle, var(--border))",
                  }}
                >
                  <strong style={{ fontSize: 15 }}>{c.runtimeTitle}</strong>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: 10,
                    }}
                  >
                    <div className="metric-chip">
                      <span>{c.runtimeMode}</span>
                      <strong>{dashboard?.llmMode ?? "-"}</strong>
                    </div>
                    <div className="metric-chip">
                      <span>{c.runtimePrimary}</span>
                      <strong style={{ fontSize: 13, wordBreak: "break-all" }}>
                        {dashboard?.primaryModel ?? "-"}
                      </strong>
                    </div>
                    <div className="metric-chip">
                      <span>{c.runtimeTriage}</span>
                      <strong style={{ fontSize: 13, wordBreak: "break-all" }}>
                        {dashboard?.triageModel ?? "-"}
                      </strong>
                    </div>
                  </div>
                </section>
              )}

              <section
                className="mac-card mac-between"
                style={{
                  background: "var(--bg-card, var(--bg-surface))",
                  border: "1px solid var(--border-subtle, var(--border))",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <strong style={{ fontSize: 15 }}>{c.exportTitle}</strong>
                  <p className="mac-muted" style={{ margin: "4px 0 0", fontSize: 12.5 }}>
                    {c.exportDesc}
                  </p>
                </div>
                <button
                  type="button"
                  className="mac-btn primary"
                  disabled={isBusy}
                  onClick={() => void onExportWorkspace().catch(() => {})}
                >
                  <DownloadIcon size={14} />
                  <span>{c.exportBtn}</span>
                </button>
              </section>
            </div>
          )}

          {/* AUDIT LOG SECTION (Pro mode only) */}
          {isPro && activeSection === "audit" && (
            <section
              className="mac-card mac-stack-sm"
              style={{
                background: "var(--bg-card, var(--bg-surface))",
                border: "1px solid var(--border-subtle, var(--border))",
              }}
            >
              <div className="mac-between">
                <strong style={{ fontSize: 15 }}>
                  {c.auditTitle}{" "}
                  <span className="mac-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                    ({filteredAudit.length})
                  </span>
                </strong>
              </div>

              <div className="mac-row" style={{ gap: 8 }}>
                <input
                  type="search"
                  className="mac-input"
                  style={{ flex: 1, minWidth: 200 }}
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder={c.auditSearch}
                  aria-label={c.auditSearch}
                />
                <select
                  className="mac-input"
                  style={{ width: 150 }}
                  value={auditPlatform}
                  onChange={(e) => setAuditPlatform(e.target.value as PlatformId | "all")}
                  aria-label={c.colPlatform}
                >
                  <option value="all">{c.allPlatforms}</option>
                  {ALL_PLATFORMS.map((pid) => (
                    <option key={pid} value={pid}>
                      {pNames[pid]}
                    </option>
                  ))}
                </select>
                <select
                  className="mac-input"
                  style={{ width: 135 }}
                  value={auditStatus}
                  onChange={(e) => setAuditStatus(e.target.value)}
                  aria-label={c.colStatus}
                >
                  <option value="all">{c.allStatuses}</option>
                  {auditStatuses.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {filteredAudit.length === 0 ? (
                <div className="mac-empty">{c.emptyAudit}</div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: 12.5,
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          textAlign: "left",
                          borderBottom: "1px solid var(--border-subtle, var(--border))",
                          color: "var(--text-muted)",
                        }}
                      >
                        <th style={{ padding: "8px 8px 8px 0", fontWeight: 600 }}>{c.colTime}</th>
                        <th style={{ padding: "8px", fontWeight: 600 }}>{c.colStatus}</th>
                        <th style={{ padding: "8px", fontWeight: 600 }}>{c.colAction}</th>
                        <th style={{ padding: "8px", fontWeight: 600 }}>{c.colPlatform}</th>
                        <th style={{ padding: "8px", fontWeight: 600 }}>{c.colActor}</th>
                        <th style={{ padding: "8px 0 8px 8px", fontWeight: 600 }}>{c.colDetail}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAudit.map((entry) => {
                        const detailStr = Object.keys(entry.detailJson).length
                          ? JSON.stringify(entry.detailJson)
                          : "-";
                        return (
                          <tr
                            key={entry.id}
                            style={{
                              borderBottom: "1px solid var(--border-subtle, var(--border))",
                            }}
                          >
                            <td
                              style={{
                                padding: "8px 8px 8px 0",
                                whiteSpace: "nowrap",
                                color: "var(--text-muted)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {new Date(entry.createdAt).toLocaleString()}
                            </td>
                            <td style={{ padding: "8px", whiteSpace: "nowrap" }}>
                              <span
                                className={`mac-pill ${entry.status === "ok" ? "ok" : "danger"}`}
                              >
                                {entry.status}
                              </span>
                            </td>
                            <td style={{ padding: "8px", fontWeight: 600, whiteSpace: "nowrap" }}>
                              {entry.action}
                            </td>
                            <td style={{ padding: "8px", whiteSpace: "nowrap" }}>
                              {entry.platform ? (
                                <span className="mac-pill neutral">
                                  <PlatformIcon platform={entry.platform} size={11} />
                                  {pNames[entry.platform]}
                                </span>
                              ) : (
                                <span className="mac-muted">-</span>
                              )}
                            </td>
                            <td style={{ padding: "8px", whiteSpace: "nowrap", color: "var(--text-secondary)" }}>
                              {entry.actor}
                            </td>
                            <td
                              style={{
                                padding: "8px 0 8px 8px",
                                maxWidth: 260,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                color: "var(--text-muted)",
                              }}
                              title={detailStr}
                            >
                              {detailStr}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default SettingsView;
