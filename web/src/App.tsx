import React, { lazy, Suspense } from "react";
import { AccountModal } from "./components/AccountModal";
import { CommandPalette } from "./components/CommandPalette";
import { DraftEditorModal } from "./components/DraftEditorModal";
import { CreatorHome } from "./components/CreatorHome";
import { QuickGuideDrawer } from "./components/QuickGuideDrawer";
import { useAppPreferences } from "./hooks/useAppPreferences";
import { useDesktopShell } from "./hooks/useDesktopShell";
import { useWorkspaceData } from "./hooks/useWorkspaceData";
import { usePlatformAccounts } from "./hooks/usePlatformAccounts";
import { useWorkspaceNavigation } from "./hooks/useWorkspaceNavigation";
import { useContentActions } from "./hooks/useContentActions";
import { useWorkspaceCommands } from "./hooks/useWorkspaceCommands";
import { AppSidebar, AppToolbar } from "./hooks/AppChrome";
export type { UiMode } from "./hooks/useAppPreferences";

const ApprovalsView = lazy(() => import("./components/ApprovalsView").then(m => ({ default: m.ApprovalsView })));
const InboxView = lazy(() => import("./components/InboxView").then(m => ({ default: m.InboxView })));
const ProOverview = lazy(() => import("./components/OverviewView"));
const PlatformModuleView = lazy(() => import("./components/PlatformModuleView").then(m => ({ default: m.PlatformModuleView })));
const CreatorComposer = lazy(() => import("./components/CreatorComposer"));
const PromoStudioView = lazy(() => import("./components/PromoStudioView").then(m => ({ default: m.PromoStudioView })));
const SettingsView = lazy(() => import("./components/SettingsView").then(m => ({ default: m.SettingsView })));

export function App() {
  const preferences = useAppPreferences();
  const desktop = useDesktopShell();
  const data = useWorkspaceData(preferences, desktop);
  const platforms = usePlatformAccounts(preferences, data);
  const navigation = useWorkspaceNavigation(preferences, desktop, data, platforms);
  const content = useContentActions(preferences, data, platforms, navigation);
  const commands = useWorkspaceCommands(preferences, data, platforms, navigation, content);

  const {
    themeMode, setThemeMode, resolvedTheme, locale, setLocale, density, setDensity,
    uiMode, t, isZh, isPro,
  } = preferences;
  const { hasEmbeddedDesktop } = desktop;
  const {
    summary, accounts, accountsReady, personas, drafts, inbox, approvals, audit,
    bridgeStatus, notice, setNotice, busyKey, busy, refreshAll, runAction,
    handleCopyText, handleExportWorkspace,
  } = data;
  const {
    accountModalState, setAccountModalState, selectAccountForPlatform,
    accountsByPlatform, accountByPlatform, handleVerifyAccount, handleVerifyAll,
    handleSyncAccount, handleQuickAddAccount, handleSaveAccount, handleDeleteAccount,
  } = platforms;
  const {
    mobileNavOpen, view, promoInitialPlatform, platformTargetUrl, navigateWorkspace,
    openPromoForPlatform, navigatePlatform, openPlatformUrl, handleConsumePendingUrl,
  } = navigation;
  const {
    autoExecuteL0, setAutoExecuteL0, replyOverrides, setReplyOverrides,
    draftModalState, setDraftModalState, handleSaveDraft, handleCreateDraft,
    confirmDeleteDraft, handleDeleteDraft, handleResubmitDraft, onSaveOriginal,
    onGeneratePromo, onTriageAll, onTriageOne, onUpdateComment, onApprove, onReject,
    onBatchDecide, onRetry, onIngestComment, onCreatePersona, onUpdatePersona,
    onDeletePersona,
  } = content;
  const { cmdkOpen, setCmdkOpen, guideOpen, setGuideOpen, commandItems } = commands;

  const Composer = isPro ? PromoStudioView : CreatorComposer;
  const Overview = isPro ? ProOverview : CreatorHome;

  return (
    <div className="mac-app">
      <AppToolbar
        preferences={preferences}
        desktop={desktop}
        data={data}
        navigation={navigation}
        commands={commands}
      />
      <div className="mac-body">
        <AppSidebar
          preferences={preferences}
          data={data}
          platforms={platforms}
          navigation={navigation}
          commands={commands}
        />
        {/* Main Content Canvas */}
        <main className="mac-main scroll-stable">
          <div className="mac-container">
            {notice && (
              <div
                key={`${notice.text}-${notice.isError ? "err" : "ok"}`}
                className={`mac-toast ${notice.isError ? "error" : ""}`}
                role="status"
                style={
                  {
                    "--toast-duration": `${notice.isError ? 6000 : 4000}ms`,
                  } as React.CSSProperties
                }
              >
                <span>{notice.text}</span>
                <button
                  type="button"
                  className="toast-close-ring"
                  aria-label={t.dismiss}
                  title={t.dismiss}
                  onClick={() => setNotice(null)}
                >
                  <svg viewBox="0 0 26 26" className="toast-ring-svg" aria-hidden="true">
                    <circle className="toast-ring-track" cx="13" cy="13" r="10.5" />
                    <circle
                      className="toast-ring-progress"
                      cx="13"
                      cy="13"
                      r="10.5"
                      onAnimationEnd={() => setNotice(null)}
                    />
                  </svg>
                  <span className="toast-close-x" aria-hidden="true">
                    ×
                  </span>
                </button>
              </div>
            )}

            <Suspense fallback={<div role="status" className="mac-empty">{isZh ? "加载中…" : "Loading…"}</div>}>
            {view.kind === "platform" && (
              <PlatformModuleView
                key={`${uiMode}-${view.platform}`}
                platform={view.platform}
                openBrowser={view.openBrowser}
                account={accountByPlatform.get(view.platform)}
                platformAccounts={accountsByPlatform.get(view.platform) ?? []}
                onSelectAccount={(accountId) =>
                  selectAccountForPlatform(view.platform, accountId)
                }
                onQuickAddAccount={hasEmbeddedDesktop ? handleQuickAddAccount : undefined}
                onDeleteAccount={handleDeleteAccount}
                onVerifyAccount={handleVerifyAccount}
                onSyncAccount={handleSyncAccount}
                drafts={drafts}
                approvals={approvals}
                inbox={inbox}
                audit={audit}
                busy={busy}
                theme={resolvedTheme}
                locale={locale}
                t={t}
                uiMode={uiMode}
                replyOverrides={replyOverrides}
                setReplyOverrides={setReplyOverrides}
                runAction={runAction}
                onOpenPromoForPlatform={openPromoForPlatform}
                onManageAccounts={() => navigateWorkspace("settings")}
                onReview={() => navigateWorkspace("approvals")}
                onEditAccount={(acc) =>
                  setAccountModalState({ open: true, account: acc })
                }
                onAddAccount={(pid) =>
                  setAccountModalState({ open: true, account: null, defaultPlatform: pid })
                }
                onEditDraft={(d) => setDraftModalState({ open: true, draft: d })}
                onNewDraft={(pid) =>
                  setDraftModalState({ open: true, draft: null, defaultPlatform: pid })
                }
                onDeleteDraft={confirmDeleteDraft}
                onResubmitDraft={handleResubmitDraft}
                onCopyText={(text) => void handleCopyText(text)}
                overlayOpen={
                  cmdkOpen ||
                  guideOpen ||
                  accountModalState.open ||
                  draftModalState.open ||
                  mobileNavOpen
                }
                pendingUrl={
                  platformTargetUrl?.platform === view.platform ? platformTargetUrl : null
                }
                onConsumePendingUrl={handleConsumePendingUrl}
                onNotify={(text) => setNotice({ text })}
                onRefreshData={refreshAll}
              />
            )}

            {view.kind === "workspace" && view.tab === "overview" && (
              <Overview
                lang={locale}
                selectedAccounts={accountByPlatform}
                accounts={accounts}
                drafts={drafts}
                inbox={inbox}
                approvals={approvals}
                bridgeStatus={bridgeStatus}
                audit={audit}
                busyKey={busyKey}
                onSelectPlatform={(platform, accountId) => {
                  if (accountId) selectAccountForPlatform(platform, accountId);
                  navigatePlatform(platform);
                }}
                onNavigate={navigateWorkspace}
                onVerifyAccount={(id) => void handleVerifyAccount(id).catch(() => {})}
                onSyncAccount={(id) => void handleSyncAccount(id).catch(() => {})}
                onVerifyAll={() => void handleVerifyAll().catch(() => {})}
                onOpenNewAccount={() =>
                  setAccountModalState({ open: true, account: null })
                }
              />
            )}

            {view.kind === "workspace" && view.tab === "promo" && accountsReady && (
              <Composer
                lang={locale}
                uiMode={uiMode}
                personas={personas}
                drafts={drafts}
                busyKey={busyKey}
                initialPlatform={promoInitialPlatform}
                key={`${uiMode}:${promoInitialPlatform ?? "workspace"}`}
                selectedAccounts={accountByPlatform}
                onReview={() => navigateWorkspace("approvals")}
                onSaveOriginal={onSaveOriginal}
                onGeneratePromo={onGeneratePromo}
                onEditDraft={(draft) =>
                  setDraftModalState({ open: true, draft })
                }
                onDeleteDraft={confirmDeleteDraft}
                onResubmitDraft={handleResubmitDraft}
                onCopyText={(text) => void handleCopyText(text)}
                onOpenExternalUrl={openPlatformUrl}
              />
            )}

            {view.kind === "workspace" && view.tab === "inbox" && (
              <InboxView
                key={uiMode}
                onReview={() => navigateWorkspace("approvals")}
                lang={locale}
                uiMode={uiMode}
                accounts={accounts}
                inbox={inbox}
                busyKey={busyKey}
                onTriageAll={onTriageAll}
                onTriageOne={onTriageOne}
                onUpdateComment={onUpdateComment}
                autoExecuteL0={autoExecuteL0}
                onSyncAccount={handleSyncAccount}
              />
            )}

            {view.kind === "workspace" && view.tab === "approvals" && (
              <ApprovalsView
                key={uiMode}
                lang={locale}
                uiMode={uiMode}
                approvals={approvals}
                accounts={accounts}
                drafts={drafts}
                inbox={inbox}
                busyKey={busyKey}
                onApprove={onApprove}
                onReject={onReject}
                onBatchDecide={onBatchDecide}
                onRetry={onRetry}
              />
            )}

            {view.kind === "workspace" && view.tab === "settings" && (
              <SettingsView
                key={uiMode}
                onIngestComment={onIngestComment}
                autoExecuteL0={autoExecuteL0}
                onChangeAutoExecuteL0={setAutoExecuteL0}
                lang={locale}
                theme={themeMode}
                density={density}
                uiMode={uiMode}
                accounts={accounts}
                personas={personas}
                bridgeStatus={bridgeStatus}
                audit={audit}
                dashboard={summary}
                busyKey={busyKey}
                onChangeLang={setLocale}
                onChangeTheme={setThemeMode}
                onChangeDensity={setDensity}
                onAddAccount={() =>
                  setAccountModalState({ open: true, account: null })
                }
                onEditAccount={(account) =>
                  setAccountModalState({ open: true, account })
                }
                onDeleteAccount={handleDeleteAccount}
                onVerifyAccount={handleVerifyAccount}
                onVerifyAll={handleVerifyAll}
                onCreatePersona={onCreatePersona}
                onUpdatePersona={onUpdatePersona}
                onDeletePersona={onDeletePersona}
                onExportWorkspace={handleExportWorkspace}
                onOpenGuide={() => setGuideOpen(true)}
              />
            )}
            </Suspense>
          </div>
        </main>
      </div>

      {/* Overlays: AccountModal, DraftEditorModal, CommandPalette, QuickGuideDrawer */}
      <AccountModal
        open={accountModalState.open}
        initialAccount={accountModalState.account}
        defaultPlatform={accountModalState.defaultPlatform}
        locale={locale}
        uiMode={uiMode}
        busy={busy}
        onClose={() => setAccountModalState({ open: false })}
        onSave={handleSaveAccount}
        onDelete={handleDeleteAccount}
      />

      <DraftEditorModal
        open={draftModalState.open}
        draft={draftModalState.draft}
        accounts={accounts}
        selectedAccounts={accountByPlatform}
        defaultPlatform={draftModalState.defaultPlatform}
        locale={locale}
        busy={busy}
        onClose={() => setDraftModalState({ open: false })}
        onSave={handleSaveDraft}
        onCreate={handleCreateDraft}
        onDelete={handleDeleteDraft}
        onResubmit={handleResubmitDraft}
      />

      <CommandPalette
        open={cmdkOpen}
        locale={locale}
        items={commandItems}
        onClose={() => setCmdkOpen(false)}
      />

      <QuickGuideDrawer
        open={guideOpen}
        locale={locale}
        uiMode={uiMode}
        summary={summary}
        accounts={accounts}
        bridgeStatus={bridgeStatus}
        onClose={() => setGuideOpen(false)}
        onOpenSettings={() => {
          setGuideOpen(false);
          navigateWorkspace("settings");
        }}
        onOpenAddAccount={(pid) => {
          setGuideOpen(false);
          setAccountModalState({ open: true, account: null, defaultPlatform: pid });
        }}
        onExportWorkspace={handleExportWorkspace}
      />
    </div>
  );
}
