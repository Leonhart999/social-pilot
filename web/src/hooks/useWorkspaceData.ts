import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type ApprovalItem, type AuditLogEntry, type BridgeStatus, type DashboardSummary, type InboxComment, type PersonaProfile, type PostDraft, type SocialAccount } from "../api";
import { formatErrorMessage } from "../i18n";
import { needsReply } from "../workspace";
import type { useAppPreferences } from "./useAppPreferences";
import type { useDesktopShell } from "./useDesktopShell";

export function useWorkspaceData(
  preferences: ReturnType<typeof useAppPreferences>,
  desktop: ReturnType<typeof useDesktopShell>,
) {
  const { locale, t, isZh } = preferences;
  const { hasEmbeddedDesktop } = desktop;

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);

  const [accountsReady, setAccountsReady] = useState(false);
  const [personas, setPersonas] = useState<PersonaProfile[]>([]);
  const [drafts, setDrafts] = useState<PostDraft[]>([]);
  const [inbox, setInbox] = useState<InboxComment[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [audit, setAudit] = useState<AuditLogEntry[]>([]);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus | null>(null);

  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const busy = busyKey !== null;

  const refresh = useCallback(async (scope = "all") => {
    if (scope === "export") return;
    const all = scope === "all" || scope === "global";
    const deciding = /^(approve-|reject-|retry-|batch-approvals)/.test(scope);
    const tasks: Promise<unknown>[] = [api.getDashboard().then(setSummary), api.getAudit().then(setAudit)];
    if (all || /^(verify-|quick-add-|save-account|delete-account|sync-)/.test(scope)) {
      tasks.push(api.getAccounts().then(setAccounts).finally(() => setAccountsReady(true)), api.getBridgeStatus().then(setBridgeStatus).catch(() => setBridgeStatus(null)));
    }
    if (all || deciding || scope.includes("draft") || scope === "generate-promo") tasks.push(api.getDrafts().then(setDrafts));
    if (all || deciding || /^(triage-|sync-|ingest-comment|update-comment)/.test(scope)) tasks.push(api.getInbox().then(setInbox));
    if (all || scope.includes("persona")) tasks.push(api.getPersonas().then(setPersonas));
    if (all || (!/^(verify-|quick-add-|save-account|sync-)/.test(scope) && !scope.includes("persona"))) tasks.push(api.getApprovals().then(setApprovals));
    const results = await Promise.allSettled(tasks);
    const failed = results.find(r => r.status === "rejected");
    if (failed) {
      const error = failed.reason;
      setNotice({ text: formatErrorMessage(locale, error instanceof Error ? error.message : String(error), hasEmbeddedDesktop), isError: true });
    }
  }, [locale, hasEmbeddedDesktop]);

  const refreshAll = useCallback(() => refresh(), [refresh]);
  useEffect(() => { void refreshAll(); }, [refreshAll]);

  const runAction = useCallback(
    async (fn: () => Promise<string>, key = "global") => {
      setBusyKey(key);
      setNotice(null);
      try {
        const msg = await fn();
        setNotice({ text: msg });
        await refresh(key);
      } catch (err) {
        if (/^(approve-|reject-|retry-|batch-approvals)/.test(key)) await refresh(key);
        setNotice({
          text: formatErrorMessage(
            locale,
            err instanceof Error ? err.message : String(err),
            hasEmbeddedDesktop
          ),
          isError: true,
        });
        throw err;
      } finally {
        setBusyKey(null);
      }
    },
    [refresh, locale, hasEmbeddedDesktop]
  );

  const handleCopyText = useCallback(
    async (text: string) => {
      try {
        if (window.socialPilotDesktop?.copyText) {
          await window.socialPilotDesktop.copyText(text);
        } else {
          await navigator.clipboard.writeText(text);
        }
        setNotice({ text: t.copied });
      } catch {
        setNotice({ text: t.copyFailed, isError: true });
      }
    },
    [t.copied, t.copyFailed]
  );

  const handleExportWorkspace = useCallback(async () => {
    await runAction(async () => {
      const data = await api.exportWorkspace();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `socialpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return isZh
        ? "已导出备份文件。"
        : "Backup file downloaded.";
    }, "export");
  }, [runAction, isZh]);

  const pendingApprovals = useMemo(
    () => approvals.filter((a) => a.status === "pending"),
    [approvals]
  );

  const unreadInboxCount = useMemo(
    () => inbox.filter(needsReply).length,
    [inbox]
  );

  return {
    summary, accounts, accountsReady, personas, drafts, inbox, approvals, audit,
    bridgeStatus, notice, setNotice, busyKey, busy, refreshAll, runAction,
    handleCopyText, handleExportWorkspace, pendingApprovals, unreadInboxCount,
  };
}
