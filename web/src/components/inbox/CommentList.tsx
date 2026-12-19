import { Icons, PLATFORM_META, PlatformIcon } from "../../platforms";
import { formatApprovalTier, formatCommentCategory, formatPlatformName } from "../../i18n";
import type { StatusFilter } from "./labels";
import type { useInbox } from "./useInbox";

type Props = ReturnType<typeof useInbox>["comments"];

export function CommentList({
  lang, accounts, onTriageOne, onUpdateComment, onReview, isPro, c, proCopy, creatorCopy,
  isBusy, replyDrafts, setReplyDrafts, filteredComments, sentimentTone, statusTone,
}: Props) {
  return (
    <div className="mac-stack-sm">
      {filteredComments.length === 0 ? (
        <div
          className="mac-card mac-empty"
          style={{
            background: "var(--bg-card, var(--bg-surface))",
            border: "1px solid var(--border-subtle, var(--border))",
          }}
        >
          {c.emptyInbox}
        </div>
      ) : (
        filteredComments.map((comment) => {
          const meta = PLATFORM_META[comment.platform];
          const draftReply = replyDrafts[comment.id] ?? "";
          const tierTone =
            comment.approvalTier === "L2_BLOCKED"
              ? "danger"
              : comment.approvalTier === "L0_AUTO"
                ? "ok"
                : "warn";

          return (
            <article
              key={comment.id}
              className="mac-card mac-stack-sm"
              style={{
                background: "var(--bg-card, var(--bg-surface))",
                border: comment.injectionRisk
                  ? "1px solid var(--danger, #dc2626)"
                  : "1px solid var(--border-subtle, var(--border))",
              }}
            >
              <div className="mac-between">
                <div className="mac-row" style={{ gap: 7 }}>
                  <span
                    style={{
                      color: comment.platform === "x" ? "var(--platform-x-fg)" : meta.accent,
                      display: "inline-flex",
                    }}
                  >
                    <PlatformIcon platform={comment.platform} size={14} />
                  </span>
                  <strong>{comment.authorName}</strong>
                  <span className="mac-muted" style={{ fontSize: 12.5 }}>
                    {comment.authorHandle}
                  </span>
                  <span className="mac-pill accent">
                    {formatPlatformName(lang, comment.platform)} · {accounts.find(a => a.id === comment.accountId)?.handle ?? comment.accountId}
                  </span>
                  {comment.externalPostTitle && (
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      · {comment.externalPostTitle}
                    </span>
                  )}
                </div>

                <div className="mac-row" style={{ gap: 6 }}>
                  {comment.injectionRisk && (
                    <span className="mac-pill danger">
                      <Icons.ShieldAlert size={11} />
                      {c.blockedBadge}
                    </span>
                  )}
                  {isPro && comment.category && (
                    <span className="mac-pill neutral">
                      {formatCommentCategory(lang, comment.category)}
                    </span>
                  )}
                  {isPro && comment.sentiment && (
                    <span className={`mac-pill ${sentimentTone(comment.sentiment)}`}>
                      {c.sentimentMap[comment.sentiment.toLowerCase()] ?? comment.sentiment}
                    </span>
                  )}
                  {isPro && (
                    <span className={`mac-pill ${tierTone}`}>
                      {formatApprovalTier(lang, comment.approvalTier)}
                    </span>
                  )}
                  <span className={`mac-pill ${statusTone(comment.status)}`}>
                    {c.statusLabels[comment.status as StatusFilter] ?? comment.status}
                  </span>
                  <span
                    className="mac-muted"
                    style={{ fontSize: 11.5, fontVariantNumeric: "tabular-nums" }}
                  >
                    {new Date(comment.receivedAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div style={{ fontSize: 14, color: "var(--text-primary, var(--text))", whiteSpace: "pre-wrap" }}>
                {comment.body}
              </div>

              {comment.injectionRisk && (
                <div className="mac-alert danger">
                  {isPro ? (
                    <>
                      <strong>{proCopy.injectionAlertPrefix}</strong>
                      {comment.injectionReason ?? proCopy.injectionFallback}
                    </>
                  ) : (
                    <span>{creatorCopy.blockedBanner}</span>
                  )}
                </div>
              )}

              {comment.suggestedReply && comment.status !== "replied" && (
                <div className="mac-callout mac-between">
                  <div style={{ flex: 1 }}>
                    <strong>{comment.status === "reply_handoff" ? (lang === "zh" ? "请在平台发送：" : "Send on platform: ") : (lang === "zh" ? "回复草稿：" : "Reply draft: ")}</strong>
                    <span>{comment.suggestedReply}</span>
                  </div>
                  <button
                    type="button"
                    className="mac-btn subtle"
                    style={{ height: 26, fontSize: 11.5, flexShrink: 0 }}
                    onClick={() =>
                      setReplyDrafts((prev) => ({
                        ...prev,
                        [comment.id]: comment.suggestedReply ?? "",
                      }))
                    }
                  >
                    {c.useSuggestion}
                  </button>
                </div>
              )}

              {comment.repliedText && (
                <div className="mac-pill ok" style={{ alignSelf: "flex-start" }}>
                  <Icons.Check size={12} />
                  <span>
                    {c.repliedPrefix}
                    {comment.repliedText}
                  </span>
                </div>
              )}

              {/* Inline Manual Reply Box + Actions */}
              <div
                className="mac-stack-sm"
                style={{
                  paddingTop: 8,
                  borderTop: "1px solid var(--border-subtle, var(--border))",
                  gap: 8,
                }}
              >
                {comment.status === "reply_pending_approval" && <div><button className="mac-btn primary" onClick={onReview}>{lang === "zh" ? "查看待确认" : "Review reply"}</button></div>}
                {comment.status !== "replied" && comment.status !== "blocked" && <div className="mac-row" style={{ gap: 8 }}>
                  <input
                    className="mac-input"
                    style={{ flex: 1, minWidth: 200 }}
                    value={draftReply}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [comment.id]: e.target.value }))
                    }
                    placeholder={c.manualReplyPlaceholder}
                    aria-label={c.manualReplyPlaceholder}
                  />
                  <button
                    type="button"
                    className="mac-btn ok"
                    disabled={isBusy || !draftReply.trim() || comment.status === "blocked"}
                    onClick={() => {
                      const text = draftReply.trim();
                      if (!text) return;
                      void onUpdateComment(comment.id, { manualReply: text })
                        .then(() => {
                          setReplyDrafts((prev) => ({ ...prev, [comment.id]: "" }));
                        })
                        .catch(() => {});
                    }}
                  >
                    <Icons.Check size={13} />
                    <span>{c.sendManualReply}</span>
                  </button>
                </div>}

                <div className="mac-row" style={{ gap: 6 }}>
                  {!comment.injectionRisk && !["replied", "reply_handoff"].includes(comment.status) && <button
                    type="button"
                    className="mac-btn subtle"
                    disabled={isBusy}
                    onClick={() => void onTriageOne(comment.id).catch(() => {})}
                  >
                    <Icons.ShieldCheck size={13} />
                    <span>{c.btnTriage}</span>
                  </button>}
                  <details className="reply-more" open={isPro || comment.status === "reply_handoff"}>
                    <summary>{lang === "zh" ? "更多" : "More"}</summary>
                  {comment.status !== "replied" && (
                    <button
                      type="button"
                      className="mac-btn subtle"
                      disabled={isBusy}
                      onClick={() =>
                        void onUpdateComment(comment.id, { status: "replied" }).catch(() => {})
                      }
                    >
                      <Icons.Check size={13} />
                      <span>{c.btnResolve}</span>
                    </button>
                  )}
                  {comment.status !== "ignored" ? (
                    <button
                      type="button"
                      className="mac-btn subtle"
                      disabled={isBusy}
                      onClick={() =>
                        void onUpdateComment(comment.id, { status: "ignored" }).catch(() => {})
                      }
                    >
                      <span>{c.btnIgnore}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="mac-btn subtle"
                      disabled={isBusy}
                      onClick={() =>
                        void onUpdateComment(comment.id, { status: "new" }).catch(() => {})
                      }
                    >
                      <span>{c.btnReopen}</span>
                    </button>
                  )}
                  </details>
                </div>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
