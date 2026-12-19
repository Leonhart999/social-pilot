import React from "react";
import {
type ApprovalItem,
type AuditLogEntry,
type InboxComment,
type PlatformId,
type PostDraft,
type SocialAccount
} from "../api";
import {
formatErrorMessage,
type Locale,
type Messages
} from "../i18n";
import { PlatformIcon } from "../platforms";
import { EmbeddedPlatformView } from "./EmbeddedPlatformView";
import { AccountsTab } from "./platform/AccountsTab";
import { ApprovalsTab } from "./platform/ApprovalsTab";
import { AuditTab } from "./platform/AuditTab";
import { DraftsTab } from "./platform/DraftsTab";
import { InboxTab } from "./platform/InboxTab";
import { PlatformHeader } from "./platform/PlatformHeader";
import { usePlatformModuleView } from "./platform/usePlatformModuleView";

export interface PlatformModuleViewProps {
  platform: PlatformId;
  uiMode?: "creator" | "pro";
  account?: SocialAccount;
  platformAccounts?: SocialAccount[];
  onSelectAccount?: (accountId: string) => void;
  onQuickAddAccount?: (platform: PlatformId) => Promise<void>;
  onDeleteAccount?: (accountId: string) => Promise<void>;
  onVerifyAccount?: (accountId: string) => Promise<void>;
  onSyncAccount?: (accountId: string) => Promise<void>;
  drafts: PostDraft[];
  approvals: ApprovalItem[];
  inbox: InboxComment[];
  audit: AuditLogEntry[];
  busy: boolean;
  theme: "light" | "dark";
  locale: Locale;
  t: Messages;
  replyOverrides: Record<string, string>;
  setReplyOverrides: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  runAction: (fn: () => Promise<string>) => Promise<void>;
  onOpenPromoForPlatform: (platform: PlatformId) => void;
  onManageAccounts: () => void;
  openBrowser?: boolean;
  onReview: () => void;
  onEditAccount?: (account: SocialAccount) => void;
  onAddAccount?: (platform: PlatformId) => void;
  onEditDraft?: (draft: PostDraft) => void;
  onNewDraft?: (platform: PlatformId) => void;
  onDeleteDraft?: (draftId: string) => Promise<void>;
  onResubmitDraft?: (draftId: string) => Promise<void>;
  onCopyText?: (text: string) => void;
  overlayOpen?: boolean;
  pendingUrl?: { url: string; nonce: number } | null;
  onConsumePendingUrl?: () => void;
  onNotify?: (msg: string) => void;
  onRefreshData?: () => Promise<void>;
}

export function PlatformModuleView(props: PlatformModuleViewProps) {
  const model = usePlatformModuleView(props);
  const {
    direct, account, platform, meta, pText, busy, login, isZh, onAddAccount, activeSubTab,
    hasEmbeddedBrowser, isPro, accountSessionKey, platformDrafts, locale, overlayOpen,
    pendingUrl, onConsumePendingUrl, onNotify, onRefreshData,
  } = model;
  if (direct && !account) {
    return <section className="creator-login">
      <span className="platform-mark" style={{ color: platform === "x" ? "var(--text-1)" : meta.accent }}><PlatformIcon platform={platform} size={30}/></span>
      <h1 className="page-title">{pText.name}</h1>
      <button className="mac-btn primary" disabled={busy} onClick={login}>
        {isZh ? `登录${pText.name}` : `Sign in to ${pText.name}`}
      </button>
      <button className="mac-btn subtle" disabled={busy} onClick={() => onAddAccount?.(platform)}>{isZh ? "其他接入方式" : "Other connection options"}</button>
    </section>;
  }

  return (
    <div className="platform-module-shell">
      <PlatformHeader {...model.platformHeader} />

      {activeSubTab === "browser" && hasEmbeddedBrowser ? (
        <EmbeddedPlatformView
          key={account?.id}
          simple={!isPro}
          platform={platform}
          sessionKey={accountSessionKey}
          account={account}
          drafts={platformDrafts}
          locale={locale}
          suspended={overlayOpen}
          pendingUrl={pendingUrl}
          onConsumePendingUrl={onConsumePendingUrl}
          onNotify={(msg) => onNotify?.(msg)}
          onRefreshData={onRefreshData}
        />
      ) : (
        <div className="platform-tab-scroll">
          <div className="platform-tab-content mac-stack">
            {activeSubTab !== "accounts" && account?.lastError && (
              <div className="mac-alert danger">
                {formatErrorMessage(locale, account.lastError, hasEmbeddedBrowser)}
              </div>
            )}

      {/* Sub-tab: Accounts (CC Switch-style horizontal strip cards) */}
      {activeSubTab === "accounts" && (
        <AccountsTab {...model.accountsTab} />
      )}

      {/* Sub-tab: Drafts */}
      {activeSubTab === "drafts" &&
        (<DraftsTab {...model.draftsTab} />)}

      {/* Sub-tab: Approvals */}
      {activeSubTab === "approvals" &&
        (<ApprovalsTab {...model.approvalsTab} />)}

      {/* Sub-tab: Inbox */}
      {activeSubTab === "inbox" && (
        <InboxTab {...model.inboxTab} />
      )}

      {/* Sub-tab: Audit (Pro Mode only) */}
      {isPro && activeSubTab === "audit" && (
        <AuditTab {...model.auditTab} />
      )}
          </div>
        </div>
      )}
    </div>
  );
}

export default PlatformModuleView;
