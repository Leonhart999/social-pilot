import React, { useEffect, useState } from "react";
import {
  api,
  type ApprovalItem,
  type AuditLogEntry,
  type InboxComment,
  type PlatformId,
  type PlatformQuota,
  type PostDraft,
  type SocialAccount,
} from "../api";
import { type Locale, type Messages, translateStatus } from "../i18n";
import { Icons, PLATFORM_META, PlatformIcon } from "../platforms";
import { QuotaMeter } from "./QuotaMeter";

type ModuleSubTab = "drafts" | "approvals" | "inbox" | "audit";

export interface PlatformModuleViewProps {
  platform: PlatformId;
  account?: SocialAccount;
  quota?: PlatformQuota;
  drafts: PostDraft[];
  approvals: ApprovalItem[];
  inbox: InboxComment[];
  audit: AuditLogEntry[];
  busy: boolean;
  theme: "light" | "dark";
  locale: Locale;
  t: Messages;
  replyOverrides: Record<string, string>;
  setReplyOverrides: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  runAction: (fn: () => Promise<string>) => Promise<void>;
  onOpenPromoForPlatform: (platform: PlatformId) => void;
  onEditAccount?: (account: SocialAccount) => void;
  onAddAccount?: (platform: PlatformId) => void;
  onEditDraft?: (draft: PostDraft) => void;
  onNewDraft?: (platform: PlatformId) => void;
  onDeleteDraft?: (draftId: string) => Promise<void>;
  onResubmitDraft?: (draftId: string) => Promise<void>;
  onCopyText?: (text: string) => void;
}

export function PlatformModuleView({
  platform,
  account,
  quota,
  drafts,
  approvals,
  inbox,
  audit,
  busy,
  theme,
  locale,
  t,
  replyOverrides,
  setReplyOverrides,
  runAction,
  onOpenPromoForPlatform,
  onEditAccount,
  onAddAccount,
  onEditDraft,
  onNewDraft,
  onDeleteDraft,
  onResubmitDraft,
  onCopyText,
}: PlatformModuleViewProps) {
  const meta = PLATFORM_META[platform];
  const pText = t.platforms[platform];
  const isZh = locale === "zh";
  const [subTab, setSubTab] = useState<ModuleSubTab>("drafts");
  const [simText, setSimText] = useState(
    isZh
      ? `请问在 SocialPilot 里怎么连接 ${pText.name}？`
      : `How do I connect ${pText.name} in SocialPilot?`
  );

  useEffect(() => {
    setSimText(
      isZh
        ? `请问在 SocialPilot 里怎么连接 ${pText.name}？`
        : `How do I connect ${pText.name} in SocialPilot?`
    );
  }, [platform, isZh, pText.name]);

  const platformDrafts = drafts.filter((d) => d.platform === platform).slice().reverse();
  const platformApprovals = approvals.filter(
    (a) => a.platform === platform && a.status === "pending"
  );
  const platformInbox = inbox.filter((c) => c.platform === platform).slice().reverse();
  const platformAudit = audit.filter((a) => a.platform === platform).slice(0, 30);

  const statusClass =
    account?.status === "connected"
      ? "ok"
      : account?.status === "error"
        ? "danger"
        : "warn";

  return (
    <div className="mac-stack">
      {/* CC Switch-inspired Module Header Card */}
      <section className="mac-card module-hero">
        <div className="module-hero-left">
          <div
            className="platform-squircle lg"
            style={{
              background: theme === "dark" ? meta.tintDark : meta.tintLight,
              color: platform === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
            }}
          >
            <PlatformIcon platform={platform} size={24} />
          </div>
          <div className="module-hero-meta">
            <div className="mac-row" style={{ gap: 8, flexWrap: "wrap" }}>
              <h2 className="module-title">{pText.name}</h2>
              <span className={`mac-pill ${statusClass}`}>
                <span className={`status-dot ${statusClass}`} />
                {translateStatus(t, account?.status)}
              </span>
              <span className="mac-pill neutral">
                {(account?.channel ?? meta.channelType) === "official_api"
                  ? t.officialApi
                  : t.browserBridge}
              </span>
            </div>
            <div className="mac-muted" style={{ marginTop: 3 }}>
              {account ? `${account.displayName} (${account.handle})` : t.noAccountLinked} ·{" "}
              {pText.ruleHint}
            </div>
          </div>
        </div>

        <div className="mac-row" style={{ flexWrap: "wrap" }}>
          {account ? (
            <>
              <button
                className="mac-btn"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await api.verifyAccount(account.id);
                    return t.noticeVerified(pText.name);
                  }).catch(() => {})
                }
              >
                {t.btnVerifyAuth}
              </button>
              <button
                className="mac-btn"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await api.syncComments(account.id);
                    return t.noticeSynced(pText.name);
                  }).catch(() => {})
                }
              >
                {t.btnSyncComments}
              </button>
              {onEditAccount && (
                <button
                  className="mac-btn subtle"
                  disabled={busy}
                  onClick={() => onEditAccount(account)}
                >
                  {isZh ? "编辑账号" : "Edit Account"}
                </button>
              )}
            </>
          ) : (
            onAddAccount && (
              <button
                className="mac-btn"
                disabled={busy}
                onClick={() => onAddAccount(platform)}
              >
                {isZh ? "绑定账号" : "Link Account"}
              </button>
            )
          )}
          {onNewDraft && (
            <button
              className="mac-btn"
              disabled={busy}
              onClick={() => onNewDraft(platform)}
            >
              {isZh ? "新建草稿" : "New Draft"}
            </button>
          )}
          <button
            className="mac-btn primary"
            onClick={() => onOpenPromoForPlatform(platform)}
          >
            <Icons.Sparkles size={14} />
            <span>{t.btnDraftFor(pText.shortName)}</span>
          </button>
        </div>
      </section>

      {account?.lastError && <div className="mac-alert danger">{account.lastError}</div>}

      {/* Module Quick Stats + Platform Daily Quota */}
      <div className="module-mini-stats">
        <div className="mini-stat">
          <span className="mini-stat-label">{t.statDrafts}</span>
          <span className="mini-stat-val">{platformDrafts.length}</span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">{t.statPendingApprovals}</span>
          <span
            className="mini-stat-val"
            style={{ color: platformApprovals.length ? "var(--warn)" : undefined }}
          >
            {platformApprovals.length}
          </span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">{t.statInboxComments}</span>
          <span className="mini-stat-val">{platformInbox.length}</span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">{t.statAuditEvents}</span>
          <span className="mini-stat-val">{platformAudit.length}</span>
        </div>
      </div>

      {quota && <QuotaMeter quotas={[quota]} lang={locale} compact />}

      {/* macOS Segmented Control for Module Sub-Views */}
      <div className="mac-between">
        <div className="mac-segmented" role="tablist" aria-label={pText.name}>
          <button
            role="tab"
            aria-selected={subTab === "drafts"}
            className={`seg-btn ${subTab === "drafts" ? "active" : ""}`}
            onClick={() => setSubTab("drafts")}
          >
            {t.subTabDrafts} <span className="seg-count">{platformDrafts.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={subTab === "approvals"}
            className={`seg-btn ${subTab === "approvals" ? "active" : ""}`}
            onClick={() => setSubTab("approvals")}
          >
            {t.subTabApprovals} <span className="seg-count">{platformApprovals.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={subTab === "inbox"}
            className={`seg-btn ${subTab === "inbox" ? "active" : ""}`}
            onClick={() => setSubTab("inbox")}
          >
            {t.subTabInbox} <span className="seg-count">{platformInbox.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={subTab === "audit"}
            className={`seg-btn ${subTab === "audit" ? "active" : ""}`}
            onClick={() => setSubTab("audit")}
          >
            {t.subTabAudit} <span className="seg-count">{platformAudit.length}</span>
          </button>
        </div>
      </div>

      {/* Sub-tab: Drafts */}
      {subTab === "drafts" &&
        (platformDrafts.length === 0 ? (
          <div className="mac-card mac-empty">
            {t.emptyPlatformDrafts(pText.name, pText.shortName)}
          </div>
        ) : (
          <div className="mac-grid-2">
            {platformDrafts.map((d) => (
              <article key={d.id} className="mac-card mac-stack-sm">
                <div className="mac-between">
                  <span className="mac-pill neutral">{d.approvalTier}</span>
                  <span
                    className={`mac-pill ${
                      d.status === "published" || d.status === "draft_pushed"
                        ? "ok"
                        : d.status === "failed" || d.status === "rejected"
                          ? "danger"
                          : "warn"
                    }`}
                  >
                    {translateStatus(t, d.status)}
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
                  <div className="mac-alert warn">{d.warnings.join(" | ")}</div>
                )}
                <div className="mac-row" style={{ gap: 6, flexWrap: "wrap", paddingTop: 4 }}>
                  {onEditDraft && (
                    <button
                      className="mac-btn subtle"
                      disabled={busy}
                      onClick={() => onEditDraft(d)}
                    >
                      {isZh ? "编辑" : "Edit"}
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
                      <span>{isZh ? "复制" : "Copy"}</span>
                    </button>
                  )}
                  {onResubmitDraft &&
                    d.status !== "published" &&
                    d.status !== "pending_approval" && (
                      <button
                        className="mac-btn"
                        disabled={busy}
                        onClick={() => void onResubmitDraft(d.id).catch(() => {})}
                      >
                        {isZh ? "重提审批" : "Resubmit"}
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
        ))}

      {/* Sub-tab: Approvals */}
      {subTab === "approvals" &&
        (platformApprovals.length === 0 ? (
          <div className="mac-card mac-empty">{t.emptyPlatformApprovals(pText.name)}</div>
        ) : (
          <div className="mac-stack-sm">
            {platformApprovals.map((item) => {
              const defaultReply =
                typeof item.payloadJson.replyText === "string"
                  ? item.payloadJson.replyText
                  : "";
              const overrideVal = replyOverrides[item.id] ?? defaultReply;
              const actionLabel = t.actionTypeMap[item.actionType] ?? item.actionType;
              return (
                <article key={item.id} className="mac-card mac-stack-sm">
                  <div className="mac-between">
                    <div className="mac-row">
                      <span className="mac-pill neutral">{actionLabel}</span>
                      <span className="mac-pill warn">{item.tier}</span>
                    </div>
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ fontSize: 14 }}>{item.summary}</div>
                  {item.actionType === "reply_comment" && (
                    <div>
                      <label className="mac-label">{t.editableReplyLabel}</label>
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
                    <div className="mac-alert warn">{item.warnings.join(" | ")}</div>
                  )}
                  <div className="mac-row">
                    <button
                      className="mac-btn ok"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await api.approveAction(
                            item.id,
                            `Approved in ${meta.name} module`,
                            item.actionType === "reply_comment" ? overrideVal : undefined
                          );
                          return t.noticeExecuted(actionLabel, pText.name);
                        }).catch(() => {})
                      }
                    >
                      <Icons.Check size={14} />
                      <span>{t.btnApproveExecute}</span>
                    </button>
                    <button
                      className="mac-btn danger"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await api.rejectAction(
                            item.id,
                            `Rejected in ${meta.name} module`
                          );
                          return t.noticeRejected(item.id);
                        }).catch(() => {})
                      }
                    >
                      {t.btnReject}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ))}

      {/* Sub-tab: Inbox */}
      {subTab === "inbox" && (
        <div className="mac-stack-sm">
          <div className="mac-card mac-stack-sm">
            <div className="mac-label" style={{ marginBottom: 0 }}>
              {t.simulatePlatformCommentTitle(pText.name)}
            </div>
            <div className="mac-row">
              <input
                className="mac-input"
                style={{ flex: 1 }}
                value={simText}
                onChange={(e) => setSimText(e.target.value)}
                placeholder={t.simulatePlatformPlaceholder(pText.name)}
              />
              <button
                className="mac-btn primary"
                disabled={busy || !simText.trim()}
                onClick={() =>
                  void runAction(async () => {
                    const c = await api.ingestComment({
                      accountId: account?.id ?? `demo-${platform}`,
                      platform,
                      externalCommentId: `sim-${Date.now()}`,
                      externalPostId: "demo-post",
                      externalPostTitle: "SocialPilot v0.1",
                      authorHandle: "@fan_tester",
                      authorName: "Fan Tester",
                      body: simText,
                    });
                    await api.triageOne(c.id);
                    return t.noticeIngestedOne(pText.name);
                  }).catch(() => {})
                }
              >
                {t.btnIngestTriage}
              </button>
            </div>
          </div>

          {platformInbox.length === 0 ? (
            <div className="mac-card mac-empty">{t.emptyPlatformInbox(pText.name)}</div>
          ) : (
            platformInbox.map((c) => (
              <article key={c.id} className="mac-card mac-stack-sm">
                <div className="mac-between">
                  <div className="mac-row">
                    <strong>{c.authorName}</strong>
                    <span className="mac-muted">{c.authorHandle}</span>
                    {c.category && <span className="mac-pill neutral">{c.category}</span>}
                  </div>
                  <div className="mac-row">
                    <span
                      className={`mac-pill ${
                        c.approvalTier === "L2_BLOCKED"
                          ? "danger"
                          : c.approvalTier === "L0_AUTO"
                            ? "ok"
                            : "warn"
                      }`}
                    >
                      {c.approvalTier}
                    </span>
                    <span className="mac-pill neutral">{translateStatus(t, c.status)}</span>
                  </div>
                </div>
                <div style={{ fontSize: 14 }}>{c.body}</div>
                {c.injectionRisk && (
                  <div className="mac-alert danger">
                    {t.injectionBlockedPrefix}
                    {c.injectionReason ?? t.injectionFallbackReason}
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
                  {c.status !== "replied" && (
                    <button
                      className="mac-btn subtle"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await api.triageOne(c.id);
                          return isZh ? "已重新分诊该评论。" : "Re-triaged comment.";
                        }).catch(() => {})
                      }
                    >
                      {isZh ? "重新分诊" : "Triage"}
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
      )}

      {/* Sub-tab: Audit */}
      {subTab === "audit" && (
        <div className="mac-card mac-stack-sm">
          {platformAudit.length === 0 ? (
            <div className="mac-empty" style={{ padding: 12 }}>
              {t.emptyPlatformAudit(pText.name)}
            </div>
          ) : (
            platformAudit.map((entry) => (
              <div key={entry.id} className="audit-row">
                <div className="mac-row">
                  <span className={`mac-pill ${entry.status === "ok" ? "ok" : "danger"}`}>
                    {translateStatus(t, entry.status)}
                  </span>
                  <strong style={{ fontSize: 13 }}>{entry.action}</strong>
                  <span className="mac-muted" style={{ fontSize: 12 }}>
                    {t.byActor(entry.actor)}
                  </span>
                </div>
                <span className="mac-muted" style={{ fontSize: 12 }}>
                  {new Date(entry.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
