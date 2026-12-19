import { useCallback, useEffect, useRef, useState } from "react";
import type { ApprovalItem, PlatformId } from "../api";
import { deliveryLabel, isDemoAccount, platformOrder as SIDEBAR_PLATFORMS } from "../workspace";
import type { useAppPreferences } from "./useAppPreferences";
import type { useDesktopShell } from "./useDesktopShell";
import type { useWorkspaceData } from "./useWorkspaceData";
import type { usePlatformAccounts } from "./usePlatformAccounts";

type WorkspaceTab = "overview" | "promo" | "inbox" | "approvals" | "settings";

type ActiveView =
  | { kind: "workspace"; tab: WorkspaceTab }
  | { kind: "platform"; platform: PlatformId; openBrowser?: boolean };

export function useWorkspaceNavigation(
  preferences: ReturnType<typeof useAppPreferences>,
  desktop: ReturnType<typeof useDesktopShell>,
  data: ReturnType<typeof useWorkspaceData>,
  platforms: ReturnType<typeof usePlatformAccounts>,
) {
  const { sidebarCollapsed, isZh, isPro } = preferences;
  const { hasEmbeddedDesktop } = desktop;
  const { accounts, accountsReady } = data;
  const { selectAccountForPlatform, accountByPlatform } = platforms;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [view, setView] = useState<ActiveView>({ kind: "workspace", tab: "overview" });

  const restorePlatform = useRef(!isPro && hasEmbeddedDesktop);

  const [promoInitialPlatform, setPromoInitialPlatform] = useState<PlatformId | null>(null);
  const [platformTargetUrl, setPlatformTargetUrl] = useState<{
    platform: PlatformId;
    url: string;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    if (!restorePlatform.current || !accountsReady || isPro) return;
    restorePlatform.current = false;
    try {
      const last = localStorage.getItem("social-pilot-last-platform") as PlatformId;
      if (SIDEBAR_PLATFORMS.includes(last) && accounts.some(a => a.platform === last && !isDemoAccount(a))) {
        setView({ kind: "platform", platform: last });
      }
    } catch { /* Storage may be unavailable. */ }
  }, [accountsReady, accounts, isPro]);

  useEffect(() => {
    if (view.kind !== "platform" || isPro || !accountByPlatform.has(view.platform)) return;
    try { localStorage.setItem("social-pilot-last-platform", view.platform); } catch { /* Optional preference. */ }
  }, [view, isPro, accountByPlatform]);

  const navigateWorkspace = useCallback((tab: WorkspaceTab) => {
    restorePlatform.current = false;
    void window.socialPilotDesktop?.embeddedBrowser?.hide?.();
    setPromoInitialPlatform(null);
    setPlatformTargetUrl(null);
    setView({ kind: "workspace", tab });
    setMobileNavOpen(false);
  }, []);

  const openPromoForPlatform = useCallback((platform: PlatformId) => {
    restorePlatform.current = false;
    void window.socialPilotDesktop?.embeddedBrowser?.hide?.();
    setPromoInitialPlatform(platform);
    setPlatformTargetUrl(null);
    setView({ kind: "workspace", tab: "promo" });
    setMobileNavOpen(false);
  }, []);

  useEffect(() => {
    if (view.kind !== "platform") {
      void window.socialPilotDesktop?.embeddedBrowser?.hide?.();
    }
  }, [view]);

  const navigatePlatform = useCallback((platform: PlatformId) => {
    restorePlatform.current = false;
    setPromoInitialPlatform(null);
    setPlatformTargetUrl(null);
    setView({ kind: "platform", platform });
    setMobileNavOpen(false);
  }, []);

  const openPlatformUrl = useCallback((platform: PlatformId, url: string) => {
    if (window.socialPilotDesktop?.embeddedBrowser) {
      setPromoInitialPlatform(null);
      setPlatformTargetUrl({ platform, url, nonce: Date.now() });
      setView({ kind: "platform", platform });
      setMobileNavOpen(false);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }, []);

  const handleConsumePendingUrl = useCallback(() => {
    setPlatformTargetUrl(null);
  }, []);

  const afterApproval = (approval: ApprovalItem) => {
    if (approval.payloadJson.handoff && approval.accountId && hasEmbeddedDesktop) {
      selectAccountForPlatform(approval.platform, approval.accountId);
      setPromoInitialPlatform(null);
      setPlatformTargetUrl(null);
      setView({ kind: "platform", platform: approval.platform, openBrowser: true });
    }
    return deliveryLabel(approval, isZh) ?? (isZh ? "已处理。" : "Processed.");
  };

  const effectiveCollapsed = sidebarCollapsed && !mobileNavOpen;

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 901px)");
    const close = () => setMobileNavOpen(false);
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    wide.addEventListener("change", close);
    window.addEventListener("keydown", escape);
    return () => {
      wide.removeEventListener("change", close);
      window.removeEventListener("keydown", escape);
    };
  }, []);

  return {
    mobileNavOpen, setMobileNavOpen, view, promoInitialPlatform, platformTargetUrl,
    navigateWorkspace, openPromoForPlatform, navigatePlatform, openPlatformUrl,
    handleConsumePendingUrl, effectiveCollapsed, afterApproval,
  };
}
