import { formatApprovalTier,formatPlatformName,formatWarningText } from "../../i18n";
import { ALL_PLATFORMS,Icons,PLATFORM_META,PlatformIcon } from "../../platforms";
import { EditIcon,TrashIcon } from "./PromoIcons";
import type { usePromoStudioView } from "./usePromoStudioView";

type Props = ReturnType<typeof usePromoStudioView>["draftListSection"];

export function DraftListSection({
  c, filteredDrafts, draftFilter, setDraftFilter, sortedDrafts, lang, selectedAccounts,
  statusLabels, isBusy, onEditDraft, handleCopyDraft, copiedId, onResubmitDraft,
  onOpenExternalUrl, onDeleteDraft,
}: Props) {
  return (
    <section
      className="mac-card mac-stack-sm"
      style={{
        background: "var(--bg-card, var(--bg-surface))",
        border: "1px solid var(--border-subtle, var(--border))",
      }}
    >
      <div className="mac-between">
        <strong style={{ fontSize: 15 }}>
          {c.draftsTitle}{" "}
          <span className="mac-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
            ({filteredDrafts.length})
          </span>
        </strong>
      </div>

      <div className="mac-segmented" role="tablist" style={{ flexWrap: "wrap" }}>
        <button
          type="button"
          role="tab"
          aria-selected={draftFilter === "all"}
          className={`seg-btn ${draftFilter === "all" ? "active" : ""}`}
          onClick={() => setDraftFilter("all")}
        >
          {c.allPlatforms}{" "}
          <span className="seg-count" style={{ fontVariantNumeric: "tabular-nums" }}>
            {sortedDrafts.length}
          </span>
        </button>
        {ALL_PLATFORMS.map((pid) => {
          const count = sortedDrafts.filter((d) => d.platform === pid).length;
          if (count === 0) return null;
          return (
            <button
              key={pid}
              type="button"
              role="tab"
              aria-selected={draftFilter === pid}
              className={`seg-btn ${draftFilter === pid ? "active" : ""}`}
              onClick={() => setDraftFilter(pid)}
            >
              {formatPlatformName(lang, pid)}{" "}
              <span className="seg-count" style={{ fontVariantNumeric: "tabular-nums" }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {filteredDrafts.length === 0 ? (
        <div className="mac-empty">{c.emptyDrafts}</div>
      ) : (
        <div className="mac-stack-sm">
          {filteredDrafts.map((draft) => {
            const meta = PLATFORM_META[draft.platform];
            const statusTone =
              draft.status === "published"
                ? "ok"
                : draft.status === "failed" || draft.status === "rejected"
                  ? "danger"
                  : "warn";
            return (
              <article
                key={draft.id}
                className="mac-stack-sm"
                style={{
                  padding: 13,
                  borderRadius: 10,
                  background: "var(--bg-subtle, var(--bg-surface-subtle))",
                  border: "1px solid var(--border-subtle, var(--border))",
                }}
              >
                <div className="mac-between">
                  <div className="mac-row" style={{ gap: 6 }}>
                    <span
                      style={{
                        color: draft.platform === "x" ? "var(--platform-x-fg)" : meta.accent,
                        display: "inline-flex",
                      }}
                    >
                      <PlatformIcon platform={draft.platform} size={14} />
                    </span>
                    <strong style={{ fontSize: 13.5 }}>
                      {formatPlatformName(lang, draft.platform)} · {draft.accountId ? selectedAccounts.get(draft.platform)?.handle : (lang === "zh" ? "未绑定账号" : "Unassigned")}
                    </strong>
                      <span className="mac-pill neutral">
                        {formatApprovalTier(lang, draft.approvalTier)}
                      </span>
                    <span className={`mac-pill ${statusTone}`}>
                      {statusLabels[draft.status] ?? draft.status}
                    </span>
                  </div>
                  <span
                    className="mac-muted"
                    style={{ fontSize: 11.5, fontVariantNumeric: "tabular-nums" }}
                  >
                    {new Date(draft.createdAt).toLocaleString()}
                  </span>
                </div>

                {draft.title && (
                  <div className="draft-title">
                    {draft.title}{" "}
                    <span className="mac-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                      ({c.charsUnit(draft.title.length)})
                    </span>
                  </div>
                )}

                <div className="draft-body">{draft.body}</div>

                {draft.tags.length > 0 && (
                  <div className="mac-row" style={{ gap: 5, flexWrap: "wrap" }}>
                    {draft.tags.map((tag) => (
                      <span key={tag} className="mac-pill neutral">
                        {tag.startsWith("#") ? tag : `#${tag}`}
                      </span>
                    ))}
                  </div>
                )}

                {draft.followUpComment && (
                  <div className="mac-callout">
                    <strong>{c.followUpLabel}</strong>
                    {draft.followUpComment}
                  </div>
                )}

                {draft.warnings.length > 0 && (
                  <div className="mac-alert warn">
                    {draft.warnings.map((w) => formatWarningText(lang, w)).join(" | ")}
                  </div>
                )}

                <div className="mac-between" style={{ paddingTop: 4 }}>
                  <div className="mac-row" style={{ gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="mac-btn subtle"
                      disabled={isBusy}
                      onClick={() => onEditDraft(draft)}
                    >
                      <EditIcon size={13} />
                      <span>{c.btnEdit}</span>
                    </button>
                    <button
                      type="button"
                      className="mac-btn subtle"
                      onClick={() => handleCopyDraft(draft)}
                    >
                      {copiedId === draft.id ? <Icons.Check size={13} /> : <Icons.Copy size={13} />}
                      <span>{copiedId === draft.id ? c.btnCopied : c.btnCopy}</span>
                    </button>
                    <button
                      type="button"
                      className="mac-btn subtle"
                      disabled={isBusy}
                      hidden={!draft.accountId || !["failed", "rejected", "draft"].includes(draft.status)}
                      onClick={() => void onResubmitDraft(draft.id).catch(() => {})}
                    >
                      <Icons.Refresh size={13} />
                      <span>{c.proBtnResubmit}</span>
                    </button>
                    {draft.status === "published" && draft.externalUrl && (
                      <a
                        href={draft.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        title={draft.externalUrl}
                        className="mac-btn subtle"
                        style={{ textDecoration: "none" }}
                        onClick={(e) => {
                          if (onOpenExternalUrl && draft.externalUrl) {
                            e.preventDefault();
                            onOpenExternalUrl(draft.platform, draft.externalUrl);
                          }
                        }}
                      >
                        <Icons.ArrowRight size={13} />
                        <span>{c.openLink}</span>
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    className="mac-btn danger"
                    disabled={isBusy}
                    onClick={() => void onDeleteDraft(draft.id).catch(() => {})}
                    aria-label={c.btnDelete}
                  >
                    <TrashIcon size={13} />
                    <span>{c.btnDelete}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
