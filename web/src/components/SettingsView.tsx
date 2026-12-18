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
  accounts: SocialAccount[];
  personas: PersonaProfile[];
  bridgeStatus: BridgeStatus | null;
  audit: AuditLogEntry[];
  dashboard: DashboardSummary | null;
  busyKey: string | null;
  onChangeLang: (lang: "zh" | "en") => void;
  onChangeTheme: (theme: "light" | "dark" | "system") => void;
  onChangeDensity: (density: "comfortable" | "compact") => void;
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
    bilibili: "Bilibili",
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

const AUTO_REPLY_PRESETS = ["praise", "question", "bug_report", "feature_request", "general"];

const COPY = {
  zh: {
    title: "设置",
    subtitle: "管理多平台账号、人设配置、浏览器桥接状态、外观偏好与审计日志。",
    nav: {
      accounts: "平台账号",
      personas: "人设与护栏",
      bridge: "浏览器桥接",
      appearance: "外观与运行环境",
      audit: "审计日志",
    } as Record<SettingsSection, string>,
    // Accounts
    accountsTitle: "已配置账号",
    addAccount: "添加账号",
    verifyAll: "全部校验",
    emptyAccounts: "尚未配置任何平台账号，点击右上角添加。",
    channelOfficial: "官方 API",
    channelBridge: "浏览器桥接",
    lastVerified: "上次校验：",
    neverVerified: "从未校验",
    btnVerify: "校验",
    btnEdit: "编辑",
    btnDelete: "删除",
    confirmDelete: "确认删除",
    cancel: "取消",
    accountStatus: {
      connected: "已连接",
      disconnected: "未连接",
      expired: "已过期",
      error: "异常",
    } as Record<SocialAccount["status"], string>,
    // Personas
    personasTitle: "人设列表",
    newPersona: "新建人设",
    defaultBadge: "默认",
    personaEditorTitle: "人设编辑器",
    creatingPersona: "新建人设配置",
    labelName: "人设名称",
    labelBio: "简介 / 身份定位",
    labelTone: "语气与写作规范",
    labelFaq: "项目常见问答 (FAQ)",
    labelStyleExamples: "风格示例（每行一条）",
    labelBannedWords: "禁用词（逗号分隔）",
    labelAutoReplyCats: "自动回复分类（逗号分隔）",
    labelIsDefault: "设为默认人设",
    savePersona: "保存人设",
    createPersona: "创建人设",
    deletePersona: "删除人设",
    // Bridge
    bridgeTitle: "实时浏览器桥接状态",
    openGuide: "打开配置指南",
    connectedClients: "已连接客户端",
    activePlatforms: "活跃平台",
    noBridgeClients: "当前没有已连接的浏览器扩展客户端。请打开配置指南安装并加载本地扩展。",
    clientConnectedAt: "连接时间：",
    clientLastPing: "最近心跳：",
    activeTabs: "已识别标签页",
    noTabs: "暂无已识别的平台标签页",
    // Appearance & Runtime
    appearanceTitle: "界面外观与语言",
    labelTheme: "主题模式",
    themeLight: "浅色",
    themeDark: "深色",
    themeSystem: "跟随系统",
    labelDensity: "界面密度",
    densityComfortable: "舒适",
    densityCompact: "紧凑",
    labelLanguage: "界面语言",
    runtimeTitle: "LLM 运行时信息",
    runtimeMode: "运行模式",
    runtimePrimary: "主生成模型",
    runtimeTriage: "分诊审核模型",
    exportTitle: "工作区数据导出",
    exportDesc: "导出当前所有账号配置（不含敏感密钥）、人设、草稿与统计摘要为 JSON 文件。",
    exportBtn: "导出工作区 JSON",
    // Audit
    auditTitle: "审计日志",
    auditSearch: "搜索操作、执行者、目标或详情...",
    allPlatforms: "全部平台",
    allStatuses: "全部状态",
    emptyAudit: "暂无匹配的审计记录。",
    colTime: "时间",
    colStatus: "状态",
    colAction: "操作",
    colPlatform: "平台",
    colActor: "执行者",
    colDetail: "详情",
  },
  en: {
    title: "Settings",
    subtitle: "Configure social accounts, personas, live browser bridge, appearance, and audit trails.",
    nav: {
      accounts: "Accounts",
      personas: "Personas",
      bridge: "Browser Bridge",
      appearance: "Appearance & Runtime",
      audit: "Audit Log",
    } as Record<SettingsSection, string>,
    // Accounts
    accountsTitle: "Configured Accounts",
    addAccount: "Add Account",
    verifyAll: "Verify All",
    emptyAccounts: "No accounts configured yet. Add an account to get started.",
    channelOfficial: "Official API",
    channelBridge: "Browser Bridge",
    lastVerified: "Verified: ",
    neverVerified: "Never verified",
    btnVerify: "Verify",
    btnEdit: "Edit",
    btnDelete: "Delete",
    confirmDelete: "Confirm Delete",
    cancel: "Cancel",
    accountStatus: {
      connected: "Connected",
      disconnected: "Disconnected",
      expired: "Expired",
      error: "Error",
    } as Record<SocialAccount["status"], string>,
    // Personas
    personasTitle: "Personas",
    newPersona: "New Persona",
    defaultBadge: "Default",
    personaEditorTitle: "Persona Editor",
    creatingPersona: "Create New Persona",
    labelName: "Name",
    labelBio: "Bio / Identity",
    labelTone: "Tone Guidelines",
    labelFaq: "Project FAQ",
    labelStyleExamples: "Style Examples (one per line)",
    labelBannedWords: "Banned Words (comma-separated)",
    labelAutoReplyCats: "Auto-Reply Categories (comma-separated)",
    labelIsDefault: "Set as default persona",
    savePersona: "Save Changes",
    createPersona: "Create Persona",
    deletePersona: "Delete Persona",
    // Bridge
    bridgeTitle: "Live Browser Bridge",
    openGuide: "Setup Guide",
    connectedClients: "Connected Clients",
    activePlatforms: "Active Platforms",
    noBridgeClients: "No browser bridge extensions are connected. Open the setup guide to load the local extension.",
    clientConnectedAt: "Connected: ",
    clientLastPing: "Last ping: ",
    activeTabs: "Active Platform Tabs",
    noTabs: "No active platform tabs detected",
    // Appearance & Runtime
    appearanceTitle: "Appearance & Language",
    labelTheme: "Theme",
    themeLight: "Light",
    themeDark: "Dark",
    themeSystem: "System",
    labelDensity: "Density",
    densityComfortable: "Comfortable",
    densityCompact: "Compact",
    labelLanguage: "Language",
    runtimeTitle: "LLM Runtime",
    runtimeMode: "LLM Mode",
    runtimePrimary: "Primary Model",
    runtimeTriage: "Triage Model",
    exportTitle: "Workspace Export",
    exportDesc: "Export accounts, personas, drafts, and dashboard summary as a portable JSON backup.",
    exportBtn: "Export Workspace JSON",
    // Audit
    auditTitle: "Audit Log",
    auditSearch: "Search action, actor, target, or details...",
    allPlatforms: "All Platforms",
    allStatuses: "All Statuses",
    emptyAudit: "No audit entries match your filters.",
    colTime: "Time",
    colStatus: "Status",
    colAction: "Action",
    colPlatform: "Platform",
    colActor: "Actor",
    colDetail: "Details",
  },
} as const;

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
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    autoReplyCategories: form.autoReplyCategoriesText
      .split(",")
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
  accounts,
  personas,
  bridgeStatus,
  audit,
  dashboard,
  busyKey,
  onChangeLang,
  onChangeTheme,
  onChangeDensity,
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
  const c = COPY[lang];
  const pNames = PLATFORM_LABELS[lang];
  const isBusy = busyKey !== null;

  const [section, setSection] = useState<SettingsSection>("accounts");
  const [confirmDeleteAccId, setConfirmDeleteAccId] = useState<string | null>(null);

  // Persona management state
  const [creatingNewPersona, setCreatingNewPersona] = useState(false);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(() => personas[0]?.id ?? "");
  const [personaForm, setPersonaForm] = useState<PersonaFormState>(() =>
    personas[0] ? toPersonaForm(personas[0]) : emptyPersonaForm()
  );
  const [personaDirtyId, setPersonaDirtyId] = useState<string | null>(null);

  // Sync form when switching or when initial personas arrive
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

  // Audit filter state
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
      // Error notice is displayed by App; preserve unsaved persona edits.
    }
  };

  const toggleAutoReplyCategory = (cat: string) => {
    const current = effectiveForm.autoReplyCategoriesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const next = current.includes(cat) ? current.filter((x) => x !== cat) : [...current, cat];
    updateFormField("autoReplyCategoriesText", next.join(", "));
  };

  const navItems: Array<{ id: SettingsSection; label: string; count?: number }> = [
    { id: "accounts", label: c.nav.accounts, count: accounts.length },
    { id: "personas", label: c.nav.personas, count: personas.length },
    { id: "bridge", label: c.nav.bridge, count: bridgeStatus?.connectedClients ?? 0 },
    { id: "appearance", label: c.nav.appearance },
    { id: "audit", label: c.nav.audit, count: audit.length },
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

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(190px, 220px) minmax(0, 1fr)",
          gap: 16,
          alignItems: "start",
        }}
      >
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
            const active = section === item.id;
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
          {section === "accounts" && (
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
                        <div className="mac-between">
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
                              <div className="mac-row" style={{ gap: 6, marginTop: 3 }}>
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

          {/* PERSONAS SECTION */}
          {section === "personas" && (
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

                <div className="mac-row" style={{ gap: 8 }}>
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
                      onChange={(e) => updateFormField("styleExamplesText", e.target.value)}
                    />
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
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
                        onChange={(e) => updateFormField("bannedWordsText", e.target.value)}
                      />
                    </div>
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
                  </div>

                  <div className="mac-row" style={{ gap: 6 }}>
                    {AUTO_REPLY_PRESETS.map((cat) => {
                      const active = effectiveForm.autoReplyCategoriesText
                        .split(",")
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
                          {cat}
                        </button>
                      );
                    })}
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

          {/* BRIDGE SECTION */}
          {section === "bridge" && (
            <section
              className="mac-card mac-stack-sm"
              style={{
                background: "var(--bg-card, var(--bg-surface))",
                border: "1px solid var(--border-subtle, var(--border))",
              }}
            >
              <div className="mac-between">
                <strong style={{ fontSize: 15 }}>{c.bridgeTitle}</strong>
                <button type="button" className="mac-btn primary" onClick={onOpenGuide}>
                  <BookIcon size={14} />
                  <span>{c.openGuide}</span>
                </button>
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
                  <div className="mac-row" style={{ gap: 5, marginTop: 3 }}>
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
              ) : (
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
              )}
            </section>
          )}

          {/* APPEARANCE & RUNTIME SECTION */}
          {section === "appearance" && (
            <div className="mac-stack">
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
                      中文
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

              <section
                className="mac-card mac-between"
                style={{
                  background: "var(--bg-card, var(--bg-surface))",
                  border: "1px solid var(--border-subtle, var(--border))",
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

          {/* AUDIT LOG SECTION */}
          {section === "audit" && (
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
