import crypto from "node:crypto";
import { InboxAgent } from "../agent/inbox-agent.js";
import { LlmClient, type LlmClientOptions } from "../agent/llm-client.js";
import { PromoEngine } from "../agent/promo-engine.js";
import { openDatabase } from "../db/database.js";
import { SocialPilotStore } from "../db/repositories.js";
import { seedDemoData } from "../db/seed.js";
import { BridgeWsHub } from "../providers/bridge-hub.js";
import { createDefaultProviderRegistry, type ProviderRegistry } from "../providers/registry.js";
import { evaluatePostGuardrails } from "../shared/guardrails.js";
import { getPlatformRule } from "../shared/platform-rules.js";
import type {
  ApprovalItem,
  AuditLogEntry,
  AuthChannel,
  InboxComment,
  PersonaProfile,
  PlatformId,
  PostDraft,
  PromoSourceInput,
  SocialAccount,
} from "../shared/types.js";

export interface SocialPilotServiceOptions {
  dbPath?: string;
  seedIfEmpty?: boolean;
  llmOptions?: LlmClientOptions;
  bridgeHub?: BridgeWsHub;
}

export class SocialPilotService {
  readonly store: SocialPilotStore;
  readonly bridgeHub: BridgeWsHub;
  readonly providers: ProviderRegistry;
  readonly llm: LlmClient;
  readonly promoEngine: PromoEngine;
  readonly inboxAgent: InboxAgent;

  constructor(options: SocialPilotServiceOptions = {}) {
    const db = openDatabase(options.dbPath);
    this.store = new SocialPilotStore(db);
    if (options.seedIfEmpty !== false && this.store.accounts.list().length === 0) {
      seedDemoData(this.store);
    }
    this.bridgeHub = options.bridgeHub ?? new BridgeWsHub();
    this.providers = createDefaultProviderRegistry(this.bridgeHub);
    this.llm = new LlmClient(options.llmOptions);
    this.promoEngine = new PromoEngine(this.llm);
    this.inboxAgent = new InboxAgent(this.llm);
  }

  private logAudit(entry: Omit<AuditLogEntry, "id" | "createdAt">): AuditLogEntry {
    return this.store.auditLogs.create({
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    });
  }

  getDashboardSummary() {
    const accounts = this.store.accounts.list();
    const drafts = this.store.drafts.list();
    const comments = this.store.inboxComments.list();
    const approvals = this.store.approvalQueue.list();
    const bridge = this.bridgeHub.getStatus();

    return {
      accountsTotal: accounts.length,
      accountsConnected: accounts.filter((a) => a.status === "connected").length,
      draftsTotal: drafts.length,
      draftsPublished: drafts.filter((d) => d.status === "published" || d.status === "draft_pushed").length,
      pendingApprovals: approvals.filter((a) => a.status === "pending").length,
      inboxUnreadOrTriaged: comments.filter((c) => c.status === "new" || c.status === "triaged" || c.status === "reply_pending_approval").length,
      blockedThreats: comments.filter((c) => c.injectionRisk || c.status === "blocked").length,
      bridgeConnectedClients: bridge.connectedClients,
      bridgePlatforms: bridge.availablePlatforms,
      llmMode: this.llm.mockMode ? "offline_heuristic" : "anthropic_api",
      primaryModel: this.llm.primaryModel,
      triageModel: this.llm.triageModel,
    };
  }

  // --- Accounts ---

  listAccounts(): SocialAccount[] {
    return this.store.accounts.list();
  }

  upsertAccount(input: {
    id?: string;
    platform: PlatformId;
    handle: string;
    displayName: string;
    channel?: AuthChannel;
    configJson?: Record<string, unknown>;
  }): SocialAccount {
    const now = new Date().toISOString();
    const existing = input.id ? this.store.accounts.get(input.id) : undefined;
    if (existing) {
      const updated: SocialAccount = {
        ...existing,
        handle: input.handle,
        displayName: input.displayName,
        channel: input.channel ?? existing.channel,
        configJson: input.configJson ?? existing.configJson,
        updatedAt: now,
      };
      this.store.accounts.update(updated);
      this.logAudit({
        actor: "user",
        action: "account.update",
        platform: updated.platform,
        targetId: updated.id,
        status: "ok",
        detailJson: { handle: updated.handle, channel: updated.channel },
      });
      return updated;
    }

    const rule = getPlatformRule(input.platform);
    const created: SocialAccount = {
      id: input.id ?? `acc-${input.platform}-${crypto.randomUUID().slice(0, 6)}`,
      platform: input.platform,
      handle: input.handle,
      displayName: input.displayName,
      channel: input.channel ?? rule.defaultChannel,
      status: "disconnected",
      configJson: input.configJson ?? { simulate: true },
      lastVerifiedAt: null,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.accounts.create(created);
    this.logAudit({
      actor: "user",
      action: "account.create",
      platform: created.platform,
      targetId: created.id,
      status: "ok",
      detailJson: { handle: created.handle, channel: created.channel },
    });
    return created;
  }

  async verifyAccount(accountId: string): Promise<{ account: SocialAccount; ok: boolean; error?: string }> {
    const account = this.store.accounts.get(accountId);
    if (!account) throw new Error(`Account not found: ${accountId}`);
    const provider = this.providers.get(account.platform);
    const res = await provider.checkAuth(account);
    const now = new Date().toISOString();
    const updated: SocialAccount = {
      ...account,
      status: res.status,
      handle: res.handle ?? account.handle,
      displayName: res.displayName ?? account.displayName,
      lastVerifiedAt: now,
      lastError: res.error ?? null,
      updatedAt: now,
    };
    this.store.accounts.update(updated);
    this.logAudit({
      actor: "system",
      action: "account.verify",
      platform: updated.platform,
      targetId: updated.id,
      status: res.ok ? "ok" : "error",
      detailJson: { status: res.status, error: res.error ?? null },
    });
    return { account: updated, ok: res.ok, error: res.error };
  }

  // --- Personas ---

  listPersonas(): PersonaProfile[] {
    return this.store.personas.list();
  }

  getDefaultPersona(personaId?: string): PersonaProfile {
    if (personaId) {
      const found = this.store.personas.get(personaId);
      if (found) return found;
    }
    const all = this.store.personas.list();
    const def = all.find((p) => p.isDefault) ?? all[0];
    if (!def) {
      const now = new Date().toISOString();
      return this.store.personas.create({
        id: "default-persona",
        name: "Creator",
        bio: "Independent developer sharing projects and lessons learned.",
        toneGuidelines: "Clear, technical, concise, and helpful.",
        styleExamples: [],
        projectFaq: "",
        bannedWords: [],
        autoReplyCategories: ["praise"],
        isDefault: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    return def;
  }

  updatePersona(id: string, patch: Partial<Omit<PersonaProfile, "id" | "createdAt">>): PersonaProfile {
    const existing = this.store.personas.get(id);
    if (!existing) throw new Error(`Persona not found: ${id}`);
    const updated: PersonaProfile = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.store.personas.update(updated);
    this.logAudit({
      actor: "user",
      action: "persona.update",
      platform: null,
      targetId: id,
      status: "ok",
      detailJson: { name: updated.name },
    });
    return updated;
  }

  // --- Work-to-Promo & Drafts ---

  async generatePromoDrafts(input: PromoSourceInput): Promise<{
    campaignId: string;
    drafts: PostDraft[];
    approvals: ApprovalItem[];
    model: string;
    usedFallback: boolean;
  }> {
    const persona = this.getDefaultPersona(input.personaId);
    const accounts = this.store.accounts.list();
    const accountByPlatform: Partial<Record<PlatformId, string>> = {};
    for (const acc of accounts) {
      if (!accountByPlatform[acc.platform]) {
        accountByPlatform[acc.platform] = acc.id;
      }
    }

    const generated = await this.promoEngine.generateCampaignDrafts(input, persona, accountByPlatform);
    const approvals: ApprovalItem[] = [];
    const now = new Date().toISOString();

    for (const draft of generated.drafts) {
      this.store.drafts.create(draft);
      if (draft.approvalTier === "L2_BLOCKED") {
        this.logAudit({
          actor: "agent",
          action: "promo.draft_blocked",
          platform: draft.platform,
          targetId: draft.id,
          status: "blocked",
          detailJson: { warnings: draft.warnings },
        });
        continue;
      }

      const approval = this.store.approvalQueue.create({
        id: `appr-${crypto.randomUUID().slice(0, 8)}`,
        actionType: "publish_post",
        targetId: draft.id,
        platform: draft.platform,
        accountId: draft.accountId,
        tier: draft.approvalTier,
        status: "pending",
        summary: `Publish ${draft.platform} post: ${(draft.title ?? draft.body).slice(0, 72)}`,
        payloadJson: { draftId: draft.id, campaignId: generated.campaignId },
        warnings: draft.warnings,
        decisionNote: null,
        createdAt: now,
        decidedAt: null,
        executedAt: null,
      });
      approvals.push(approval);
      this.logAudit({
        actor: "agent",
        action: "promo.draft_created",
        platform: draft.platform,
        targetId: draft.id,
        status: "ok",
        detailJson: { approvalId: approval.id, model: generated.model },
      });
    }

    return {
      campaignId: generated.campaignId,
      drafts: generated.drafts,
      approvals,
      model: generated.model,
      usedFallback: generated.usedFallback,
    };
  }

  listDrafts(platform?: PlatformId): PostDraft[] {
    const all = this.store.drafts.list();
    return platform ? all.filter((d) => d.platform === platform) : all;
  }

  updateDraft(
    id: string,
    patch: Partial<Pick<PostDraft, "title" | "body" | "tags" | "followUpComment" | "accountId">>
  ): PostDraft {
    const existing = this.store.drafts.get(id);
    if (!existing) throw new Error(`Draft not found: ${id}`);
    const persona = this.getDefaultPersona();
    const nextTitle = patch.title !== undefined ? patch.title : existing.title;
    const nextBody = patch.body !== undefined ? patch.body : existing.body;
    const guard = evaluatePostGuardrails({
      platform: existing.platform,
      title: nextTitle,
      body: nextBody,
      customBannedWords: persona.bannedWords,
    });
    const updated: PostDraft = {
      ...existing,
      ...patch,
      title: nextTitle,
      body: nextBody,
      approvalTier: guard.tier,
      warnings: [...guard.warnings, ...guard.injectionReasons],
      updatedAt: new Date().toISOString(),
    };
    this.store.drafts.update(updated);
    return updated;
  }

  // --- Inbox Comments & Triage ---

  listInboxComments(filter?: { platform?: PlatformId; status?: InboxComment["status"] }): InboxComment[] {
    return this.store.inboxComments.list().filter((c) => {
      if (filter?.platform && c.platform !== filter.platform) return false;
      if (filter?.status && c.status !== filter.status) return false;
      return true;
    });
  }

  ingestComment(input: {
    accountId: string;
    platform: PlatformId;
    externalCommentId: string;
    externalPostId: string;
    externalPostTitle?: string | null;
    authorHandle: string;
    authorName: string;
    body: string;
    receivedAt?: string;
  }): InboxComment {
    const existing = this.store.inboxComments
      .list()
      .find((c) => c.platform === input.platform && c.externalCommentId === input.externalCommentId);
    if (existing) return existing;

    const now = new Date().toISOString();
    return this.store.inboxComments.create({
      id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
      accountId: input.accountId,
      platform: input.platform,
      externalCommentId: input.externalCommentId,
      externalPostId: input.externalPostId,
      externalPostTitle: input.externalPostTitle ?? null,
      authorHandle: input.authorHandle,
      authorName: input.authorName,
      body: input.body,
      category: null,
      sentiment: null,
      injectionRisk: false,
      injectionReason: null,
      suggestedReply: null,
      approvalTier: "L1_APPROVAL",
      status: "new",
      repliedText: null,
      repliedAt: null,
      receivedAt: input.receivedAt ?? now,
      createdAt: now,
      updatedAt: now,
    });
  }

  async syncCommentsForAccount(accountId: string): Promise<{ synced: number; error?: string }> {
    const account = this.store.accounts.get(accountId);
    if (!account) throw new Error(`Account not found: ${accountId}`);
    const provider = this.providers.get(account.platform);
    const res = await provider.syncComments(account);
    if (!res.ok) {
      return { synced: 0, error: res.error };
    }
    let count = 0;
    for (const c of res.comments) {
      const before = this.store.inboxComments.list().length;
      this.ingestComment({
        accountId: account.id,
        platform: account.platform,
        externalCommentId: c.externalCommentId,
        externalPostId: c.externalPostId,
        externalPostTitle: c.externalPostTitle ?? null,
        authorHandle: c.authorHandle,
        authorName: c.authorName,
        body: c.body,
        receivedAt: c.receivedAt,
      });
      if (this.store.inboxComments.list().length > before) count++;
    }
    this.logAudit({
      actor: "system",
      action: "inbox.sync",
      platform: account.platform,
      targetId: account.id,
      status: "ok",
      detailJson: { synced: count },
    });
    return { synced: count };
  }

  async triageComment(
    commentId: string,
    options: { personaId?: string; autoExecuteL0?: boolean } = {}
  ): Promise<{ comment: InboxComment; approval: ApprovalItem | null }> {
    const comment = this.store.inboxComments.get(commentId);
    if (!comment) throw new Error(`Comment not found: ${commentId}`);

    const persona = this.getDefaultPersona(options.personaId);
    const result = await this.inboxAgent.triageAndDraftReply(comment, persona);
    const now = new Date().toISOString();

    let nextStatus: InboxComment["status"] = "triaged";
    if (result.approvalTier === "L2_BLOCKED") {
      nextStatus = "blocked";
    } else if (result.suggestedReply) {
      nextStatus = "reply_pending_approval";
    } else if (result.category === "spam" || result.category === "troll") {
      nextStatus = "ignored";
    }

    const updated: InboxComment = {
      ...comment,
      category: result.category,
      sentiment: result.sentiment,
      injectionRisk: result.injectionRisk,
      injectionReason: result.injectionReason,
      suggestedReply: result.suggestedReply,
      approvalTier: result.approvalTier,
      status: nextStatus,
      updatedAt: now,
    };
    this.store.inboxComments.update(updated);

    if (result.approvalTier === "L2_BLOCKED") {
      this.logAudit({
        actor: "agent",
        action: "inbox.injection_blocked",
        platform: comment.platform,
        targetId: comment.id,
        status: "blocked",
        detailJson: { reason: result.injectionReason, category: result.category },
      });
      return { comment: updated, approval: null };
    }

    if (!result.suggestedReply) {
      return { comment: updated, approval: null };
    }

    const approval = this.store.approvalQueue.create({
      id: `appr-${crypto.randomUUID().slice(0, 8)}`,
      actionType: "reply_comment",
      targetId: updated.id,
      platform: updated.platform,
      accountId: updated.accountId,
      tier: result.approvalTier,
      status: "pending",
      summary: `Reply to ${updated.authorName} on ${updated.platform}: ${result.suggestedReply.slice(0, 72)}`,
      payloadJson: { commentId: updated.id, replyText: result.suggestedReply },
      warnings: result.warnings,
      decisionNote: null,
      createdAt: now,
      decidedAt: null,
      executedAt: null,
    });

    if (result.approvalTier === "L0_AUTO" && options.autoExecuteL0) {
      const executed = await this.approveAction(approval.id, "Auto-executed under L0_AUTO policy");
      return {
        comment: this.store.inboxComments.get(updated.id) ?? updated,
        approval: executed.approval,
      };
    }

    return { comment: updated, approval };
  }

  async triageAllPending(options: { autoExecuteL0?: boolean } = {}): Promise<{
    processed: number;
    blocked: number;
    approvalsCreated: number;
  }> {
    const targets = this.store.inboxComments
      .list()
      .filter((c) => c.status === "new" || (c.status === "triaged" && !c.suggestedReply && !c.injectionRisk));
    let processed = 0;
    let blocked = 0;
    let approvalsCreated = 0;

    for (const c of targets) {
      const res = await this.triageComment(c.id, options);
      processed++;
      if (res.comment.status === "blocked") blocked++;
      if (res.approval) approvalsCreated++;
    }
    return { processed, blocked, approvalsCreated };
  }

  // --- Approvals & Execution ---

  listApprovals(status?: ApprovalItem["status"]): ApprovalItem[] {
    const all = this.store.approvalQueue.list();
    return status ? all.filter((a) => a.status === status) : all;
  }

  async approveAction(
    approvalId: string,
    decisionNote?: string,
    overrideReplyText?: string
  ): Promise<{ approval: ApprovalItem; ok: boolean; error?: string }> {
    const item = this.store.approvalQueue.get(approvalId);
    if (!item) throw new Error(`Approval item not found: ${approvalId}`);
    if (item.tier === "L2_BLOCKED") {
      throw new Error("Cannot approve an L2_BLOCKED item.");
    }
    if (item.status === "executed") {
      return { approval: item, ok: true };
    }

    const account =
      (item.accountId ? this.store.accounts.get(item.accountId) : undefined) ??
      this.store.accounts.list().find((a) => a.platform === item.platform);
    if (!account) {
      throw new Error(`No account configured for platform ${item.platform}`);
    }

    const rule = getPlatformRule(item.platform);
    const quota = item.actionType === "publish_post" ? rule.dailyPostQuota : rule.dailyReplyQuota;
    const withinQuota = this.store.rateLimits.incrementAndCheckDailyQuota(
      account.id,
      item.actionType,
      quota
    );
    if (!withinQuota) {
      const err = `Daily quota exceeded for ${rule.displayName} (${item.actionType}, limit ${quota}/day).`;
      this.logAudit({
        actor: "system",
        action: "approval.quota_exceeded",
        platform: item.platform,
        targetId: item.id,
        status: "blocked",
        detailJson: { quota, actionType: item.actionType },
      });
      return { approval: item, ok: false, error: err };
    }

    const provider = this.providers.get(item.platform);
    const now = new Date().toISOString();

    if (item.actionType === "publish_post") {
      const draft = this.store.drafts.get(item.targetId);
      if (!draft) throw new Error(`Target draft not found: ${item.targetId}`);
      const res = await provider.publishPost(account, draft);
      const updatedDraft: PostDraft = {
        ...draft,
        status: res.ok ? (res.mode === "draft_pushed" ? "draft_pushed" : "published") : "failed",
        externalPostId: res.externalPostId ?? draft.externalPostId,
        externalUrl: res.externalUrl ?? draft.externalUrl,
        publishedAt: res.ok ? now : draft.publishedAt,
        updatedAt: now,
      };
      this.store.drafts.update(updatedDraft);

      const updatedApproval: ApprovalItem = {
        ...item,
        status: res.ok ? "executed" : "failed",
        decisionNote: decisionNote ?? null,
        decidedAt: now,
        executedAt: res.ok ? now : null,
      };
      this.store.approvalQueue.update(updatedApproval);
      this.logAudit({
        actor: "user",
        action: "post.publish",
        platform: item.platform,
        targetId: draft.id,
        status: res.ok ? "ok" : "error",
        detailJson: { mode: res.mode, externalUrl: res.externalUrl ?? null, error: res.error ?? null },
      });
      return { approval: updatedApproval, ok: res.ok, error: res.error };
    }

    // reply_comment
    const comment = this.store.inboxComments.get(item.targetId);
    if (!comment) throw new Error(`Target comment not found: ${item.targetId}`);
    const replyText =
      overrideReplyText?.trim() ||
      (typeof item.payloadJson.replyText === "string" ? item.payloadJson.replyText : "") ||
      comment.suggestedReply ||
      "";
    if (!replyText) throw new Error("Reply text is empty.");

    const res = await provider.replyComment(account, comment, replyText);
    const updatedComment: InboxComment = {
      ...comment,
      status: res.ok ? "replied" : comment.status,
      repliedText: res.ok ? replyText : comment.repliedText,
      repliedAt: res.ok ? now : comment.repliedAt,
      updatedAt: now,
    };
    this.store.inboxComments.update(updatedComment);

    const updatedApproval: ApprovalItem = {
      ...item,
      status: res.ok ? "executed" : "failed",
      payloadJson: { ...item.payloadJson, replyText },
      decisionNote: decisionNote ?? null,
      decidedAt: now,
      executedAt: res.ok ? now : null,
    };
    this.store.approvalQueue.update(updatedApproval);
    this.logAudit({
      actor: "user",
      action: "comment.reply",
      platform: item.platform,
      targetId: comment.id,
      status: res.ok ? "ok" : "error",
      detailJson: { mode: res.mode, externalReplyId: res.externalReplyId ?? null, error: res.error ?? null },
    });
    return { approval: updatedApproval, ok: res.ok, error: res.error };
  }

  rejectAction(approvalId: string, decisionNote?: string): ApprovalItem {
    const item = this.store.approvalQueue.get(approvalId);
    if (!item) throw new Error(`Approval item not found: ${approvalId}`);
    const now = new Date().toISOString();

    if (item.actionType === "publish_post") {
      const draft = this.store.drafts.get(item.targetId);
      if (draft) {
        this.store.drafts.update({ ...draft, status: "rejected", updatedAt: now });
      }
    } else {
      const comment = this.store.inboxComments.get(item.targetId);
      if (comment) {
        this.store.inboxComments.update({ ...comment, status: "ignored", updatedAt: now });
      }
    }

    const updated: ApprovalItem = {
      ...item,
      status: "rejected",
      decisionNote: decisionNote ?? null,
      decidedAt: now,
    };
    this.store.approvalQueue.update(updated);
    this.logAudit({
      actor: "user",
      action: "approval.reject",
      platform: item.platform,
      targetId: item.targetId,
      status: "ok",
      detailJson: { approvalId: item.id, decisionNote: decisionNote ?? null },
    });
    return updated;
  }

  listAuditLogs(limit = 100): AuditLogEntry[] {
    const all = this.store.auditLogs.list();
    return all.slice(-limit).reverse();
  }

  async close(): Promise<void> {
    await this.bridgeHub.close();
    this.store.db.close();
  }
}
