import { useCallback, useEffect, useState } from "react";
import { MESSAGES, type Locale } from "../i18n";

type ThemeMode = "light" | "dark" | "system";
type DensityMode = "compact" | "comfortable";
export type UiMode = "creator" | "pro";

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem("social-pilot-theme");
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    // ignore storage errors
  }
  return "system";
}

function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "light" || mode === "dark") return mode;
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem("social-pilot-locale");
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    // ignore storage errors
  }
  return "zh";
}

function getInitialDensity(): DensityMode {
  try {
    const saved = localStorage.getItem("social-pilot-density");
    if (saved === "compact" || saved === "comfortable") return saved;
  } catch {
    // ignore storage errors
  }
  return "comfortable";
}

function getInitialUiMode(): UiMode {
  try {
    const saved = localStorage.getItem("social-pilot-ui-mode");
    if (saved === "creator" || saved === "pro") return saved;
  } catch {
    // ignore storage errors
  }
  return "creator";
}

function getInitialSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem("social-pilot-sidebar-collapsed") === "1";
  } catch {
    return false;
  }
}

export function useAppPreferences() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialTheme);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    resolveTheme(getInitialTheme())
  );
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [density, setDensity] = useState<DensityMode>(getInitialDensity);
  const [uiMode, setUiMode] = useState<UiMode>(getInitialUiMode);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    getInitialSidebarCollapsed
  );

  const t = MESSAGES[locale];
  const isZh = locale === "zh";
  const isPro = uiMode === "pro";

  // Flicker-free theme application (CC-Switch .theme-switching guard)
  const applyThemeWithGuard = useCallback((nextResolved: "light" | "dark") => {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", nextResolved);
    setResolvedTheme(nextResolved);
    window.socialPilotDesktop?.setTitleBarTheme?.(nextResolved)?.catch(() => {});
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove("theme-switching");
      });
    });
  }, []);

  useEffect(() => {
    applyThemeWithGuard(resolveTheme(themeMode));
    try {
      localStorage.setItem("social-pilot-theme", themeMode);
    } catch {
      // ignore
    }
    if (themeMode !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) =>
      applyThemeWithGuard(e.matches ? "dark" : "light");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [themeMode, applyThemeWithGuard]);

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    try {
      localStorage.setItem("social-pilot-locale", locale);
    } catch {
      // ignore
    }
  }, [locale]);

  useEffect(() => {
    document.documentElement.setAttribute("data-density", density);
    try {
      localStorage.setItem("social-pilot-density", density);
    } catch {
      // ignore
    }
  }, [density]);

  useEffect(() => {
    document.documentElement.setAttribute("data-ui-mode", uiMode);
    try {
      localStorage.setItem("social-pilot-ui-mode", uiMode);
    } catch {
      // ignore
    }
  }, [uiMode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        "social-pilot-sidebar-collapsed",
        sidebarCollapsed ? "1" : "0"
      );
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  return {
    themeMode, setThemeMode, resolvedTheme, locale, setLocale, density, setDensity,
    uiMode, setUiMode, sidebarCollapsed, setSidebarCollapsed, t, isZh, isPro,
  };
}
