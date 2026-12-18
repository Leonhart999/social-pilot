import React, { useMemo, useState } from "react";
import type { ApprovalItem, PlatformId } from "../api";
import { ALL_PLATFORMS, Icons, PLATFORM_META, PlatformIcon } from "../platforms";

export interface ApprovalsViewProps {
  lang: "zh" | "en";
  uiMode?: "creator" | "pro";
  approvals: ApprovalItem[];
  busyKey: string | null;
  onApprove: (id: string, note?: string, overrideReplyText?: string) => Promise<void>;
  onReject: (id: string, note?: string) => Promise<void>;
  onBatchDecide: (ids: string[], decision: "approve" | "reject", note?: string) => Promise<void>;
  onRetry: (id: string) => Promise<void>;
}

type ApprovalStatusTab = "pending" | "executed" | "rejected" | "failed" | "all";

const PRO_STATUS_TABS: ApprovalStatusTab[] = ["pending", "executed", "rejected", "failed", "all"];
const CREATOR_STATUS_TABS: ApprovalStatusTab[] = ["pending", "executed", "failed", "all"];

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

const CREATOR_COPY = {
  zh: {
    title: "待确认发布",
    subtitle: "AI 写好的帖子和评论回复都会先停在这里，等你看过满意后再真正发出去，绝不会偷偷乱发。",
    allPlatforms: "全部平台",
    tabLabels: {
      pending: "待你确认",
      executed: "已发送",
      rejected: "已取消",
      failed: "发送失败",
      all: "全部",
    } as Record<ApprovalStatusTab, string>,
    actionLabels: {
      publish_post: "发布动态",
      reply_comment: "回复评论",
    } as Record<ApprovalItem["actionType"], string>,
    selectAllPending: "全选当前待确认",
    selectedCount: (n: number) => `已选 ${n} 项`,
    batchApprove: "批量确认发送",
    batchReject: "批量取消",
    clearSelection: "清空选择",
    emptyList: "当前没有需要确认的内容。",
    overrideReplyLabel: "回复文案（发送前可直接修改）",
    replyPreviewLabel: "回复内容：",
    followUpLabel: "首评补充：",
    originalCommentLabel: "粉丝原留言：",
    decisionNotePrefix: "备注：",
    executedAtPrefix: "发送于：",
    btnApprove: "确认发送",
    btnReject: "先不发",
    btnRetry: "重新发送",
  },
  en: {
    title: "Ready to Post",
    subtitle: "AI-drafted posts and comment replies pause here first. Nothing goes live until you review and confirm.",
    allPlatforms: "All Platforms",
    tabLabels: {
      pending: "Needs Review",
      executed: "Sent",
      rejected: "Cancelled",
      failed: "Failed",
      all: "All",
    } as Record<ApprovalStatusTab, string>,
    actionLabels: {
      publish_post: "New Post",
      reply_comment: "Comment Reply",
    } as Record<ApprovalItem["actionType"], string>,
    selectAllPending: "Select all pending",
    selectedCount: (n: number) => `${n} selected`,
    batchApprove: "Confirm & Send Selected",
    batchReject: "Cancel Selected",
    clearSelection: "Clear Selection",
    emptyList: "Nothing waiting for review right now.",
    overrideReplyLabel: "Reply Text (edit before sending)",
    replyPreviewLabel: "Reply: ",
    followUpLabel: "Follow-up comment: ",
    originalCommentLabel: "Fan comment: ",
    decisionNotePrefix: "Note: ",
    executedAtPrefix: "Sent: ",
    btnApprove: "Confirm & Send",
    btnReject: "Skip for Now",
    btnRetry: "Try Again",
  },
} as const;

const PRO_COPY = {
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
    replyPreviewLabel: "回复文案：",
    followUpLabel: "首评补充：",
    originalCommentLabel: "原评论：",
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
    replyPreviewLabel: "Reply: ",
    followUpLabel: "Follow-up comment: ",
    originalCommentLabel: "Original comment: ",
    noteLabel: "Decision Note (optional)",
    notePlaceholder: "Add approval note or rejection reason...",
    decisionNotePrefix: "Decision note: ",
    executedAtPrefix: "Executed: ",
    btnApprove: "Approve & Execute",
    btnReject: "Reject",
    btnRetry: "Retry",
  },
} as const;

interface ReadablePayload {
  title: string | null;
  body: string | null;
  replyText: string | null;
  followUpComment: string | null;
  originalComment: string | null;
  tags: string[];
}

function readStringField(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

function extractReadablePayload(payload: Record<string, unknown>): ReadablePayload {
  const title = readStringField(payload, ["title", "postTitle", "externalPostTitle"]);
  const body = readStringField(payload, ["body", "content", "text"]);
  const replyText = readStringField(payload, ["replyText", "reply", "suggestedReply"]);
  const followUpComment = readStringField(payload, ["followUpComment"]);
  const originalComment = readStringField(payload, ["commentBody", "originalComment", "commentText"]);
  const rawTags = payload.tags;
  const tags = Array.isArray(rawTags)
    ? rawTags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    : [];
  return { title, body, replyText, followUpComment, originalComment, tags };
}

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
  uiMode = "creator",
  approvals,
  busyKey,
  onApprove,
  onReject,
  onBatchDecide,
  onRetry,
}: ApprovalsViewProps) {
  const isPro = uiMode === "pro";
  const c = isPro ? PRO_COPY[lang] : CREATOR_COPY[lang];
  const proCopy = PRO_COPY[lang];
  const pNames = PLATFORM_LABELS[lang];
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
            {visibleTabs.map((tab) => {
              const highlightFailed = !isPro && tab === "failed" && counts.failed > 0;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={effectiveStatusTab === tab}
                  className={`seg-btn ${effectiveStatusTab === tab ? "active" : ""}`}
                  style={
                    highlightFailed && effectiveStatusTab !== tab
                      ? { color: "var(--danger, #dc2626)" }
                      : undefined
                  }
                  onClick={() => setStatusTab(tab)}
                >
                  <span>{c.tabLabels[tab]}</span>
                  <span
                    className="seg-count"
                    style={{
                      fontVariantNumeric: "tabular-nums",
                      ...(highlightFailed
                        ? { color: "var(--danger, #dc2626)", fontWeight: 600 }
                        : {}),
                    }}
                  >
                    {counts[tab]}
                  </span>
                </button>
              );
            })}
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
            {isPro && (
              <input
                className="mac-input"
                style={{ maxWidth: 320, height: 32 }}
                value={batchNote}
                onChange={(e) => setBatchNote(e.target.value)}
                placeholder={proCopy.batchNotePlaceholder}
                aria-label={proCopy.batchNotePlaceholder}
              />
            )}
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
            const readable = extractReadablePayload(item.payloadJson ?? {});
            const defaultReply = readable.replyText ?? "";
            const overrideVal = replyOverrides[item.id] ?? defaultReply;
            const noteVal = decisionNotes[item.id] ?? "";

            const hasPostPreview =
              item.actionType === "publish_post" &&
              Boolean(readable.title || readable.body || readable.tags.length > 0 || readable.followUpComment);
            const hasReadOnlyReplyPreview =
              item.actionType === "reply_comment" && !isPending && Boolean(readable.replyText);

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
                    {isPro && <span className="mac-pill warn">{item.tier}</span>}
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
                    {isPro && (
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
                        <span>{isExpanded ? proCopy.hidePayload : proCopy.showPayload}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Human-readable content preview */}
                {hasPostPreview ? (
                  <div
                    className="mac-stack-sm"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 8,
                      background: "var(--bg-subtle, rgba(128, 128, 128, 0.06))",
                      border: "1px solid var(--border-subtle, var(--border))",
                      gap: 6,
                    }}
                  >
                    {readable.title && (
                      <div style={{ fontSize: 14.5, fontWeight: 600, color: "var(--text-primary, var(--text))" }}>
                        {readable.title}
                      </div>
                    )}
                    {readable.body && (
                      <div
                        style={{
                          fontSize: 13.5,
                          lineHeight: 1.6,
                          color: "var(--text-primary, var(--text))",
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {readable.body}
                      </div>
                    )}
                    {readable.tags.length > 0 && (
                      <div className="mac-row" style={{ gap: 5, flexWrap: "wrap", paddingTop: 2 }}>
                        {readable.tags.map((tag, idx) => (
                          <span key={`${item.id}-tag-${idx}`} className="mac-pill neutral">
                            {tag.startsWith("#") ? tag : `#${tag}`}
                          </span>
                        ))}
                      </div>
                    )}
                    {readable.followUpComment && (
                      <div className="mac-muted" style={{ fontSize: 12.5, whiteSpace: "pre-wrap" }}>
                        <strong>{c.followUpLabel}</strong>
                        {readable.followUpComment}
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 14, color: "var(--text-primary, var(--text))" }}>
                    {item.summary}
                  </div>
                )}

                {item.actionType === "reply_comment" && readable.originalComment && (
                  <div className="mac-muted" style={{ fontSize: 12.5, whiteSpace: "pre-wrap" }}>
                    <strong>{c.originalCommentLabel}</strong>
                    {readable.originalComment}
                  </div>
                )}

                {hasReadOnlyReplyPreview && (
                  <div className="mac-callout" style={{ whiteSpace: "pre-wrap" }}>
                    <strong>{c.replyPreviewLabel}</strong>
                    <span>{readable.replyText}</span>
                  </div>
                )}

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

                {isPro && isExpanded && (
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
                    {isPro && (
                      <div>
                        <label className="mac-label" htmlFor={`note-${item.id}`}>
                          {proCopy.noteLabel}
                        </label>
                        <input
                          id={`note-${item.id}`}
                          className="mac-input"
                          value={noteVal}
                          onChange={(e) =>
                            setDecisionNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder={proCopy.notePlaceholder}
                        />
                      </div>
                    )}
                    <div className="mac-row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="mac-btn ok"
                        disabled={isBusy}
                        onClick={() =>
                          void onApprove(
                            item.id,
                            isPro ? noteVal.trim() || undefined : undefined,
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
                          void onReject(
                            item.id,
                            isPro ? noteVal.trim() || undefined : undefined
                          ).catch(() => {})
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
