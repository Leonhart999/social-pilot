import { InboxAgent } from "../agent/inbox-agent.js";
import { LlmClient, type LlmClientOptions } from "../agent/llm-client.js";
import { PromoEngine } from "../agent/promo-engine.js";
import { openDatabase } from "../db/database.js";
import { SocialPilotStore } from "../db/repositories.js";
import { seedDemoData } from "../db/seed.js";
import { BridgeWsHub } from "../providers/bridge-hub.js";
import { createDefaultProviderRegistry, type ProviderRegistry } from "../providers/registry.js";
import type { ApprovalItem, CommentStatus, EmbeddedBrowserAdapter, InboxComment, PersonaProfile, PlatformId, PostDraft, PromoSourceInput, SocialAccount } from "../shared/types.js";
import * as accounts from "./accounts.js";
import * as personas from "./personas.js";
import * as drafts from "./drafts.js";
import * as inbox from "./inbox.js";
import * as approvals from "./approvals.js";
import * as workspace from "./workspace.js";

export interface SocialPilotServiceOptions {
  dbPath?: string;
  seedIfEmpty?: boolean;
  llmOptions?: LlmClientOptions;
  bridgeHub?: BridgeWsHub;
  embeddedAdapter?: EmbeddedBrowserAdapter;
}

export class SocialPilotService {
  readonly store: SocialPilotStore;
  readonly bridgeHub: BridgeWsHub;
  readonly providers: ProviderRegistry;
  readonly llm: LlmClient;
  readonly promoEngine: PromoEngine;
  readonly inboxAgent: InboxAgent;
  readonly embeddedAdapter?: EmbeddedBrowserAdapter;

  constructor(options: SocialPilotServiceOptions = {}) {
    const db = openDatabase(options.dbPath);
    this.store = new SocialPilotStore(db);
    if (options.seedIfEmpty === true && this.store.accounts.list().length === 0) {
      seedDemoData(this.store);
    }
    this.bridgeHub = options.bridgeHub ?? new BridgeWsHub();
    this.providers = createDefaultProviderRegistry(this.bridgeHub);
    this.llm = new LlmClient(options.llmOptions);
    this.promoEngine = new PromoEngine(this.llm);
    this.inboxAgent = new InboxAgent(this.llm);
    this.embeddedAdapter = options.embeddedAdapter;
    if (options.seedIfEmpty !== true) {
      this.purgeDemoRecords();
    }
    this.purgeSelfAuthoredComments();
  }

  resolveAccountKey(account: SocialAccount) {
    return accounts.resolveAccountKey(this, account);
  }

  shouldUseEmbeddedAdapter(account: SocialAccount) {
    return accounts.shouldUseEmbeddedAdapter(this, account);
  }

  purgeDemoRecords() {
    return workspace.purgeDemoRecords(this);
  }

  getDashboardSummary() {
    return workspace.getDashboardSummary(this);
  }

  exportWorkspace() {
    return workspace.exportWorkspace(this);
  }

  listAccounts() {
    return accounts.listAccounts(this);
  }

  upsertAccount(input: accounts.UpsertAccountInput) {
    return accounts.upsertAccount(this, input);
  }

  reportEmbeddedAuth(accountId: string, input: { loggedIn: boolean; handle?: string | null }) {
    return accounts.reportEmbeddedAuth(this, accountId, input);
  }

  verifyAccount(accountId: string) {
    return accounts.verifyAccount(this, accountId);
  }

  deleteAccount(id: string) {
    return accounts.deleteAccount(this, id);
  }

  verifyAllAccounts() {
    return accounts.verifyAllAccounts(this);
  }

  listPersonas() {
    return personas.listPersonas(this);
  }

  getDefaultPersona(personaId?: string) {
    return personas.getDefaultPersona(this, personaId);
  }

  createPersona(input: personas.CreatePersonaInput) {
    return personas.createPersona(this, input);
  }

  updatePersona(id: string, patch: Partial<Omit<PersonaProfile, "id" | "createdAt">>) {
    return personas.updatePersona(this, id, patch);
  }

  deletePersona(id: string) {
    return personas.deletePersona(this, id);
  }

  generatePromoDrafts(input: PromoSourceInput) {
    return drafts.generatePromoDrafts(this, input);
  }

  listDrafts(platform?: PlatformId) {
    return drafts.listDrafts(this, platform);
  }

  createDraft(input: drafts.CreateDraftInput) {
    return drafts.createDraft(this, input);
  }

  updateDraft(
    id: string,
    patch: Partial<Pick<PostDraft, "title" | "body" | "tags" | "mediaPaths" | "followUpComment" | "accountId">>
  ) {
    return drafts.updateDraft(this, id, patch);
  }

  deleteDraft(id: string) {
    return drafts.deleteDraft(this, id);
  }

  resubmitDraft(id: string) {
    return drafts.resubmitDraft(this, id);
  }

  isSelfAuthoredComment(platform: PlatformId, authorHandle: string, authorName: string, accountId?: string) {
    return inbox.isSelfAuthoredComment(this, platform, authorHandle, authorName, accountId);
  }

  purgeSelfAuthoredComments() {
    return inbox.purgeSelfAuthoredComments(this);
  }

  listInboxComments(filter?: { platform?: PlatformId; status?: InboxComment["status"] }) {
    return inbox.listInboxComments(this, filter);
  }

  ingestComment(input: inbox.IngestCommentInput) {
    return inbox.ingestComment(this, input);
  }

  syncCommentsForAccount(accountId: string) {
    return inbox.syncCommentsForAccount(this, accountId);
  }

  triageComment(commentId: string, options: { personaId?: string; autoExecuteL0?: boolean } = {}) {
    return inbox.triageComment(this, commentId, options);
  }

  triageAllPending(options: { autoExecuteL0?: boolean } = {}) {
    return inbox.triageAllPending(this, options);
  }

  updateInboxComment(id: string, patch: { status?: CommentStatus; manualReply?: string }) {
    return inbox.updateInboxComment(this, id, patch);
  }

  listApprovals(status?: ApprovalItem["status"]) {
    return approvals.listApprovals(this, status);
  }

  approveAction(approvalId: string, decisionNote?: string, overrideReplyText?: string) {
    return approvals.approveAction(this, approvalId, decisionNote, overrideReplyText);
  }

  batchDecideApprovals(ids: string[], decision: "approve" | "reject", decisionNote?: string) {
    return approvals.batchDecideApprovals(this, ids, decision, decisionNote);
  }

  retryApproval(id: string) {
    return approvals.retryApproval(this, id);
  }

  rejectAction(approvalId: string, decisionNote?: string) {
    return approvals.rejectAction(this, approvalId, decisionNote);
  }

  listAuditLogs(limit = 100) {
    return workspace.listAuditLogs(this, limit);
  }

  async close(): Promise<void> {
    await this.bridgeHub.close();
    this.store.db.close();
  }
}
