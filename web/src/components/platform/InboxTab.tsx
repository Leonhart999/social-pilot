import { RefreshCw } from "lucide-react";
import {
api
} from "../../api";
import {
formatApprovalTier,
formatCommentCategory,
translateStatus
} from "../../i18n";
import { getCreatorInboxStatus } from "./status";
import type { usePlatformModuleView } from "./usePlatformModuleView";

type Props = ReturnType<typeof usePlatformModuleView>["inboxTab"];

export function InboxTab({
  isZh, platformInbox, account, busy, onSyncAccount, runAction, t, pText, isPro, locale,
  onReview,
}: Props) {
  return (
    <div className="mac-stack-sm">
      <div className="account-strip-header">
        <div className="account-strip-section-title">
          {isZh
            ? `粉丝评论 · ${platformInbox.length}`
            : `Comments · ${platformInbox.length}`}
        </div>
        {account && (
          <button
            type="button"
            className="mac-btn sm"
            disabled={busy}
            onClick={() => {
              if (onSyncAccount) {
                void onSyncAccount(account.id).catch(() => {});
              } else {
                void runAction(async () => {
                  await api.syncComments(account.id);
                  return t.noticeSynced(pText.name);
                }).catch(() => {});
              }
            }}
          >
            <RefreshCw size={13} />
            <span>{t.btnSyncComments}</span>
          </button>
        )}
      </div>

      {platformInbox.length === 0 ? (
        <div className="mac-card mac-empty">
          {isPro
            ? t.emptyPlatformInbox(pText.name)
            : isZh
              ? "暂无评论"
              : "No comments yet"}
        </div>
      ) : (
        platformInbox.map((c) => (
          <article key={c.id} className="mac-card mac-stack-sm">
            <div className="mac-between">
              <div className="mac-row">
                <strong>{c.authorName}</strong>
                <span className="mac-muted">{c.authorHandle}</span>
                {isPro && c.category && (
                  <span className="mac-pill neutral">
                    {formatCommentCategory(locale, c.category)}
                  </span>
                )}
              </div>
              <div className="mac-row">
                {isPro && <span
                  className={`mac-pill ${
                    c.approvalTier === "L2_BLOCKED"
                      ? "danger"
                      : c.approvalTier === "L0_AUTO"
                        ? "ok"
                        : "warn"
                  }`}
                >
                  {formatApprovalTier(locale, c.approvalTier)}
                </span>}
                <span className="mac-pill neutral">
                  {isPro
                    ? translateStatus(t, c.status)
                    : getCreatorInboxStatus(isZh, c.status)}
                </span>
              </div>
            </div>
            <div style={{ fontSize: 14 }}>{c.body}</div>
            {c.injectionRisk && (
              <div className="mac-alert danger">
                {isPro ? (
                  <>
                    {t.injectionBlockedPrefix}
                    {c.injectionReason ?? t.injectionFallbackReason}
                  </>
                ) : isZh ? (
                  "疑似广告或异常消息（已自动拦截）"
                ) : (
                  "Suspicious or spam message (blocked)"
                )}
              </div>
            )}
            {c.suggestedReply && (
              <div className="mac-callout">
                <strong>{t.aiSuggestedReply}</strong>
                {c.suggestedReply}
              </div>
            )}
            {c.repliedText && (
              <div className="mac-pill ok" style={{ alignSelf: "flex-start" }}>
                {t.repliedPrefix}
                {c.repliedText}
              </div>
            )}
            <div className="mac-row" style={{ gap: 6 }}>
              {c.status === "reply_pending_approval" && <button className="mac-btn primary" onClick={onReview}>{isZh ? "查看待确认" : "Review"}</button>}
              {c.status !== "replied" && c.status !== "reply_handoff" && (
                <button
                  className="mac-btn subtle"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      await api.triageOne(c.id);
                      return isPro
                        ? isZh
                          ? "已重新分诊该评论。"
                          : "Re-triaged comment."
                        : isZh
                          ? "AI 已为你整理并草拟了回复。"
                          : "AI drafted a fresh reply.";
                    }).catch(() => {})
                  }
                >
                  {isPro
                    ? isZh
                      ? "重新分诊"
                      : "Triage"
                    : isZh
                      ? "草拟回复"
                      : "Draft Reply"}
                </button>
              )}
              {c.status !== "ignored" && (
                <button
                  className="mac-btn subtle"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      await api.updateInboxComment(c.id, { status: "ignored" });
                      return isZh ? "已标记忽略。" : "Marked as ignored.";
                    }).catch(() => {})
                  }
                >
                  {isZh ? "忽略" : "Ignore"}
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
