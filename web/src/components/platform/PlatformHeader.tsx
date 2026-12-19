import { Icons,PlatformIcon } from "../../platforms";
import type { usePlatformModuleView } from "./usePlatformModuleView";

type Props = ReturnType<typeof usePlatformModuleView>["platformHeader"];

export function PlatformHeader({
  theme, meta, platform, pText, direct, account, busy, isZh, login, onManageAccounts,
  onSelectAccount, setSubTab, platformAccounts, onNewDraft, activeSubTab,
  onOpenPromoForPlatform, isPro, segTrackRef, sliderStyle, segBtnRefs, hasEmbeddedBrowser, t,
  platformDrafts, platformInbox, platformApprovals, platformAudit,
}: Props) {
  const renderCompactAccountSwitcher = () => {
    if (activeSubTab === "accounts") return null;
    const list = platformAccounts.length > 0 ? platformAccounts : account ? [account] : [];
    if (list.length === 0) return null;
    return (
      <div className="account-switcher-bar" role="group" aria-label={isZh ? "账号切换" : "Switch Account"}>
        {list.map((acc) => {
          const isActive = acc.id === account?.id;
          const dotClass =
            acc.status === "connected" ? "ok" : acc.status === "error" ? "danger" : "warn";
          const label =
            acc.displayName && acc.displayName !== pText.name
              ? acc.displayName
              : acc.handle || pText.name;
          return (
            <div key={acc.id} className={`account-pill-item ${isActive ? "active" : ""}`}>
              <button
                type="button"
                className="account-pill"
                title={`${label} (@${acc.handle})`}
                onClick={() => onSelectAccount?.(acc.id)}
              >
                <span className={`status-dot ${dotClass}`} />
                <span className="account-pill-label">{label}</span>
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSegmentedTabs = () => (
    <div
      ref={segTrackRef}
      className="mac-segmented has-slider"
      role="tablist"
      aria-label={pText.name}
    >
      <span
        className="seg-slider"
        aria-hidden="true"
        style={{
          transform: `translateX(${sliderStyle.left}px)`,
          width: sliderStyle.width,
          opacity: sliderStyle.ready ? 1 : 0,
        }}
      />
      {!direct && <button
        ref={(el) => {
          segBtnRefs.current.accounts = el;
        }}
        role="tab"
        aria-selected={activeSubTab === "accounts"}
        className={`seg-btn ${activeSubTab === "accounts" ? "active" : ""}`}
        onClick={() => setSubTab("accounts")}
      >
        {isZh ? "账号" : "Accounts"}{" "}
        <span className="seg-count">{platformAccounts.length}</span>
      </button>}
      {hasEmbeddedBrowser && account && (
        <button
          ref={(el) => {
            segBtnRefs.current.browser = el;
          }}
          role="tab"
          aria-selected={activeSubTab === "browser"}
          className={`seg-btn ${activeSubTab === "browser" ? "active" : ""}`}
          onClick={() => setSubTab("browser")}
        >
          {direct ? (isZh ? "网页" : "Web") : (isZh ? "内置网页" : "Browser")}
        </button>
      )}
      <button
        ref={(el) => {
          segBtnRefs.current.drafts = el;
        }}
        role="tab"
        aria-selected={activeSubTab === "drafts"}
        className={`seg-btn ${activeSubTab === "drafts" ? "active" : ""}`}
        onClick={() => setSubTab("drafts")}
      >
        {isPro ? t.subTabDrafts : isZh ? "草稿" : "Drafts"}{" "}
        <span className="seg-count">{platformDrafts.length}</span>
      </button>
      <button
        ref={(el) => {
          segBtnRefs.current.inbox = el;
        }}
        role="tab"
        aria-selected={activeSubTab === "inbox"}
        className={`seg-btn ${activeSubTab === "inbox" ? "active" : ""}`}
        onClick={() => setSubTab("inbox")}
      >
        {isPro ? t.subTabInbox : isZh ? "评论" : "Inbox"}{" "}
        <span className="seg-count">{platformInbox.length}</span>
      </button>
      {isPro && (
        <button
          ref={(el) => {
            segBtnRefs.current.approvals = el;
          }}
          role="tab"
          aria-selected={activeSubTab === "approvals"}
          className={`seg-btn ${activeSubTab === "approvals" ? "active" : ""}`}
          onClick={() => setSubTab("approvals")}
        >
          {t.subTabApprovals} <span className="seg-count">{platformApprovals.length}</span>
        </button>
      )}
      {isPro && (
        <button
          ref={(el) => {
            segBtnRefs.current.audit = el;
          }}
          role="tab"
          aria-selected={activeSubTab === "audit"}
          className={`seg-btn ${activeSubTab === "audit" ? "active" : ""}`}
          onClick={() => setSubTab("audit")}
        >
          {t.subTabAudit} <span className="seg-count">{platformAudit.length}</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="platform-compact-header">
      <div className="platform-compact-brand">
        <div
          className="platform-squircle sm"
          style={{
            background: theme === "dark" ? meta.tintDark : meta.tintLight,
            color: platform === "x" && theme === "dark" ? "#f5f5f7" : meta.accent,
          }}
        >
          <PlatformIcon platform={platform} size={16} />
        </div>
        <strong style={{ fontSize: 15 }}>{pText.name}</strong>
        {direct && account ? <>
          <select className="mac-input account-choice" value={account.id} disabled={busy} aria-label={isZh ? "切换账号" : "Switch account"}
            onChange={e => {
              const id = e.target.value;
              if (id === ":add") return void login();
              if (id === ":manage") return onManageAccounts();
              onSelectAccount?.(id);
              setSubTab("browser");
            }}>
            {platformAccounts.map(a => <option key={a.id} value={a.id}>{a.displayName} · {a.handle}</option>)}
            <option value=":add">{isZh ? "＋ 添加账号" : "+ Add account"}</option>
            <option value=":manage">{isZh ? "管理账号…" : "Manage accounts…"}</option>
          </select>
          {account.status !== "connected" && <span className="mac-pill warn">{isZh ? "请在网页中登录" : "Sign in on the page"}</span>}
        </> : renderCompactAccountSwitcher()}
      </div>

      {renderSegmentedTabs()}

      <div className="mac-row" style={{ gap: 6 }}>
        {onNewDraft && activeSubTab === "drafts" && (
          <button
            className="mac-btn"
            style={{ height: 30, padding: "0 10px" }}
            disabled={busy}
            onClick={() => onNewDraft(platform)}
          >
            {isZh ? "新建草稿" : "New Draft"}
          </button>
        )}
        <button
          className="mac-btn primary"
          style={{ height: 30, padding: "0 11px" }}
          onClick={() => onOpenPromoForPlatform(platform)}
        >
          <Icons.Sparkles size={13} />
          <span>{isPro ? (isZh ? "宣传工坊" : "Promo Studio") : (isZh ? "创作" : "Create")}</span>
        </button>
      </div>
    </div>
  );
}
