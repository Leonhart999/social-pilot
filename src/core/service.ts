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
import { ALL_PLATFORMS, getPlatformRule } from "../shared/platform-rules.js";
import type {
  ApprovalItem,
  AuditLogEntry,
  AuthChannel,
  CommentCategory,
  CommentStatus,
  InboxComment,
  PersonaProfile,
  PlatformId,
  PostDraft,
  PromoSourceInput,
  SocialAccount,
} from "../shared/types.js";

const SECRET_KEY_PATTERN = /secret|token|password|cookie|private|bearer|key|auth/i;

function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY_PATTERN.test(k) && v !== null && v !== undefined && v !== "") {
        out[k] = "***";
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out;
  }
  return value;
}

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

  getDailyQuotas(): Array<{
    platform: PlatformId;
    publishUsed: number;
    publishLimit: number;
    replyUsed: number;
    replyLimit: number;
  }> {
    const today = new Date().toISOString().slice(0, 10);
    const accounts = this.store.accounts.list();
    return ALL_PLATFORMS.map((platform) => {
      const rule = getPlatformRule(platform);
      const platformAccounts = accounts.filter((a) => a.platform === platform);
      let publishUsed = 0;
      let replyUsed = 0;
      for (const acc of platformAccounts) {
        publishUsed += this.store.rateLimits.getDailyUsage(acc.id, "publish_post", today);
        replyUsed += this.store.rateLimits.getDailyUsage(acc.id, "reply_comment", today);
      }
      return {
        platform,
        publishUsed,
        publishLimit: rule.dailyPostQuota,
        replyUsed,
        replyLimit: rule.dailyReplyQuota,
      };
    });
  }

  exportWorkspace() {
    const accounts = this.store.accounts.list().map((acc) => ({
      ...acc,
      configJson: redactSecrets(acc.configJson) as Record<string, unknown>,
    }));
    return {
      exportedAt: new Date().toISOString(),
      version: "0.2.0",
      accounts,
      personas: this.store.personas.list(),
      drafts: this.store.drafts.list(),
      auditCount: this.store.auditLogs.list().length,
      summary: this.getDashboardSummary(),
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

  deleteAccount(id: string): { deleted: boolean; id: string } {
    const existing = this.store.accounts.get(id);
    if (!existing) throw new Error(`Account not found: ${id}`);
    this.store.accounts.delete(id);
    this.logAudit({
      actor: "user",
      action: "account.delete",
      platform: existing.platform,
      targetId: id,
      status: "ok",
      detailJson: { handle: existing.handle },
    });
    return { deleted: true, id };
  }

  async verifyAllAccounts(): Promise<
    Array<{ accountId: string; platform: PlatformId; ok: boolean; status: string; message: string }>
  > {
    const accounts = this.store.accounts.list();
    const settled = await Promise.allSettled(accounts.map((acc) => this.verifyAccount(acc.id)));
    return settled.map((result, idx) => {
      const acc = accounts[idx]!;
      if (result.status === "fulfilled") {
        const { account, ok, error } = result.value;
        return {
          accountId: account.id,
          platform: account.platform,
          ok,
          status: account.status,
          message: ok ? `Connected as ${account.handle}` : (error ?? `Status: ${account.status}`),
        };
      }
      const errMsg = result.reason instanceof Error ? result.reason.message : String(result.reason);
      return {
        accountId: acc.id,
        platform: acc.platform,
        ok: false,
        status: "error",
        message: errMsg,
      };
    });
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

  createPersona(input: {
    name: string;
    bio?: string;
    toneGuidelines?: string;
    styleExamples?: string[];
    projectFaq?: string;
    bannedWords?: string[];
    autoReplyCategories?: CommentCategory[];
    isDefault?: boolean;
  }): PersonaProfile {
    const now = new Date().toISOString();
    const existingAll = this.store.personas.list();
    const isDefault = input.isDefault ?? existingAll.length === 0;
    if (isDefault) {
      for (const p of existingAll) {
        if (p.isDefault) {
          this.store.personas.update({ ...p, isDefault: false, updatedAt: now });
        }
      }
    }
    const created: PersonaProfile = {
      id: `persona-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      bio: input.bio ?? "",
      toneGuidelines: input.toneGuidelines ?? "",
      styleExamples: input.styleExamples ?? [],
      projectFaq: input.projectFaq ?? "",
      bannedWords: input.bannedWords ?? [],
      autoReplyCategories: input.autoReplyCategories ?? ["praise"],
      isDefault,
      createdAt: now,
      updatedAt: now,
    };
    this.store.personas.create(created);
    this.logAudit({
      actor: "user",
      action: "persona.create",
      platform: null,
      targetId: created.id,
      status: "ok",
      detailJson: { name: created.name, isDefault: created.isDefault },
    });
    return created;
  }

  updatePersona(id: string, patch: Partial<Omit<PersonaProfile, "id" | "createdAt">>): PersonaProfile {
    const existing = this.store.personas.get(id);
    if (!existing) throw new Error(`Persona not found: ${id}`);
    const now = new Date().toISOString();
    if (patch.isDefault === true) {
      for (const p of this.store.personas.list()) {
        if (p.id !== id && p.isDefault) {
          this.store.personas.update({ ...p, isDefault: false, updatedAt: now });
        }
      }
    }
    const updated: PersonaProfile = {
      ...existing,
      ...patch,
      updatedAt: now,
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

  deletePersona(id: string): { deleted: boolean; id: string } {
    const existing = this.store.personas.get(id);
    if (!existing) throw new Error(`Persona not found: ${id}`);
    const all = this.store.personas.list();
    if (all.length <= 1) {
      throw new Error("Cannot delete the last remaining persona.");
    }
    this.store.personas.delete(id);
    if (existing.isDefault) {
      const next = all.find((p) => p.id !== id);
      if (next) {
        this.store.personas.update({ ...next, isDefault: true, updatedAt: new Date().toISOString() });
      }
    }
    this.logAudit({
      actor: "user",
      action: "persona.delete",
      platform: null,
      targetId: id,
      status: "ok",
      detailJson: { name: existing.name },
    });
    return { deleted: true, id };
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

  createDraft(input: {
    platform: PlatformId;
    accountId?: string | null;
    title?: string | null;
    body: string;
    tags?: string[];
    mediaPaths?: string[];
    followUpComment?: string | null;
  }): { draft: PostDraft; approval: ApprovalItem | null } {
    const persona = this.getDefaultPersona();
    const accountId =
      input.accountId ??
      this.store.accounts.list().find((a) => a.platform === input.platform)?.id ??
      null;
    const title = input.title ?? null;
    const guard = evaluatePostGuardrails({
      platform: input.platform,
      title,
      body: input.body,
      customBannedWords: persona.bannedWords,
    });
    const now = new Date().toISOString();
    const isBlocked = guard.tier === "L2_BLOCKED";
    const draft: PostDraft = {
      id: `draft-${crypto.randomUUID().slice(0, 8)}`,
      campaignId: null,
      accountId,
      platform: input.platform,
      title,
      body: input.body,
      tags: input.tags ?? [],
      mediaPaths: input.mediaPaths ?? [],
      followUpComment: input.followUpComment ?? null,
      status: isBlocked ? "rejected" : "pending_approval",
      approvalTier: guard.tier,
      warnings: [...guard.warnings, ...guard.injectionReasons],
      externalPostId: null,
      externalUrl: null,
      scheduledAt: null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.drafts.create(draft);

    let approval: ApprovalItem | null = null;
    if (!isBlocked) {
      approval = this.store.approvalQueue.create({
        id: `appr-${crypto.randomUUID().slice(0, 8)}`,
        actionType: "publish_post",
        targetId: draft.id,
        platform: draft.platform,
        accountId: draft.accountId,
        tier: draft.approvalTier,
        status: "pending",
        summary: `Publish ${draft.platform} post: ${(draft.title ?? draft.body).slice(0, 72)}`,
        payloadJson: { draftId: draft.id, manual: true },
        warnings: draft.warnings,
        decisionNote: null,
        createdAt: now,
        decidedAt: null,
        executedAt: null,
      });
    }

    this.logAudit({
      actor: "user",
      action: "draft.create",
      platform: draft.platform,
      targetId: draft.id,
      status: isBlocked ? "blocked" : "ok",
      detailJson: { approvalId: approval?.id ?? null, approvalTier: draft.approvalTier },
    });

    return { draft, approval };
  }

  updateDraft(
    id: string,
    patch: Partial<Pick<PostDraft, "title" | "body" | "tags" | "mediaPaths" | "followUpComment" | "accountId">>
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
    const now = new Date().toISOString();
    const isBlocked = guard.tier === "L2_BLOCKED";
    const warnings = [...guard.warnings, ...guard.injectionReasons];
    const updated: PostDraft = {
      ...existing,
      ...patch,
      title: nextTitle,
      body: nextBody,
      status: isBlocked ? "rejected" : existing.status,
      approvalTier: guard.tier,
      warnings,
      updatedAt: now,
    };
    this.store.drafts.update(updated);

    for (const appr of this.store.approvalQueue.list()) {
      if (appr.actionType === "publish_post" && appr.targetId === id && appr.status === "pending") {
        if (isBlocked) {
          this.store.approvalQueue.update({
            ...appr,
            tier: "L2_BLOCKED",
            status: "rejected",
            decisionNote: "Auto-rejected: edited draft triggered L2_BLOCKED guardrail",
            warnings,
            decidedAt: now,
          });
        } else {
          this.store.approvalQueue.update({
            ...appr,
            tier: updated.approvalTier,
            summary: `Publish ${updated.platform} post: ${(updated.title ?? updated.body).slice(0, 72)}`,
            warnings,
          });
        }
      }
    }

    return updated;
  }

  deleteDraft(id: string): { deleted: boolean; id: string } {
    const existing = this.store.drafts.get(id);
    if (!existing) throw new Error(`Draft not found: ${id}`);
    const now = new Date().toISOString();
    for (const appr of this.store.approvalQueue.list()) {
      if (appr.actionType === "publish_post" && appr.targetId === id && appr.status === "pending") {
        this.store.approvalQueue.update({
          ...appr,
          status: "rejected",
          decisionNote: "Draft deleted",
          decidedAt: now,
        });
      }
    }
    this.store.drafts.delete(id);
    this.logAudit({
      actor: "user",
      action: "draft.delete",
      platform: existing.platform,
      targetId: id,
      status: "ok",
      detailJson: { title: existing.title },
    });
    return { deleted: true, id };
  }

  resubmitDraft(id: string): { draft: PostDraft; approval: ApprovalItem | null } {
    const existing = this.store.drafts.get(id);
    if (!existing) throw new Error(`Draft not found: ${id}`);
    const persona = this.getDefaultPersona();
    const guard = evaluatePostGuardrails({
      platform: existing.platform,
      title: existing.title,
      body: existing.body,
      customBannedWords: persona.bannedWords,
    });
    const now = new Date().toISOString();
    const isBlocked = guard.tier === "L2_BLOCKED";
    const updatedDraft: PostDraft = {
      ...existing,
      status: isBlocked ? "rejected" : "pending_approval",
      approvalTier: guard.tier,
      warnings: [...guard.warnings, ...guard.injectionReasons],
      updatedAt: now,
    };
    this.store.drafts.update(updatedDraft);

    let approval: ApprovalItem | null = null;
    if (!isBlocked) {
      const existingPending = this.store.approvalQueue
        .list()
        .find((a) => a.actionType === "publish_post" && a.targetId === id && a.status === "pending");
      if (existingPending) {
        approval = this.store.approvalQueue.update({
          ...existingPending,
          tier: updatedDraft.approvalTier,
          summary: `Publish ${updatedDraft.platform} post: ${(updatedDraft.title ?? updatedDraft.body).slice(0, 72)}`,
          warnings: updatedDraft.warnings,
        });
      } else {
        approval = this.store.approvalQueue.create({
          id: `appr-${crypto.randomUUID().slice(0, 8)}`,
          actionType: "publish_post",
          targetId: updatedDraft.id,
          platform: updatedDraft.platform,
          accountId: updatedDraft.accountId,
          tier: updatedDraft.approvalTier,
          status: "pending",
          summary: `Publish ${updatedDraft.platform} post: ${(updatedDraft.title ?? updatedDraft.body).slice(0, 72)}`,
          payloadJson: { draftId: updatedDraft.id, resubmitted: true },
          warnings: updatedDraft.warnings,
          decisionNote: null,
          createdAt: now,
          decidedAt: null,
          executedAt: null,
        });
      }
    }

    this.logAudit({
      actor: "user",
      action: "draft.resubmit",
      platform: updatedDraft.platform,
      targetId: updatedDraft.id,
      status: isBlocked ? "blocked" : "ok",
      detailJson: { approvalId: approval?.id ?? null, approvalTier: updatedDraft.approvalTier },
    });

    return { draft: updatedDraft, approval };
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

  updateInboxComment(
    id: string,
    patch: { status?: CommentStatus; manualReply?: string }
  ): InboxComment {
    const existing = this.store.inboxComments.get(id);
    if (!existing) throw new Error(`Comment not found: ${id}`);
    const now = new Date().toISOString();
    const trimmedReply = patch.manualReply?.trim();

    let nextStatus = patch.status ?? existing.status;
    let nextSuggestedReply = existing.suggestedReply;

    if (trimmedReply) {
      nextSuggestedReply = trimmedReply;
      if (!patch.status) {
        nextStatus = "reply_pending_approval";
      }
      const existingPending = this.store.approvalQueue
        .list()
        .find((a) => a.actionType === "reply_comment" && a.targetId === id && a.status === "pending");
      if (existingPending) {
        this.store.approvalQueue.update({
          ...existingPending,
          summary: `Reply to ${existing.authorName} on ${existing.platform}: ${trimmedReply.slice(0, 72)}`,
          payloadJson: { ...existingPending.payloadJson, commentId: id, replyText: trimmedReply },
        });
      } else {
        this.store.approvalQueue.create({
          id: `appr-${crypto.randomUUID().slice(0, 8)}`,
          actionType: "reply_comment",
          targetId: existing.id,
          platform: existing.platform,
          accountId: existing.accountId,
          tier: "L1_APPROVAL",
          status: "pending",
          summary: `Reply to ${existing.authorName} on ${existing.platform}: ${trimmedReply.slice(0, 72)}`,
          payloadJson: { commentId: existing.id, replyText: trimmedReply, manual: true },
          warnings: [],
          decisionNote: null,
          createdAt: now,
          decidedAt: null,
          executedAt: null,
        });
      }
    } else if (patch.status === "ignored") {
      for (const appr of this.store.approvalQueue.list()) {
        if (appr.actionType === "reply_comment" && appr.targetId === id && appr.status === "pending") {
          this.store.approvalQueue.update({
            ...appr,
            status: "rejected",
            decisionNote: "Comment ignored",
            decidedAt: now,
          });
        }
      }
    }

    const updated: InboxComment = {
      ...existing,
      status: nextStatus,
      suggestedReply: nextSuggestedReply,
      updatedAt: now,
    };
    this.store.inboxComments.update(updated);
    this.logAudit({
      actor: "user",
      action: "inbox.update",
      platform: existing.platform,
      targetId: id,
      status: "ok",
      detailJson: { status: updated.status, hasManualReply: Boolean(trimmedReply) },
    });
    return updated;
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
    if (item.status !== "pending") {
      throw new Error(`Cannot approve item with status: ${item.status}`);
    }

    const account =
      (item.accountId ? this.store.accounts.get(item.accountId) : undefined) ??
      this.store.accounts.list().find((a) => a.platform === item.platform);
    if (!account) {
      throw new Error(`No account configured for platform ${item.platform}`);
    }

    const rule = getPlatformRule(item.platform);
    const quota = item.actionType === "publish_post" ? rule.dailyPostQuota : rule.dailyReplyQuota;
    const quotaNow = new Date();
    const quotaDay = quotaNow.toISOString().slice(0, 10);
    let quotaConsumed = false;
    let providerSucceeded = false;
    let quotaRefunded = false;
    const refundQuotaOnce = () => {
      if (quotaConsumed && !providerSucceeded && !quotaRefunded) {
        quotaRefunded = true;
        this.store.rateLimits.decrementDailyQuota(account.id, item.actionType, quotaDay);
      }
    };

    const withinQuota = this.store.rateLimits.incrementAndCheckDailyQuota(
      account.id,
      item.actionType,
      quota,
      quotaNow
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
    quotaConsumed = true;

    const provider = this.providers.get(item.platform);
    const now = new Date().toISOString();

    try {
      if (item.actionType === "publish_post") {
        const draft = this.store.drafts.get(item.targetId);
        if (!draft) throw new Error(`Target draft not found: ${item.targetId}`);
        if (draft.approvalTier === "L2_BLOCKED") {
          throw new Error("Cannot approve an L2_BLOCKED draft.");
        }
        const res = await provider.publishPost(account, draft);
        if (res.ok) {
          providerSucceeded = true;
        } else {
          refundQuotaOnce();
        }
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
      if (res.ok) {
        providerSucceeded = true;
      } else {
        refundQuotaOnce();
      }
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
    } catch (err) {
      refundQuotaOnce();
      throw err;
    }
  }

  async batchDecideApprovals(
    ids: string[],
    decision: "approve" | "reject",
    decisionNote?: string
  ): Promise<{ succeeded: string[]; failed: Array<{ id: string; error: string }> }> {
    const succeeded: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];
    for (const id of ids) {
      try {
        if (decision === "approve") {
          const res = await this.approveAction(id, decisionNote);
          if (res.ok) {
            succeeded.push(id);
          } else {
            failed.push({ id, error: res.error ?? "Approval execution failed" });
          }
        } else {
          this.rejectAction(id, decisionNote);
          succeeded.push(id);
        }
      } catch (err) {
        failed.push({ id, error: err instanceof Error ? err.message : String(err) });
      }
    }
    return { succeeded, failed };
  }

  async retryApproval(id: string): Promise<{ approval: ApprovalItem; ok: boolean; error?: string }> {
    const item = this.store.approvalQueue.get(id);
    if (!item) throw new Error(`Approval item not found: ${id}`);
    if (item.status !== "failed") {
      throw new Error(`Approval item ${id} is not in failed status (current: ${item.status}).`);
    }
    this.store.approvalQueue.update({
      ...item,
      status: "pending",
      decidedAt: null,
      executedAt: null,
    });
    return this.approveAction(id, item.decisionNote ?? undefined);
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
    if (!Number.isFinite(limit) || limit <= 0) {
      return [];
    }
    const n = Math.min(Math.floor(limit), 1000);
    const all = this.store.auditLogs.list();
    return all.slice(-n).reverse();
  }

  async close(): Promise<void> {
    await this.bridgeHub.close();
    this.store.db.close();
  }
}
