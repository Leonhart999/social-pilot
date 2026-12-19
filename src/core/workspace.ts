import type { AuditLogEntry } from "../shared/types.js";
import type { SocialPilotService } from "./service.js";
import { redactSecrets } from "./helpers.js";

export function purgeDemoRecords(service: SocialPilotService): number {
  let removed = 0;

  const removedAccountIds = new Set<string>();
  for (const acc of service.store.accounts.list()) {
    if (acc.configJson?.demo === true) {
      removedAccountIds.add(acc.id);
    }
  }

  const removedDraftIds = new Set<string>();
  for (const draft of service.store.drafts.list()) {
    if (draft.id.startsWith("demo-draft-")) {
      service.store.drafts.delete(draft.id);
      removedDraftIds.add(draft.id);
      removed += 1;
    }
  }

  const removedCommentIds = new Set<string>();
  for (const comment of service.store.inboxComments.list()) {
    if (
      comment.id.startsWith("demo-comment-") ||
      comment.externalPostId === "demo-release" ||
      removedAccountIds.has(comment.accountId)
    ) {
      service.store.inboxComments.delete(comment.id);
      removedCommentIds.add(comment.id);
      removed += 1;
    }
  }

  for (const appr of service.store.approvalQueue.list()) {
    if (
      (appr.id.startsWith("demo-draft-") && appr.id.endsWith("-review")) ||
      removedDraftIds.has(appr.targetId) ||
      removedCommentIds.has(appr.targetId)
    ) {
      service.store.approvalQueue.delete(appr.id);
      removed += 1;
    }
  }

  for (const accId of removedAccountIds) {
    service.store.accounts.delete(accId);
    removed += 1;
  }

  if (service.store.personas.list().length === 0) {
    service.getDefaultPersona();
  }

  return removed;
}

export function getDashboardSummary(service: SocialPilotService) {
  const accounts = service.store.accounts.list();
  const drafts = service.store.drafts.list();
  const comments = service.store.inboxComments.list();
  const approvals = service.store.approvalQueue.list();
  const bridge = service.bridgeHub.getStatus();

  return {
    accountsTotal: accounts.length,
    accountsConnected: accounts.filter((a) => a.status === "connected").length,
    draftsTotal: drafts.length,
    draftsPublished: drafts.filter((d) => d.status === "published").length,
    pendingApprovals: approvals.filter((a) => a.status === "pending").length,
    inboxUnreadOrTriaged: comments.filter((c) => c.status === "new" || c.status === "triaged" || c.status === "reply_pending_approval" || c.status === "reply_handoff").length,
    blockedThreats: comments.filter((c) => c.injectionRisk || c.status === "blocked").length,
    bridgeConnectedClients: bridge.connectedClients,
    bridgePlatforms: bridge.availablePlatforms,
    llmMode: service.llm.mockMode ? "offline_heuristic" : "anthropic_api",
    primaryModel: service.llm.primaryModel,
    triageModel: service.llm.triageModel,
  };
}

export function exportWorkspace(service: SocialPilotService) {
  const accounts = service.store.accounts.list().map((acc) => ({
    ...acc,
    configJson: redactSecrets(acc.configJson) as Record<string, unknown>,
  }));
  return {
    exportedAt: new Date().toISOString(),
    version: "0.2.0",
    accounts,
    personas: service.store.personas.list(),
    drafts: service.store.drafts.list(),
    auditCount: service.store.auditLogs.list().length,
    summary: service.getDashboardSummary(),
  };
}

export function listAuditLogs(service: SocialPilotService, limit = 100): AuditLogEntry[] {
  if (!Number.isFinite(limit) || limit <= 0) {
    return [];
  }
  const n = Math.min(Math.floor(limit), 1000);
  const all = service.store.auditLogs.list();
  return all.slice(-n).reverse();
}
