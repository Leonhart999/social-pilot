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
    bridgeLabel: "浏览器小助手",
    refresh: "刷新数据",
    switchToLight: "切换浅色模式",
    switchToDark: "切换深色模式",
    settingsTitle: "账号与设置",
    dismiss: "关闭",
    copyJson: "复制内容",
    copied: "已复制到剪贴板",
    copyFailed: "复制失败，请手动选中下方内容复制。",

    sidebarWorkspace: "创作中心",
    sidebarPlatforms: "我的平台",
    navOverview: "首页",
    navPromo: "一键发多平台",
    navApprovals: "待确认发布",
    navInbox: "粉丝评论",
    navSettings: "账号与设置",
    aiEngine: "AI 助手状态",
    blockedThreats: "已拦截异常",

    officialApi: "账号直连",
    browserBridge: "浏览器小助手",
    statusMap: {
      connected: "已连接",
      disconnected: "未连接",
      expired: "登录已过期",
      error: "连接异常",
      offline: "未在线",
      pending: "待你确认",
      approved: "已确认",
      executed: "已完成",
      rejected: "已跳过",
      draft: "草稿",
      pending_approval: "待确认",
      published: "已发布",
      draft_pushed: "已存草稿箱",
      failed: "发送失败",
      new: "新评论",
      triaged: "AI 已拟好回复",
      replied: "已回复",
      blocked: "已拦截异常",
      ignored: "已忽略",
      ok: "正常",
      heuristic: "内置智能助手",
      offline_heuristic: "本地智能助手",
      anthropic: "云端 AI 助手",
      anthropic_api: "云端 AI 助手",
      unread: "未读",
      processing: "处理中",
      scheduled: "已定时",
    },
    actionTypeMap: {
      publish_post: "发布动态",
      reply_comment: "回复评论",
    },

    overviewTitle: "创作首页",
    overviewSubtitle: "在这里管理你的各个平台账号，一键把新视频同步到全网，并轻松回复粉丝评论。",
    triageInboxBtn: "AI 整理并草拟回复",
    newPromoBtn: "发新内容",
    kpiConnected: "已连接平台",
    kpiPending: "待你确认",
    kpiPublished: "已发布内容",
    kpiBlocked: "已拦截异常消息",
    notConfigured: "还没绑定账号",
    metricDrafts: "草稿",
    metricInbox: "粉丝评论",
    metricPending: "待确认",
    btnVerify: "检查连接",
    btnSync: "拉取评论",
    btnOpen: "进入平台",

    unconfigured: "未绑定",
    noAccountLinked: "暂未绑定这个平台的账号",
    btnVerifyAuth: "检查连接",
    btnSyncComments: "拉取最新评论",
    btnDraftFor: (shortName) => `写一条 ${shortName} 文案`,
    statDrafts: "内容草稿",
    statPendingApprovals: "待你确认",
    statInboxComments: "粉丝评论",
    statAuditEvents: "操作记录",
    subTabDrafts: "内容草稿",
    subTabApprovals: "待确认",
    subTabInbox: "粉丝评论",
    subTabAudit: "操作记录",
    emptyPlatformDrafts: (name, shortName) =>
      `${name} 还没有草稿。点击右上角「写一条 ${shortName} 文案」，AI 会按这个平台的习惯帮你写好。`,
    emptyPlatformApprovals: (name) => `${name} 目前没有待确认的内容，都处理完啦。`,
    emptyPlatformInbox: (name) => `${name} 还没有同步到新的粉丝评论。`,
    emptyPlatformAudit: (name) => `${name} 暂无操作记录。`,
    charsUnit: (n) => `${n} 字`,
    followUpReply: "评论区补充链接：",
    editableReplyLabel: "回复内容（发送前可以随便改）",
    btnApproveExecute: "确认并发送",
    btnReject: "暂不发送",
    simulatePlatformCommentTitle: (name) => `测试 ${name} 评论回复效果`,
    simulatePlatformPlaceholder: (name) => `输入一条模拟的 ${name} 粉丝留言试试效果...`,
    btnIngestTriage: "生成测试回复",
    injectionBlockedPrefix: "疑似广告或异常消息（已自动拦截）：",
    injectionFallbackReason: "检测到疑似广告引流或异常内容",
    aiSuggestedReply: "AI 拟好的回复：",
    repliedPrefix: "已回复：",
    byActor: (actor) => `操作人：${actor}`,

    promoTitle: "一键发多平台",
    promoSubtitle: "把新视频或动态介绍写一次，AI 自动改写成各平台最适合的口吻，确认后再发。",
    labelProjectTitle: "视频 / 内容标题",
    labelCoreSummary: "主要内容介绍",
    labelProjectUrl: "视频或作品链接（选填，X 平台会自动放到评论区第一条）",
    labelHighlights: "内容看点（每行写一条）",
    labelTargetPlatforms: "选择要发布的平台",
    btnGenerateDrafts: "一键生成各平台文案",
    defaultPromoTitle: "周末爆改我的剪辑桌面！2000元打造高颜值创作角",
    defaultPromoSummary:
      "分享我这次升级剪辑桌面的完整清单、布光思路和踩坑经验，适合在家拍视频的创作者参考。",
    defaultPromoHighlights:
      "灯光布置：一盏主灯+氛围灯带，肤色通透不发黄\n收纳技巧：桌面理线盒藏起所有电源线，镜头里超干净\n性价比清单：全套预算控制在 2000 元以内",

    inboxTitle: "粉丝评论",
    inboxSubtitle: "所有平台的粉丝留言都汇总在这里，AI 帮你过滤广告并草拟暖心回复。",
    btnTriageAll: "AI 整理并草拟回复",
    simulateGlobalTitle: "添加一条测试评论（体验 AI 自动草拟回复）",
    simulateGlobalPlaceholder: "输入一条粉丝留言试试看...",
    defaultSimComment: "请问这期视频里用的桌面主灯是什么型号呀？求个清单！",
    emptyFilteredInbox: "这个分类下暂时没有评论。",

    approvalsTitle: "待确认发布",
    approvalsSubtitle: "每一条准备发出的动态和回复都会先在这里等你点头，发出前随时可以修改。",
    emptyApprovals: "目前都处理完啦！去「一键发多平台」写新内容或整理粉丝评论后，会在这里等你确认。",
    recentAuditTitle: "最近操作记录",
    showingLatest: (n) => `显示最近 ${n} 条`,
    emptyAudit: "暂时还没有操作记录。",

    settingsHeading: "账号与设置",
    settingsSubtitle: "管理你的平台账号、调整 AI 的说话风格和常用回答，让每条回复都像你本人写的。",
    activePersona: (name) => `当前说话风格：${name}`,
    labelPersonaName: "风格名称",
    labelBio: "创作者简介",
    labelTone: "说话语气与习惯",
    labelFaq: "粉丝常问的问题与回答（AI 回复评论时会优先参考这里）",
    labelBannedWords: "不想出现的词（用英文逗号隔开）",
    btnSavePersona: "保存说话风格",
    mcpCardTitle: "外部 AI 工具接入（专业功能）",
    mcpCardDesc: "如果你在使用外部 AI 编程工具，可以把下面这段配置加进去，让它直接帮你管草稿和评论：",
    extCardTitle: "Chrome / Edge 浏览器小助手",
    extCardDescPrefix: "在浏览器打开 ",
    extCardDescMid: "，打开右上角「开发者模式」，点击「加载已解压的扩展程序」并选择 ",
    extCardDescSuffix: "。平时保持小红书、知乎或 B站 网页处于登录状态，小助手就会自动连上。",

    noticeVerified: (name) => `${name} 连接状态已检查完成。`,
    noticeSynced: (name) => `已拉取 ${name} 的最新粉丝评论。`,
    noticeTriagedAll: (processed, approvals, blocked) =>
      `已整理 ${processed} 条评论：AI 拟好了 ${approvals} 条回复等你确认，自动拦截了 ${blocked} 条异常消息。`,
    noticeGeneratedDrafts: (drafts, _model, approvals) =>
      `已为你生成 ${drafts} 篇平台文案，其中 ${approvals} 篇已放入「待确认发布」。`,
    noticeIngestedOne: (name) => `已添加一条 ${name} 测试评论并生成 AI 回复建议。`,
    noticeExecuted: (action, name) => `已在 ${name} 完成「${action}」。`,
    noticeRejected: () => "已跳过这条内容，不会对外发送。",
    noticeSavedPersona: "说话风格与常用回答已保存。",

    platforms: {
      x: {
        name: "X (推特)",
        shortName: "X",
        ruleHint: "最多 280 字 · 视频链接自动放到首评，避免被限流",
        description: "账号直连发送，自动把外链放进第一条评论。",
      },
      bluesky: {
        name: "Bluesky",
        shortName: "Bluesky",
        ruleHint: "最多 300 字 · 适合海外动态与日常更新",
        description: "使用应用密码直接连接你的 Bluesky 账号。",
      },
      xiaohongshu: {
        name: "小红书",
        shortName: "小红书",
        ruleHint: "标题 20 字以内 · 正文 1000 字以内 · 适合图文种草",
        description: "通过浏览器小助手自动同步，保持网页登录即可。",
      },
      zhihu: {
        name: "知乎",
        shortName: "知乎",
        ruleHint: "适合深度长文和想法 · 分享制作思路与干货",
        description: "通过浏览器小助手自动同步，保持网页登录即可。",
      },
      bilibili: {
        name: "B站",
        shortName: "B站",
        ruleHint: "B站动态与粉丝互动 · 适合新片预告和日常分享",
        description: "通过浏览器小助手自动同步，保持网页登录即可。",
      },
      wechat_mp: {
        name: "微信公众号",
        shortName: "公众号",
        ruleHint: "自动存到草稿箱，确认排版后即可在后台群发",
        description: "账号直连，自动把排版好的图文存进公众号草稿箱。",
      },
    },
  },
  en: {
    appVersion: "v0.1",
    all: "All",
    bridgeLabel: "Browser Helper",
    refresh: "Refresh",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
    settingsTitle: "Settings",
    dismiss: "Close",
    copyJson: "Copy",
    copied: "Copied to clipboard",
    copyFailed: "Could not copy — please select and copy the text manually.",

    sidebarWorkspace: "Creator Studio",
    sidebarPlatforms: "My Platforms",
    navOverview: "Home",
    navPromo: "Create & Publish",
    navApprovals: "Ready to Post",
    navInbox: "Fan Comments",
    navSettings: "Settings",
    aiEngine: "AI Assistant",
    blockedThreats: "Spam Blocked",

    officialApi: "Direct Link",
    browserBridge: "Browser Helper",
    statusMap: {
      connected: "Connected",
      disconnected: "Not connected",
      expired: "Sign-in expired",
      error: "Connection issue",
      offline: "Offline",
      pending: "Needs Review",
      approved: "Approved",
      executed: "Done",
      rejected: "Skipped",
      draft: "Draft",
      pending_approval: "Needs Review",
      published: "Published",
      draft_pushed: "Saved to Drafts",
      failed: "Failed",
      new: "New",
      triaged: "AI Draft Ready",
      replied: "Replied",
      blocked: "Auto-Blocked",
      ignored: "Ignored",
      ok: "OK",
      heuristic: "Built-in Assistant",
      offline_heuristic: "Local Assistant",
      anthropic: "Cloud AI",
      anthropic_api: "Cloud AI",
      unread: "Unread",
      processing: "Working",
      scheduled: "Scheduled",
    },
    actionTypeMap: {
      publish_post: "Publish Post",
      reply_comment: "Reply to Comment",
    },

    overviewTitle: "Creator Home",
    overviewSubtitle: "Manage your platforms, turn one video update into multi-platform posts, and keep up with fan comments.",
    triageInboxBtn: "Draft AI Replies",
    newPromoBtn: "New Post",
    kpiConnected: "Connected Platforms",
    kpiPending: "Needs Review",
    kpiPublished: "Published",
    kpiBlocked: "Spam Blocked",
    notConfigured: "Not connected yet",
    metricDrafts: "Drafts",
    metricInbox: "Comments",
    metricPending: "Review",
    btnVerify: "Check",
    btnSync: "Sync",
    btnOpen: "Open",

    unconfigured: "Not connected",
    noAccountLinked: "No account connected yet",
    btnVerifyAuth: "Check Connection",
    btnSyncComments: "Sync Comments",
    btnDraftFor: (shortName) => `Write for ${shortName}`,
    statDrafts: "Drafts",
    statPendingApprovals: "Needs Review",
    statInboxComments: "Fan Comments",
    statAuditEvents: "Activity",
    subTabDrafts: "Drafts",
    subTabApprovals: "Needs Review",
    subTabInbox: "Fan Comments",
    subTabAudit: "Activity",
    emptyPlatformDrafts: (name, shortName) =>
      `No drafts for ${name} yet. Click "Write for ${shortName}" and AI will tailor a post for this platform.`,
    emptyPlatformApprovals: (name) => `Nothing waiting for review on ${name}. You're all caught up!`,
    emptyPlatformInbox: (name) => `No fan comments synced for ${name} yet.`,
    emptyPlatformAudit: (name) => `No recent activity for ${name} yet.`,
    charsUnit: (n) => `${n} chars`,
    followUpReply: "First reply link: ",
    editableReplyLabel: "Reply text (edit freely before sending)",
    btnApproveExecute: "Confirm & Send",
    btnReject: "Skip",
    simulatePlatformCommentTitle: (name) => `Test ${name} Comment Reply`,
    simulatePlatformPlaceholder: (name) => `Type a sample ${name} fan comment to preview AI replies...`,
    btnIngestTriage: "Preview AI Reply",
    injectionBlockedPrefix: "Suspicious or spam message (blocked): ",
    injectionFallbackReason: "Detected suspicious spam or abnormal content",
    aiSuggestedReply: "AI Draft Reply: ",
    repliedPrefix: "Replied: ",
    byActor: (actor) => `by ${actor}`,

    promoTitle: "Create & Publish",
    promoSubtitle:
      "Describe your new video or update once, and AI adapts it to fit every platform before you confirm.",
    labelProjectTitle: "Video or Post Title",
    labelCoreSummary: "What Is It About?",
    labelProjectUrl: "Video or Link (optional — placed in the first reply on X automatically)",
    labelHighlights: "Key Highlights (one per line)",
    labelTargetPlatforms: "Choose Platforms",
    btnGenerateDrafts: "Generate Platform Posts",
    defaultPromoTitle: "My Weekend Desk Setup Upgrade for Video Editing",
    defaultPromoSummary:
      "Full gear list, lighting setup, and lessons learned from upgrading my home video studio desk.",
    defaultPromoHighlights:
      "Simple two-light setup for clean skin tones\nHidden cable management for clutter-free framing\nFull budget breakdown under $300",

    inboxTitle: "Fan Comments",
    inboxSubtitle:
      "See fan comments from every platform in one place, filter spam automatically, and draft replies with AI.",
    btnTriageAll: "Draft AI Replies",
    simulateGlobalTitle: "Try a Sample Fan Comment",
    simulateGlobalPlaceholder: "Type a sample fan comment to see how AI drafts a reply...",
    defaultSimComment: "What main desk light did you use in this video? Would love the gear list!",
    emptyFilteredInbox: "No comments match this filter right now.",

    approvalsTitle: "Ready to Post",
    approvalsSubtitle: "Review and tweak every post and fan reply before anything goes live.",
    emptyApprovals: "You're all caught up! New posts and AI replies will appear here for your final check.",
    recentAuditTitle: "Recent Activity",
    showingLatest: (n) => `Showing latest ${n}`,
    emptyAudit: "No recent activity yet.",

    settingsHeading: "Settings",
    settingsSubtitle:
      "Manage your connected accounts, customize your voice & style, and set up the Browser Helper.",
    activePersona: (name) => `Active Voice: ${name}`,
    labelPersonaName: "Style Name",
    labelBio: "Creator Bio",
    labelTone: "Tone & Speaking Style",
    labelFaq: "Common Fan Questions & Answers (used when drafting replies)",
    labelBannedWords: "Words to Avoid (comma-separated)",
    btnSavePersona: "Save Voice & Style",
    mcpCardTitle: "External AI Tool Integration (Pro)",
    mcpCardDesc:
      "Add this configuration snippet to connect external AI developer tools to your drafts and comments:",
    extCardTitle: "Chrome / Edge Browser Helper",
    extCardDescPrefix: "Open ",
    extCardDescMid: ", turn on Developer Mode, click Load unpacked, and choose ",
    extCardDescSuffix:
      ". Keep your Xiaohongshu, Zhihu, or Bilibili tab signed in and the helper will connect automatically.",

    noticeVerified: (name) => `Checked connection for ${name}.`,
    noticeSynced: (name) => `Synced latest comments from ${name}.`,
    noticeTriagedAll: (processed, approvals, blocked) =>
      `Reviewed ${processed} comments: ${approvals} AI replies ready for review, ${blocked} spam blocked.`,
    noticeGeneratedDrafts: (drafts, _model, approvals) =>
      `Created ${drafts} platform drafts and sent ${approvals} to Ready to Post.`,
    noticeIngestedOne: (name) => `Added a sample ${name} comment and drafted an AI reply.`,
    noticeExecuted: (action, name) => `Completed ${action} on ${name}.`,
    noticeRejected: () => "Skipped — nothing was sent.",
    noticeSavedPersona: "Saved your voice & style settings.",

    platforms: {
      x: {
        name: "X (Twitter)",
        shortName: "X",
        ruleHint: "Up to 280 chars · Links auto-placed in the first reply for better reach",
        description: "Direct account link that keeps links in the first reply automatically.",
      },
      bluesky: {
        name: "Bluesky",
        shortName: "Bluesky",
        ruleHint: "Up to 300 chars · Great for quick updates and community notes",
        description: "Direct account link using your Bluesky app password.",
      },
      xiaohongshu: {
        name: "Xiaohongshu",
        shortName: "RedNote",
        ruleHint: "Title up to 20 chars · Body up to 1,000 chars · Great for photo notes",
        description: "Connects via Browser Helper while your browser tab stays signed in.",
      },
      zhihu: {
        name: "Zhihu",
        shortName: "Zhihu",
        ruleHint: "Long-form posts & thoughts · Ideal for behind-the-scenes breakdowns",
        description: "Connects via Browser Helper while your browser tab stays signed in.",
      },
      bilibili: {
        name: "Bilibili",
        shortName: "Bilibili",
        ruleHint: "Dynamic feed updates · Great for new video teasers and fan chats",
        description: "Connects via Browser Helper while your browser tab stays signed in.",
      },
      wechat_mp: {
        name: "WeChat MP",
        shortName: "WeChat",
        ruleHint: "Saved straight to your Draft Box so you can review before sending",
        description: "Direct account link that saves formatted posts into your Draft Box.",
      },
    },
  },
};

export function translateStatus(t: Messages, value?: string | null): string {
  if (!value) return t.unconfigured;
  return t.statusMap[value] ?? value;
}
