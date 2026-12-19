import { useEffect, useState } from "react";
import type { EmbeddedBrowserApi } from "../components/EmbeddedPlatformView";

declare global {
  interface Window {
    socialPilotDesktop?: {
      runtime: string;
      platform?: string;
      getInfo?: () => Promise<Record<string, unknown>>;
      openExternal?: (url: string) => Promise<void>;
      copyText?: (text: string) => Promise<void>;
      setTitleBarTheme?: (theme: "light" | "dark") => Promise<unknown>;
      embeddedBrowser?: EmbeddedBrowserApi;
      windowControls?: {
        minimize: () => Promise<{ ok: boolean }>;
        toggleMaximize: () => Promise<{ ok: boolean; isMaximized?: boolean }>;
        isMaximized: () => Promise<boolean>;
        close: () => Promise<{ ok: boolean }>;
        onMaximizedChange: (listener: (maximized: boolean) => void) => () => void;
      };
    };
  }
}

export function useDesktopShell() {
  const [isWindowMaximized, setIsWindowMaximized] = useState(false);

  const windowControls =
    typeof window !== "undefined" ? window.socialPilotDesktop?.windowControls : undefined;
  const showCustomWindowControls = Boolean(
    windowControls && window.socialPilotDesktop?.platform !== "darwin"
  );

  useEffect(() => {
    if (!windowControls) return;
    let active = true;
    windowControls
      .isMaximized()
      .then((max) => {
        if (active) setIsWindowMaximized(Boolean(max));
      })
      .catch(() => {});
    const off = windowControls.onMaximizedChange((max) => {
      if (active) setIsWindowMaximized(Boolean(max));
    });
    return () => {
      active = false;
      off?.();
    };
  }, [windowControls]);

  const hasEmbeddedDesktop = Boolean(
    typeof window !== "undefined" && window.socialPilotDesktop?.embeddedBrowser
  );

  useEffect(() => {
    const desktop = window.socialPilotDesktop;
    if (desktop?.runtime) {
      document.documentElement.setAttribute("data-desktop-shell", desktop.runtime);
      if (desktop.platform) {
        document.documentElement.setAttribute("data-desktop-platform", desktop.platform);
      }
    }
  }, []);

  return {
    isWindowMaximized, setIsWindowMaximized, windowControls, showCustomWindowControls,
    hasEmbeddedDesktop,
  };
}
