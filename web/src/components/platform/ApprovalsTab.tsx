import {
api
} from "../../api";
import {
formatApprovalSummary,
formatApprovalTier,
formatWarningText
} from "../../i18n";
import { Icons } from "../../platforms";
import { deliveryLabel } from "../../workspace";
import type { usePlatformModuleView } from "./usePlatformModuleView";

type Props = ReturnType<typeof usePlatformModuleView>["approvalsTab"];

export function ApprovalsTab({
  platformApprovals, isPro, t, pText, isZh, platformDrafts, platformInbox, replyOverrides,
  locale, setReplyOverrides, busy, runAction, hasEmbeddedBrowser, setSubTab, account,
}: Props) {
  return (
    platformApprovals.length === 0 ? (
              <div className="mac-card mac-empty">
                {isPro
                  ? t.emptyPlatformApprovals(pText.name)
                  : isZh
                    ? "暂无待确认"
                    : "Nothing to review"}
              </div>
            ) : (
              <div className="mac-stack-sm">
                {platformApprovals.map((item) => {
                  const targetDraft = item.actionType === "publish_post" ? platformDrafts.find(d => d.id === item.targetId) : undefined;
                  const targetComment = item.actionType === "reply_comment" ? platformInbox.find(c => c.id === item.targetId) : undefined;
                  const defaultReply =
                    typeof item.payloadJson.replyText === "string"
                      ? item.payloadJson.replyText
                      : "";
                  const overrideVal = replyOverrides[item.id] ?? defaultReply;
                  const actionLabel = isPro
                    ? t.actionTypeMap[item.actionType] ?? item.actionType
                    : item.actionType === "reply_comment"
                      ? isZh
                        ? "回复粉丝评论"
                        : "Reply to Comment"
                      : isZh
                        ? "发布内容"
                        : "Publish Post";
                  return (
                    <article key={item.id} className="mac-card mac-stack-sm">
                      <div className="mac-between">
                        <div className="mac-row">
                          <span className="mac-pill neutral">{actionLabel}</span>
                          <span className="mac-pill warn">
                            {formatApprovalTier(locale, item.tier)}
                          </span>
                        </div>
                        <span className="mac-muted" style={{ fontSize: 12 }}>
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{targetDraft
                        ? [targetDraft.title, targetDraft.body, targetDraft.tags.join(" · ")].filter(Boolean).join("\n")
                        : targetComment?.body ?? formatApprovalSummary(locale, item)}</div>
                      {item.actionType === "reply_comment" && (
                        <div>
                          <label className="mac-label">
                            {isPro
                              ? t.editableReplyLabel
                              : isZh
                                ? "回复内容"
                                : "Reply"}
                          </label>
                          <textarea
                            className="mac-input"
                            rows={2}
                            value={overrideVal}
                            onChange={(e) =>
                              setReplyOverrides((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                          />
                        </div>
                      )}
                      {item.warnings.length > 0 && (
                        <div className="mac-alert warn">
                          {item.warnings.map((w) => formatWarningText(locale, w)).join(" | ")}
                        </div>
                      )}
                      <div className="mac-row">
                        <button
                          className="mac-btn ok"
                          disabled={busy || (item.actionType === "reply_comment" ? !targetComment || !overrideVal.trim() : !targetDraft)}
                          onClick={() =>
                            void runAction(async () => {
                              const result = await api.approveAction(
                                item.id,
                                undefined,
                                item.actionType === "reply_comment" ? overrideVal : undefined
                              );
                              if (result.approval.payloadJson.handoff && hasEmbeddedBrowser) setSubTab("browser");
                              return deliveryLabel(result.approval, isZh) ?? t.noticeExecuted(actionLabel, pText.name);
                            }).catch(() => {})
                          }
                        >
                          <Icons.Check size={14} />
                          <span>
                            {hasEmbeddedBrowser && (account?.channel === "browser_bridge" || account?.configJson?.embeddedAuth)
                              ? item.actionType === "publish_post" ? (isZh ? "填入网页" : "Fill in browser") : (isZh ? "打开评论页" : "Open comments")
                              : t.btnApproveExecute}
                          </span>
                        </button>
                        <button
                          className="mac-btn danger"
                          disabled={busy}
                          onClick={() =>
                            void runAction(async () => {
                              await api.rejectAction(item.id, undefined);
                              return isPro
                                ? t.noticeRejected(item.id)
                                : isZh
                                  ? "已取消这条待发内容。"
                                  : "Cancelled this item.";
                            }).catch(() => {})
                          }
                        >
                          {isPro ? t.btnReject : isZh ? "暂不发送" : "Cancel"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
  );
}
