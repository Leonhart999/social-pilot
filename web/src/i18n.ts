import type { PlatformId } from "./api";

export type Locale = "zh" | "en";

export interface PlatformText {
  name: string;
  shortName: string;
  ruleHint: string;
  description: string;
}

export interface Messages {
  appVersion: string;
  all: string;
  bridgeLabel: string;
  refresh: string;
  switchToLight: string;
  switchToDark: string;
  settingsTitle: string;
  dismiss: string;
  copyJson: string;
  copied: string;
  copyFailed: string;

  // Sidebar
  sidebarWorkspace: string;
  sidebarPlatforms: string;
  navOverview: string;
  navPromo: string;
  navApprovals: string;
  navInbox: string;
  navSettings: string;
  aiEngine: string;
  blockedThreats: string;

  // Channels & statuses
  officialApi: string;
  browserBridge: string;
  statusMap: Record<string, string>;
  actionTypeMap: Record<string, string>;

  // Overview
  overviewTitle: string;
  overviewSubtitle: string;
  triageInboxBtn: string;
  newPromoBtn: string;
  kpiConnected: string;
  kpiPending: string;
  kpiPublished: string;
  kpiBlocked: string;
  notConfigured: string;
  metricDrafts: string;
  metricInbox: string;
  metricPending: string;
  btnVerify: string;
  btnSync: string;
  btnOpen: string;

  // Platform module view
  unconfigured: string;
  noAccountLinked: string;
  btnVerifyAuth: string;
  btnSyncComments: string;
  btnDraftFor: (shortName: string) => string;
  statDrafts: string;
  statPendingApprovals: string;
  statInboxComments: string;
  statAuditEvents: string;
  subTabDrafts: string;
  subTabApprovals: string;
  subTabInbox: string;
  subTabAudit: string;
  emptyPlatformDrafts: (name: string, shortName: string) => string;
  emptyPlatformApprovals: (name: string) => string;
  emptyPlatformInbox: (name: string) => string;
  emptyPlatformAudit: (name: string) => string;
  charsUnit: (n: number) => string;
  followUpReply: string;
  editableReplyLabel: string;
  btnApproveExecute: string;
  btnReject: string;
  simulatePlatformCommentTitle: (name: string) => string;
  simulatePlatformPlaceholder: (name: string) => string;
  btnIngestTriage: string;
  injectionBlockedPrefix: string;
  injectionFallbackReason: string;
  aiSuggestedReply: string;
  repliedPrefix: string;
  byActor: (actor: string) => string;

  // Promo studio
  promoTitle: string;
  promoSubtitle: string;
  labelProjectTitle: string;
  labelCoreSummary: string;
  labelProjectUrl: string;
  labelHighlights: string;
  labelTargetPlatforms: string;
  btnGenerateDrafts: string;
  defaultPromoTitle: string;
  defaultPromoSummary: string;
  defaultPromoHighlights: string;

  // Inbox
  inboxTitle: string;
  inboxSubtitle: string;
  btnTriageAll: string;
  simulateGlobalTitle: string;
  simulateGlobalPlaceholder: string;
  defaultSimComment: string;
  emptyFilteredInbox: string;

  // Approvals & Audit
  approvalsTitle: string;
  approvalsSubtitle: string;
  emptyApprovals: string;
  recentAuditTitle: string;
  showingLatest: (n: number) => string;
  emptyAudit: string;

  // Settings
  settingsHeading: string;
  settingsSubtitle: string;
  activePersona: (name: string) => string;
  labelPersonaName: string;
  labelBio: string;
  labelTone: string;
  labelFaq: string;
  labelBannedWords: string;
  btnSavePersona: string;
  mcpCardTitle: string;
  mcpCardDesc: string;
  extCardTitle: string;
  extCardDescPrefix: string;
  extCardDescMid: string;
  extCardDescSuffix: string;

  // Notices
  noticeVerified: (name: string) => string;
  noticeSynced: (name: string) => string;
  noticeTriagedAll: (processed: number, approvals: number, blocked: number) => string;
  noticeGeneratedDrafts: (drafts: number, model: string, approvals: number) => string;
  noticeIngestedOne: (name: string) => string;
  noticeExecuted: (action: string, name: string) => string;
  noticeRejected: (id: string) => string;
  noticeSavedPersona: string;

  platforms: Record<PlatformId, PlatformText>;
}

export const MESSAGES: Record<Locale, Messages> = {
  zh: {
    appVersion: "v0.1",
    all: "全部",
    bridgeLabel: "桥接",
    refresh: "刷新数据",
    switchToLight: "切换浅色模式",
    switchToDark: "切换深色模式",
    settingsTitle: "人设与 MCP 设置",
    dismiss: "关闭",
    copyJson: "复制 JSON",
    copied: "已复制",
    copyFailed: "复制失败，请手动选中下方 JSON 复制。",

    sidebarWorkspace: "工作区",
    sidebarPlatforms: "社交平台模块",
    navOverview: "全局概览",
    navPromo: "作品宣发工坊",
    navApprovals: "人工审批队列",
    navInbox: "统一评论收件箱",
    navSettings: "人设与 MCP",
    aiEngine: "AI 引擎",
    blockedThreats: "已拦截注入",

    officialApi: "官方 API",
    browserBridge: "浏览器桥接",
    statusMap: {
      connected: "已连接",
      disconnected: "未连接",
      expired: "已过期",
      error: "异常",
      offline: "离线",
      pending: "待审批",
      approved: "已批准",
      executed: "已执行",
      rejected: "已拒绝",
      draft: "草稿",
      pending_approval: "待审批",
      published: "已发布",
      draft_pushed: "已推草稿箱",
      failed: "失败",
      new: "新评论",
      triaged: "已分诊",
      replied: "已回复",
      blocked: "已拦截",
      ignored: "已忽略",
      ok: "成功",
      heuristic: "本地规则模式",
      offline_heuristic: "本地离线规则引擎",
      anthropic: "Claude 在线",
      anthropic_api: "Claude API 在线",
      unread: "未读",
      processing: "处理中",
      scheduled: "已排期",
    },
    actionTypeMap: {
      publish_post: "发布内容",
      reply_comment: "回复评论",
    },

    overviewTitle: "社交平台模块",
    overviewSubtitle: "点击进入任意平台的独立工作区，或执行跨平台一键宣发与评论分诊。",
    triageInboxBtn: "一键分诊评论",
    newPromoBtn: "新建宣发草稿",
    kpiConnected: "已连接模块",
    kpiPending: "待审批操作",
    kpiPublished: "已发布 / 已推送",
    kpiBlocked: "已拦截注入攻击",
    notConfigured: "暂未配置账号",
    metricDrafts: "草稿",
    metricInbox: "收件箱",
    metricPending: "待审批",
    btnVerify: "校验",
    btnSync: "同步",
    btnOpen: "进入模块",

    unconfigured: "未配置",
    noAccountLinked: "暂未绑定账号",
    btnVerifyAuth: "校验授权",
    btnSyncComments: "同步评论",
    btnDraftFor: (shortName) => `写 ${shortName} 宣发稿`,
    statDrafts: "草稿数",
    statPendingApprovals: "待审批",
    statInboxComments: "评论数",
    statAuditEvents: "审计记录",
    subTabDrafts: "内容草稿",
    subTabApprovals: "待审批",
    subTabInbox: "评论收件箱",
    subTabAudit: "审计日志",
    emptyPlatformDrafts: (name, shortName) =>
      `${name} 暂无草稿。点击右上角「写 ${shortName} 宣发稿」即可按该平台规范生成内容。`,
    emptyPlatformApprovals: (name) => `${name} 当前没有待审批操作，队列已清空。`,
    emptyPlatformInbox: (name) => `${name} 暂未同步到评论。`,
    emptyPlatformAudit: (name) => `${name} 暂无审计记录。`,
    charsUnit: (n) => `${n} 字`,
    followUpReply: "首评补充链接：",
    editableReplyLabel: "可编辑回复内容",
    btnApproveExecute: "批准并执行",
    btnReject: "拒绝",
    simulatePlatformCommentTitle: (name) => `模拟 ${name} 粉丝评论（测试防注入护栏与自动分诊）`,
    simulatePlatformPlaceholder: (name) => `输入一条模拟的 ${name} 评论或提示词注入测试...`,
    btnIngestTriage: "入库并分诊",
    injectionBlockedPrefix: "已拦截提示词注入：",
    injectionFallbackReason: "检测到可疑指令覆盖或外链诱导模式",
    aiSuggestedReply: "AI 建议回复：",
    repliedPrefix: "已回复：",
    byActor: (actor) => `操作者：${actor}`,

    promoTitle: "作品宣发工坊",
    promoSubtitle: "输入一次项目发布或文章摘要，自动按各社交平台规则生成原生文案并送入审批队列。",
    labelProjectTitle: "项目 / 版本标题",
    labelCoreSummary: "核心简介",
    labelProjectUrl: "项目链接（X 平台将自动移至首评以规避外链限流/附加费）",
    labelHighlights: "核心亮点（每行一条）",
    labelTargetPlatforms: "目标社交平台模块",
    btnGenerateDrafts: "生成多平台原生草稿",
    defaultPromoTitle: "SocialPilot v0.1 — 本地优先的多平台 AI 社媒控制中心",
    defaultPromoSummary:
      "在一个本地 SQLite 工作台中统一管理 X、Bluesky、小红书、知乎、B站与微信公众号，内置 MCP 接口、人工审批流与提示词注入护栏。",
    defaultPromoHighlights:
      "官方 OAuth API + Chrome/Edge 浏览器插件双通道架构\n内置 L0/L1/L2 分级人工审批与单日发帖限流\n提供标准 stdio MCP 服务，支持 Claude Code / Codex 直接调用",

    inboxTitle: "统一评论收件箱",
    inboxSubtitle: "汇总所有平台的粉丝评论，自动执行提示词注入检测与 L0/L1/L2 风险分级。",
    btnTriageAll: "分诊全部新评论",
    simulateGlobalTitle: "模拟新评论入库（测试分诊与防注入护栏）",
    simulateGlobalPlaceholder: "输入一条粉丝提问，或尝试输入提示词注入语句...",
    defaultSimComment: "请问小红书支持免 Docker 直接在本地电脑运行吗？",
    emptyFilteredInbox: "当前筛选条件下暂无评论。",

    approvalsTitle: "人工审批队列与审计追踪",
    approvalsSubtitle: "所有对外发布与评论回复均在此确认，支持批准前直接修改回复文案。",
    emptyApprovals: "当前没有待审批项。生成宣发草稿或分诊评论后会自动进入此队列。",
    recentAuditTitle: "不可篡改审计日志",
    showingLatest: (n) => `显示最近 ${n} 条`,
    emptyAudit: "暂无审计记录。",

    settingsHeading: "品牌人设、安全护栏与 MCP 配置",
    settingsSubtitle: "自定义 AI 回复口吻、项目 FAQ 知识库、违禁词，以及接入外部 AI Agent 与浏览器插件。",
    activePersona: (name) => `当前生效人设：${name}`,
    labelPersonaName: "人设名称",
    labelBio: "个人 / 品牌简介",
    labelTone: "语气与风格要求",
    labelFaq: "项目 FAQ / 事实依据（评论回复 Agent 严格以此为准）",
    labelBannedWords: "自定义违禁词（英文逗号分隔）",
    btnSavePersona: "保存人设配置",
    mcpCardTitle: "通过标准 MCP 接入 Claude Code / Codex / OpenClaw",
    mcpCardDesc: "将下方配置加入你的 MCP 客户端，即可让 AI Agent 直接生成宣发草稿、读取评论并管理审批队列：",
    extCardTitle: "Chrome / Edge 浏览器桥接插件",
    extCardDescPrefix: "在浏览器打开 ",
    extCardDescMid: "，开启右上角「开发者模式」，点击「加载已解压的扩展程序」并选择 ",
    extCardDescSuffix: "。保持小红书、知乎或 B站 标签页处于登录态，插件会自动连接至本地 WebSocket 桥接端口。",

    noticeVerified: (name) => `已完成 ${name} 授权状态校验。`,
    noticeSynced: (name) => `已同步 ${name} 的最新评论。`,
    noticeTriagedAll: (processed, approvals, blocked) =>
      `已分诊 ${processed} 条评论：生成 ${approvals} 条待审批回复，拦截 ${blocked} 条风险注入。`,
    noticeGeneratedDrafts: (drafts, model, approvals) =>
      `已生成 ${drafts} 篇平台原生草稿（${model}），其中 ${approvals} 项已送入 L1 审批队列。`,
    noticeIngestedOne: (name) => `已入库并分诊 ${name} 的测试评论。`,
    noticeExecuted: (action, name) => `已在 ${name} 执行「${action}」。`,
    noticeRejected: (id) => `已拒绝审批项 ${id}。`,
    noticeSavedPersona: "已保存品牌人设与护栏设置。",

    platforms: {
      x: {
        name: "X (推特)",
        shortName: "X",
        ruleHint: "<= 280 字符 · 外链自动拆分到首条回复",
        description: "官方 OAuth 2.0 API 通道，自动规避主帖外链权重损耗。",
      },
      bluesky: {
        name: "Bluesky",
        shortName: "Bluesky",
        ruleHint: "<= 300 字符 · AT Protocol 原生发帖",
        description: "官方 AT Protocol 应用密码通道。",
      },
      xiaohongshu: {
        name: "小红书",
        shortName: "小红书",
        ruleHint: "标题 <= 20 字 · 正文 <= 1000 字",
        description: "本地 Chrome/Edge 插件复用已登录浏览器会话。",
      },
      zhihu: {
        name: "知乎",
        shortName: "知乎",
        ruleHint: "结构化长文 / 想法 · 适合技术拆解",
        description: "本地 Chrome/Edge 插件复用已登录浏览器会话。",
      },
      bilibili: {
        name: "B站",
        shortName: "B站",
        ruleHint: "动态更新 · 社区互动友好口吻",
        description: "本地 Chrome/Edge 插件复用已登录浏览器会话。",
      },
      wechat_mp: {
        name: "微信公众号",
        shortName: "公众号",
        ruleHint: "仅推送至草稿箱（需在公众平台手动群发）",
        description: "官方公众号 API，自动排版并写入草稿箱。",
      },
    },
  },
  en: {
    appVersion: "v0.1",
    all: "All",
    bridgeLabel: "Bridge",
    refresh: "Refresh data",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
    settingsTitle: "Persona & MCP settings",
    dismiss: "Dismiss",
    copyJson: "Copy JSON",
    copied: "Copied",
    copyFailed: "Copy failed — select and copy the JSON snippet manually.",

    sidebarWorkspace: "Workspace",
    sidebarPlatforms: "Platform Modules",
    navOverview: "Overview",
    navPromo: "Work-to-Promo",
    navApprovals: "Approval Queue",
    navInbox: "Unified Inbox",
    navSettings: "Persona & MCP",
    aiEngine: "AI Engine",
    blockedThreats: "Blocked Threats",

    officialApi: "Official API",
    browserBridge: "Browser Bridge",
    statusMap: {
      connected: "connected",
      disconnected: "disconnected",
      expired: "expired",
      error: "error",
      offline: "offline",
      pending: "pending",
      approved: "approved",
      executed: "executed",
      rejected: "rejected",
      draft: "draft",
      pending_approval: "pending approval",
      published: "published",
      draft_pushed: "draft pushed",
      failed: "failed",
      new: "new",
      triaged: "triaged",
      replied: "replied",
      blocked: "blocked",
      ignored: "ignored",
      ok: "ok",
      heuristic: "heuristic",
      offline_heuristic: "Local Heuristic",
      anthropic: "anthropic",
      anthropic_api: "Claude API",
      unread: "unread",
      processing: "processing",
      scheduled: "scheduled",
    },
    actionTypeMap: {
      publish_post: "publish_post",
      reply_comment: "reply_comment",
    },

    overviewTitle: "Platform Modules",
    overviewSubtitle: "Switch into any social platform module or run cross-platform workflows.",
    triageInboxBtn: "Triage Inbox",
    newPromoBtn: "New Promo Draft",
    kpiConnected: "Connected Modules",
    kpiPending: "Pending Approvals",
    kpiPublished: "Published / Pushed",
    kpiBlocked: "Blocked Injections",
    notConfigured: "Not configured",
    metricDrafts: "Drafts",
    metricInbox: "Inbox",
    metricPending: "Pending",
    btnVerify: "Verify",
    btnSync: "Sync",
    btnOpen: "Open",

    unconfigured: "unconfigured",
    noAccountLinked: "No account linked yet",
    btnVerifyAuth: "Verify Auth",
    btnSyncComments: "Sync Comments",
    btnDraftFor: (shortName) => `Draft for ${shortName}`,
    statDrafts: "Drafts",
    statPendingApprovals: "Pending Approvals",
    statInboxComments: "Inbox Comments",
    statAuditEvents: "Audit Events",
    subTabDrafts: "Drafts",
    subTabApprovals: "Approvals",
    subTabInbox: "Inbox",
    subTabAudit: "Audit",
    emptyPlatformDrafts: (name, shortName) =>
      `No drafts for ${name} yet. Click "Draft for ${shortName}" to adapt a release or post.`,
    emptyPlatformApprovals: (name) => `No pending approvals for ${name}. Everything is clear.`,
    emptyPlatformInbox: (name) => `No comments synced for ${name} yet.`,
    emptyPlatformAudit: (name) => `No audit logs for ${name} yet.`,
    charsUnit: (n) => `${n} chars`,
    followUpReply: "Follow-up reply: ",
    editableReplyLabel: "Editable Reply Text",
    btnApproveExecute: "Approve & Execute",
    btnReject: "Reject",
    simulatePlatformCommentTitle: (name) => `Simulate ${name} Comment (Test Guardrail & Triage)`,
    simulatePlatformPlaceholder: (name) => `Simulate incoming ${name} comment...`,
    btnIngestTriage: "Ingest & Triage",
    injectionBlockedPrefix: "Prompt Injection Blocked: ",
    injectionFallbackReason: "Suspicious instruction pattern",
    aiSuggestedReply: "AI Suggested Reply: ",
    repliedPrefix: "Replied: ",
    byActor: (actor) => `by ${actor}`,

    promoTitle: "Work-to-Promo Studio",
    promoSubtitle:
      "Adapt one project release or article into platform-native drafts with automatic compliance rules.",
    labelProjectTitle: "Project / Release Title",
    labelCoreSummary: "Core Summary",
    labelProjectUrl: "Project URL (auto-moved to follow-up reply on X to avoid link surcharge)",
    labelHighlights: "Highlights (one per line)",
    labelTargetPlatforms: "Target Platform Modules",
    btnGenerateDrafts: "Generate Platform-Native Drafts",
    defaultPromoTitle: "SocialPilot v0.1 — Local-First AI Social Control Plane",
    defaultPromoSummary:
      "Manage X, Bluesky, Xiaohongshu, Zhihu, Bilibili, and WeChat MP from one local SQLite hub with MCP and prompt-injection guardrails.",
    defaultPromoHighlights:
      "Dual-channel Official OAuth + Chrome Extension Bridge\nBuilt-in L0/L1/L2 Human-in-the-Loop Approval Queue\nUnified MCP Server for Claude Code and OpenClaw",

    inboxTitle: "Unified Comment Inbox",
    inboxSubtitle:
      "Fan comments across all modules with prompt-injection screening and L0/L1/L2 routing.",
    btnTriageAll: "Triage All New Comments",
    simulateGlobalTitle: "Simulate Incoming Fan Comment (Test Guardrail & Triage)",
    simulateGlobalPlaceholder: "Enter a test comment or prompt injection attempt...",
    defaultSimComment: "Does this work with Xiaohongshu without Docker or server IPs?",
    emptyFilteredInbox: "No comments match this filter.",

    approvalsTitle: "Approval Queue & Audit Trail",
    approvalsSubtitle: "Review and approve outbound posts and fan replies before execution.",
    emptyApprovals: "No pending approvals. Generate drafts or triage comments to queue actions.",
    recentAuditTitle: "Recent Immutable Audit Log",
    showingLatest: (n) => `Showing latest ${n}`,
    emptyAudit: "No audit entries yet.",

    settingsHeading: "Persona, Guardrails & MCP",
    settingsSubtitle:
      "Configure brand voice, safety policies, MCP client integration, and the local browser bridge.",
    activePersona: (name) => `Active Persona: ${name}`,
    labelPersonaName: "Persona Name",
    labelBio: "Bio",
    labelTone: "Tone Guidelines",
    labelFaq: "Project FAQ / Grounding Facts (used by Comment Reply Agent)",
    labelBannedWords: "Custom Banned Words (comma-separated)",
    btnSavePersona: "Save Persona",
    mcpCardTitle: "Connect Claude Code / Codex / OpenClaw via Unified MCP",
    mcpCardDesc:
      "Add this snippet to your MCP configuration to let AI agents adapt projects, read comments, and queue posts directly:",
    extCardTitle: "Chrome / Edge Browser Bridge Extension",
    extCardDescPrefix: "Open ",
    extCardDescMid: ", enable Developer Mode, click Load unpacked, and select ",
    extCardDescSuffix:
      ". Keep your Xiaohongshu, Zhihu, or Bilibili tab logged in — the extension connects automatically to ws://127.0.0.1:4318/bridge.",

    noticeVerified: (name) => `Verified auth status for ${name}.`,
    noticeSynced: (name) => `Synced comments for ${name}.`,
    noticeTriagedAll: (processed, approvals, blocked) =>
      `Triaged ${processed} comments: ${approvals} reply drafts queued, ${blocked} blocked.`,
    noticeGeneratedDrafts: (drafts, model, approvals) =>
      `Generated ${drafts} platform-native drafts (${model}) and queued ${approvals} for L1 approval.`,
    noticeIngestedOne: (name) => `Ingested and triaged test comment on ${name}.`,
    noticeExecuted: (action, name) => `Executed ${action} on ${name}.`,
    noticeRejected: (id) => `Rejected ${id}.`,
    noticeSavedPersona: "Saved persona & guardrail settings.",

    platforms: {
      x: {
        name: "X (Twitter)",
        shortName: "X",
        ruleHint: "<= 280 chars · URLs auto-moved to follow-up reply",
        description: "Official OAuth 2.0 API channel with link-surcharge avoidance.",
      },
      bluesky: {
        name: "Bluesky",
        shortName: "Bluesky",
        ruleHint: "<= 300 graphemes · AT Protocol native post",
        description: "Official AT Protocol app-password channel.",
      },
      xiaohongshu: {
        name: "Xiaohongshu",
        shortName: "RedNote",
        ruleHint: "<= 20-char title · <= 1000-char note body",
        description: "Local Chrome/Edge MV3 browser session bridge.",
      },
      zhihu: {
        name: "Zhihu",
        shortName: "Zhihu",
        ruleHint: "Structured long-form post · technical breakdown",
        description: "Local Chrome/Edge MV3 browser session bridge.",
      },
      bilibili: {
        name: "Bilibili",
        shortName: "Bilibili",
        ruleHint: "Dynamic feed update · community-friendly tone",
        description: "Local Chrome/Edge MV3 browser session bridge.",
      },
      wechat_mp: {
        name: "WeChat MP",
        shortName: "WeChat",
        ruleHint: "Draft-box push only (manual publish in MP console)",
        description: "Official WeChat MP API targeting Draft Box.",
      },
    },
  },
};

export function translateStatus(t: Messages, value?: string | null): string {
  if (!value) return t.unconfigured;
  return t.statusMap[value] ?? value;
}
