import React, { useMemo, useState } from "react";
import type { ApprovalItem, PlatformId } from "../api";
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "../platforms";

export interface ApprovalsViewProps {
  lang: "zh" | "en";
  approvals: ApprovalItem[];
  busyKey: string | null;
  onApprove: (id: string, note?: string, overrideReplyText?: string) => Promise<void>;
  onReject: (id: string, note?: string) => Promise<void>;
  onBatchDecide: (ids: string[], decision: "approve" | "reject", note?: string) => Promise<void>;
  onRetry: (id: string) => Promise<void>;
}

type ApprovalStatusTab = "pending" | "executed" | "rejected" | "failed" | "all";

const STATUS_TABS: ApprovalStatusTab[] = ["pending", "executed", "rejected", "failed", "all"];

const PLATFORM_LABELS: Record<"zh" | "en", Record<PlatformId, string>> = {
  zh: {
    x: "X",
    bluesky: "Bluesky",
    xiaohongshu: "小红书",
    zhihu: "知乎",
    bilibili: "Bilibili",
    wechat_mp: "微信公众号",
  },
  en: {
    x: "X",
    bluesky: "Bluesky",
    xiaohongshu: "Xiaohongshu",
    zhihu: "Zhihu",
    bilibili: "Bilibili",
    wechat_mp: "WeChat MP",
  },
};

const COPY = {
  zh: {
    title: "审批队列",
    subtitle: "审核待发布帖子与评论回复，支持逐条编辑回复文案、批量审批与失败重试。",
    allPlatforms: "全部平台",
    tabLabels: {
      pending: "待审批",
      executed: "已执行",
      rejected: "已驳回",
      failed: "失败",
      all: "全部",
    } as Record<ApprovalStatusTab, string>,
    actionLabels: {
      publish_post: "发布帖子",
      reply_comment: "回复评论",
    } as Record<ApprovalItem["actionType"], string>,
    selectAllPending: "全选当前待审批",
    selectedCount: (n: number) => `已选 ${n} 项`,
    batchNotePlaceholder: "批量审批备注（可选）",
    batchApprove: "批量批准",
    batchReject: "批量驳回",
    clearSelection: "清空选择",
    emptyList: "当前筛选条件下没有审批记录。",
    showPayload: "展开请求载荷",
    hidePayload: "收起请求载荷",
    overrideReplyLabel: "回复文案（批准前可修改）",
    noteLabel: "审批备注（可选）",
    notePlaceholder: "输入审批说明或驳回原因...",
    decisionNotePrefix: "审批备注：",
    executedAtPrefix: "执行于：",
    btnApprove: "批准并执行",
    btnReject: "驳回",
    btnRetry: "重试执行",
  },
  en: {
    title: "Approval Queue",
    subtitle: "Review outbound posts and comment replies with inline overrides, batch actions, and failure retries.",
    allPlatforms: "All Platforms",
    tabLabels: {
      pending: "Pending",
      executed: "Executed",
      rejected: "Rejected",
      failed: "Failed",
      all: "All",
    } as Record<ApprovalStatusTab, string>,
    actionLabels: {
      publish_post: "Publish Post",
      reply_comment: "Reply Comment",
    } as Record<ApprovalItem["actionType"], string>,
    selectAllPending: "Select all visible pending",
    selectedCount: (n: number) => `${n} selected`,
    batchNotePlaceholder: "Batch decision note (optional)",
    batchApprove: "Batch Approve",
    batchReject: "Batch Reject",
    clearSelection: "Clear Selection",
    emptyList: "No approval items match the current filter.",
    showPayload: "Show Payload",
    hidePayload: "Hide Payload",
    overrideReplyLabel: "Reply Text (editable before approval)",
    noteLabel: "Decision Note (optional)",
    notePlaceholder: "Add approval note or rejection reason...",
    decisionNotePrefix: "Decision note: ",
    executedAtPrefix: "Executed: ",
    btnApprove: "Approve & Execute",
    btnReject: "Reject",
    btnRetry: "Retry",
  },
} as const;

function ChevronIcon({ open, size = 12 }: { open: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 150ms ease" }}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function ApprovalsView({
  lang,
  approvals,
  busyKey,
  onApprove,
  onReject,
  onBatchDecide,
  onRetry,
}: ApprovalsViewProps) {
  const c = COPY[lang];
  const pNames = PLATFORM_LABELS[lang];
  const isBusy = busyKey !== null;

  const [statusTab, setStatusTab] = useState<ApprovalStatusTab>("pending");
  const [platformFilter, setPlatformFilter] = useState<PlatformId | "all">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchNote, setBatchNote] = useState("");
  const [expandedPayload, setExpandedPayload] = useState<Record<string, boolean>>({});
  const [replyOverrides, setReplyOverrides] = useState<Record<string, string>>({});
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});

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
        if (statusTab !== "all" && item.status !== statusTab) return false;
        if (platformFilter !== "all" && item.platform !== platformFilter) return false;
        return true;
      }),
    [sortedApprovals, statusTab, platformFilter]
  );

  const visiblePendingIds = useMemo(
    () => filteredApprovals.filter((item) => item.status === "pending").map((item) => item.id),
    [filteredApprovals]
  );

  const pendingIdSet = useMemo(
    () => new Set(approvals.filter((item) => item.status === "pending").map((item) => item.id)),
    [approvals]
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
    try {
      await onBatchDecide(activeSelectedIds, decision, batchNote.trim() || undefined);
      setSelectedIds([]);
      setBatchNote("");
    } catch {
      // Error notice is displayed by App; preserve selection and note.
    }
  };

  const statusTone = (status: string) => {
    if (status === "executed") return "ok";
    if (status === "pending") return "warn";
    if (status === "failed" || status === "rejected") return "danger";
    return "neutral";
  };

  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
          <p className="page-subtitle">{c.subtitle}</p>
        </div>
      </div>

      {/* Status Filter Tabs + Platform Filter */}
      <div
        className="mac-card mac-stack-sm"
        style={{
          background: "var(--bg-card, var(--bg-surface))",
          border: "1px solid var(--border-subtle, var(--border))",
        }}
      >
        <div className="mac-between">
          <div className="mac-segmented" role="tablist" aria-label={c.title} style={{ flexWrap: "wrap" }}>
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusTab === tab}
                className={`seg-btn ${statusTab === tab ? "active" : ""}`}
                onClick={() => setStatusTab(tab)}
              >
                <span>{c.tabLabels[tab]}</span>
                <span className="seg-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                  {counts[tab]}
                </span>
              </button>
            ))}
          </div>

          {visiblePendingIds.length > 0 && (
            <label
              className="mac-row"
              style={{
                gap: 6,
                fontSize: 12.5,
                color: "var(--text-secondary)",
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              <input
                type="checkbox"
                checked={allVisiblePendingSelected}
                onChange={toggleSelectAllVisible}
              />
              <span>{c.selectAllPending}</span>
            </label>
          )}
        </div>

        <div className="mac-row" style={{ gap: 6 }}>
          <button
            type="button"
            className={`mac-btn ${platformFilter === "all" ? "primary" : "subtle"}`}
            style={{ height: 27, padding: "0 10px", fontSize: 12 }}
            onClick={() => setPlatformFilter("all")}
          >
            {c.allPlatforms}
          </button>
          {ALL_PLATFORMS.map((pid) => {
            const active = platformFilter === pid;
            return (
              <button
                key={pid}
                type="button"
                className={`mac-btn ${active ? "primary" : "subtle"}`}
                style={{ height: 27, padding: "0 10px", fontSize: 12 }}
                onClick={() => setPlatformFilter(pid)}
              >
                <PlatformIcon platform={pid} size={11} />
                <span>{pNames[pid]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Batch Action Bar */}
      {activeSelectedIds.length > 0 && (
        <div
          className="mac-card mac-between"
          role="region"
          aria-label={c.selectedCount(activeSelectedIds.length)}
          style={{
            position: "sticky",
            top: 8,
            zIndex: 10,
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--accent)",
          }}
        >
          <div className="mac-row" style={{ gap: 10, flex: 1 }}>
            <span className="mac-pill accent" style={{ fontVariantNumeric: "tabular-nums" }}>
              {c.selectedCount(activeSelectedIds.length)}
            </span>
            <input
              className="mac-input"
              style={{ maxWidth: 320, height: 32 }}
              value={batchNote}
              onChange={(e) => setBatchNote(e.target.value)}
              placeholder={c.batchNotePlaceholder}
              aria-label={c.batchNotePlaceholder}
            />
          </div>
          <div className="mac-row" style={{ gap: 6 }}>
            <button
              type="button"
              className="mac-btn ok"
              disabled={isBusy}
              onClick={() => void handleBatch("approve")}
            >
              <Icons.Check size={13} />
              <span>{c.batchApprove}</span>
            </button>
            <button
              type="button"
              className="mac-btn danger"
              disabled={isBusy}
              onClick={() => void handleBatch("reject")}
            >
              <span>{c.batchReject}</span>
            </button>
            <button
              type="button"
              className="mac-btn subtle"
              disabled={isBusy}
              onClick={() => setSelectedIds([])}
            >
              <span>{c.clearSelection}</span>
            </button>
          </div>
        </div>
      )}

      {/* Approval Items */}
      <div className="mac-stack-sm">
        {filteredApprovals.length === 0 ? (
          <div
            className="mac-card mac-empty"
            style={{
              background: "var(--bg-card, var(--bg-surface))",
              border: "1px solid var(--border-subtle, var(--border))",
            }}
          >
            {c.emptyList}
          </div>
        ) : (
          filteredApprovals.map((item) => {
            const meta = PLATFORM_META[item.platform];
            const isPending = item.status === "pending";
            const isFailed = item.status === "failed";
            const isSelected = activeSelectedIds.includes(item.id);
            const isExpanded = Boolean(expandedPayload[item.id]);
            const defaultReply =
              typeof item.payloadJson.replyText === "string" ? item.payloadJson.replyText : "";
            const overrideVal = replyOverrides[item.id] ?? defaultReply;
            const noteVal = decisionNotes[item.id] ?? "";

            return (
              <article
                key={item.id}
                className="mac-card mac-stack-sm"
                style={{
                  background: "var(--bg-card, var(--bg-surface))",
                  border: isSelected
                    ? "1px solid var(--accent)"
                    : "1px solid var(--border-subtle, var(--border))",
                }}
              >
                <div className="mac-between">
                  <div className="mac-row" style={{ gap: 8 }}>
                    {isPending && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(item.id)}
                        aria-label={`Select approval ${item.summary}`}
                      />
                    )}
                    <span className="mac-pill accent">
                      <span
                        style={{
                          color: item.platform === "x" ? "var(--platform-x-fg)" : meta.accent,
                          display: "inline-flex",
                        }}
                      >
                        <PlatformIcon platform={item.platform} size={12} />
                      </span>
                      <span>{pNames[item.platform]}</span>
                    </span>
                    <span className="mac-pill neutral">
                      {c.actionLabels[item.actionType] ?? item.actionType}
                    </span>
                    <span className="mac-pill warn">{item.tier}</span>
                    <span className={`mac-pill ${statusTone(item.status)}`}>
                      {c.tabLabels[item.status as ApprovalStatusTab] ?? item.status}
                    </span>
                  </div>

                  <div className="mac-row" style={{ gap: 8 }}>
                    <span
                      className="mac-muted"
                      style={{ fontSize: 11.5, fontVariantNumeric: "tabular-nums" }}
                    >
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      className="mac-btn subtle"
                      style={{ height: 26, padding: "0 9px", fontSize: 11.5 }}
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedPayload((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                    >
                      <ChevronIcon open={isExpanded} />
                      <span>{isExpanded ? c.hidePayload : c.showPayload}</span>
                    </button>
                  </div>
                </div>

                <div style={{ fontSize: 14, color: "var(--text-primary, var(--text))" }}>
                  {item.summary}
                </div>

                {item.warnings.length > 0 && (
                  <div className="mac-row" style={{ gap: 6 }}>
                    {item.warnings.map((warning, idx) => (
                      <span key={`${item.id}-warn-${idx}`} className="mac-pill warn">
                        <Icons.ShieldAlert size={11} />
                        <span>{warning}</span>
                      </span>
                    ))}
                  </div>
                )}

                {isExpanded && (
                  <pre className="mac-code">{JSON.stringify(item.payloadJson, null, 2)}</pre>
                )}

                {isPending && item.actionType === "reply_comment" && (
                  <div>
                    <label className="mac-label" htmlFor={`override-${item.id}`}>
                      {c.overrideReplyLabel}
                    </label>
                    <textarea
                      id={`override-${item.id}`}
                      className="mac-input"
                      rows={2}
                      value={overrideVal}
                      onChange={(e) =>
                        setReplyOverrides((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                    />
                  </div>
                )}

                {isPending && (
                  <div
                    className="mac-stack-sm"
                    style={{
                      paddingTop: 8,
                      borderTop: "1px solid var(--border-subtle, var(--border))",
                    }}
                  >
                    <div>
                      <label className="mac-label" htmlFor={`note-${item.id}`}>
                        {c.noteLabel}
                      </label>
                      <input
                        id={`note-${item.id}`}
                        className="mac-input"
                        value={noteVal}
                        onChange={(e) =>
                          setDecisionNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder={c.notePlaceholder}
                      />
                    </div>
                    <div className="mac-row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="mac-btn ok"
                        disabled={isBusy}
                        onClick={() =>
                          void onApprove(
                            item.id,
                            noteVal.trim() || undefined,
                            item.actionType === "reply_comment" ? overrideVal : undefined
                          ).catch(() => {})
                        }
                      >
                        <Icons.Check size={14} />
                        <span>{c.btnApprove}</span>
                      </button>
                      <button
                        type="button"
                        className="mac-btn danger"
                        disabled={isBusy}
                        onClick={() =>
                          void onReject(item.id, noteVal.trim() || undefined).catch(() => {})
                        }
                      >
                        <span>{c.btnReject}</span>
                      </button>
                    </div>
                  </div>
                )}

                {!isPending && (item.decisionNote || item.executedAt || isFailed) && (
                  <div
                    className="mac-between"
                    style={{
                      paddingTop: 8,
                      borderTop: "1px solid var(--border-subtle, var(--border))",
                    }}
                  >
                    <div className="mac-row" style={{ gap: 12 }}>
                      {item.decisionNote && (
                        <span className="mac-muted" style={{ fontSize: 12.5 }}>
                          <strong>{c.decisionNotePrefix}</strong>
                          {item.decisionNote}
                        </span>
                      )}
                      {item.executedAt && (
                        <span
                          className="mac-muted"
                          style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}
                        >
                          {c.executedAtPrefix}
                          {new Date(item.executedAt).toLocaleString()}
                        </span>
                      )}
                    </div>

                    {isFailed && (
                      <button
                        type="button"
                        className="mac-btn primary"
                        disabled={isBusy}
                        onClick={() => void onRetry(item.id).catch(() => {})}
                      >
                        <Icons.Refresh size={13} />
                        <span>{c.btnRetry}</span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

export default ApprovalsView;
