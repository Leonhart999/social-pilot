import React, { useState } from "react";
import {
  api,
  type ApprovalItem,
  type AuditLogEntry,
  type InboxComment,
  type PlatformId,
  type PostDraft,
  type SocialAccount,
} from "../api";
import { Icons, PLATFORM_META, PlatformIcon } from "../platforms";

type ModuleSubTab = "drafts" | "approvals" | "inbox" | "audit";

interface PlatformModuleViewProps {
  platform: PlatformId;
  account?: SocialAccount;
  drafts: PostDraft[];
  approvals: ApprovalItem[];
  inbox: InboxComment[];
  audit: AuditLogEntry[];
  busy: boolean;
  theme: "light" | "dark";
  replyOverrides: Record<string, string>;
  setReplyOverrides: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  runAction: (fn: () => Promise<string>) => Promise<void>;
  onOpenPromoForPlatform: (platform: PlatformId) => void;
}

export function PlatformModuleView({
  platform,
  account,
  drafts,
  approvals,
  inbox,
  audit,
  busy,
  theme,
  replyOverrides,
  setReplyOverrides,
  runAction,
  onOpenPromoForPlatform,
}: PlatformModuleViewProps) {
  const meta = PLATFORM_META[platform];
  const [subTab, setSubTab] = useState<ModuleSubTab>("drafts");
  const [simText, setSimText] = useState(
    `How do I connect ${meta.name} in SocialPilot?`
  );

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
            <div className="mac-row" style={{ gap: 8 }}>
              <h2 className="module-title">{meta.name}</h2>
              <span className={`mac-pill ${statusClass}`}>
                <span className={`status-dot ${statusClass}`} />
                {account?.status ?? "unconfigured"}
              </span>
              <span className="mac-pill neutral">
                {meta.channelType === "official_api" ? "Official API" : "Browser Bridge"}
              </span>
            </div>
            <div className="mac-muted" style={{ marginTop: 3 }}>
              {account ? `${account.displayName} (${account.handle})` : "No account linked yet"} ·{" "}
              {meta.ruleHint}
            </div>
          </div>
        </div>

        <div className="mac-row">
          {account && (
            <>
              <button
                className="mac-btn"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await api.verifyAccount(account.id);
                    return `Verified connection for ${meta.name}.`;
                  })
                }
              >
                Verify Auth
              </button>
              <button
                className="mac-btn"
                disabled={busy}
                onClick={() =>
                  void runAction(async () => {
                    await api.syncComments(account.id);
                    return `Synced comments for ${meta.name}.`;
                  })
                }
              >
                Sync Comments
              </button>
            </>
          )}
          <button
            className="mac-btn primary"
            onClick={() => onOpenPromoForPlatform(platform)}
          >
            <Icons.Sparkles size={14} />
            <span>Draft for {meta.shortName}</span>
          </button>
        </div>
      </section>

      {account?.lastError && <div className="mac-alert danger">{account.lastError}</div>}

      {/* Module Quick Stats */}
      <div className="module-mini-stats">
        <div className="mini-stat">
          <span className="mini-stat-label">Drafts</span>
          <span className="mini-stat-val">{platformDrafts.length}</span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">Pending Approvals</span>
          <span className="mini-stat-val" style={{ color: platformApprovals.length ? "var(--warn)" : undefined }}>
            {platformApprovals.length}
          </span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">Inbox Comments</span>
          <span className="mini-stat-val">{platformInbox.length}</span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat-label">Audit Events</span>
          <span className="mini-stat-val">{platformAudit.length}</span>
        </div>
      </div>

      {/* macOS Segmented Control for Module Sub-Views */}
      <div className="mac-between">
        <div className="mac-segmented" role="tablist" aria-label={`${meta.name} module views`}>
          <button
            role="tab"
            aria-selected={subTab === "drafts"}
            className={`seg-btn ${subTab === "drafts" ? "active" : ""}`}
            onClick={() => setSubTab("drafts")}
          >
            Drafts <span className="seg-count">{platformDrafts.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={subTab === "approvals"}
            className={`seg-btn ${subTab === "approvals" ? "active" : ""}`}
            onClick={() => setSubTab("approvals")}
          >
            Approvals <span className="seg-count">{platformApprovals.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={subTab === "inbox"}
            className={`seg-btn ${subTab === "inbox" ? "active" : ""}`}
            onClick={() => setSubTab("inbox")}
          >
            Inbox <span className="seg-count">{platformInbox.length}</span>
          </button>
          <button
            role="tab"
            aria-selected={subTab === "audit"}
            className={`seg-btn ${subTab === "audit" ? "active" : ""}`}
            onClick={() => setSubTab("audit")}
          >
            Audit <span className="seg-count">{platformAudit.length}</span>
          </button>
        </div>
      </div>

      {/* Sub-tab: Drafts */}
      {subTab === "drafts" && (
        platformDrafts.length === 0 ? (
          <div className="mac-card mac-empty">
            No drafts for {meta.name} yet. Click <strong>Draft for {meta.shortName}</strong> to adapt a release or post.
          </div>
        ) : (
          <div className="mac-grid-2">
            {platformDrafts.map((d) => (
              <article key={d.id} className="mac-card mac-stack-sm">
                <div className="mac-between">
                  <span className="mac-pill neutral">{d.approvalTier}</span>
                  <span
                    className={`mac-pill ${
                      d.status === "published" || d.status === "draft_pushed" ? "ok" : "warn"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                {d.title && (
                  <div className="draft-title">
                    {d.title} <span className="mac-muted">({d.title.length} chars)</span>
                  </div>
                )}
                <div className="draft-body">{d.body}</div>
                {d.followUpComment && (
                  <div className="mac-callout">
                    <strong>Follow-up reply:</strong> {d.followUpComment}
                  </div>
                )}
                {d.warnings.length > 0 && (
                  <div className="mac-alert warn">{d.warnings.join(" | ")}</div>
                )}
              </article>
            ))}
          </div>
        )
      )}

      {/* Sub-tab: Approvals */}
      {subTab === "approvals" && (
        platformApprovals.length === 0 ? (
          <div className="mac-card mac-empty">
            No pending approvals for {meta.name}. Everything is clear.
          </div>
        ) : (
          <div className="mac-stack-sm">
            {platformApprovals.map((item) => {
              const defaultReply =
                typeof item.payloadJson.replyText === "string" ? item.payloadJson.replyText : "";
              const overrideVal = replyOverrides[item.id] ?? defaultReply;
              return (
                <article key={item.id} className="mac-card mac-stack-sm">
                  <div className="mac-between">
                    <div className="mac-row">
                      <span className="mac-pill neutral">{item.actionType}</span>
                      <span className="mac-pill warn">{item.tier}</span>
                    </div>
                    <span className="mac-muted" style={{ fontSize: 12 }}>
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ fontSize: 14 }}>{item.summary}</div>
                  {item.actionType === "reply_comment" && (
                    <div>
                      <label className="mac-label">Editable Reply Text</label>
                      <textarea
                        className="mac-input"
                        rows={2}
                        value={overrideVal}
                        onChange={(e) =>
                          setReplyOverrides((prev) => ({ ...prev, [item.id]: e.target.value }))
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
                          return `Executed ${item.actionType} on ${meta.name}.`;
                        })
                      }
                    >
                      <Icons.Check size={14} />
                      <span>Approve &amp; Execute</span>
                    </button>
                    <button
                      className="mac-btn danger"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await api.rejectAction(item.id, `Rejected in ${meta.name} module`);
                          return `Rejected ${item.id}.`;
                        })
                      }
                    >
                      Reject
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* Sub-tab: Inbox */}
      {subTab === "inbox" && (
        <div className="mac-stack-sm">
          <div className="mac-card mac-stack-sm">
            <div className="mac-label" style={{ marginBottom: 0 }}>
              Simulate {meta.name} Comment (Test Guardrail &amp; Triage)
            </div>
            <div className="mac-row">
              <input
                className="mac-input"
                style={{ flex: 1 }}
                value={simText}
                onChange={(e) => setSimText(e.target.value)}
                placeholder={`Simulate incoming ${meta.name} comment...`}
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
                    return `Ingested & triaged test comment on ${meta.name}.`;
                  })
                }
              >
                Ingest &amp; Triage
              </button>
            </div>
          </div>

          {platformInbox.length === 0 ? (
            <div className="mac-card mac-empty">No comments synced for {meta.name} yet.</div>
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
                    <span className="mac-pill neutral">{c.status}</span>
                  </div>
                </div>
                <div style={{ fontSize: 14 }}>{c.body}</div>
                {c.injectionRisk && (
                  <div className="mac-alert danger">
                    Prompt Injection Blocked: {c.injectionReason ?? "Suspicious instruction pattern"}
                  </div>
                )}
                {c.suggestedReply && (
                  <div className="mac-callout">
                    <strong>AI Suggested Reply:</strong> {c.suggestedReply}
                  </div>
                )}
                {c.repliedText && (
                  <div className="mac-pill ok" style={{ alignSelf: "flex-start" }}>
                    Replied: {c.repliedText}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {/* Sub-tab: Audit */}
      {subTab === "audit" && (
        <div className="mac-card mac-stack-sm">
          {platformAudit.length === 0 ? (
            <div className="mac-empty" style={{ padding: 12 }}>No audit logs for {meta.name} yet.</div>
          ) : (
            platformAudit.map((entry) => (
              <div key={entry.id} className="audit-row">
                <div className="mac-row">
                  <span className={`mac-pill ${entry.status === "ok" ? "ok" : "danger"}`}>
                    {entry.status}
                  </span>
                  <strong style={{ fontSize: 13 }}>{entry.action}</strong>
                  <span className="mac-muted" style={{ fontSize: 12 }}>by {entry.actor}</span>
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
