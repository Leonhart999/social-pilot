import { Pencil,Play,Plus,RefreshCw,Trash2 } from "lucide-react";
import {
api
} from "../../api";
import {
formatErrorMessage
} from "../../i18n";
import { PlatformIcon } from "../../platforms";
import { getAccountStripStatus } from "./status";
import type { usePlatformModuleView } from "./usePlatformModuleView";

type Props = ReturnType<typeof usePlatformModuleView>["accountsTab"];

export function AccountsTab({
  isZh, platformAccounts, onQuickAddAccount, onAddAccount, busy, platform,
  hasEmbeddedBrowser, login, pText, account, confirmDeleteAccountId, drafts, inbox, isPro,
  onSelectAccount, theme, meta, locale, setSubTab, onVerifyAccount, runAction, t,
  onEditAccount, onDeleteAccount, setConfirmDeleteAccountId,
}: Props) {
  return (
    <div className="account-strip-list">
      <div className="account-strip-header">
        <div className="account-strip-section-title">
          {isZh
            ? `已添加账号 · ${platformAccounts.length}`
            : `Accounts · ${platformAccounts.length}`}
        </div>
        {platformAccounts.length > 0 && (onQuickAddAccount || onAddAccount) && (
          <button
            type="button"
            className="mac-btn sm"
            disabled={busy}
            onClick={() => {
              if (onQuickAddAccount) {
                void onQuickAddAccount(platform).catch(() => {});
              } else {
                onAddAccount?.(platform);
              }
            }}
          >
            <Plus size={13} />
            <span>{isZh ? "添加账号" : "Add Account"}</span>
          </button>
        )}
      </div>

      {platformAccounts.length === 0 ? (
        <div className="account-strip-empty">
          <div className="mac-muted" style={{ fontSize: 13 }}>
            {isZh ? "还没有添加该平台账号" : "No accounts linked yet"}
          </div>
          <div className="mac-row" style={{ gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {hasEmbeddedBrowser && <button className="mac-btn primary" disabled={busy} onClick={login}>
              {isZh ? `登录${pText.name}` : `Sign in to ${pText.name}`}
            </button>}
            <button className="mac-btn" disabled={busy} onClick={() => onAddAccount?.(platform)}>
              {hasEmbeddedBrowser ? (isZh ? "其他接入方式" : "Other connection options") : (isZh ? "添加账号" : "Add account")}
            </button>
          </div>
        </div>
      ) : (
        platformAccounts.map((acc) => {
          const isActive = acc.id === account?.id;
          const isConfirming = confirmDeleteAccountId === acc.id;
          const stripStatus = getAccountStripStatus(isZh, acc.status);
          const isBrowserAuth =
            acc.channel === "browser_bridge" || Boolean(acc.configJson?.embeddedAuth);
          const isOfficialApi = acc.channel === "official_api";
          const isIsolated = acc.configJson?.isolatedPartition === true;
          const accSessionKey = isIsolated ? acc.id : "default";
          const accDraftCount = drafts.filter((d) => d.accountId === acc.id).length;
          const accInboxCount = inbox.filter((c) => c.accountId === acc.id).length;
          const subParts = [
            acc.handle
              ? acc.handle.startsWith("@")
                ? acc.handle
                : `@${acc.handle}`
              : null,
            isPro
              ? acc.lastVerifiedAt
                ? isZh
                  ? `校验于 ${new Date(acc.lastVerifiedAt).toLocaleString()}`
                  : `Verified ${new Date(acc.lastVerifiedAt).toLocaleString()}`
                : isZh
                  ? "尚未校验"
                  : "Not verified"
              : null,
            isZh
              ? `${accDraftCount} 草稿 · ${accInboxCount} 评论`
              : `${accDraftCount} drafts · ${accInboxCount} comments`,
          ].filter(Boolean);

          return (
            <div
              key={acc.id}
              role="button"
              tabIndex={0}
              className={`account-strip-card ${isActive ? "is-active" : ""}`}
              onClick={() => onSelectAccount?.(acc.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectAccount?.(acc.id);
                }
              }}
            >
              <div className="account-strip-left">
                <div
                  className="account-strip-avatar"
                  style={{
                    background: theme === "dark" ? meta.tintDark : meta.tintLight,
                    color: platform === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
                  }}
                >
                  <PlatformIcon platform={platform} size={18} />
                </div>
                <div className="account-strip-info">
                  <div className="account-strip-title-row">
                    <span className="account-strip-name">
                      {acc.displayName || acc.handle || pText.name}
                    </span>
                    {isActive && (
                      <span className="account-strip-tag is-default">
                        {isZh ? "当前默认" : "Default"}
                      </span>
                    )}
                    {isPro && isBrowserAuth && (
                      <span className="account-strip-tag">
                        {isZh ? "内置网页" : "Built-in Web"}
                      </span>
                    )}
                    {isPro && isOfficialApi && (
                      <span className="account-strip-tag">
                        {isZh ? "官方 API" : "Official API"}
                      </span>
                    )}
                    {isPro && isIsolated && (
                      <span className="account-strip-tag">
                        {isZh ? "独立分区" : "Isolated"}
                      </span>
                    )}
                  </div>
                  <div className="account-strip-sub">{subParts.join(" · ")}</div>
                  {acc.lastError && (
                    <div className="account-strip-sub" style={{ color: "var(--danger, #e5484d)" }}>
                      {formatErrorMessage(locale, acc.lastError, hasEmbeddedBrowser)}
                    </div>
                  )}
                </div>
              </div>

              <div className="account-strip-right" onClick={(e) => e.stopPropagation()}>
                <span className={`mac-pill ${stripStatus.cls}`}>
                  <span className={`status-dot ${stripStatus.cls}`} />
                  {stripStatus.label}
                </span>

                {hasEmbeddedBrowser && (
                  <button
                    type="button"
                    className="account-strip-play-btn"
                    disabled={busy}
                    onClick={() => {
                      onSelectAccount?.(acc.id);
                      setSubTab("browser");
                    }}
                  >
                    <Play size={13} fill="currentColor" />
                    <span>{isZh ? "打开" : "Open"}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="account-strip-icon-btn"
                  disabled={busy}
                  title={isZh ? "校验连接状态" : "Verify connection"}
                  aria-label={isZh ? "校验连接状态" : "Verify connection"}
                  onClick={() => {
                    if (onVerifyAccount) {
                      void onVerifyAccount(acc.id).catch(() => {});
                      return;
                    }
                    void runAction(async () => {
                      const embedded = window.socialPilotDesktop?.embeddedBrowser;
                      if (embedded && isBrowserAuth) {
                        const auth = await embedded
                          .checkAuth(platform, accSessionKey)
                          .catch(() => null);
                        if (auth?.ok && auth.loaded) {
                          await api.reportEmbeddedAuth(acc.id, {
                            loggedIn: auth.loggedIn,
                            handle: auth.handle ?? undefined,
                          });
                          return auth.loggedIn
                            ? isZh
                              ? `${pText.name} 内置网页已登录（${auth.handle || acc.handle}）。`
                              : `${pText.name} signed in via built-in browser.`
                            : isZh
                              ? `${pText.name} 内置网页尚未登录，请先在「内置网页」标签页完成登录。`
                              : `${pText.name} is not signed in yet. Sign in in the Built-in Web tab first.`;
                        }
                        return isZh
                          ? `请先打开「${pText.name}」的内置网页标签页后再校验连接。`
                          : `Open the Built-in Web tab for ${pText.name} first before verifying.`;
                      }
                      await api.verifyAccount(acc.id);
                      return isPro
                        ? t.noticeVerified(pText.name)
                        : isZh
                          ? `${pText.name} 连接状态正常。`
                          : `${pText.name} connection checked.`;
                    }).catch(() => {});
                  }}
                >
                  <RefreshCw size={14} />
                </button>

                {onEditAccount && (
                  <button
                    type="button"
                    className="account-strip-icon-btn"
                    disabled={busy}
                    title={isZh ? "编辑账号" : "Edit account"}
                    aria-label={isZh ? "编辑账号" : "Edit account"}
                    onClick={() => onEditAccount(acc)}
                  >
                    <Pencil size={14} />
                  </button>
                )}

                {onDeleteAccount && (
                  <button
                    type="button"
                    className={`account-strip-icon-btn danger ${isConfirming ? "is-confirming" : ""}`}
                    disabled={busy}
                    title={
                      isConfirming
                        ? isZh
                          ? "再次点击确认删除"
                          : "Click again to confirm delete"
                        : isZh
                          ? "删除账号"
                          : "Delete account"
                    }
                    aria-label={isZh ? "删除账号" : "Delete account"}
                    onClick={() => {
                      if (!isConfirming) {
                        setConfirmDeleteAccountId(acc.id);
                        return;
                      }
                      setConfirmDeleteAccountId(null);
                      void onDeleteAccount(acc.id);
                    }}
                  >
                    {isConfirming ? (
                      <span style={{ fontSize: 11, fontWeight: 600 }}>
                        {isZh ? "确认?" : "Sure?"}
                      </span>
                    ) : (
                      <Trash2 size={14} />
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
