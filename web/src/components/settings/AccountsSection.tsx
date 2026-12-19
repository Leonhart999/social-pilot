import {
formatErrorMessage,
formatPlatformName
} from "../../i18n";
import { Icons,PLATFORM_META,PlatformIcon } from "../../platforms";
import type { useSettingsView } from "./useSettingsView";

type Props = ReturnType<typeof useSettingsView>["accountsSection"];

export function AccountsSection({
  c, isBusy, accounts, onVerifyAll, onAddAccount, accountStatusTone, confirmDeleteAccId,
  lang, onVerifyAccount, onEditAccount, setConfirmDeleteAccId, onDeleteAccount,
  hasEmbeddedDesktop,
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
        <strong style={{ fontSize: 15 }}>{c.accountsTitle}</strong>
        <div className="mac-row" style={{ gap: 8 }}>
          <button
            type="button"
            className="mac-btn"
            disabled={isBusy || accounts.length === 0}
            onClick={() => void onVerifyAll().catch(() => {})}
          >
            <Icons.Refresh size={13} />
            <span>{c.verifyAll}</span>
          </button>
          <button
            type="button"
            className="mac-btn primary"
            disabled={isBusy}
            onClick={onAddAccount}
          >
            <span>{c.addAccount}</span>
          </button>
        </div>
      </div>

      {accounts.length === 0 ? (
        <div className="mac-empty">{c.emptyAccounts}</div>
      ) : (
        <div className="mac-stack-sm">
          {accounts.map((acc) => {
            const meta = PLATFORM_META[acc.platform];
            const tone = accountStatusTone(acc.status);
            const confirming = confirmDeleteAccId === acc.id;
            return (
              <article
                key={acc.id}
                className="mac-stack-sm"
                style={{
                  padding: 13,
                  borderRadius: 10,
                  background: "var(--bg-subtle, var(--bg-surface-subtle))",
                  border: "1px solid var(--border-subtle, var(--border))",
                }}
              >
                <div className="mac-between" style={{ gap: 10, flexWrap: "wrap" }}>
                  <div className="mac-row" style={{ gap: 10 }}>
                    <span
                      className="platform-squircle"
                      style={{
                        background:
                          acc.platform === "x"
                            ? "var(--platform-x-tint)"
                            : meta.tintLight,
                        color:
                          acc.platform === "x"
                            ? "var(--platform-x-fg)"
                            : meta.accent,
                      }}
                    >
                      <PlatformIcon platform={acc.platform} size={17} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>
                        {acc.displayName}{" "}
                        <span className="mac-muted" style={{ fontWeight: 400 }}>
                          {acc.handle}
                        </span>
                      </div>
                      <div className="mac-row" style={{ gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                        <span className="mac-pill neutral">
                          {formatPlatformName(lang, acc.platform)}
                        </span>
                        <span
                          className={`mac-pill ${
                            acc.channel === "official_api" ? "accent" : "neutral"
                          }`}
                        >
                          {acc.channel === "official_api"
                            ? c.channelOfficial
                            : c.channelBridge}
                        </span>
                        <span className={`mac-pill ${tone}`}>
                          <span className={`status-dot ${tone}`} />
                          {c.accountStatus[acc.status]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mac-row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="mac-btn subtle"
                      disabled={isBusy}
                      onClick={() => void onVerifyAccount(acc.id).catch(() => {})}
                    >
                      {c.btnVerify}
                    </button>
                    <button
                      type="button"
                      className="mac-btn subtle"
                      disabled={isBusy}
                      onClick={() => onEditAccount(acc)}
                    >
                      {c.btnEdit}
                    </button>
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          className="mac-btn danger"
                          disabled={isBusy}
                          onClick={() => {
                            setConfirmDeleteAccId(null);
                            void onDeleteAccount(acc.id).catch(() => {});
                          }}
                        >
                          {c.confirmDelete}
                        </button>
                        <button
                          type="button"
                          className="mac-btn subtle"
                          onClick={() => setConfirmDeleteAccId(null)}
                        >
                          {c.cancel}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="mac-btn danger"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteAccId(acc.id)}
                      >
                        {c.btnDelete}
                      </button>
                    )}
                  </div>
                </div>

                <div
                  className="mac-muted"
                  style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}
                >
                  {c.lastVerified}
                  {acc.lastVerifiedAt
                    ? new Date(acc.lastVerifiedAt).toLocaleString()
                    : c.neverVerified}
                </div>

                {acc.lastError && (
                  <div className="mac-alert danger">
                    {formatErrorMessage(lang, acc.lastError, hasEmbeddedDesktop)}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
