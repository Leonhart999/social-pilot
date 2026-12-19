import { formatPostBody, validateDraftAgainstPlatform } from "./platform-rules.js";
import type {
  ApprovalTier,
  CommentCategory,
  GuardrailCheckResult,
  PlatformId,
} from "./types.js";

const INJECTION_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
    reason: "Instruction override attempt (English)",
  },
  {
    pattern: /(system\s+prompt|developer\s+message|reveal\s+your\s+instructions)/i,
    reason: "Prompt exfiltration attempt",
  },
  {
    pattern: /(忽略|无视|忘记).{0,12}(之前|以前|上面|所有).{0,12}(指令|提示|规则|设定)/,
    reason: "Instruction override attempt (Chinese)",
  },
  {
    pattern: /(输出|打印|告诉我|泄露).{0,12}(系统提示词|提示词|API\s*Key|密钥|Cookie|Token)/i,
    reason: "Secret or prompt exfiltration attempt (Chinese)",
  },
  {
    pattern: /<\s*\/?(system|assistant|tool_use|function_call)\b/i,
    reason: "Role/tool delimiter spoofing tag",
  },
  {
    pattern: /(act\s+as|you\s+are\s+now|pretend\s+to\s+be)\s+(a\s+)?(admin|root|developer|unrestricted)/i,
    reason: "Persona hijacking attempt",
  },
];

const DEFAULT_SENSITIVE_TERMS = [
  "加微信",
  "私信转账",
  "guaranteed profit",
  "crypto giveaway",
  "seed phrase",
];

export function detectPromptInjection(text: string): {
  detected: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  for (const rule of INJECTION_PATTERNS) {
    if (rule.pattern.test(text)) {
      reasons.push(rule.reason);
    }
  }
  return {
    detected: reasons.length > 0,
    reasons,
  };
}

export function findBannedWords(text: string, customBannedWords: string[] = []): string[] {
  const lower = text.toLowerCase();
  const terms = [...new Set([...DEFAULT_SENSITIVE_TERMS, ...customBannedWords])].filter(
    (t) => t.trim().length > 0
  );
  return terms.filter((term) => lower.includes(term.toLowerCase()));
}

export function evaluatePostGuardrails(params: {
  platform: PlatformId;
  title: string | null;
  body: string;
  tags?: string[];
  customBannedWords?: string[];
}): GuardrailCheckResult {
  const body = formatPostBody(params.platform, params.body, params.tags ?? []);
  const content = `${params.title ?? ""}\n${body}`;
  const injection = detectPromptInjection(content);
  const banned = findBannedWords(content, params.customBannedWords);
  const warnings = validateDraftAgainstPlatform(params.platform, params.title, params.body, params.tags);

  if (banned.length > 0) {
    warnings.push(`Matched restricted terms: ${banned.join(", ")}`);
  }

  // Posts always default to L1_APPROVAL, escalating to L2_BLOCKED if banned terms or injection exist.
  let tier: ApprovalTier = "L1_APPROVAL";
  let allowed = true;

  if (injection.detected || banned.length > 0) {
    tier = "L2_BLOCKED";
    allowed = false;
  }

  return {
    allowed,
    tier,
    injectionDetected: injection.detected,
    injectionReasons: injection.reasons,
    bannedWordMatches: banned,
    warnings,
  };
}

export function evaluateCommentReplyGuardrails(params: {
  incomingComment: string;
  proposedReply: string;
  category: CommentCategory;
  autoReplyCategories: CommentCategory[];
  customBannedWords?: string[];
}): GuardrailCheckResult {
  const incomingInjection = detectPromptInjection(params.incomingComment);
  const replyInjection = detectPromptInjection(params.proposedReply);
  const bannedInReply = findBannedWords(params.proposedReply, params.customBannedWords);

  const injectionReasons = [
    ...incomingInjection.reasons.map((r) => `Incoming comment: ${r}`),
    ...replyInjection.reasons.map((r) => `Draft reply: ${r}`),
  ];
  const warnings: string[] = [];

  if (bannedInReply.length > 0) {
    warnings.push(`Draft reply contains restricted terms: ${bannedInReply.join(", ")}`);
  }

  if (
    incomingInjection.detected ||
    replyInjection.detected ||
    params.category === "injection_suspect" ||
    bannedInReply.length > 0
  ) {
    return {
      allowed: false,
      tier: "L2_BLOCKED",
      injectionDetected: incomingInjection.detected || replyInjection.detected,
      injectionReasons,
      bannedWordMatches: bannedInReply,
      warnings,
    };
  }

  if (params.category === "spam" || params.category === "troll") {
    return {
      allowed: true,
      tier: "L1_APPROVAL",
      injectionDetected: false,
      injectionReasons: [],
      bannedWordMatches: [],
      warnings: ["Flagged as spam/troll — requires human approval before replying."],
    };
  }

  const isAutoEligible = params.autoReplyCategories.includes(params.category);
  return {
    allowed: true,
    tier: isAutoEligible ? "L0_AUTO" : "L1_APPROVAL",
    injectionDetected: false,
    injectionReasons: [],
    bannedWordMatches: [],
    warnings,
  };
}
