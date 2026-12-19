import type { ApprovalItem, InboxComment, PostDraft } from "../shared/types.js";
import type { SocialPilotService } from "./service.js";
import { logAudit } from "./helpers.js";
import { requiresBrowserHandoff, draftLengthErrors } from "../shared/platform-rules.js";

export function listApprovals(service: SocialPilotService, status?: ApprovalItem["status"]): ApprovalItem[] {
  const all = service.store.approvalQueue.list();
  return status ? all.filter((a) => a.status === status) : all;
}

export async function approveAction(
  service: SocialPilotService,
  approvalId: string,
  decisionNote?: string,
  overrideReplyText?: string
): Promise<{
  approval: ApprovalItem;
  ok: boolean;
  error?: string;
  result?: { ok: boolean; mode: string; externalUrl?: string };
}> {
  const item = service.store.approvalQueue.get(approvalId);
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

  const account = item.accountId ? service.store.accounts.get(item.accountId) : undefined;
  if (!account || account.platform !== item.platform) {
    throw new Error(`No account configured for platform ${item.platform}`);
  }

  const provider = service.providers.get(item.platform);
  const now = new Date().toISOString();

  if (item.actionType === "publish_post") {
    const draft = service.store.drafts.get(item.targetId);
    if (!draft) throw new Error(`Target draft not found: ${item.targetId}`);
    if (draft.accountId !== account.id || draft.platform !== account.platform) {
      throw new Error("Draft account changed. Review the draft before approving.");
    }
    if (draft.approvalTier === "L2_BLOCKED") {
      throw new Error("Cannot approve an L2_BLOCKED draft.");
    }

    const handoffOnly = requiresBrowserHandoff(item.platform);
    if (handoffOnly) {
      const [violation] = draftLengthErrors(item.platform, draft.title, draft.body, draft.tags);
      if (violation) throw new Error(violation);
    }
    if (service.shouldUseEmbeddedAdapter(account)) {
      const accountKey = service.resolveAccountKey(account);
      const openRes = await service.embeddedAdapter!.openPlatform(item.platform, undefined, accountKey);
      if (!openRes.ok) {
        const errMsg = openRes.error ?? "Failed to open platform page.";
        const failedDraft: PostDraft = { ...draft, status: "failed", updatedAt: now };
        service.store.drafts.update(failedDraft);
        const failedApproval: ApprovalItem = {
          ...item,
          status: "failed",
          decisionNote: decisionNote ?? null,
          decidedAt: now,
          executedAt: null,
        };
        service.store.approvalQueue.update(failedApproval);
        logAudit(service.store, {
          actor: "user",
          action: "post.publish",
          platform: item.platform,
          targetId: draft.id,
          status: "error",
          detailJson: { mode: "embedded_browser", externalUrl: null, error: errMsg },
        });
        return { ok: false, approval: failedApproval, error: errMsg };
      }

      const fillRes = await service.embeddedAdapter!.fillDraft(
        item.platform,
        {
          title: draft.title,
          body: draft.body,
          tags: draft.tags,
          mediaPaths: draft.mediaPaths,
          autoSubmit: false,
        },
        accountKey
      );
      const submitted = !handoffOnly && !!fillRes.submitted;
      if (fillRes.ok && (fillRes.bodyFilled || (!handoffOnly && (fillRes.titleFilled || fillRes.mediaInjected || submitted)))) {
        const updatedDraft: PostDraft = {
          ...draft,
          status: submitted ? "published" : "draft_pushed",
          externalUrl: fillRes.url ?? draft.externalUrl,
          publishedAt: submitted ? now : null,
          updatedAt: now,
        };
        service.store.drafts.update(updatedDraft);

        const updatedApproval: ApprovalItem = {
          ...item,
          status: "executed",
          payloadJson: {
            ...item.payloadJson, handoff: !submitted,
            ...(handoffOnly && draft.title && !fillRes.titleFilled && { needsTitle: true }),
            ...(handoffOnly && draft.mediaPaths.length > (fillRes.mediaInjected ?? 0) && { needsMedia: true }),
          },
          decisionNote: decisionNote ?? null,
          decidedAt: now,
          executedAt: now,
        };
        service.store.approvalQueue.update(updatedApproval);
        logAudit(service.store, {
          actor: "user",
          action: "post.publish",
          platform: item.platform,
          targetId: draft.id,
          status: "ok",
          detailJson: {
            mode: "embedded_browser",
            externalUrl: fillRes.url ?? null,
            error: null,
          },
        });
        return {
          ok: true,
          approval: updatedApproval,
          result: { ok: true, mode: "embedded_browser", externalUrl: fillRes.url },
        };
      }

      const errMsg = fillRes.error ?? "Failed to fill draft in embedded browser.";
      const failedDraft: PostDraft = { ...draft, status: "failed", updatedAt: now };
      service.store.drafts.update(failedDraft);
      const failedApproval: ApprovalItem = {
        ...item,
        status: "failed",
        decisionNote: decisionNote ?? null,
        decidedAt: now,
        executedAt: null,
      };
      service.store.approvalQueue.update(failedApproval);
      logAudit(service.store, {
        actor: "user",
        action: "post.publish",
        platform: item.platform,
        targetId: draft.id,
        status: "error",
        detailJson: { mode: "embedded_browser", externalUrl: fillRes.url ?? null, error: errMsg },
      });
      return { ok: false, approval: failedApproval, error: errMsg };
    }

    const res = await provider.publishPost(account, draft);
    const updatedDraft: PostDraft = {
      ...draft,
      status: res.ok ? (res.mode === "simulated" ? "draft" : res.mode) : "failed",
      externalPostId: res.externalPostId ?? draft.externalPostId,
      externalUrl: res.externalUrl ?? draft.externalUrl,
      publishedAt: res.ok ? (res.mode === "published" ? now : null) : draft.publishedAt,
      updatedAt: now,
    };
    service.store.drafts.update(updatedDraft);

    const updatedApproval: ApprovalItem = {
      ...item,
      status: res.ok ? "executed" : "failed",
      payloadJson: {
        ...item.payloadJson, delivery: res.mode, handoff: res.ok && handoffOnly && res.mode === "draft_pushed",
        ...(res.needsTitle && { needsTitle: true }),
        ...(res.needsMedia && { needsMedia: true }),
      },
      decisionNote: decisionNote ?? null,
      decidedAt: now,
      executedAt: res.ok ? now : null,
    };
    service.store.approvalQueue.update(updatedApproval);
    logAudit(service.store, {
      actor: "user",
      action: "post.publish",
      platform: item.platform,
      targetId: draft.id,
      status: res.ok ? "ok" : "error",
      detailJson: { mode: res.mode, externalUrl: res.externalUrl ?? null, error: res.error ?? null },
    });
    return { approval: updatedApproval, ok: res.ok, error: res.error, result: { ok: res.ok, mode: res.mode } };
  }

  // reply_comment
  const comment = service.store.inboxComments.get(item.targetId);
  if (!comment) throw new Error(`Target comment not found: ${item.targetId}`);
  if (comment.accountId !== account.id || comment.platform !== account.platform) {
    throw new Error("Comment account does not match this approval.");
  }
  const replyText =
    overrideReplyText?.trim() ||
    (typeof item.payloadJson.replyText === "string" ? item.payloadJson.replyText : "") ||
    comment.suggestedReply ||
    "";
  if (!replyText) throw new Error("Reply text is empty.");

  if (service.shouldUseEmbeddedAdapter(account)) {
    const accountKey = service.resolveAccountKey(account);
    const adapter = service.embeddedAdapter!;
    const res = adapter.replyComment
      ? await adapter.replyComment(
          item.platform,
          {
            externalPostId: comment.externalPostId,
            externalCommentId: comment.externalCommentId,
            authorName: comment.authorName,
          },
          replyText,
          accountKey
        )
      : await service.embeddedAdapter!.openPlatform(
          item.platform,
          comment.externalPostId?.startsWith("http") ? comment.externalPostId : undefined,
          accountKey
        );

    if (!res.ok) {
      const errMsg = res.error ?? "Failed to open comment reply in embedded browser.";
      const failedApproval: ApprovalItem = {
        ...item,
        status: "failed",
        payloadJson: { ...item.payloadJson, replyText },
        decisionNote: decisionNote ?? null,
        decidedAt: now,
        executedAt: null,
      };
      service.store.approvalQueue.update(failedApproval);
      logAudit(service.store, {
        actor: "user",
        action: "comment.reply",
        platform: item.platform,
        targetId: comment.id,
        status: "error",
        detailJson: { mode: "embedded_browser", externalUrl: res.url ?? null, error: errMsg },
      });
      return { ok: false, approval: failedApproval, error: errMsg };
    }

    const updatedComment: InboxComment = {
      ...comment,
      status: "reply_handoff",
      suggestedReply: replyText,
      repliedText: null,
      repliedAt: null,
      updatedAt: now,
    };
    service.store.inboxComments.update(updatedComment);

    const replyCopied = Boolean(adapter.replyComment && "mode" in res && res.mode === "embedded_handoff");
    const updatedApproval: ApprovalItem = {
      ...item,
      status: "executed",
      payloadJson: { ...item.payloadJson, replyText, handoff: true, replyCopied },
      decisionNote: decisionNote ?? null,
      decidedAt: now,
      executedAt: now,
    };
    service.store.approvalQueue.update(updatedApproval);
    logAudit(service.store, {
      actor: "user",
      action: "comment.handoff",
      platform: item.platform,
      targetId: comment.id,
      status: "ok",
      detailJson: { mode: "embedded_browser", externalUrl: res.url ?? null, error: null },
    });
    return {
      ok: true,
      approval: updatedApproval,
      result: { ok: true, mode: "embedded_browser", externalUrl: res.url },
    };
  }

  const res = await provider.replyComment(account, comment, replyText);
  const updatedComment: InboxComment = {
    ...comment,
    status: res.ok ? (res.mode === "simulated" ? "triaged" : res.mode) : comment.status,
    suggestedReply: res.ok && res.mode === "reply_handoff" ? replyText : comment.suggestedReply,
    repliedText: res.ok && res.mode === "replied" ? replyText : comment.repliedText,
    repliedAt: res.ok && res.mode === "replied" ? now : comment.repliedAt,
    updatedAt: now,
  };
  service.store.inboxComments.update(updatedComment);

  const updatedApproval: ApprovalItem = {
    ...item,
    status: res.ok ? "executed" : "failed",
    payloadJson: { ...item.payloadJson, replyText, delivery: res.mode, handoff: res.ok && res.mode === "reply_handoff" },
    decisionNote: decisionNote ?? null,
    decidedAt: now,
    executedAt: res.ok ? now : null,
  };
  service.store.approvalQueue.update(updatedApproval);
  logAudit(service.store, {
    actor: "user",
    action: res.mode === "reply_handoff" ? "comment.handoff" : "comment.reply",
    platform: item.platform,
    targetId: comment.id,
    status: res.ok ? "ok" : "error",
    detailJson: { mode: res.mode, externalReplyId: res.externalReplyId ?? null, error: res.error ?? null },
  });
  return { approval: updatedApproval, ok: res.ok, error: res.error, result: { ok: res.ok, mode: res.mode } };
}

export async function batchDecideApprovals(
  service: SocialPilotService,
  ids: string[],
  decision: "approve" | "reject",
  decisionNote?: string
): Promise<{ succeeded: string[]; failed: Array<{ id: string; error: string }> }> {
  const succeeded: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];
  for (const id of ids) {
    try {
      if (decision === "approve") {
        const res = await service.approveAction(id, decisionNote);
        if (res.ok) {
          succeeded.push(id);
        } else {
          failed.push({ id, error: res.error ?? "Approval execution failed" });
        }
      } else {
        service.rejectAction(id, decisionNote);
        succeeded.push(id);
      }
    } catch (err) {
      failed.push({ id, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return { succeeded, failed };
}

export async function retryApproval(
  service: SocialPilotService,
  id: string
): Promise<{ approval: ApprovalItem; ok: boolean; error?: string }> {
  const item = service.store.approvalQueue.get(id);
  if (!item) throw new Error(`Approval item not found: ${id}`);
  if (item.status !== "failed") {
    throw new Error(`Approval item ${id} is not in failed status (current: ${item.status}).`);
  }
  service.store.approvalQueue.update({
    ...item,
    status: "pending",
    decidedAt: null,
    executedAt: null,
  });
  return service.approveAction(id, item.decisionNote ?? undefined);
}

export function rejectAction(service: SocialPilotService, approvalId: string, decisionNote?: string): ApprovalItem {
  const item = service.store.approvalQueue.get(approvalId);
  if (!item) throw new Error(`Approval item not found: ${approvalId}`);
  const now = new Date().toISOString();

  if (item.actionType === "publish_post") {
    const draft = service.store.drafts.get(item.targetId);
    if (draft) {
      service.store.drafts.update({ ...draft, status: "rejected", updatedAt: now });
    }
  } else {
    const comment = service.store.inboxComments.get(item.targetId);
    if (comment) {
      service.store.inboxComments.update({ ...comment, status: "ignored", updatedAt: now });
    }
  }

  const updated: ApprovalItem = {
    ...item,
    status: "rejected",
    decisionNote: decisionNote ?? null,
    decidedAt: now,
  };
  service.store.approvalQueue.update(updated);
  logAudit(service.store, {
    actor: "user",
    action: "approval.reject",
    platform: item.platform,
    targetId: item.targetId,
    status: "ok",
    detailJson: { approvalId: item.id, decisionNote: decisionNote ?? null },
  });
  return updated;
}
