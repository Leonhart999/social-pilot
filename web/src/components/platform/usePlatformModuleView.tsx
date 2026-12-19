import { useEffect,useLayoutEffect,useRef,useState } from "react";
import { PLATFORM_META } from "../../platforms";
import type { PlatformModuleViewProps } from "../PlatformModuleView";

type ModuleSubTab = "accounts" | "browser" | "drafts" | "approvals" | "inbox" | "audit";

export function usePlatformModuleView({
  platform,
  uiMode = "creator",
  account,
  platformAccounts = [],
  onSelectAccount,
  onQuickAddAccount,
  onDeleteAccount,
  onVerifyAccount,
  onSyncAccount,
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
  onOpenPromoForPlatform, onManageAccounts, onReview, openBrowser,
  onEditAccount,
  onAddAccount,
  onEditDraft,
  onNewDraft,
  onDeleteDraft,
  onResubmitDraft,
  onCopyText,
  overlayOpen = false,
  pendingUrl = null,
  onConsumePendingUrl,
  onNotify,
  onRefreshData,
}: PlatformModuleViewProps) {
  const meta = PLATFORM_META[platform];
  const pText = t.platforms[platform];
  const isZh = locale === "zh";
  const isPro = uiMode === "pro";
  const hasEmbeddedBrowser = Boolean(window.socialPilotDesktop?.embeddedBrowser);

  const direct = !isPro && hasEmbeddedBrowser;
  const [subTab, setSubTab] = useState<ModuleSubTab>(
    ((pendingUrl || openBrowser) && hasEmbeddedBrowser) || (direct && account) ? "browser" : "accounts"
  );
  const [confirmDeleteAccountId, setConfirmDeleteAccountId] = useState<string | null>(null);
  useEffect(() => {
    if (pendingUrl && hasEmbeddedBrowser) {
      setSubTab("browser");
    }
  }, [pendingUrl, hasEmbeddedBrowser]);

  useEffect(() => {
    if (!account && subTab === "browser") setSubTab("accounts");
    if (direct && account && subTab === "accounts") setSubTab("browser");
  }, [account, direct, subTab]);

  const activeSubTab: ModuleSubTab =
    (!hasEmbeddedBrowser || platformAccounts.length === 0) && subTab === "browser"
      ? "accounts"
      : !isPro && (subTab === "audit" || subTab === "approvals")
        ? "accounts"
        : subTab;

  const platformDrafts = drafts.filter((d) => d.platform === platform && (d.accountId ?? null) === (account?.id ?? null)).reverse();
  const platformApprovals = approvals.filter(
    (a) => a.platform === platform && a.accountId === account?.id && a.status === "pending"
  );
  const platformInbox = inbox.filter((c) => c.platform === platform && c.accountId === account?.id).reverse();
  const platformAudit = audit.filter((a) => a.platform === platform).slice(0, 30);

  const accountSessionKey =
    account && account.configJson?.isolatedPartition === true ? account.id : "default";

  useEffect(() => {
    if (!confirmDeleteAccountId) return;
    const timer = setTimeout(() => setConfirmDeleteAccountId(null), 3000);
    return () => clearTimeout(timer);
  }, [confirmDeleteAccountId]);


  const segTrackRef = useRef<HTMLDivElement | null>(null);
  const segBtnRefs = useRef<Partial<Record<ModuleSubTab, HTMLButtonElement | null>>>({});
  const [sliderStyle, setSliderStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const updateSlider = () => {
      const btn = segBtnRefs.current[activeSubTab];
      if (!btn) return;
      setSliderStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
    };
    updateSlider();
    const track = segTrackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateSlider);
    ro.observe(track);
    return () => ro.disconnect();
  }, [
    activeSubTab,
    isPro,
    hasEmbeddedBrowser,
    locale,
    platformAccounts.length,
    platformDrafts.length,
    platformApprovals.length,
    platformInbox.length,
    platformAudit.length,
  ]);


  const login = async () => {
    if (busy || !onQuickAddAccount) return;
    try {
      await onQuickAddAccount(platform);
      setSubTab("browser");
    } catch { /* The app displays the error. */ }
  };

  return {
    direct,
    account,
    platform,
    meta,
    pText,
    busy,
    login,
    isZh,
    onAddAccount,
    activeSubTab,
    hasEmbeddedBrowser,
    isPro,
    accountSessionKey,
    platformDrafts,
    locale,
    overlayOpen,
    pendingUrl,
    onConsumePendingUrl,
    onNotify,
    onRefreshData,
    platformHeader: {
      theme, meta, platform, pText, direct, account, busy, isZh, login, onManageAccounts,
      onSelectAccount, setSubTab, platformAccounts, onNewDraft, activeSubTab,
      onOpenPromoForPlatform, isPro, segTrackRef, sliderStyle, segBtnRefs,
      hasEmbeddedBrowser, t, platformDrafts, platformInbox, platformApprovals, platformAudit,
    },
    accountsTab: {
      isZh, platformAccounts, onQuickAddAccount, onAddAccount, busy, platform,
      hasEmbeddedBrowser, login, pText, account, confirmDeleteAccountId, drafts, inbox,
      isPro, onSelectAccount, theme, meta, locale, setSubTab, onVerifyAccount, runAction, t,
      onEditAccount, onDeleteAccount, setConfirmDeleteAccountId,
    },
    draftsTab: {
      platformDrafts, isPro, t, pText, isZh, locale, onEditDraft, busy, onCopyText,
      onResubmitDraft, onDeleteDraft,
    },
    approvalsTab: {
      platformApprovals, isPro, t, pText, isZh, platformDrafts, platformInbox,
      replyOverrides, locale, setReplyOverrides, busy, runAction, hasEmbeddedBrowser,
      setSubTab, account,
    },
    inboxTab: {
      isZh, platformInbox, account, busy, onSyncAccount, runAction, t, pText, isPro, locale,
      onReview,
    },
    auditTab: { platformAudit, t, pText, locale },
  };
}
