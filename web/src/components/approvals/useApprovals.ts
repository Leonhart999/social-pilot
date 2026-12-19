import { useMemo, useState } from "react";
import type { PlatformId } from "../../api";
import type { ApprovalsViewProps } from "../ApprovalsView";
import { PRO_STATUS_TABS, CREATOR_STATUS_TABS, CREATOR_COPY, PRO_COPY } from "./labels";
import type { ApprovalStatusTab } from "./labels";

export function useApprovals({
  lang,
  uiMode = "creator",
  approvals,
  accounts, drafts, inbox,
  busyKey,
  onApprove,
  onReject,
  onBatchDecide,
  onRetry,
}: ApprovalsViewProps) {
  const isPro = uiMode === "pro";
  const c = isPro ? PRO_COPY[lang] : CREATOR_COPY[lang];
  const proCopy = PRO_COPY[lang];
  const isBusy = busyKey !== null;

  const [statusTab, setStatusTab] = useState<ApprovalStatusTab>("pending");
  const [platformFilter, setPlatformFilter] = useState<PlatformId | "all">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchNote, setBatchNote] = useState("");
  const [expandedPayload, setExpandedPayload] = useState<Record<string, boolean>>({});
  const [replyOverrides, setReplyOverrides] = useState<Record<string, string>>({});
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});

  const visibleTabs = isPro ? PRO_STATUS_TABS : CREATOR_STATUS_TABS;
  const effectiveStatusTab: ApprovalStatusTab =
    !isPro && statusTab === "rejected" ? "all" : statusTab;

  const sortedApprovals = useMemo(
    () =>
      approvals
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [approvals]
  );

  const counts = useMemo(() => {
    const base = { pending: 0, executed: 0, rejected: 0, failed: 0, all: approvals.length };
    for (const item of approvals) {
      if (item.status === "pending") base.pending += 1;
      else if (item.status === "executed") base.executed += 1;
      else if (item.status === "rejected") base.rejected += 1;
      else if (item.status === "failed") base.failed += 1;
    }
    return base;
  }, [approvals]);

  const filteredApprovals = useMemo(
    () =>
      sortedApprovals.filter((item) => {
        if (effectiveStatusTab !== "all" && item.status !== effectiveStatusTab) return false;
        if (platformFilter !== "all" && item.platform !== platformFilter) return false;
        return true;
      }),
    [sortedApprovals, effectiveStatusTab, platformFilter]
  );

  const visiblePendingIds = useMemo(
    () => filteredApprovals.filter((item) => item.status === "pending").map((item) => item.id),
    [filteredApprovals]
  );

  const pendingIdSet = useMemo(
    () => new Set(visiblePendingIds),
    [visiblePendingIds]
  );

  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => pendingIdSet.has(id)),
    [selectedIds, pendingIdSet]
  );

  const allVisiblePendingSelected =
    visiblePendingIds.length > 0 &&
    visiblePendingIds.every((id) => activeSelectedIds.includes(id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisiblePendingSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visiblePendingIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visiblePendingIds])));
    }
  };

  const handleBatch = async (decision: "approve" | "reject") => {
    if (activeSelectedIds.length === 0) return;
    const selected = approvals.filter(a => activeSelectedIds.includes(a.id));
    if (decision === "approve" && selected.some(a => !accounts.some(acc => acc.id === a.accountId) ||
      !(a.actionType === "publish_post" ? drafts : inbox).some(target => target.id === a.targetId && target.accountId === a.accountId))) {
      window.alert(lang === "zh" ? "部分账号或内容不可用，请刷新后重试。" : "Some accounts or content are unavailable. Refresh and try again.");
      return;
    }
    if (decision === "approve" && window.socialPilotDesktop?.embeddedBrowser && approvals.some(a =>
      activeSelectedIds.includes(a.id) && accounts.some(acc => acc.id === a.accountId && (acc.channel === "browser_bridge" || acc.configJson?.embeddedAuth === true)))) {
      window.alert(lang === "zh" ? "网页任务需逐条核对，请单独打开，以免覆盖已填入的内容。" : "Open browser tasks individually to avoid overwriting a previous draft or reply.");
      return;
    }
    if (decision === "approve" && activeSelectedIds.some(id => replyOverrides[id] !== undefined || decisionNotes[id]?.trim())) {
      window.alert(lang === "zh" ? "选中项有单独编辑的回复或备注，请逐条确认。" : "Review edited replies or notes individually.");
      return;
    }
    try {
      await onBatchDecide(
        activeSelectedIds,
        decision,
        isPro ? batchNote.trim() || undefined : undefined
      );
      setSelectedIds([]);
      setBatchNote("");
    } catch {
      // Error notice is displayed by App; preserve selection and note.
    }
  };

  const statusTone = (status: string) => {
    if (status === "executed" || status === "approved") return "ok";
    if (status === "pending") return "warn";
    if (status === "failed" || status === "rejected") return "danger";
    return "neutral";
  };

  return {
    toolbar: {
      lang, approvals, isPro, c, proCopy, isBusy, setStatusTab, platformFilter,
      setPlatformFilter, setSelectedIds, batchNote, setBatchNote, visibleTabs,
      effectiveStatusTab, counts, visiblePendingIds, activeSelectedIds,
      allVisiblePendingSelected, toggleSelectAllVisible, handleBatch,
    },
    items: {
      lang, accounts, drafts, inbox, onApprove, onReject, onRetry, isPro, c, proCopy, isBusy,
      expandedPayload, setExpandedPayload, replyOverrides, setReplyOverrides, decisionNotes,
      setDecisionNotes, filteredApprovals, activeSelectedIds, toggleSelect, statusTone,
    },
  };
}
