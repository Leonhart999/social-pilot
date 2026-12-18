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
  uiMode?: "creator" | "pro";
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

const CREATOR_RULE_HINTS: Record<Locale, Record<PlatformId, string>> = {
  zh: {
    x: "280 字以内 · 链接自动放到首条评论",
    bluesky: "300 字以内 · 支持图文动态",
    xiaohongshu: "标题 20 字以内 · 正文 1000 字以内",
    zhihu: "适合长文干货分享与想法动态",
    bilibili: "视频动态更新 · 社区互动友好口吻",
    wechat_mp: "自动排版并保存到公众号草稿箱",
  },
  en: {
    x: "Up to 280 chars · Links moved to first reply automatically",
    bluesky: "Up to 300 chars · Text and photo posts",
    xiaohongshu: "Title up to 20 chars · Body up to 1000 chars",
    zhihu: "Long-form posts and quick thoughts",
    bilibili: "Video dynamic updates & community engagement",
    wechat_mp: "Formatted and saved to your WeChat Drafts",
  },
};

function getCreatorAccountStatus(isZh: boolean, status?: string | null): string {
  if (status === "connected") return isZh ? "已就绪" : "Ready";
  if (status === "error") return isZh ? "连接异常" : "Connection Issue";
  if (status === "expired") return isZh ? "需重新登录" : "Sign-in Needed";
  return isZh ? "未连接" : "Not Connected";
}

function getCreatorDraftStatus(isZh: boolean, status: string): string {
  const map: Record<string, [string, string]> = {
    draft: ["草稿", "Draft"],
    pending_approval: ["待你确认", "Ready to Review"],
    published: ["已发布", "Published"],
    draft_pushed: ["已存草稿箱", "Saved to Drafts"],
    failed: ["发送失败", "Failed"],
    rejected: ["已取消", "Cancelled"],
  };
  const pair = map[status];
  if (!pair) return status;
  return isZh ? pair[0] : pair[1];
}

function getCreatorTierLabel(isZh: boolean, tier: string): string {
  if (tier === "L2_BLOCKED") return isZh ? "已自动拦截异常" : "Auto-Blocked";
  if (tier === "L0_AUTO") return isZh ? "自动处理" : "Auto";
  return isZh ? "待确认" : "Needs Review";
}

function getCreatorInboxStatus(isZh: boolean, status: string): string {
  const map: Record<string, [string, string]> = {
    new: ["新评论", "New"],
    triaged: ["AI 已草拟回复", "Reply Drafted"],
    reply_pending_approval: ["待你确认回复", "Reply Pending"],
    replied: ["已回复", "Replied"],
    blocked: ["已自动拦截", "Auto-Blocked"],
    ignored: ["已忽略", "Ignored"],
  };
  const pair = map[status];
  if (!pair) return status;
  return isZh ? pair[0] : pair[1];
}

export function PlatformModuleView({
  platform,
  uiMode = "creator",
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
  const isPro = uiMode === "pro";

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

  useEffect(() => {
    if (!isPro && subTab === "audit") {
      setSubTab("drafts");
    }
  }, [isPro, subTab]);

  const activeSubTab: ModuleSubTab = !isPro && subTab === "audit" ? "drafts" : subTab;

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

  const channelType = account?.channel ?? meta.channelType;
  const channelLabel = isPro
    ? channelType === "official_api"
      ? t.officialApi
      : t.browserBridge
    : channelType === "official_api"
      ? isZh
        ? "账号直连"
        : "Direct Account"
      : isZh
        ? "浏览器小助手"
        : "Browser Helper";

  const heroStatusText = isPro
    ? translateStatus(t, account?.status)
    : getCreatorAccountStatus(isZh, account?.status);

  const heroRuleHint = isPro ? pText.ruleHint : CREATOR_RULE_HINTS[locale][platform];

  return (
    <div className="mac-stack">
      {/* Module Header Card */}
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
                {heroStatusText}
              </span>
              <span className="mac-pill neutral">{channelLabel}</span>
            </div>
            <div className="mac-muted" style={{ marginTop: 3 }}>
              {account ? `${account.displayName} (${account.handle})` : t.noAccountLinked} ·{" "}
              {heroRuleHint}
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
                    return isPro
                      ? t.noticeVerified(pText.name)
                      : isZh
                        ? `${pText.name} 连接状态正常。`
                        : `${pText.name} connection checked.`;
                  }).catch(() => {})
                }
              >
                {isPro ? t.btnVerifyAuth : isZh ? "检查连接" : "Check Connection"}
              </button>
              <button
                className="mac-btn"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await api.syncComments(account.id);
                    return isPro
                      ? t.noticeSynced(pText.name)
                      : isZh
                        ? `已拉取 ${pText.name} 的最新评论。`
                        : `Fetched latest comments for ${pText.name}.`;
                  }).catch(() => {})
                }
              >
                {isPro ? t.btnSyncComments : isZh ? "拉取新评论" : "Fetch Comments"}
              </button>
              {onEditAccount && (
                <button
                  className="mac-btn subtle"
                  disabled={busy}
                  onClick={() => onEditAccount(account)}
                >
                  {isPro
                    ? isZh
                      ? "编辑账号"
                      : "Edit Account"
                    : isZh
                      ? "账号设置"
                      : "Account Settings"}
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
                {isZh ? "绑定账号" : "Connect Account"}
              </button>
            )
          )}
          {onNewDraft && (
            <button
              className="mac-btn"
              disabled={busy}
              onClick={() => onNewDraft(platform)}
            >
              {isPro
                ? isZh
                  ? "新建草稿"
                  : "New Draft"
                : isZh
                  ? "直接写草稿"
                  : "Quick Draft"}
            </button>
          )}
          <button
            className="mac-btn primary"
            onClick={() => onOpenPromoForPlatform(platform)}
          >
            <Icons.Sparkles size={14} />
            <span>
              {isPro
                ? t.btnDraftFor(pText.shortName)
                : isZh
                  ? "写一条新内容"
                  : "Create New Post"}
            </span>
          </button>
        </div>
      </section>

      {account?.lastError && <div className="mac-alert danger">{account.lastError}</div>}

      {/* Module Quick Stats + Platform Daily Quota (Pro Mode only) */}
      <div className="module-mini-stats">
        <div className="mini-stat">
          <span className="mini-stat-label">
            {isPro ? t.statDrafts : isZh ? "内容草稿" : "Drafts"}
          </span>
          <span className="mini-stat-val">{platformDrafts.length}</span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">
            {isPro ? t.statPendingApprovals : isZh ? "待确认" : "Ready to Post"}
          </span>
          <span
            className="mini-stat-val"
            style={{ color: platformApprovals.length ? "var(--warn)" : undefined }}
          >
            {platformApprovals.length}
          </span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">
            {isPro ? t.statInboxComments : isZh ? "粉丝评论" : "Fan Comments"}
          </span>
          <span className="mini-stat-val">{platformInbox.length}</span>
        </div>
        {isPro && (
          <div className="mini-stat">
            <span className="mini-stat-label">{t.statAuditEvents}</span>
            <span className="mini-stat-val">{platformAudit.length}</span>
          </div>
        )}
      </div>

      {isPro && quota && <QuotaMeter quotas={[quota]} lang={locale} compact />}

      {/* Segmented Control for Module Sub-Views */}
      <div className="mac-between">
        <div className="mac-segmented" role="tablist" aria-label={pText.name}>
          <button
            role="tab"
            aria-selected={activeSubTab === "drafts"}
            className={`seg-btn ${activeSubTab === "drafts" ? "active" : ""}`}
            onClick={() => setSubTab("drafts")}
          >
            {isPro ? t.subTabDrafts : isZh ? "内容草稿" : "Drafts"}{" "}
            <span className="seg-count">{platformDrafts.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={activeSubTab === "approvals"}
            className={`seg-btn ${activeSubTab === "approvals" ? "active" : ""}`}
            onClick={() => setSubTab("approvals")}
          >
            {isPro ? t.subTabApprovals : isZh ? "待确认" : "Ready to Post"}{" "}
            <span className="seg-count">{platformApprovals.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={activeSubTab === "inbox"}
            className={`seg-btn ${activeSubTab === "inbox" ? "active" : ""}`}
            onClick={() => setSubTab("inbox")}
          >
            {isPro ? t.subTabInbox : isZh ? "粉丝评论" : "Fan Comments"}{" "}
            <span className="seg-count">{platformInbox.length}</span>
          </button>
          {isPro && (
            <button
              role="tab"
              aria-selected={activeSubTab === "audit"}
              className={`seg-btn ${activeSubTab === "audit" ? "active" : ""}`}
              onClick={() => setSubTab("audit")}
            >
              {t.subTabAudit} <span className="seg-count">{platformAudit.length}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-tab: Drafts */}
      {activeSubTab === "drafts" &&
        (platformDrafts.length === 0 ? (
          <div className="mac-card mac-empty">
            {isPro
              ? t.emptyPlatformDrafts(pText.name, pText.shortName)
              : isZh
                ? `${pText.name} 还没有内容草稿，点击右上角「写一条新内容」即可开始。`
                : `No drafts for ${pText.name} yet. Click "Create New Post" above to get started.`}
          </div>
        ) : (
          <div className="mac-grid-2">
            {platformDrafts.map((d) => (
              <article key={d.id} className="mac-card mac-stack-sm">
                <div className="mac-between">
                  {isPro ? (
                    <span className="mac-pill neutral">{d.approvalTier}</span>
                  ) : (
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      {new Date(d.createdAt).toLocaleString()}
                    </span>
                  )}
                  <span
                    className={`mac-pill ${
                      d.status === "published" || d.status === "draft_pushed"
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
                  <div className="mac-alert warn">{d.warnings.join(" | ")}</div>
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
                    d.status !== "published" &&
                    d.status !== "pending_approval" && (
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
        ))}

      {/* Sub-tab: Approvals */}
      {activeSubTab === "approvals" &&
        (platformApprovals.length === 0 ? (
          <div className="mac-card mac-empty">
            {isPro
              ? t.emptyPlatformApprovals(pText.name)
              : isZh
                ? `${pText.name} 目前没有待确认的内容。`
                : `Nothing waiting for review on ${pText.name}.`}
          </div>
        ) : (
          <div className="mac-stack-sm">
            {platformApprovals.map((item) => {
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
                        {isPro ? item.tier : getCreatorTierLabel(isZh, item.tier)}
                      </span>
                    </div>
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ fontSize: 14 }}>{item.summary}</div>
                  {item.actionType === "reply_comment" && (
                    <div>
                      <label className="mac-label">
                        {isPro
                          ? t.editableReplyLabel
                          : isZh
                            ? "发送前可以修改回复内容"
                            : "Edit reply before sending"}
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
                          return isPro
                            ? t.noticeExecuted(actionLabel, pText.name)
                            : isZh
                              ? `已在 ${pText.name} 确认执行「${actionLabel}」。`
                              : `Confirmed "${actionLabel}" on ${pText.name}.`;
                        }).catch(() => {})
                      }
                    >
                      <Icons.Check size={14} />
                      <span>
                        {isPro ? t.btnApproveExecute : isZh ? "确认发送" : "Confirm & Post"}
                      </span>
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
        ))}

      {/* Sub-tab: Inbox */}
      {activeSubTab === "inbox" && (
        <div className="mac-stack-sm">
          {isPro && (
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
          )}

          {platformInbox.length === 0 ? (
            <div className="mac-card mac-empty">
              {isPro
                ? t.emptyPlatformInbox(pText.name)
                : isZh
                  ? `${pText.name} 暂时还没有收到新的粉丝评论。`
                  : `No fan comments fetched for ${pText.name} yet.`}
            </div>
          ) : (
            platformInbox.map((c) => (
              <article key={c.id} className="mac-card mac-stack-sm">
                <div className="mac-between">
                  <div className="mac-row">
                    <strong>{c.authorName}</strong>
                    <span className="mac-muted">{c.authorHandle}</span>
                    {isPro && c.category && <span className="mac-pill neutral">{c.category}</span>}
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
                      {isPro ? c.approvalTier : getCreatorTierLabel(isZh, c.approvalTier)}
                    </span>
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
                  {c.status !== "replied" && (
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
                          ? "AI 整理并草拟回复"
                          : "Draft AI Replies"}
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

      {/* Sub-tab: Audit (Pro Mode only) */}
      {isPro && activeSubTab === "audit" && (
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

export default PlatformModuleView;
