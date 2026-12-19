import { Copy, Menu, Minus, PanelLeftClose, PanelLeftOpen, Search, Square, X } from "lucide-react";
import { Icons, PLATFORM_META, PlatformIcon } from "../platforms";
import { isDemoAccount, platformOrder as SIDEBAR_PLATFORMS } from "../workspace";
import type { UiMode } from "./useAppPreferences";
import type { useAppPreferences } from "./useAppPreferences";
import type { useDesktopShell } from "./useDesktopShell";
import type { useWorkspaceData } from "./useWorkspaceData";
import type { useWorkspaceNavigation } from "./useWorkspaceNavigation";
import type { useWorkspaceCommands } from "./useWorkspaceCommands";
import type { usePlatformAccounts } from "./usePlatformAccounts";

export function AppToolbar({ preferences, desktop, data, navigation, commands }: {
  preferences: ReturnType<typeof useAppPreferences>;
  desktop: ReturnType<typeof useDesktopShell>;
  data: ReturnType<typeof useWorkspaceData>;
  navigation: ReturnType<typeof useWorkspaceNavigation>;
  commands: ReturnType<typeof useWorkspaceCommands>;
}) {
  const { uiMode, setUiMode, t, isZh, isPro } = preferences;
  const {
    isWindowMaximized, setIsWindowMaximized, windowControls,
    showCustomWindowControls,
  } = desktop;
  const { busy, refreshAll } = data;
  const { mobileNavOpen, setMobileNavOpen } = navigation;
  const { setCmdkOpen, shortcut } = commands;

  return (
    <header className="mac-toolbar">
      <div className="toolbar-brand">
        <button
          className="icon-btn mobile-nav-btn"
          aria-expanded={mobileNavOpen}
          aria-label={isZh ? "打开导航菜单" : "Open navigation menu"}
          onClick={() => setMobileNavOpen((o) => !o)}
        >
          <Menu size={16} strokeWidth={1.85} aria-hidden="true" />
        </button>
        <span className="app-emblem" aria-hidden="true">
          <Icons.Grid size={15} />
        </span>
        <span className="app-title">SocialPilot</span>
      </div>


      <div className="toolbar-actions">
        {isPro && (
          <>
            <button
              className="mac-btn subtle toolbar-cmdk-btn"
              style={{ height: 28, padding: "0 10px", fontSize: 12, gap: 6 }}
              aria-label={`${isZh ? "打开命令面板" : "Open command palette"} (${shortcut})`}
              title={`${isZh ? "命令面板" : "Command Palette"} (${shortcut})`}
              onClick={() => setCmdkOpen(true)}
            >
              <Search size={13} strokeWidth={2} aria-hidden="true" />
              <kbd style={{ fontSize: 11, opacity: 0.75 }}>{shortcut}</kbd>
            </button>
            <button
              className="icon-btn"
              aria-label={t.refresh}
              title={t.refresh}
              disabled={busy}
              onClick={() => void refreshAll()}
            >
              <Icons.Refresh size={16} />
            </button>
          </>
        )}
        <select className="mode-select" value={uiMode} aria-label={isZh ? "界面模式" : "Interface mode"}
          onChange={e => { setUiMode(e.target.value as UiMode); setMobileNavOpen(false); }}>
          <option value="creator">{isZh ? "简洁模式" : "Simple"}</option>
          <option value="pro">{isZh ? "专业模式" : "Pro"}</option>
        </select>
        {showCustomWindowControls && windowControls && (
          <div className="window-controls" role="group" aria-label={isZh ? "窗口控制" : "Window controls"}>
            <button
              type="button"
              className="win-ctrl-btn"
              aria-label={isZh ? "最小化" : "Minimize"}
              title={isZh ? "最小化" : "Minimize"}
              onClick={() => void windowControls.minimize().catch(() => {})}
            >
              <Minus size={14} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="win-ctrl-btn"
              aria-label={
                isWindowMaximized
                  ? isZh
                    ? "还原窗口"
                    : "Restore"
                  : isZh
                    ? "最大化"
                    : "Maximize"
              }
              title={
                isWindowMaximized
                  ? isZh
                    ? "还原窗口"
                    : "Restore"
                  : isZh
                    ? "最大化"
                    : "Maximize"
              }
              onClick={() =>
                void windowControls
                  .toggleMaximize()
                  .then((res) => {
                    if (typeof res?.isMaximized === "boolean") {
                      setIsWindowMaximized(res.isMaximized);
                    }
                  })
                  .catch(() => {})
              }
            >
              {isWindowMaximized ? (
                <Copy size={13} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Square size={13} strokeWidth={1.8} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="win-ctrl-btn close"
              aria-label={isZh ? "关闭窗口" : "Close"}
              title={isZh ? "关闭窗口" : "Close"}
              onClick={() => void windowControls.close().catch(() => {})}
            >
              <X size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export function AppSidebar({ preferences, data, platforms, navigation, commands }: {
  preferences: ReturnType<typeof useAppPreferences>;
  data: ReturnType<typeof useWorkspaceData>;
  platforms: ReturnType<typeof usePlatformAccounts>;
  navigation: ReturnType<typeof useWorkspaceNavigation>;
  commands: ReturnType<typeof useWorkspaceCommands>;
}) {
  const {
    setThemeMode, resolvedTheme, sidebarCollapsed, setSidebarCollapsed, t, isZh,
    isPro,
  } = preferences;
  const { pendingApprovals, unreadInboxCount } = data;
  const { accountsByPlatform } = platforms;
  const {
    mobileNavOpen, setMobileNavOpen, view, navigateWorkspace, navigatePlatform,
    effectiveCollapsed,
  } = navigation;
  const { nav } = commands;

  return (
    <>
      {mobileNavOpen && (
        <div
          className="mobile-sidebar-backdrop"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Simple Mode: Ferdium-Style 64px Icon Rail | Pro Mode: Collapsible CC Switch Sidebar */}
      {!isPro ? (
        <aside className={`ferdium-rail ${mobileNavOpen ? "mobile-open" : ""}`} aria-label={t.sidebarPlatforms}>
          <div className="rail-section">
            {SIDEBAR_PLATFORMS.map((pid) => {
              const meta = PLATFORM_META[pid];
              const pText = t.platforms[pid];
              const platformList = accountsByPlatform.get(pid) ?? [];
              const hasRealConnected = platformList.some(
                (a) => !isDemoAccount(a) && a.status === "connected"
              );
              const isSelected = view.kind === "platform" && view.platform === pid;
              const brandColor =
                pid === "x" && resolvedTheme === "dark" ? "#f5f5f7" : meta.accent;

              return (
                <button
                  key={pid}
                  type="button"
                  className={`rail-btn ${isSelected ? "active" : ""}`}
                  title={pText.name}
                  aria-label={pText.name}
                  onClick={() => navigatePlatform(pid)}
                >
                  <span style={{ color: brandColor, display: "inline-flex" }}>
                    <PlatformIcon platform={pid} size={20} />
                  </span>
                  {hasRealConnected && <span className="rail-dot ok" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          <div className="rail-divider" aria-hidden="true" />

          <div className="rail-section">
            <button
              type="button"
              className={`rail-btn ${
                view.kind === "workspace" && view.tab === "overview" ? "active" : ""
              }`}
              title={nav.home}
              aria-label={nav.home}
              onClick={() => navigateWorkspace("overview")}
            >
              <Icons.Grid size={19} />
              {pendingApprovals.length > 0 && <span className="rail-badge">{pendingApprovals.length}</span>}
            </button>

            <button
              type="button"
              className={`rail-btn ${
                view.kind === "workspace" && view.tab === "promo" ? "active" : ""
              }`}
              title={nav.create}
              aria-label={nav.create}
              onClick={() => navigateWorkspace("promo")}
            >
              <Icons.Sparkles size={19} />
            </button>

            <button
              type="button"
              className={`rail-btn ${
                view.kind === "workspace" && view.tab === "inbox" ? "active" : ""
              }`}
              title={nav.inbox}
              aria-label={nav.inbox}
              onClick={() => navigateWorkspace("inbox")}
            >
              <Icons.Inbox size={19} />
              {unreadInboxCount > 0 && (
                <span className="rail-badge">
                  {unreadInboxCount > 99 ? "99+" : unreadInboxCount}
                </span>
              )}
            </button>
          </div>

          <div className="rail-footer">
            <button
              type="button"
              className={`rail-btn ${
                view.kind === "workspace" && view.tab === "settings" ? "active" : ""
              }`}
              title={isZh ? "设置" : "Settings"}
              aria-label={isZh ? "设置" : "Settings"}
              onClick={() => navigateWorkspace("settings")}
            >
              <Icons.Sliders size={19} />
            </button>
          </div>
        </aside>
      ) : (
        <aside
          className={`cc-sidebar ${sidebarCollapsed ? "collapsed" : ""} ${
            mobileNavOpen ? "mobile-open" : ""
          }`}
          aria-label={t.sidebarPlatforms}
        >
        {/* Top-left: Scrollable Platform List */}
        <div className="cc-sidebar-platforms">
          <div className="cc-sidebar-section-label">{t.sidebarPlatforms}</div>
          {SIDEBAR_PLATFORMS.map((pid) => {
            const meta = PLATFORM_META[pid];
            const pText = t.platforms[pid];
            const platformList = accountsByPlatform.get(pid) ?? [];
            const hasRealConnected = platformList.some(
              (a) => !isDemoAccount(a) && a.status === "connected"
            );
            const isSelected = view.kind === "platform" && view.platform === pid;
            const brandColor =
              pid === "x" && resolvedTheme === "dark" ? "#f5f5f7" : meta.accent;

            return (
              <button
                key={pid}
                type="button"
                className={`cc-sidebar-item ${isSelected ? "active" : ""}`}
                title={pText.name}
                aria-label={pText.name}
                onClick={() => navigatePlatform(pid)}
              >
                <span className="cc-sidebar-item-left">
                  <span className="cc-sidebar-icon" style={{ color: brandColor }}>
                    <PlatformIcon platform={pid} size={17} />
                  </span>
                  <span className="cc-sidebar-label">{pText.name}</span>
                </span>
                {hasRealConnected && (
                  <span
                    className="cc-sidebar-dot ok"
                    title={isZh ? "已连接真实账号" : "Connected"}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom-left: Software Tools */}
        <div className="cc-sidebar-tools">
          <button
            type="button"
            className={`cc-sidebar-item ${
              view.kind === "workspace" && view.tab === "overview" ? "active" : ""
            }`}
            title={nav.home}
            aria-label={nav.home}
            onClick={() => navigateWorkspace("overview")}
          >
            <span className="cc-sidebar-item-left">
              <span className="cc-sidebar-icon">
                <Icons.Grid size={16} />
              </span>
              <span className="cc-sidebar-label">{nav.home}</span>
            </span>
          </button>

          <button
            type="button"
            className={`cc-sidebar-item ${
              view.kind === "workspace" && view.tab === "promo" ? "active" : ""
            }`}
            title={nav.create}
            aria-label={nav.create}
            onClick={() => navigateWorkspace("promo")}
          >
            <span className="cc-sidebar-item-left">
              <span className="cc-sidebar-icon">
                <Icons.Sparkles size={16} />
              </span>
              <span className="cc-sidebar-label">
                {nav.create}
              </span>
            </span>
          </button>

          <button
            type="button"
            className={`cc-sidebar-item ${
              view.kind === "workspace" && view.tab === "approvals" ? "active" : ""
            }`}
            title={nav.approve}
            aria-label={nav.approve}
            onClick={() => navigateWorkspace("approvals")}
          >
            <span className="cc-sidebar-item-left">
              <span className="cc-sidebar-icon">
                <Icons.ShieldCheck size={16} />
              </span>
              <span className="cc-sidebar-label">{nav.approve}</span>
            </span>
            {pendingApprovals.length > 0 &&
              (effectiveCollapsed ? (
                <span className="cc-sidebar-dot warn" />
              ) : (
                <span className="cc-sidebar-badge warn">
                  {pendingApprovals.length > 99 ? "99+" : pendingApprovals.length}
                </span>
              ))}
          </button>

          <button
            type="button"
            className={`cc-sidebar-item ${
              view.kind === "workspace" && view.tab === "inbox" ? "active" : ""
            }`}
            title={nav.inbox}
            aria-label={nav.inbox}
            onClick={() => navigateWorkspace("inbox")}
          >
            <span className="cc-sidebar-item-left">
              <span className="cc-sidebar-icon">
                <Icons.Inbox size={16} />
              </span>
              <span className="cc-sidebar-label">{nav.inbox}</span>
            </span>
            {unreadInboxCount > 0 &&
              (effectiveCollapsed ? (
                <span className="cc-sidebar-dot accent" />
              ) : (
                <span className="cc-sidebar-badge accent">
                  {unreadInboxCount > 99 ? "99+" : unreadInboxCount}
                </span>
              ))}
          </button>
        </div>

        {/* Compact Footer Row: Settings + Theme Toggle + Collapse */}
        <div className="cc-sidebar-footer">
          <button
            type="button"
            className={`cc-sidebar-footer-btn ${
              view.kind === "workspace" && view.tab === "settings" ? "active" : ""
            }`}
            title={isZh ? "设置" : "Settings"}
            aria-label={isZh ? "设置" : "Settings"}
            onClick={() => navigateWorkspace("settings")}
          >
            <Icons.Sliders size={15} />
            {!effectiveCollapsed && (
              <span className="cc-sidebar-footer-label">{isZh ? "设置" : "Settings"}</span>
            )}
          </button>
          <button
            type="button"
            className="cc-sidebar-footer-btn icon-only"
            title={resolvedTheme === "dark" ? t.switchToLight : t.switchToDark}
            aria-label={resolvedTheme === "dark" ? t.switchToLight : t.switchToDark}
            onClick={() =>
              setThemeMode(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            {resolvedTheme === "dark" ? <Icons.Sun size={15} /> : <Icons.Moon size={15} />}
          </button>
          <button
            type="button"
            className="cc-sidebar-footer-btn icon-only"
            title={
              mobileNavOpen
                ? isZh
                  ? "收起导航菜单"
                  : "Close navigation menu"
                : effectiveCollapsed
                  ? isZh
                    ? "展开侧边栏 (Ctrl+B)"
                    : "Expand sidebar (Ctrl+B)"
                  : isZh
                    ? "折叠侧边栏 (Ctrl+B)"
                    : "Collapse sidebar (Ctrl+B)"
            }
            aria-label={
              effectiveCollapsed
                ? isZh
                  ? "展开侧边栏"
                  : "Expand sidebar"
                : isZh
                  ? "折叠侧边栏"
                  : "Collapse sidebar"
            }
            onClick={() => {
              if (mobileNavOpen) {
                setMobileNavOpen(false);
              } else {
                setSidebarCollapsed((c) => !c);
              }
            }}
          >
            {effectiveCollapsed ? (
              <PanelLeftOpen size={15} strokeWidth={1.85} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={15} strokeWidth={1.85} aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>
      )}
    </>
  );
}
