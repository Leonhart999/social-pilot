import crypto from "node:crypto";
import { evaluatePostGuardrails } from "../shared/guardrails.js";
import { draftFields } from "../shared/platform-rules.js";
import type { ApprovalItem, PlatformId, PostDraft, PromoSourceInput } from "../shared/types.js";
import type { SocialPilotService } from "./service.js";
import { logAudit } from "./helpers.js";

export async function generatePromoDrafts(service: SocialPilotService, input: PromoSourceInput): Promise<{
  campaignId: string;
  drafts: PostDraft[];
  approvals: ApprovalItem[];
  model: string;
  usedFallback: boolean;
}> {
  const persona = service.getDefaultPersona(input.personaId);
  const accounts = service.store.accounts.list();
  const accountByPlatform: Partial<Record<PlatformId, string>> = {};
  for (const acc of accounts) {
    if (!accountByPlatform[acc.platform]) {
      accountByPlatform[acc.platform] = acc.id;
    }
  }

  for (const platform of input.targetPlatforms) {
    const preferred = input.accountByPlatform?.[platform];
    if (!preferred) continue;
    if (!accounts.some((a) => a.id === preferred && a.platform === platform)) {
      throw new Error(`Selected account is unavailable for ${platform}`);
    }
    accountByPlatform[platform] = preferred;
  }
  const generated = await service.promoEngine.generateCampaignDrafts(input, persona, accountByPlatform);
  const approvals: ApprovalItem[] = [];
  const now = new Date().toISOString();

  for (const draft of generated.drafts) {
    if (!draft.accountId && draft.approvalTier !== "L2_BLOCKED") draft.status = "draft";
    service.store.drafts.create(draft);
    if (draft.approvalTier === "L2_BLOCKED") {
      logAudit(service.store, {
        actor: "agent",
        action: "promo.draft_blocked",
        platform: draft.platform,
        targetId: draft.id,
        status: "blocked",
        detailJson: { warnings: draft.warnings },
      });
      continue;
    }

    if (!draft.accountId) continue;
    const approval = service.store.approvalQueue.create({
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
    logAudit(service.store, {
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

export function listDrafts(service: SocialPilotService, platform?: PlatformId): PostDraft[] {
  const all = service.store.drafts.list();
  return platform ? all.filter((d) => d.platform === platform) : all;
}

export type CreateDraftInput = {
  platform: PlatformId;
  accountId?: string | null;
  title?: string | null;
  body: string;
  tags?: string[];
  mediaPaths?: string[];
  followUpComment?: string | null;
};

export function createDraft(
  service: SocialPilotService,
  input: CreateDraftInput
): { draft: PostDraft; approval: ApprovalItem | null } {
  const persona = service.getDefaultPersona();
  const accountId =
    input.accountId ??
    service.store.accounts.list().find((a) => a.platform === input.platform)?.id ??
    null;
  if (accountId && service.store.accounts.get(accountId)?.platform !== input.platform) {
    throw new Error("Selected account does not match the draft platform.");
  }
  const { title, body } = draftFields(input.platform, input.title ?? null, input.body);
  const guard = evaluatePostGuardrails({
    platform: input.platform,
    title,
    body,
    tags: input.tags,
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
    body,
    tags: input.tags ?? [],
    mediaPaths: input.mediaPaths ?? [],
    followUpComment: input.followUpComment ?? null,
    status: isBlocked ? "rejected" : accountId ? "pending_approval" : "draft",
    approvalTier: guard.tier,
    warnings: [...guard.warnings, ...guard.injectionReasons],
    externalPostId: null,
    externalUrl: null,
    scheduledAt: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  service.store.drafts.create(draft);

  let approval: ApprovalItem | null = null;
  if (!isBlocked && accountId) {
    approval = service.store.approvalQueue.create({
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

  logAudit(service.store, {
    actor: "user",
    action: "draft.create",
    platform: draft.platform,
    targetId: draft.id,
    status: isBlocked ? "blocked" : "ok",
    detailJson: { approvalId: approval?.id ?? null, approvalTier: draft.approvalTier },
  });

  return { draft, approval };
}

export function updateDraft(
  service: SocialPilotService,
  id: string,
  patch: Partial<Pick<PostDraft, "title" | "body" | "tags" | "mediaPaths" | "followUpComment" | "accountId">>
): PostDraft {
  const existing = service.store.drafts.get(id);
  if (!existing) throw new Error(`Draft not found: ${id}`);
  const persona = service.getDefaultPersona();
  if (patch.accountId !== undefined && patch.accountId !== existing.accountId) {
    if (existing.accountId || !patch.accountId || service.store.accounts.get(patch.accountId)?.platform !== existing.platform) {
      throw new Error("Choose a valid account for an unassigned draft. Copy existing content to use another account.");
    }
  }
  const { title: nextTitle, body: nextBody } = draftFields(
    existing.platform, patch.title !== undefined ? patch.title : existing.title, patch.body ?? existing.body
  );
  const guard = evaluatePostGuardrails({
    platform: existing.platform,
    title: nextTitle,
    body: nextBody,
    tags: patch.tags ?? existing.tags,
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
  service.store.drafts.update(updated);

  for (const appr of service.store.approvalQueue.list()) {
    if (appr.actionType === "publish_post" && appr.targetId === id && appr.status === "pending") {
      if (isBlocked) {
        service.store.approvalQueue.update({
          ...appr,
          tier: "L2_BLOCKED",
          status: "rejected",
          decisionNote: "Auto-rejected: edited draft triggered L2_BLOCKED guardrail",
          warnings,
          decidedAt: now,
        });
      } else {
        service.store.approvalQueue.update({
          ...appr,
          accountId: updated.accountId,
          tier: updated.approvalTier,
          summary: `Publish ${updated.platform} post: ${(updated.title ?? updated.body).slice(0, 72)}`,
          warnings,
        });
      }
    }
  }

  return updated;
}

export function deleteDraft(service: SocialPilotService, id: string): { deleted: boolean; id: string } {
  const existing = service.store.drafts.get(id);
  if (!existing) throw new Error(`Draft not found: ${id}`);
  const now = new Date().toISOString();
  for (const appr of service.store.approvalQueue.list()) {
    if (appr.actionType === "publish_post" && appr.targetId === id && appr.status === "pending") {
      service.store.approvalQueue.update({
        ...appr,
        status: "rejected",
        decisionNote: "Draft deleted",
        decidedAt: now,
      });
    }
  }
  service.store.drafts.delete(id);
  logAudit(service.store, {
    actor: "user",
    action: "draft.delete",
    platform: existing.platform,
    targetId: id,
    status: "ok",
    detailJson: { title: existing.title },
  });
  return { deleted: true, id };
}

export function resubmitDraft(
  service: SocialPilotService,
  id: string
): { draft: PostDraft; approval: ApprovalItem | null } {
  const existing = service.store.drafts.get(id);
  if (!existing) throw new Error(`Draft not found: ${id}`);
  if (!existing.accountId || service.store.accounts.get(existing.accountId)?.platform !== existing.platform) {
    throw new Error("Connect and choose an account before submitting this draft.");
  }
  const persona = service.getDefaultPersona();
  const guard = evaluatePostGuardrails({
    platform: existing.platform,
    title: existing.title,
    body: existing.body,
    tags: existing.tags,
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
  service.store.drafts.update(updatedDraft);

  let approval: ApprovalItem | null = null;
  if (!isBlocked) {
    const existingPending = service.store.approvalQueue
      .list()
      .find((a) => a.actionType === "publish_post" && a.targetId === id && a.status === "pending");
    if (existingPending) {
      approval = service.store.approvalQueue.update({
        ...existingPending,
        tier: updatedDraft.approvalTier,
        summary: `Publish ${updatedDraft.platform} post: ${(updatedDraft.title ?? updatedDraft.body).slice(0, 72)}`,
        warnings: updatedDraft.warnings,
      });
    } else {
      approval = service.store.approvalQueue.create({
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

  logAudit(service.store, {
    actor: "user",
    action: "draft.resubmit",
    platform: updatedDraft.platform,
    targetId: updatedDraft.id,
    status: isBlocked ? "blocked" : "ok",
    detailJson: { approvalId: approval?.id ?? null, approvalTier: updatedDraft.approvalTier },
  });

  return { draft: updatedDraft, approval };
}
