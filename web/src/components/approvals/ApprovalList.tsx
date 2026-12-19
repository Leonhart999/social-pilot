import { ChevronDown } from "lucide-react";
import { deliveryLabel } from "../../workspace";
import { Icons, PLATFORM_META, PlatformIcon } from "../../platforms";
import { formatApprovalSummary, formatApprovalTier, formatDecisionNote, formatPlatformName, formatWarningText, MESSAGES, translateStatus } from "../../i18n";
import type { ApprovalStatusTab } from "./labels";
import { extractReadablePayload } from "./payload";
import type { useApprovals } from "./useApprovals";

function ChevronIcon({ open, size = 12 }: { open: boolean; size?: number }) {
  return (
    <ChevronDown
      size={size}
      strokeWidth={2}
      aria-hidden="true"
      style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform 150ms ease" }}
    />
  );
}

type Props = ReturnType<typeof useApprovals>["items"];

export function ApprovalList({
  lang, accounts, drafts, inbox, onApprove, onReject, onRetry, isPro, c, proCopy, isBusy,
  expandedPayload, setExpandedPayload, replyOverrides, setReplyOverrides, decisionNotes,
  setDecisionNotes, filteredApprovals, activeSelectedIds, toggleSelect, statusTone,
}: Props) {
  return (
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
          const account = accounts.find(a => a.id === item.accountId && a.platform === item.platform);
          const target = item.actionType === "publish_post" ? drafts.find(d => d.id === item.targetId) : undefined;
          const comment = item.actionType === "reply_comment" ? inbox.find(c => c.id === item.targetId) : undefined;
          const readable = extractReadablePayload({ ...item.payloadJson, ...(isPending || isFailed ? target : undefined), commentBody: comment?.body ?? item.payloadJson.commentBody });
          const defaultReply = readable.replyText ?? "";
          const overrideVal = replyOverrides[item.id] ?? defaultReply;
          const noteVal = decisionNotes[item.id] ?? "";

          const hasPostPreview =
            item.actionType === "publish_post" &&
            Boolean(readable.title || readable.body || readable.tags.length > 0 || readable.followUpComment);
          const hasReadOnlyReplyPreview =
            item.actionType === "reply_comment" && !isPending && Boolean(readable.replyText);

          const localizedSummary = formatApprovalSummary(lang, item);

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
                  {isPro && isPending && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(item.id)}
                      aria-label={
                        lang === "zh"
                          ? `选择审批项：${localizedSummary}`
                          : `Select approval: ${localizedSummary}`
                      }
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
                    <span>{formatPlatformName(lang, item.platform)} · {account?.handle ?? (lang === "zh" ? "账号不可用" : "Account unavailable")}</span>
                  </span>
                  <span className="mac-pill neutral">
                    {c.actionLabels[item.actionType] ?? item.actionType}
                  </span>
                  {isPro && (
                    <span className="mac-pill warn">{formatApprovalTier(lang, item.tier)}</span>
                  )}
                  <span className={`mac-pill ${statusTone(item.status)}`}>
                    {deliveryLabel(item, lang === "zh") ?? c.tabLabels[item.status as ApprovalStatusTab] ??
                      translateStatus(MESSAGES[lang], item.status)}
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
                  {localizedSummary}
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
                      <span>{formatWarningText(lang, warning)}</span>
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
                    <details>
                      <summary>{proCopy.noteLabel}</summary>
                      <label hidden className="mac-label" htmlFor={`note-${item.id}`}>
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
                    </details>
                  )}
                  <div className="mac-row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className="mac-btn ok"
                      disabled={isBusy || !account || (item.actionType === "reply_comment" ? !comment || !overrideVal.trim() : !target)}
                      onClick={() =>
                        void onApprove(
                          item.id,
                          isPro ? noteVal.trim() || undefined : undefined,
                          item.actionType === "reply_comment" ? overrideVal : undefined
                        ).catch(() => {})
                      }
                    >
                      <Icons.Check size={14} />
                      <span>{window.socialPilotDesktop?.embeddedBrowser && (account?.channel === "browser_bridge" || account?.configJson?.embeddedAuth === true)
                        ? item.actionType === "publish_post" ? (lang === "zh" ? "填入网页" : "Fill in browser") : (lang === "zh" ? "打开评论页" : "Open comments")
                        : c.btnApprove}</span>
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
                        {formatDecisionNote(lang, item.decisionNote)}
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
  );
}
