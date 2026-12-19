import type { PlatformId } from "../api";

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
