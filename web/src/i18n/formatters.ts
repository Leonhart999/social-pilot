import { MANUAL_REVIEW_WARNING } from "../../../src/shared/platform-rules";
import { MESSAGES } from "./messages";
import type { PlatformId } from "../api";
import type { Locale, Messages } from "./types";

export function translateStatus(t: Messages, value?: string | null): string {
  if (!value) return t.unconfigured;
  return t.statusMap[value] ?? value;
}

export function formatPlatformName(lang: "zh" | "en", platform: string): string {
  if (!platform) return "";
  const key = platform.trim().toLowerCase();
  if (key === "x") return "X";
  const labels = MESSAGES[lang].platforms;
  return Object.hasOwn(labels, key) ? labels[key as PlatformId].name : platform;
}

const APPROVAL_TIER_LABELS: Record<Locale, Record<string, string>> = {
  zh: {
    L0_AUTO: "自动执行",
    L1_APPROVAL: "需人工确认",
    L2_BLOCKED: "已拦截",
  },
  en: {
    L0_AUTO: "Auto",
    L1_APPROVAL: "Approval Required",
    L2_BLOCKED: "Blocked",
  },
};

export function formatApprovalTier(lang: "zh" | "en", tier?: string | null): string {
  if (!tier) return "";
  return APPROVAL_TIER_LABELS[lang][tier] ?? tier;
}

const COMMENT_CATEGORY_LABELS: Record<Locale, Record<string, string>> = {
  zh: {
    praise: "夸奖",
    question: "提问",
    bug_report: "问题反馈",
    feature_request: "功能建议",
    troll: "恶意评论",
    spam: "垃圾广告",
    injection_suspect: "疑似注入",
    other: "其他",
    general: "日常闲聊",
  },
  en: {
    praise: "Praise",
    question: "Question",
    bug_report: "Bug Report",
    feature_request: "Feature Request",
    troll: "Troll",
    spam: "Spam",
    injection_suspect: "Prompt Injection",
    other: "Other",
    general: "General",
  },
};

export function formatCommentCategory(lang: "zh" | "en", category?: string | null): string {
  if (!category) return "";
  const key = category.trim().toLowerCase();
  return COMMENT_CATEGORY_LABELS[lang][key] ?? category;
}

export function formatApprovalSummary(
  lang: "zh" | "en",
  item: { actionType: string; platform: string; summary: string },
): string {
  const summary = item.summary ?? "";
  const publishMatch = /^Publish\s+(\w+)\s+post:\s*([\s\S]+)$/.exec(summary);
  if (publishMatch) {
    const platformName = formatPlatformName(lang, publishMatch[1] || item.platform);
    const rest = publishMatch[2];
    return lang === "zh"
      ? `发布${platformName}内容：${rest}`
      : `Publish ${platformName} post: ${rest}`;
  }

  const replyMatch = /^Reply\s+to\s+(.+?)\s+on\s+(\w+):\s*([\s\S]+)$/.exec(summary);
  if (replyMatch) {
    const author = replyMatch[1];
    const platformName = formatPlatformName(lang, replyMatch[2] || item.platform);
    const rest = replyMatch[3];
    return lang === "zh"
      ? `回复 ${platformName} 用户 ${author}：${rest}`
      : `Reply to ${author} on ${platformName}: ${rest}`;
  }

  return summary;
}

export function formatErrorMessage(
  lang: "zh" | "en",
  raw?: string | null,
  isDesktop?: boolean,
): string {
  if (!raw) return "";

  const noBridgeMatch = /No browser bridge extension connected for (\w+)/i.exec(raw);
  if (noBridgeMatch) {
    const platformName = formatPlatformName(lang, noBridgeMatch[1]);
    if (isDesktop) {
      return lang === "zh"
        ? `请先在「${platformName}」的「内置网页」标签页打开并登录账号后再执行。`
        : `Open and sign in to ${platformName} in the Built-in Web tab first.`;
    }
    return lang === "zh"
      ? `未检测到 ${platformName} 浏览器扩展连接，请加载扩展并打开已登录标签页。`
      : raw;
  }

  if (
    /EMBEDDED_PAGE_NOT_OPEN/i.test(raw) ||
    /Platform page is not open yet/i.test(raw)
  ) {
    return lang === "zh"
      ? "请先打开该平台的「内置网页」页面后再操作。"
      : "Open the Built-in Web tab for this platform first.";
  }

  if (/EMBEDDED_NOT_SIGNED_IN/i.test(raw)) {
    return lang === "zh"
      ? "内置网页尚未登录，请先完成登录。"
      : "Not signed in in the built-in browser.";
  }

  const noTabMatch = /No logged-in (\w+) tab detected/i.exec(raw);
  if (noTabMatch) {
    const platformName = formatPlatformName(lang, noTabMatch[1]);
    if (isDesktop) {
      return lang === "zh"
        ? `请先在「${platformName}」的「内置网页」标签页中登录账号。`
        : `Please sign in to ${platformName} in the Built-in Web tab first.`;
    }
    return lang === "zh"
      ? `未检测到已登录的 ${platformName} 标签页，请先在浏览器中打开并登录。`
      : `No logged-in ${platformName} tab detected. Please open and sign in in your browser.`;
  }

  const reqFailedMatch = /Request failed \((\d+)\)/i.exec(raw);
  if (reqFailedMatch) {
    return lang === "zh"
      ? `请求失败（状态码 ${reqFailedMatch[1]}）`
      : `Request failed (${reqFailedMatch[1]})`;
  }

  if (lang === "zh") {
    const lengthMatch = /^(Title|Body) length \((\d+)\) exceeds .+ limit of (\d+) characters/i.exec(raw);
    if (lengthMatch) {
      return `${lengthMatch[1].toLowerCase() === "title" ? "标题" : "正文"}超过字数限制（${lengthMatch[2]} / ${lengthMatch[3]}）。`;
    }
    if (/demo account|simulated account/i.test(raw)) {
      return "模拟账号仅用于本地演练，不可填入真实浏览器，请先切换为真实账号。";
    }
    if (/Draft account changed|Comment account does not match|different account|account that owns this draft/i.test(raw)) {
      return "草稿或评论所属账号与当前账号不一致，请先切换账号或核对后再试。";
    }
    if (/Open the platform's HTTPS publishing page and sign in/i.test(raw)) {
      return "请先在内置网页打开该平台的发布页并完成登录，再重试填入。";
    }
    if (/Open the original comment on the platform and sign in/i.test(raw)) {
      return "请先在平台页面登录并打开原评论，再复制回复。";
    }
    if (/Complete verification/i.test(raw)) {
      return "请先在平台页面完成安全验证后再试。";
    }
    if (/Sign in and complete verification|Cannot verify this page|Check login or verification|Check your login|Sign in on the platform|Sign in and open the platform page/i.test(raw)) {
      return "请先在平台页面完成登录与安全验证后再试。";
    }
    if (/already has content|is not empty or did not accept/i.test(raw)) {
      return "发布页编辑器已有内容或未完整接收草稿，请先清空或打开空白草稿后再试。";
    }
    if (/did not retain the full post/i.test(raw)) {
      return "编辑器未完整保留正文内容，请在网页中手动核对。";
    }
    if (/editor changed/i.test(raw)) {
      return "填入过程中编辑器状态发生变化，请在网页中手动核对并重试。";
    }
    if (/select a video.*caption editor opens/i.test(raw)) {
      return "请先在平台发布页选择视频，待标题和正文输入框出现后再重试填入。";
    }
    if (/Video selected\. Fill the post body/i.test(raw)) {
      return "已选择视频，请待编辑区出现后再填入正文。";
    }
    if (/Check the selected video or upload/i.test(raw)) {
      return "请检查已选视频或在网页中手动上传后再试。";
    }
    if (/Add the remaining attachments manually/i.test(raw)) {
      return "其余附件请在平台网页中手动添加。";
    }
    if (/No existing local files provided/i.test(raw)) {
      return "未找到可用的本地附件文件。";
    }
    if (/empty post editor|new post editor|empty composer/i.test(raw)) {
      return "请先打开发布页并点击空白正文输入框，再重试填入。";
    }
    if (/empty reply|matching reply editor/i.test(raw)) {
      return "请先打开原评论并点击空白回复输入框，再重试。";
    }
    if (/nonempty post body is required/i.test(raw)) {
      return "请先填写正文内容；附件可在平台网页中手动上传。";
    }
    if (/Check the post editor before retrying/i.test(raw)) {
      return "请检查发布页编辑器状态后再重试。";
    }
    if (/Failed to fill draft in embedded browser/i.test(raw)) {
      return "内置网页自动填入失败，请在发布页核对后手动操作。";
    }
  }

  return raw;
}

export function formatWarningText(lang: "zh" | "en", warning: string): string {
  if (lang !== "zh") return warning;

  if (warning === MANUAL_REVIEW_WARNING) {
    return "仅填入网页，请核对后手动发布。";
  }
  if (warning.includes("Check the site's external link policy")) return "正文含外链，发布前请确认平台是否允许。";
  if (/draft-only/i.test(warning)) {
    return "该平台仅支持推送到草稿箱，请在平台后台确认发布。";
  }
  const length = /^(Title|Body) length \((\d+)\) exceeds .+ limit of (\d+) characters/.exec(warning);
  if (length) return `${length[1] === "Title" ? "标题" : "正文"}超过字数限制（${length[2]} / ${length[3]}）。`;
  const titleExceeds = /Title exceeds (\d+)/i.exec(warning);
  if (titleExceeds) {
    return `标题超过 ${titleExceeds[1]} 字上限，建议精简。`;
  }
  const bodyExceeds = /Body exceeds (\d+)/i.exec(warning);
  if (bodyExceeds) {
    return `正文超过 ${bodyExceeds[1]} 字上限，建议精简。`;
  }
  if (/External link/i.test(warning)) {
    return "包含外链可能影响平台推荐权重，建议改放评论区。";
  }
  const restricted = /Matched restricted terms:\s*(.+)/i.exec(warning);
  if (restricted) {
    return `命中敏感词：${restricted[1]}`;
  }
  if (/Flagged as spam\/troll/i.test(warning)) {
    return "已识别为垃圾广告或恶意评论。";
  }
  if (/Blocked by prompt-injection/i.test(warning)) {
    return "已触发防提示词注入护栏并拦截。";
  }

  return warning;
}

export function formatDecisionNote(lang: "zh" | "en", note?: string | null): string {
  if (!note) return "";
  if (lang !== "zh") return note;

  const trimmed = note.trim();
  if (/^Draft deleted$/i.test(trimmed)) return "草稿已删除";
  if (/^Auto-executed under L0_AUTO policy$/i.test(trimmed)) return "已按自动策略执行";
  if (/^Auto-rejected:\s*edited draft triggered L2_BLOCKED guardrail$/i.test(trimmed)) {
    return "编辑后的草稿触发风控护栏，已自动取消";
  }
  if (/^Comment ignored$/i.test(trimmed)) return "已忽略该评论";
  if (/^Approved via Web Console$/i.test(trimmed)) return "已在工作台确认";
  if (/^Rejected via Web Console$/i.test(trimmed)) return "已在工作台取消";

  const approvedIn = /^Approved in (.+) module$/i.exec(trimmed);
  if (approvedIn) {
    return `已在 ${formatPlatformName(lang, approvedIn[1].trim())} 页面确认`;
  }
  const rejectedIn = /^Rejected in (.+) module$/i.exec(trimmed);
  if (rejectedIn) {
    return `已在 ${formatPlatformName(lang, rejectedIn[1].trim())} 页面取消`;
  }

  return note;
}

const AUDIT_ACTION_LABELS: Record<Locale, Record<string, string>> = {
  zh: {
    "account.embedded_auth": "内置网页登录验证",
    "account.verify": "账号校验",
    "account.upsert": "保存账号",
    "account.delete": "删除账号",
    "post.publish": "发布/推送内容",
    "comment.reply": "回复评论",
    "comment.handoff": "回复待手动发送",
    "inbox.sync": "同步评论",
    "inbox.triage": "评论分诊",
    "inbox.injection_blocked": "拦截注入威胁",
    "draft.create": "创建草稿",
    "draft.update": "更新草稿",
    "draft.delete": "删除草稿",
    "approval.approve": "批准审批",
    "approval.reject": "取消审批",
    "persona.upsert": "保存风格",
    "persona.delete": "删除风格",
  },
  en: {
    "account.embedded_auth": "Built-in Web Auth",
    "account.verify": "Account Verify",
    "account.upsert": "Save Account",
    "account.delete": "Delete Account",
    "post.publish": "Publish / Push Post",
    "comment.reply": "Reply to Comment",
    "comment.handoff": "Reply Awaiting Manual Send",
    "inbox.sync": "Sync Comments",
    "inbox.triage": "Triage Comments",
    "inbox.injection_blocked": "Injection Blocked",
    "draft.create": "Create Draft",
    "draft.update": "Update Draft",
    "draft.delete": "Delete Draft",
    "approval.approve": "Approve",
    "approval.reject": "Reject Approval",
    "persona.upsert": "Save Style",
    "persona.delete": "Delete Style",
  },
};

export function formatAuditAction(lang: "zh" | "en", action: string): string {
  if (!action) return "";
  return AUDIT_ACTION_LABELS[lang][action] ?? action;
}

const AUDIT_ACTOR_LABELS: Record<Locale, Record<string, string>> = {
  zh: {
    user: "用户",
    system: "系统",
    agent: "AI 助手",
  },
  en: {
    user: "User",
    system: "System",
    agent: "AI Agent",
  },
};

export function formatAuditActor(lang: "zh" | "en", actor: string): string {
  if (!actor) return "";
  const key = actor.trim().toLowerCase();
  return AUDIT_ACTOR_LABELS[lang][key] ?? actor;
}
