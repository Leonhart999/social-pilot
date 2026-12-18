import React, { useCallback, useEffect, useState } from "react";
import {
  api,
  type ApprovalItem,
  type AuditLogEntry,
  type DashboardSummary,
  type InboxComment,
  type PersonaProfile,
  type PlatformId,
  type PostDraft,
  type SocialAccount,
} from "./api";

type TabId = "overview" | "promo" | "inbox" | "approvals" | "settings";

const PLATFORM_LABELS: Record<PlatformId, string> = {
  x: "X (Twitter)",
  bluesky: "Bluesky",
  xiaohongshu: "Xiaohongshu",
  zhihu: "Zhihu",
  bilibili: "Bilibili",
  wechat_mp: "WeChat MP",
};

const ALL_PLATFORMS: PlatformId[] = [
  "x",
  "bluesky",
  "xiaohongshu",
  "zhihu",
  "bilibili",
  "wechat_mp",
];

export function App() {
  const [tab, setTab] = useState<TabId>("overview");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [drafts, setDrafts] = useState<PostDraft[]>([]);
  const [inbox, setInbox] = useState<InboxComment[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [audit, setAudit] = useState<AuditLogEntry[]>([]);
  const [personas, setPersonas] = useState<PersonaProfile[]>([]);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  // Promo form state
  const [promoTitle, setPromoTitle] = useState("SocialPilot v0.1 — Local-First AI Social Control Plane");
  const [promoSummary, setPromoSummary] = useState(
    "Manage X, Bluesky, Xiaohongshu, Zhihu, Bilibili, and WeChat MP from one local SQLite hub with MCP and prompt-injection guardrails."
  );
  const [promoUrl, setPromoUrl] = useState("https://github.com/Leonhart999/social-pilot");
  const [promoHighlights, setPromoHighlights] = useState(
    "Dual-channel Official OAuth + Chrome Extension Bridge\nBuilt-in L0/L1/L2 Human-in-the-Loop Approval Queue\nUnified MCP Server for Claude Code and OpenClaw"
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>([
    "x",
    "xiaohongshu",
    "zhihu",
    "wechat_mp",
  ]);

  // Comment simulation state
  const [simCommentText, setSimCommentText] = useState(
    "Does this work with Xiaohongshu without Docker or server IPs?"
  );
  const [simPlatform, setSimPlatform] = useState<PlatformId>("xiaohongshu");

  // Reply override map for Approval Queue
  const [replyOverrides, setReplyOverrides] = useState<Record<string, string>>({});

  // Persona editor state
  const [personaDraft, setPersonaDraft] = useState<PersonaProfile | null>(null);

  const refreshAll = useCallback(async () => {
    try {
      const [sum, accs, drs, cmt, appr, aud, pers] = await Promise.all([
        api.getDashboard(),
        api.getAccounts(),
        api.getDrafts(),
        api.getInbox(),
        api.getApprovals(),
        api.getAudit(),
        api.getPersonas(),
      ]);
      setSummary(sum);
      setAccounts(accs);
      setDrafts(drs);
      setInbox(cmt);
      setApprovals(appr);
      setAudit(aud);
      setPersonas(pers);
      if (pers[0] && !personaDraft) {
        setPersonaDraft(pers[0]);
      }
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : String(err), isError: true });
    }
  }, [personaDraft]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const runAction = async (fn: () => Promise<string>) => {
    setBusy(true);
    setNotice(null);
    try {
      const msg = await fn();
      setNotice({ text: msg });
      await refreshAll();
    } catch (err) {
      setNotice({ text: err instanceof Error ? err.message : String(err), isError: true });
    } finally {
      setBusy(false);
    }
  };

  const togglePlatform = (p: PlatformId) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const pendingApprovals = approvals.filter((a) => a.status === "pending");

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        "social-pilot": {
          command: "node",
          args: ["D:/AI/projects/social-pilot/dist/mcp/server.js"],
          env: {
            SOCIAL_PILOT_DB: "D:/AI/projects/social-pilot/data/social-pilot.sqlite",
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <h1>SocialPilot</h1>
          <p>Local-First AI Social Hub</p>
        </div>

        <button className={`nav-btn ${tab === "overview" ? "active" : ""}`} onClick={() => setTab("overview")}>
          <span>Overview &amp; Accounts</span>
          <span className="badge">{accounts.length}</span>
        </button>
        <button className={`nav-btn ${tab === "promo" ? "active" : ""}`} onClick={() => setTab("promo")}>
          <span>Work-to-Promo Studio</span>
          <span className="badge">{drafts.length}</span>
        </button>
        <button className={`nav-btn ${tab === "inbox" ? "active" : ""}`} onClick={() => setTab("inbox")}>
          <span>Comment Inbox</span>
          <span className="badge">{inbox.length}</span>
        </button>
        <button className={`nav-btn ${tab === "approvals" ? "active" : ""}`} onClick={() => setTab("approvals")}>
          <span>Approval Queue</span>
          <span className={`badge ${pendingApprovals.length ? "warn" : ""}`}>{pendingApprovals.length}</span>
        </button>
        <button className={`nav-btn ${tab === "settings" ? "active" : ""}`} onClick={() => setTab("settings")}>
          <span>Persona &amp; MCP</span>
        </button>

        <div style={{ marginTop: "auto", paddingTop: 16 }}>
          <div className="muted" style={{ fontSize: 12 }}>
            LLM: <strong>{summary?.llmMode ?? "..."}</strong>
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            Bridge clients: <strong>{summary?.bridgeConnectedClients ?? 0}</strong>
          </div>
        </div>
      </aside>

      <main className="main">
        {notice && <div className={`notice ${notice.isError ? "error" : ""}`}>{notice.text}</div>}

        {tab === "overview" && (
          <>
            <div className="header-row">
              <h2>Overview &amp; Connected Accounts</h2>
              <button className="btn" onClick={() => void refreshAll()} disabled={busy}>
                Refresh
              </button>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-label">Pending Approvals</div>
                <div className="kpi-value">{summary?.pendingApprovals ?? 0}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Published / Pushed</div>
                <div className="kpi-value">{summary?.draftsPublished ?? 0}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Inbox Items</div>
                <div className="kpi-value">{summary?.inboxUnreadOrTriaged ?? 0}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Blocked Injections</div>
                <div className="kpi-value" style={{ color: "var(--danger)" }}>
                  {summary?.blockedThreats ?? 0}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Bridge Extensions</div>
                <div className="kpi-value">{summary?.bridgeConnectedClients ?? 0}</div>
              </div>
            </div>

            <div className="grid-2">
              {accounts.map((acc) => (
                <div key={acc.id} className="card stack">
                  <div className="between">
                    <div>
                      <strong>{PLATFORM_LABELS[acc.platform]}</strong>
                      <div className="muted">{acc.displayName} ({acc.handle})</div>
                    </div>
                    <div className="row">
                      <span className={`badge ${acc.channel === "official_api" ? "accent" : ""}`}>
                        {acc.channel === "official_api" ? "Official API" : "Browser Bridge"}
                      </span>
                      <span
                        className={`badge ${
                          acc.status === "connected" ? "ok" : acc.status === "error" ? "danger" : "warn"
                        }`}
                      >
                        {acc.status}
                      </span>
                    </div>
                  </div>
                  {acc.lastError && <div className="danger-box">{acc.lastError}</div>}
                  <div className="row">
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await api.verifyAccount(acc.id);
                          return `Verified auth status for ${PLATFORM_LABELS[acc.platform]}.`;
                        })
                      }
                    >
                      Verify Auth
                    </button>
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await api.syncComments(acc.id);
                          return `Synced comments for ${PLATFORM_LABELS[acc.platform]}.`;
                        })
                      }
                    >
                      Sync Comments
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "promo" && (
          <div className="stack">
            <div className="header-row">
              <h2>Work-to-Promo Studio</h2>
            </div>

            <div className="card stack">
              <div>
                <label>Project / Release Title</label>
                <input value={promoTitle} onChange={(e) => setPromoTitle(e.target.value)} />
              </div>
              <div>
                <label>Core Summary</label>
                <textarea rows={3} value={promoSummary} onChange={(e) => setPromoSummary(e.target.value)} />
              </div>
              <div>
                <label>Project URL (moved to reply on X to avoid $0.20 link surcharge)</label>
                <input value={promoUrl} onChange={(e) => setPromoUrl(e.target.value)} />
              </div>
              <div>
                <label>Highlights (one per line)</label>
                <textarea
                  rows={3}
                  value={promoHighlights}
                  onChange={(e) => setPromoHighlights(e.target.value)}
                />
              </div>
              <div>
                <label>Target Platforms</label>
                <div className="row">
                  {ALL_PLATFORMS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`btn ${selectedPlatforms.includes(p) ? "primary" : ""}`}
                      onClick={() => togglePlatform(p)}
                    >
                      {PLATFORM_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <button
                  className="btn primary"
                  disabled={busy || selectedPlatforms.length === 0}
                  onClick={() =>
                    void runAction(async () => {
                      const res = await api.generatePromo({
                        title: promoTitle,
                        summary: promoSummary,
                        url: promoUrl,
                        highlights: promoHighlights
                          .split("\n")
                          .map((l) => l.trim())
                          .filter(Boolean),
                        targetPlatforms: selectedPlatforms,
                      });
                      return `Generated ${res.drafts.length} platform-native drafts (${res.model}) and queued ${res.approvals.length} for L1 approval.`;
                    })
                  }
                >
                  Generate Platform-Native Drafts
                </button>
              </div>
            </div>

            <div className="grid-2">
              {drafts
                .slice()
                .reverse()
                .map((d) => (
                  <div key={d.id} className="card stack">
                    <div className="between">
                      <strong>{PLATFORM_LABELS[d.platform]}</strong>
                      <div className="row">
                        <span className="badge">{d.approvalTier}</span>
                        <span className={`badge ${d.status === "published" || d.status === "draft_pushed" ? "ok" : "warn"}`}>
                          {d.status}
                        </span>
                      </div>
                    </div>
                    {d.title && (
                      <div>
                        <span className="muted">Title ({d.title.length} chars): </span>
                        <strong>{d.title}</strong>
                      </div>
                    )}
                    <div style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{d.body}</div>
                    {d.followUpComment && (
                      <div className="muted" style={{ fontSize: 12 }}>
                        Follow-up reply: {d.followUpComment}
                      </div>
                    )}
                    {d.warnings.length > 0 && (
                      <div className="warn-box">{d.warnings.join(" | ")}</div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {tab === "inbox" && (
          <div className="stack">
            <div className="header-row">
              <h2>Unified Comment Inbox</h2>
              <div className="row">
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() =>
                    void runAction(async () => {
                      const res = await api.triageAll(false);
                      return `Triaged ${res.processed} comments: ${res.approvalsCreated} reply drafts queued, ${res.blocked} blocked.`;
                    })
                  }
                >
                  Triage All New Comments
                </button>
              </div>
            </div>

            <div className="card stack">
              <strong>Simulate Incoming Fan Comment (Test Triage &amp; Prompt-Injection Guardrail)</strong>
              <div className="row">
                <select
                  style={{ width: 180 }}
                  value={simPlatform}
                  onChange={(e) => setSimPlatform(e.target.value as PlatformId)}
                >
                  {ALL_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {PLATFORM_LABELS[p]}
                    </option>
                  ))}
                </select>
                <input
                  style={{ flex: 1 }}
                  value={simCommentText}
                  onChange={(e) => setSimCommentText(e.target.value)}
                  placeholder="Enter a test comment or prompt injection attempt..."
                />
                <button
                  className="btn"
                  disabled={busy || !simCommentText.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      const c = await api.ingestComment({
                        accountId: `demo-${simPlatform}`,
                        platform: simPlatform,
                        externalCommentId: `sim-${Date.now()}`,
                        externalPostId: "demo-post",
                        externalPostTitle: "SocialPilot v0.1",
                        authorHandle: "@fan_tester",
                        authorName: "Fan Tester",
                        body: simCommentText,
                      });
                      await api.triageOne(c.id);
                      return `Ingested and triaged test comment on ${PLATFORM_LABELS[simPlatform]}.`;
                    })
                  }
                >
                  Ingest &amp; Triage
                </button>
              </div>
            </div>

            <div className="stack">
              {inbox
                .slice()
                .reverse()
                .map((c) => (
                  <div key={c.id} className="card stack">
                    <div className="between">
                      <div className="row">
                        <strong>{c.authorName}</strong>
                        <span className="muted">{c.authorHandle}</span>
                        <span className="badge accent">{PLATFORM_LABELS[c.platform]}</span>
                        {c.category && <span className="badge">{c.category}</span>}
                      </div>
                      <div className="row">
                        <span
                          className={`badge ${
                            c.approvalTier === "L2_BLOCKED"
                              ? "danger"
                              : c.approvalTier === "L0_AUTO"
                                ? "ok"
                                : "warn"
                          }`}
                        >
                          {c.approvalTier}
                        </span>
                        <span className="badge">{c.status}</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 14 }}>{c.body}</div>
                    {c.injectionRisk && (
                      <div className="danger-box">
                        Prompt Injection Blocked: {c.injectionReason ?? "Suspicious instruction pattern"}
                      </div>
                    )}
                    {c.suggestedReply && (
                      <div className="warn-box" style={{ color: "#e2e8f0" }}>
                        <strong>AI Suggested Reply:</strong> {c.suggestedReply}
                      </div>
                    )}
                    {c.repliedText && (
                      <div className="badge ok" style={{ alignSelf: "flex-start" }}>
                        Replied: {c.repliedText}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {tab === "approvals" && (
          <div className="stack">
            <div className="header-row">
              <h2>Human-in-the-Loop Approval Queue</h2>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="card muted">No pending approvals. Generate drafts or triage comments to queue actions.</div>
            ) : (
              pendingApprovals.map((item) => {
                const defaultReply =
                  typeof item.payloadJson.replyText === "string" ? item.payloadJson.replyText : "";
                const overrideVal = replyOverrides[item.id] ?? defaultReply;
                return (
                  <div key={item.id} className="card stack">
                    <div className="between">
                      <div className="row">
                        <span className="badge accent">{PLATFORM_LABELS[item.platform]}</span>
                        <span className="badge">{item.actionType}</span>
                        <span className="badge warn">{item.tier}</span>
                      </div>
                      <span className="muted">{new Date(item.createdAt).toLocaleString()}</span>
                    </div>
                    <div>{item.summary}</div>
                    {item.actionType === "reply_comment" && (
                      <div>
                        <label>Editable Reply Text</label>
                        <textarea
                          rows={2}
                          value={overrideVal}
                          onChange={(e) =>
                            setReplyOverrides((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                        />
                      </div>
                    )}
                    {item.warnings.length > 0 && (
                      <div className="warn-box">{item.warnings.join(" | ")}</div>
                    )}
                    <div className="row">
                      <button
                        className="btn ok"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await api.approveAction(
                              item.id,
                              "Approved via Web Console",
                              item.actionType === "reply_comment" ? overrideVal : undefined
                            );
                            return `Executed ${item.actionType} on ${PLATFORM_LABELS[item.platform]}.`;
                          })
                        }
                      >
                        Approve &amp; Execute
                      </button>
                      <button
                        className="btn danger"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await api.rejectAction(item.id, "Rejected via Web Console");
                            return `Rejected ${item.id}.`;
                          })
                        }
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })
            )}

            <h3 style={{ marginTop: 18, marginBottom: 4 }}>Recent Audit Log</h3>
            <div className="card stack">
              {audit.length === 0 ? (
                <div className="muted">No audit entries yet.</div>
              ) : (
                audit.slice(0, 25).map((entry) => (
                  <div key={entry.id} className="between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 8 }}>
                    <div className="row">
                      <span className={`badge ${entry.status === "ok" ? "ok" : "danger"}`}>{entry.status}</span>
                      <strong>{entry.action}</strong>
                      {entry.platform && <span className="badge">{entry.platform}</span>}
                      <span className="muted">by {entry.actor}</span>
                    </div>
                    <span className="muted" style={{ fontSize: 12 }}>
                      {new Date(entry.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="stack">
            <div className="header-row">
              <h2>Persona, Guardrails &amp; MCP Setup</h2>
            </div>

            {personaDraft && (
              <div className="card stack">
                <strong>Active Persona: {personaDraft.name}</strong>
                <div>
                  <label>Persona Name</label>
                  <input
                    value={personaDraft.name}
                    onChange={(e) => setPersonaDraft({ ...personaDraft, name: e.target.value })}
                  />
                </div>
                <div>
                  <label>Bio</label>
                  <input
                    value={personaDraft.bio}
                    onChange={(e) => setPersonaDraft({ ...personaDraft, bio: e.target.value })}
                  />
                </div>
                <div>
                  <label>Tone Guidelines</label>
                  <textarea
                    rows={2}
                    value={personaDraft.toneGuidelines}
                    onChange={(e) => setPersonaDraft({ ...personaDraft, toneGuidelines: e.target.value })}
                  />
                </div>
                <div>
                  <label>Project FAQ / Grounding Facts (used by Comment Reply Agent)</label>
                  <textarea
                    rows={3}
                    value={personaDraft.projectFaq}
                    onChange={(e) => setPersonaDraft({ ...personaDraft, projectFaq: e.target.value })}
                  />
                </div>
                <div>
                  <label>Custom Banned Words (comma-separated)</label>
                  <input
                    value={personaDraft.bannedWords.join(", ")}
                    onChange={(e) =>
                      setPersonaDraft({
                        ...personaDraft,
                        bannedWords: e.target.value
                          .split(",")
                          .map((w) => w.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </div>
                <div>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await api.updatePersona(personaDraft.id, personaDraft);
                        return "Saved persona & guardrail settings.";
                      })
                    }
                  >
                    Save Persona
                  </button>
                </div>
              </div>
            )}

            <div className="card stack">
              <strong>Connect Claude Code / Codex / OpenClaw via Unified MCP</strong>
              <p className="muted" style={{ margin: 0 }}>
                Add this snippet to your MCP configuration to let AI agents adapt projects, read comments, and queue posts directly:
              </p>
              <pre>{mcpSnippet}</pre>
            </div>

            <div className="card stack">
              <strong>Chrome / Edge Browser Bridge Extension</strong>
              <p className="muted" style={{ margin: 0 }}>
                Open <code>chrome://extensions</code> (or <code>edge://extensions</code>), enable Developer Mode, click{" "}
                <strong>Load unpacked</strong>, and select <code>D:\AI\projects\social-pilot\extension</code>. Keep your
                Xiaohongshu, Zhihu, or Bilibili tab logged in — the extension connects automatically to{" "}
                <code>ws://127.0.0.1:4318/bridge</code>.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
