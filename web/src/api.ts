import type { PlatformId } from "../../src/shared/types";
export type { PlatformId };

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
  accountId?: string | null;
  platform: PlatformId;
  title: string | null;
  body: string;
  tags: string[];
  mediaPaths?: string[];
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
  accountId: string | null;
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

export interface BridgeTabInfo {
  tabId: number;
  platform: PlatformId;
  url: string;
  title?: string;
}

export interface BridgeClientStatus {
  clientId: string;
  connectedAt: string;
  lastPingAt?: string | null;
  tabs: BridgeTabInfo[];
}

export interface BridgeStatus {
  connectedClients: number;
  platforms: PlatformId[];
  clients: BridgeClientStatus[];
}

export interface VerifyAllResultItem {
  accountId: string;
  platform: PlatformId;
  ok: boolean;
  status: string;
  message: string;
}

export interface BatchDecisionResult {
  succeeded: string[];
  failed: Array<{ id: string; error: string }>;
}

export interface WorkspaceExport {
  exportedAt: string;
  version: string;
  accounts: SocialAccount[];
  personas: PersonaProfile[];
  drafts: PostDraft[];
  auditCount: number;
  summary: DashboardSummary;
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
  getBridgeStatus: () => req<BridgeStatus>("/api/bridge/status"),
  exportWorkspace: () => req<WorkspaceExport>("/api/export"),

  getAccounts: () => req<SocialAccount[]>("/api/accounts"),
  upsertAccount: (payload: {
    id?: string;
    platform: PlatformId;
    handle: string;
    displayName: string;
    channel: "official_api" | "browser_bridge";
    configJson?: Record<string, unknown>;
  }) => req<SocialAccount>("/api/accounts", { method: "POST", body: JSON.stringify(payload) }),
  deleteAccount: (id: string) =>
    req<{ deleted: boolean; id: string }>(`/api/accounts/${id}`, { method: "DELETE" }),
  verifyAccount: (id: string) => req<{ ok: boolean; error?: string; message?: string }>(`/api/accounts/${id}/verify`, { method: "POST" }),
  reportEmbeddedAuth: (id: string, payload: { loggedIn: boolean; handle?: string | null }) =>
    req<SocialAccount>(`/api/accounts/${id}/embedded-auth`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  verifyAllAccounts: () =>
    req<VerifyAllResultItem[]>("/api/accounts/verify-all", { method: "POST", body: "{}" }),
  syncComments: (id: string) => req(`/api/accounts/${id}/sync-comments`, { method: "POST" }),

  getPersonas: () => req<PersonaProfile[]>("/api/personas"),
  createPersona: (payload: Omit<PersonaProfile, "id">) =>
    req<PersonaProfile>("/api/personas", { method: "POST", body: JSON.stringify(payload) }),
  updatePersona: (id: string, patch: Partial<PersonaProfile>) =>
    req<PersonaProfile>(`/api/personas/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deletePersona: (id: string) =>
    req<{ deleted: boolean; id: string }>(`/api/personas/${id}`, { method: "DELETE" }),

  getDrafts: () => req<PostDraft[]>("/api/drafts"),
  createDraft: (payload: {
    platform: PlatformId;
    accountId?: string;
    title?: string | null;
    body: string;
    tags?: string[];
    mediaPaths?: string[];
    followUpComment?: string | null;
  }) =>
    req<{ draft: PostDraft; approval?: ApprovalItem | null }>("/api/drafts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateDraft: (
    id: string,
    patch: {
      accountId?: string;
      title?: string | null;
      body?: string;
      tags?: string[];
      mediaPaths?: string[];
      followUpComment?: string | null;
    },
  ) => req<PostDraft>(`/api/drafts/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteDraft: (id: string) =>
    req<{ deleted: boolean; id: string }>(`/api/drafts/${id}`, { method: "DELETE" }),
  resubmitDraft: (id: string) =>
    req<{ draft: PostDraft; approval?: ApprovalItem | null }>(`/api/drafts/${id}/resubmit`, {
      method: "POST",
      body: "{}",
    }),
  generatePromo: (payload: {
    title: string;
    summary: string;
    url?: string;
    highlights?: string[];
    rawContent?: string;
    mediaPaths?: string[];
    personaId?: string;
    targetPlatforms: PlatformId[];
    accountByPlatform?: Partial<Record<PlatformId, string>>;
  }) =>
    req<{ drafts: PostDraft[]; approvals: ApprovalItem[]; model: string }>("/api/promo/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getInbox: () => req<InboxComment[]>("/api/inbox"),
  ingestComment: (payload: Record<string, unknown>) =>
    req<InboxComment | { skipped: true; reason: string }>("/api/inbox/ingest", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateInboxComment: (id: string, patch: { status?: string; manualReply?: string }) =>
    req<InboxComment>(`/api/inbox/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  triageAll: (autoExecuteL0 = false) =>
    req<{ processed: number; blocked: number; approvalsCreated: number }>("/api/inbox/triage-all", {
      method: "POST",
      body: JSON.stringify({ autoExecuteL0 }),
    }),
  triageOne: (id: string) => req(`/api/inbox/${id}/triage`, { method: "POST", body: "{}" }),

  getApprovals: () => req<ApprovalItem[]>("/api/approvals"),
  approveAction: (id: string, decisionNote?: string, overrideReplyText?: string) =>
    req<{ approval: ApprovalItem }>(`/api/approvals/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ decisionNote, overrideReplyText }),
    }),
  rejectAction: (id: string, decisionNote?: string) =>
    req(`/api/approvals/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ decisionNote }),
    }),
  batchDecideApprovals: (ids: string[], decision: "approve" | "reject", decisionNote?: string) =>
    req<BatchDecisionResult>("/api/approvals/batch", {
      method: "POST",
      body: JSON.stringify({ ids, decision, decisionNote }),
    }),
  retryApproval: (id: string) =>
    req<{ approval: ApprovalItem }>(`/api/approvals/${id}/retry`, { method: "POST", body: "{}" }),

  getAudit: () => req<AuditLogEntry[]>("/api/audit?limit=120"),
};
