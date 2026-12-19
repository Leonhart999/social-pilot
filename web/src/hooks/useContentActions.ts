import { useCallback, useState } from "react";
import { api, type PlatformId, type PostDraft } from "../api";
import type { DraftCreatePayload, DraftSavePatch } from "../components/DraftEditorModal";
import type { PromoStudioViewProps } from "../components/PromoStudioView";
import type { InboxViewProps } from "../components/InboxView";
import type { ApprovalsViewProps } from "../components/ApprovalsView";
import type { SettingsViewProps } from "../components/SettingsView";
import type { useAppPreferences } from "./useAppPreferences";
import type { useWorkspaceData } from "./useWorkspaceData";
import type { usePlatformAccounts } from "./usePlatformAccounts";
import type { useWorkspaceNavigation } from "./useWorkspaceNavigation";

export function useContentActions(
  preferences: ReturnType<typeof useAppPreferences>,
  data: ReturnType<typeof useWorkspaceData>,
  platforms: ReturnType<typeof usePlatformAccounts>,
  navigation: ReturnType<typeof useWorkspaceNavigation>,
) {
  const { t, isZh, isPro } = preferences;
  const { runAction, pendingApprovals } = data;
  const { accountByPlatform } = platforms;
  const { afterApproval } = navigation;

  const [autoExecuteL0, setAutoExecuteL0] = useState(false);

  const [replyOverrides, setReplyOverrides] = useState<Record<string, string>>({});

  const [draftModalState, setDraftModalState] = useState<{
    open: boolean;
    draft?: PostDraft | null;
    defaultPlatform?: PlatformId;
  }>({ open: false });

  const handleSaveDraft = useCallback(
    async (id: string, patch: DraftSavePatch) => {
      await runAction(async () => {
        await api.updateDraft(id, patch);
        setDraftModalState({ open: false });
        return isZh ? "草稿已保存。" : "Draft saved.";
      }, `save-draft-${id}`);
    },
    [runAction, isZh]
  );

  const handleCreateDraft = useCallback(
    async (payload: DraftCreatePayload) => {
      await runAction(async () => {
        const { approval, draft } = await api.createDraft(payload);
        setDraftModalState({ open: false });
        if (!draft.accountId) return isZh ? "已保存本地草稿，绑定账号后可提交。" : "Draft saved. Connect an account before submitting.";
        if (!approval) return isZh ? "草稿已保存，未通过发布检查。" : "Draft saved but blocked from submission.";
        return isZh ? "草稿已保存，并放入「待确认」。" : "Draft saved and added to Ready to Post.";
      }, "create-draft");
    },
    [runAction, isZh]
  );

  const confirmDeleteDraft = async (id: string) => {
    const pending = pendingApprovals.some(a => a.actionType === "publish_post" && a.targetId === id);
    const question = pending
      ? isZh ? "删除这篇草稿并取消关联的待确认任务？此操作不可撤销。" : "Delete this draft and cancel its pending review? This cannot be undone."
      : isZh ? "删除这篇草稿？此操作不可撤销。" : "Delete this draft? This cannot be undone.";
    if (window.confirm(question)) await handleDeleteDraft(id);
  };

  const handleDeleteDraft = useCallback(
    async (id: string) => {
      await runAction(async () => {
        await api.deleteDraft(id);
        setDraftModalState({ open: false });
        return isZh ? "草稿已删除。" : "Draft deleted.";
      }, `delete-draft-${id}`);
    },
    [runAction, isZh]
  );

  const handleResubmitDraft = useCallback(
    async (id: string) => {
      await runAction(async () => {
        const { approval } = await api.resubmitDraft(id);
        setDraftModalState({ open: false });
        if (!approval) return isZh ? "未通过发布检查，未提交。" : "Blocked by publishing checks, not submitted.";
        return isZh ? "已重新提交确认。" : "Resubmitted for review.";
      }, `resubmit-draft-${id}`);
    },
    [runAction, isZh]
  );

  const onSaveOriginal: NonNullable<PromoStudioViewProps["onSaveOriginal"]> = async (payload) => {
    let saved: PostDraft | undefined;
    await runAction(async () => {
      const res = await api.createDraft(payload);
      saved = res.draft;
      if (!saved.accountId) return isZh ? "已保存本地草稿，绑定账号后可提交。" : "Draft saved. Connect an account before submitting.";
      return res.approval ? (isZh ? "原文已保存，等待确认。" : "Saved for review.")
        : isZh ? "原文已保存，未通过发布检查。" : "Saved but blocked from submission.";
    }, "create-draft");
    return saved!;
  };

  const onGeneratePromo: NonNullable<PromoStudioViewProps["onGeneratePromo"]> = async (payload) => {
    let generated: PostDraft[] = [];
    await runAction(async () => {
      const accountByTarget = Object.fromEntries(payload.targetPlatforms.map(pid => [pid, accountByPlatform.get(pid)?.id]));
      const res = await api.generatePromo({ ...payload, accountByPlatform: accountByTarget });
      generated = res.drafts;
      return t.noticeGeneratedDrafts(res.drafts.length, res.model, res.approvals.length);
    }, "generate-promo");
    return generated;
  };

  const onTriageAll: NonNullable<InboxViewProps["onTriageAll"]> = async (autoExecuteL0) => {
    await runAction(async () => {
      const res = await api.triageAll(isPro && autoExecuteL0);
      return t.noticeTriagedAll(
        res.processed,
        res.approvalsCreated,
        res.blocked
      );
    }, "triage-all");
  };

  const onTriageOne: NonNullable<InboxViewProps["onTriageOne"]> = async (id) => {
    await runAction(async () => {
      await api.triageOne(id);
      return isZh ? "AI 已整理并拟好这条评论的回复。" : "AI drafted a reply for this comment.";
    }, `triage-${id}`);
  };

  const onUpdateComment: NonNullable<InboxViewProps["onUpdateComment"]> = async (id, patch) => {
    await runAction(async () => {
      await api.updateInboxComment(id, patch);
      if (patch.manualReply) return isZh ? "回复已加入待确认，尚未发送。" : "Reply queued for review, not sent.";
      return isZh ? "已更新评论状态。" : "Comment updated.";
    }, `update-comment-${id}`);
  };

  const onApprove: NonNullable<ApprovalsViewProps["onApprove"]> = async (id, note, overrideReplyText) => {
    await runAction(async () => {
      const { approval } = await api.approveAction(id, note || undefined, overrideReplyText);
      return afterApproval(approval);
    }, `approve-${id}`);
  };

  const onReject: NonNullable<ApprovalsViewProps["onReject"]> = async (id, note) => {
    await runAction(async () => {
      await api.rejectAction(id, note || undefined);
      return t.noticeRejected(id);
    }, `reject-${id}`);
  };

  const onBatchDecide: NonNullable<ApprovalsViewProps["onBatchDecide"]> = async (ids, decision, note) => {
    await runAction(async () => {
      const res = await api.batchDecideApprovals(ids, decision, note);
      return isZh
        ? `批量处理完成：成功 ${res.succeeded.length} 项，未完成 ${res.failed.length} 项。`
        : `Batch complete: ${res.succeeded.length} succeeded, ${res.failed.length} failed.`;
    }, "batch-approvals");
  };

  const onRetry: NonNullable<ApprovalsViewProps["onRetry"]> = async (id) => {
    await runAction(async () => {
      const { approval } = await api.retryApproval(id);
      return afterApproval(approval);
    }, `retry-${id}`);
  };

  const onIngestComment: NonNullable<SettingsViewProps["onIngestComment"]> = async (payload) => {
    await runAction(async () => {
      const c = await api.ingestComment(payload);
      if ("skipped" in c) {
        return isZh ? "已自动过滤本人发布的回复。" : "Skipped self-authored reply.";
      }
      await api.triageOne(c.id);
      const p = payload.platform as PlatformId;
      return t.noticeIngestedOne(
        p && t.platforms[p] ? t.platforms[p].name : String(p ?? "")
      );
    }, "ingest-comment");
  };

  const onCreatePersona: NonNullable<SettingsViewProps["onCreatePersona"]> = async (payload) => {
    await runAction(async () => {
      await api.createPersona(payload);
      return isZh ? "已添加新的说话风格。" : "Voice style created.";
    }, "create-persona");
  };

  const onUpdatePersona: NonNullable<SettingsViewProps["onUpdatePersona"]> = async (id, patch) => {
    await runAction(async () => {
      await api.updatePersona(id, patch);
      return t.noticeSavedPersona;
    }, `update-persona-${id}`);
  };

  const onDeletePersona: NonNullable<SettingsViewProps["onDeletePersona"]> = async (id) => {
    await runAction(async () => {
      await api.deletePersona(id);
      return isZh ? "已删除该说话风格。" : "Voice style deleted.";
    }, `delete-persona-${id}`);
  };

  return {
    autoExecuteL0, setAutoExecuteL0, replyOverrides, setReplyOverrides,
    draftModalState, setDraftModalState, handleSaveDraft, handleCreateDraft,
    confirmDeleteDraft, handleDeleteDraft, handleResubmitDraft, onSaveOriginal,
    onGeneratePromo, onTriageAll, onTriageOne, onUpdateComment, onApprove, onReject,
    onBatchDecide, onRetry, onIngestComment, onCreatePersona, onUpdatePersona,
    onDeletePersona,
  };
}
