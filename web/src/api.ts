export type PlatformId =
  | "x"
  | "bluesky"
  | "xiaohongshu"
  | "zhihu"
  | "bilibili"
  | "wechat_mp";

export interface DashboardSummary {
  accountsTotal: number;
  accountsConnected: number;
  draftsTotal: number;
  draftsPublished: number;
  pendingApprovals: number;
  inboxUnreadOrTriaged: number;
  blockedThreats: number;
  bridgeConnectedClients: number;
  bridgePlatforms: PlatformId[];
  llmMode: string;
  primaryModel: string;
  triageModel: string;
}

export interface SocialAccount {
  id: string;
  platform: PlatformId;
  handle: string;
  displayName: string;
  channel: "official_api" | "browser_bridge";
  status: "connected" | "disconnected" | "expired" | "error";
  configJson: Record<string, unknown>;
  lastVerifiedAt: string | null;
  lastError: string | null;
}

export interface PersonaProfile {
  id: string;
  name: string;
  bio: string;
  toneGuidelines: string;
  styleExamples: string[];
  projectFaq: string;
  bannedWords: string[];
  autoReplyCategories: string[];
  isDefault: boolean;
}

export interface PostDraft {
  id: string;
  platform: PlatformId;
  title: string | null;
  body: string;
  tags: string[];
  followUpComment: string | null;
  status: string;
  approvalTier: string;
  warnings: string[];
  externalUrl: string | null;
  createdAt: string;
}

export interface InboxComment {
  id: string;
  accountId: string;
  platform: PlatformId;
  externalPostTitle: string | null;
  authorHandle: string;
  authorName: string;
  body: string;
  category: string | null;
  sentiment: string | null;
  injectionRisk: boolean;
  injectionReason: string | null;
  suggestedReply: string | null;
  approvalTier: string;
  status: string;
  repliedText: string | null;
  receivedAt: string;
}

export interface ApprovalItem {
  id: string;
  actionType: "publish_post" | "reply_comment";
  targetId: string;
  platform: PlatformId;
  tier: string;
  status: string;
  summary: string;
  payloadJson: Record<string, unknown>;
  warnings: string[];
  decisionNote: string | null;
  createdAt: string;
  executedAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  platform: PlatformId | null;
  targetId: string | null;
  status: string;
  detailJson: Record<string, unknown>;
  createdAt: string;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getDashboard: () => req<DashboardSummary>("/api/dashboard"),
  getAccounts: () => req<SocialAccount[]>("/api/accounts"),
  verifyAccount: (id: string) => req(`/api/accounts/${id}/verify`, { method: "POST" }),
  syncComments: (id: string) => req(`/api/accounts/${id}/sync-comments`, { method: "POST" }),
  getPersonas: () => req<PersonaProfile[]>("/api/personas"),
  updatePersona: (id: string, patch: Partial<PersonaProfile>) =>
    req<PersonaProfile>(`/api/personas/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  getDrafts: () => req<PostDraft[]>("/api/drafts"),
  generatePromo: (payload: {
    title: string;
    summary: string;
    url?: string;
    highlights?: string[];
    targetPlatforms: PlatformId[];
  }) => req<{ drafts: PostDraft[]; approvals: ApprovalItem[]; model: string }>("/api/promo/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  }),
  getInbox: () => req<InboxComment[]>("/api/inbox"),
  ingestComment: (payload: Record<string, unknown>) =>
    req<InboxComment>("/api/inbox/ingest", { method: "POST", body: JSON.stringify(payload) }),
  triageAll: (autoExecuteL0 = false) =>
    req<{ processed: number; blocked: number; approvalsCreated: number }>("/api/inbox/triage-all", {
      method: "POST",
      body: JSON.stringify({ autoExecuteL0 }),
    }),
  triageOne: (id: string) => req(`/api/inbox/${id}/triage`, { method: "POST", body: "{}" }),
  getApprovals: () => req<ApprovalItem[]>("/api/approvals"),
  approveAction: (id: string, decisionNote?: string, overrideReplyText?: string) =>
    req(`/api/approvals/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ decisionNote, overrideReplyText }),
    }),
  rejectAction: (id: string, decisionNote?: string) =>
    req(`/api/approvals/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ decisionNote }),
    }),
  getAudit: () => req<AuditLogEntry[]>("/api/audit?limit=80"),
};
