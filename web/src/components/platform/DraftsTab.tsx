import {
formatApprovalTier,
formatWarningText,
translateStatus
} from "../../i18n";
import { Icons } from "../../platforms";
import { getCreatorDraftStatus } from "./status";
import type { usePlatformModuleView } from "./usePlatformModuleView";

type Props = ReturnType<typeof usePlatformModuleView>["draftsTab"];

export function DraftsTab({
  platformDrafts, isPro, t, pText, isZh, locale, onEditDraft, busy, onCopyText,
  onResubmitDraft, onDeleteDraft,
}: Props) {
  return (
    platformDrafts.length === 0 ? (
              <div className="mac-card mac-empty">
                {isPro
                  ? t.emptyPlatformDrafts(pText.name, pText.shortName)
                  : isZh
                    ? "暂无草稿"
                    : "No drafts yet"}
              </div>
            ) : (
              <div className="mac-grid-2">
                {platformDrafts.map((d) => (
                  <article key={d.id} className="mac-card mac-stack-sm">
                    <div className="mac-between">
                      {isPro ? (
                        <span className="mac-pill neutral">
                          {formatApprovalTier(locale, d.approvalTier)}
                        </span>
                      ) : (
                        <span className="mac-muted" style={{ fontSize: 12 }}>
                          {new Date(d.createdAt).toLocaleString()}
                        </span>
                      )}
                      <span
                        className={`mac-pill ${
                          d.status === "published"
                            ? "ok"
                            : d.status === "failed" || d.status === "rejected"
                              ? "danger"
                              : "warn"
                        }`}
                      >
                        {isPro
                          ? translateStatus(t, d.status)
                          : getCreatorDraftStatus(isZh, d.status)}
                      </span>
                    </div>
                    {d.title && (
                      <div className="draft-title">
                        {d.title}{" "}
                        <span className="mac-muted">({t.charsUnit(d.title.length)})</span>
                      </div>
                    )}
                    <div className="draft-body">{d.body}</div>
                    {d.tags.length > 0 && (
                      <div className="mac-row" style={{ gap: 6, flexWrap: "wrap" }}>
                        {d.tags.map((tag) => (
                          <span key={tag} className="tag-chip">
                            #{tag.replace(/^#/, "")}
                          </span>
                        ))}
                      </div>
                    )}
                    {d.followUpComment && (
                      <div className="mac-callout">
                        <strong>{t.followUpReply}</strong>
                        {d.followUpComment}
                      </div>
                    )}
                    {d.warnings.length > 0 && (
                      <div className="mac-alert warn">
                        {d.warnings.map((w) => formatWarningText(locale, w)).join(" | ")}
                      </div>
                    )}
                    <div className="mac-row" style={{ gap: 6, flexWrap: "wrap", paddingTop: 4 }}>
                      {onEditDraft && (
                        <button
                          className="mac-btn subtle"
                          disabled={busy}
                          onClick={() => onEditDraft(d)}
                        >
                          {isPro
                            ? isZh
                              ? "编辑"
                              : "Edit"
                            : isZh
                              ? "修改"
                              : "Edit"}
                        </button>
                      )}
                      {onCopyText && (
                        <button
                          className="mac-btn subtle"
                          onClick={() =>
                            onCopyText(
                              [d.title, d.body, d.tags.map((tg) => `#${tg.replace(/^#/, "")}`).join(" ")]
                                .filter(Boolean)
                                .join("\n\n")
                            )
                          }
                        >
                          <Icons.Copy size={12} />
                          <span>{isPro ? (isZh ? "复制" : "Copy") : isZh ? "复制文案" : "Copy Text"}</span>
                        </button>
                      )}
                      {onResubmitDraft &&
                        !!d.accountId && ["draft", "failed", "rejected"].includes(d.status) && (
                          <button
                            className="mac-btn"
                            disabled={busy}
                            onClick={() => void onResubmitDraft(d.id).catch(() => {})}
                          >
                            {isPro
                              ? isZh
                                ? "重提审批"
                                : "Resubmit"
                              : isZh
                                ? "重新提交"
                                : "Resubmit"}
                          </button>
                        )}
                      {onDeleteDraft && (
                        <button
                          className="mac-btn danger"
                          disabled={busy}
                          onClick={() => void onDeleteDraft(d.id).catch(() => {})}
                        >
                          {isZh ? "删除" : "Delete"}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )
  );
}
