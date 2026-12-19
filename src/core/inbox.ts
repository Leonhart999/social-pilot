import crypto from "node:crypto";
import type { ApprovalItem, CommentStatus, InboxComment, PlatformId } from "../shared/types.js";
import type { SocialPilotService } from "./service.js";
import { normalizeAuthorKey, logAudit } from "./helpers.js";
import { requiresBrowserHandoff } from "../shared/platform-rules.js";

export function isSelfAuthoredComment(
  service: SocialPilotService,
  platform: PlatformId,
  authorHandle: string,
  authorName: string,
  accountId?: string
): boolean {
  const selfKeys = new Set<string>();
  for (const acc of service.store.accounts.list()) {
    if (acc.platform !== platform && acc.id !== accountId) continue;
    for (const candidate of [acc.handle, acc.displayName]) {
      const key = normalizeAuthorKey(candidate);
      if (key && key !== "unknown") selfKeys.add(key);
    }
  }
  if (selfKeys.size === 0) return false;
  const handleKey = normalizeAuthorKey(authorHandle);
  const nameKey = normalizeAuthorKey(authorName);
  return (
    (handleKey !== "" && selfKeys.has(handleKey)) ||
    (nameKey !== "" && selfKeys.has(nameKey))
  );
}

export function purgeSelfAuthoredComments(service: SocialPilotService): number {
  const comments = service.store.inboxComments.list();
  let removed = 0;
  for (const c of comments) {
    if (!service.isSelfAuthoredComment(c.platform, c.authorHandle, c.authorName, c.accountId)) {
      continue;
    }
    for (const appr of service.store.approvalQueue.list()) {
      if (appr.actionType === "reply_comment" && appr.targetId === c.id) {
        service.store.approvalQueue.delete(appr.id);
      }
    }
    service.store.inboxComments.delete(c.id);
    removed += 1;
  }
  return removed;
}

export function listInboxComments(
  service: SocialPilotService,
  filter?: { platform?: PlatformId; status?: InboxComment["status"] }
): InboxComment[] {
  return service.store.inboxComments.list().filter((c) => {
    if (filter?.platform && c.platform !== filter.platform) return false;
    if (filter?.status && c.status !== filter.status) return false;
    return true;
  });
}

export type IngestCommentInput = {
  accountId: string;
  platform: PlatformId;
  externalCommentId: string;
  externalPostId: string;
  externalPostTitle?: string | null;
  authorHandle: string;
  authorName: string;
  body: string;
  receivedAt?: string;
};

export function ingestComment(service: SocialPilotService, input: IngestCommentInput): InboxComment | null {
  if (service.isSelfAuthoredComment(input.platform, input.authorHandle, input.authorName, input.accountId)) {
    return null;
  }
  const existing = service.store.inboxComments
    .list()
    .find((c) => c.platform === input.platform && c.accountId === input.accountId && c.externalCommentId === input.externalCommentId);
  if (existing) return existing;

  const now = new Date().toISOString();
  return service.store.inboxComments.create({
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

export async function syncCommentsForAccount(
  service: SocialPilotService,
  accountId: string
): Promise<{ synced: number; error?: string }> {
  const account = service.store.accounts.get(accountId);
  if (!account) throw new Error(`Account not found: ${accountId}`);

  if (service.shouldUseEmbeddedAdapter(account)) {
    const accountKey = service.resolveAccountKey(account);
    const res = await service.embeddedAdapter?.syncComments?.(account.platform, accountKey);
    if (!res || !res.ok) {
      return { synced: 0, error: res?.error || "EMBEDDED_PAGE_NOT_OPEN" };
    }
    let count = 0;
    for (const c of res.comments) {
      const before = service.store.inboxComments.list().length;
      service.ingestComment({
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
      if (service.store.inboxComments.list().length > before) count++;
    }
    logAudit(service.store, {
      actor: "system",
      action: "inbox.sync",
      platform: account.platform,
      targetId: account.id,
      status: "ok",
      detailJson: { synced: count, source: "embedded_browser" },
    });
    return { synced: count };
  }

  const provider = service.providers.get(account.platform);
  const res = await provider.syncComments(account);
  if (!res.ok) {
    return { synced: 0, error: res.error };
  }
  let count = 0;
  for (const c of res.comments) {
    const before = service.store.inboxComments.list().length;
    service.ingestComment({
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
    if (service.store.inboxComments.list().length > before) count++;
  }
  logAudit(service.store, {
    actor: "system",
    action: "inbox.sync",
    platform: account.platform,
    targetId: account.id,
    status: "ok",
    detailJson: { synced: count },
  });
  return { synced: count };
}

export async function triageComment(
  service: SocialPilotService,
  commentId: string,
  options: { personaId?: string; autoExecuteL0?: boolean } = {}
): Promise<{ comment: InboxComment; approval: ApprovalItem | null }> {
  const comment = service.store.inboxComments.get(commentId);
  if (!comment) throw new Error(`Comment not found: ${commentId}`);

  const persona = service.getDefaultPersona(options.personaId);
  const result = await service.inboxAgent.triageAndDraftReply(comment, persona);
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
  service.store.inboxComments.update(updated);

  for (const pending of service.store.approvalQueue.list()) {
    if (pending.actionType === "reply_comment" && pending.targetId === commentId && pending.status === "pending") {
      service.store.approvalQueue.update({ ...pending, status: "rejected", decidedAt: now, decisionNote: "Replaced by new triage" });
    }
  }
  if (result.approvalTier === "L2_BLOCKED") {
    logAudit(service.store, {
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

  const approval = service.store.approvalQueue.create({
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

  if (result.approvalTier === "L0_AUTO" && options.autoExecuteL0 && !requiresBrowserHandoff(updated.platform)) {
    const executed = await service.approveAction(approval.id, "Auto-executed under L0_AUTO policy");
    return {
      comment: service.store.inboxComments.get(updated.id) ?? updated,
      approval: executed.approval,
    };
  }

  return { comment: updated, approval };
}

export async function triageAllPending(
  service: SocialPilotService,
  options: { autoExecuteL0?: boolean } = {}
): Promise<{
  processed: number;
  blocked: number;
  approvalsCreated: number;
}> {
  const targets = service.store.inboxComments
    .list()
    .filter((c) => c.status === "new" || (c.status === "triaged" && !c.suggestedReply && !c.injectionRisk));
  let processed = 0;
  let blocked = 0;
  let approvalsCreated = 0;

  for (const c of targets) {
    const res = await service.triageComment(c.id, options);
    processed++;
    if (res.comment.status === "blocked") blocked++;
    if (res.approval) approvalsCreated++;
  }
  return { processed, blocked, approvalsCreated };
}

export function updateInboxComment(
  service: SocialPilotService,
  id: string,
  patch: { status?: CommentStatus; manualReply?: string }
): InboxComment {
  const existing = service.store.inboxComments.get(id);
  if (!existing) throw new Error(`Comment not found: ${id}`);
  const now = new Date().toISOString();
  const trimmedReply = patch.manualReply?.trim();

  let nextStatus = patch.status ?? existing.status;
  let nextSuggestedReply = existing.suggestedReply;

  if (trimmedReply) {
    nextSuggestedReply = trimmedReply;
    nextStatus = "reply_pending_approval";
    const existingPending = service.store.approvalQueue
      .list()
      .find((a) => a.actionType === "reply_comment" && a.targetId === id && a.status === "pending");
    if (existingPending) {
      service.store.approvalQueue.update({
        ...existingPending,
        summary: `Reply to ${existing.authorName} on ${existing.platform}: ${trimmedReply.slice(0, 72)}`,
        payloadJson: { ...existingPending.payloadJson, commentId: id, replyText: trimmedReply },
      });
    } else {
      service.store.approvalQueue.create({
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
  } else if (patch.status === "ignored" || patch.status === "replied") {
    for (const appr of service.store.approvalQueue.list()) {
      if (appr.actionType === "reply_comment" && appr.targetId === id && appr.status === "pending") {
        service.store.approvalQueue.update({
          ...appr,
          status: "rejected",
          decisionNote: patch.status === "ignored" ? "Comment ignored" : "Replied manually",
          decidedAt: now,
        });
      }
    }
  }

  const updated: InboxComment = {
    ...existing,
    status: nextStatus,
    ...(nextStatus === "replied" && existing.status === "reply_handoff"
      ? { repliedText: existing.suggestedReply, repliedAt: now }
      : {}),
    suggestedReply: nextSuggestedReply,
    updatedAt: now,
  };
  service.store.inboxComments.update(updated);
  logAudit(service.store, {
    actor: "user",
    action: "inbox.update",
    platform: existing.platform,
    targetId: id,
    status: "ok",
    detailJson: { status: updated.status, hasManualReply: Boolean(trimmedReply) },
  });
  return updated;
}
