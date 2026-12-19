import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import { api } from "../../api";
import type { EmbeddedBrowserState,EmbeddedPlatformViewProps } from "../EmbeddedPlatformView";
import { matchesShortcut, PLATFORM_SHORTCUTS, PlatformShortcut } from "./shortcuts";

export function useEmbeddedBrowserSession({
  platform,
  sessionKey = "default",
  simple,
  account,
  drafts,
  locale,
  suspended,
  pendingUrl = null,
  onConsumePendingUrl,
  onNotify,
  onRefreshData,
}: EmbeddedPlatformViewProps) {
  const isZh = locale === "zh";
  const bridge = window.socialPilotDesktop?.embeddedBrowser;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const effectiveSessionKey = sessionKey || "default";
  const viewKey =
    effectiveSessionKey === "default" ? platform : `${platform}::${effectiveSessionKey}`;

  const [state, setState] = useState<EmbeddedBrowserState | null>(null);
  const [hibernated, setHibernated] = useState(false);
  const [selectedDraftId, setSelectedDraftId] = useState<string>("");
  const [working, setWorking] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const lastAuthCheckRef = useRef<string>("");
  const pendingUrlRef = useRef<{ url: string; nonce: number } | null>(pendingUrl);
  const consumedPendingNonceRef = useRef<number | null>(null);
  pendingUrlRef.current = pendingUrl;

  const shortcuts = PLATFORM_SHORTCUTS[platform] ?? [];

  useEffect(() => {
    setHibernated(false);
    setSelectedDraftId("");
    lastAuthCheckRef.current = "";
  }, [platform, effectiveSessionKey]);

  useEffect(() => {
    setSelectedDraftId((prev) => {
      if (prev && drafts.some((d) => d.id === prev)) return prev;
      return drafts[0]?.id ?? "";
    });
  }, [drafts]);

  const selectedDraft = useMemo(
    () => drafts.find((d) => d.id === selectedDraftId) ?? drafts[0] ?? null,
    [drafts, selectedDraftId]
  );

  const measureBounds = useCallback(() => {
    const el = hostRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return null;
    return {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  }, []);

  useEffect(() => {
    if (!bridge) return;
    let active = true;
    bridge.getState().then((s) => {
      if (active) setState(s);
    }).catch(() => {});
    const off = bridge.onStateChange((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
      off();
    };
  }, [bridge]);

  useEffect(() => {
    if (!bridge) return;
    if (suspended || hibernated) {
      void bridge.hide();
      return;
    }

    let disposed = false;

    const syncShow = () => {
      if (disposed) return;
      const bounds = measureBounds();
      if (!bounds) return;
      const pending = pendingUrlRef.current;
      const targetUrl =
        pending && consumedPendingNonceRef.current !== pending.nonce
          ? pending.url
          : undefined;
      if (targetUrl && pending) {
        consumedPendingNonceRef.current = pending.nonce;
        onConsumePendingUrl?.();
      }
      void bridge.show(platform, bounds, targetUrl, effectiveSessionKey);
    };

    const rafId = requestAnimationFrame(syncShow);
    const el = hostRef.current;
    const ro =
      el && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (disposed) return;
            const bounds = measureBounds();
            if (bounds) void bridge.setBounds(bounds);
          })
        : null;
    if (el && ro) ro.observe(el);

    const onWindowChange = () => {
      if (disposed) return;
      const bounds = measureBounds();
      if (bounds) void bridge.setBounds(bounds);
    };
    window.addEventListener("resize", onWindowChange);
    window.addEventListener("scroll", onWindowChange, true);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("resize", onWindowChange);
      window.removeEventListener("scroll", onWindowChange, true);
      void bridge.hide();
    };
  }, [bridge, platform, effectiveSessionKey, suspended, hibernated, measureBounds]);

  useEffect(() => {
    if (!bridge || !pendingUrl) return;
    if (consumedPendingNonceRef.current === pendingUrl.nonce) return;
    if (hibernated) {
      setHibernated(false);
      return;
    }
    if (suspended) return;
    const rafId = requestAnimationFrame(() => {
      if (consumedPendingNonceRef.current === pendingUrl.nonce) return;
      consumedPendingNonceRef.current = pendingUrl.nonce;
      onConsumePendingUrl?.();
      void bridge.navigate(platform, pendingUrl.url, effectiveSessionKey);
    });
    return () => cancelAnimationFrame(rafId);
  }, [bridge, platform, effectiveSessionKey, pendingUrl, suspended, hibernated, onConsumePendingUrl]);

  const pageMeta = state?.meta?.[viewKey];

  useEffect(() => {
    if (!bridge || !account || hibernated || suspended) return;
    if (!pageMeta || pageMeta.loading || !pageMeta.url) return;
    const key = `${viewKey}|${pageMeta.url}|${account.id}|${account.status}|${account.handle}`;
    if (lastAuthCheckRef.current === key) return;
    lastAuthCheckRef.current = key;

    let cancelled = false;
    const timer = setTimeout(() => {
      void bridge
        .checkAuth(platform, effectiveSessionKey)
        .then(async (res) => {
          if (cancelled || !res.ok || !res.loggedIn) return;
          const handleChanged = Boolean(res.handle && res.handle !== account.handle);
          if (account.status !== "connected" || handleChanged) {
            await api.reportEmbeddedAuth(account.id, {
              loggedIn: true,
              handle: res.handle ?? undefined,
            });
            if (!cancelled && onRefreshData) {
              await onRefreshData();
            }
          }
        })
        .catch(() => {});
    }, 900);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    bridge,
    platform,
    effectiveSessionKey,
    viewKey,
    account,
    pageMeta?.loading,
    pageMeta?.url,
    hibernated,
    suspended,
    onRefreshData,
  ]);

  const activeShortcutId = useMemo(() => {
    const currentUrl = pageMeta?.url;
    if (!currentUrl) return null;
    let best: PlatformShortcut | null = null;
    for (const s of shortcuts) {
      if (matchesShortcut(platform, s, currentUrl) && (!best || s.url.length > best.url.length)) {
        best = s;
      }
    }
    return best?.id ?? null;
  }, [pageMeta?.url, platform, shortcuts]);

  return {
    bridge,
    isZh,
    browserToolbar: {
      isZh, pageMeta, hibernated, platform, effectiveSessionKey, shortcuts, activeShortcutId,
      setHibernated, simple, showTools, setShowTools, drafts, selectedDraft,
      setSelectedDraftId, working,
    },
    browserHost: {
      hostRef, hibernated, isZh, setHibernated, suspended, pageMeta,
    },
    actions: {
      selectedDraft, account, platform, onNotify, isZh, setWorking, effectiveSessionKey,
      onRefreshData, setHibernated,
    },
  };
}
