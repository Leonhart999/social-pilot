import { useCallback, useMemo, useState } from "react";
import { api, type PlatformId, type SocialAccount } from "../api";
import type { AccountModalSavePayload } from "../components/AccountModal";
import { isDemoAccount } from "../workspace";
import type { useAppPreferences } from "./useAppPreferences";
import type { useWorkspaceData } from "./useWorkspaceData";

export function usePlatformAccounts(
  preferences: ReturnType<typeof useAppPreferences>,
  data: ReturnType<typeof useWorkspaceData>,
) {
  const { t, isZh } = preferences;
  const { accounts, runAction } = data;

  const [activeAccountByPlatform, setActiveAccountByPlatform] = useState<
    Partial<Record<PlatformId, string>>
  >(() => {
    try {
      const raw = localStorage.getItem("social-pilot-active-accounts");
      if (raw) return JSON.parse(raw) as Partial<Record<PlatformId, string>>;
    } catch {
      // Ignore storage errors.
    }
    return {};
  });

  const selectAccountForPlatform = useCallback((platform: PlatformId, accountId: string) => {
    setActiveAccountByPlatform((prev) => {
      const next = { ...prev, [platform]: accountId };
      try {
        localStorage.setItem("social-pilot-active-accounts", JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const [accountModalState, setAccountModalState] = useState<{
    open: boolean;
    account?: SocialAccount | null;
    defaultPlatform?: PlatformId;
  }>({ open: false });

  const accountsByPlatform = useMemo(() => {
    const map = new Map<PlatformId, SocialAccount[]>();
    for (const acc of accounts) {
      const list = map.get(acc.platform) ?? [];
      list.push(acc);
      map.set(acc.platform, list);
    }
    return map;
  }, [accounts]);

  const accountByPlatform = useMemo(() => {
    const map = new Map<PlatformId, SocialAccount>();
    for (const [pid, list] of accountsByPlatform.entries()) {
      const preferredId = activeAccountByPlatform[pid];
      const preferred = preferredId ? list.find((a) => a.id === preferredId) : undefined;
      const connected = list.find((a) => a.status === "connected" && !isDemoAccount(a));
      const chosen = preferred ?? connected ?? list.find(a => !isDemoAccount(a)) ?? list[0];
      if (chosen) map.set(pid, chosen);
    }
    return map;
  }, [accountsByPlatform, activeAccountByPlatform]);

  const handleVerifyAccount = useCallback(
    async (id: string) => {
      const acc = accounts.find((a) => a.id === id);
      await runAction(async () => {
        const embedded = window.socialPilotDesktop?.embeddedBrowser;
        const isEmbeddedCapable =
          Boolean(embedded) &&
          acc != null &&
          (acc.channel === "browser_bridge" || acc.configJson?.embeddedAuth === true);
        if (embedded && acc && isEmbeddedCapable) {
          const sessionKey =
            acc.configJson?.isolatedPartition === true ? acc.id : "default";
          const auth = await embedded
            .checkAuth(acc.platform, sessionKey)
            .catch(() => null);
          if (auth?.ok && auth.loaded) {
            await api.reportEmbeddedAuth(id, {
              loggedIn: auth.loggedIn,
              handle: auth.handle ?? undefined,
            });
            return auth.loggedIn
              ? isZh
                ? `${t.platforms[acc.platform].name} 内置网页已登录${auth.handle ? `（${auth.handle}）` : ""}。`
                : `${t.platforms[acc.platform].name} is signed in via the built-in browser.`
              : isZh
                ? `${t.platforms[acc.platform].name} 内置网页尚未登录，请先在「内置网页」标签页完成登录。`
                : `${t.platforms[acc.platform].name} is not signed in yet. Open the Built-in Web tab to sign in.`;
          }
          return isZh
            ? `请先打开「${t.platforms[acc.platform].name}」的内置网页标签页后再检查连接。`
            : `Open the Built-in Web tab for ${t.platforms[acc.platform].name} first before checking connection.`;
        }
        await api.verifyAccount(id);
        return t.noticeVerified(acc ? t.platforms[acc.platform].name : id);
      }, `verify-${id}`);
    },
    [accounts, isZh, runAction, t]
  );

  const handleVerifyAll = useCallback(async () => {
    await runAction(async () => {
      const embedded = window.socialPilotDesktop?.embeddedBrowser;
      if (!embedded) {
        const results = await api.verifyAllAccounts();
        const okCount = results.filter((r) => r.ok).length;
        return isZh
          ? `连接检查完成：${okCount} / ${results.length} 个账号正常。`
          : `Checked all accounts: ${okCount} / ${results.length} connected.`;
      }

      let okCount = 0;
      let unloadedCount = 0;
      for (const acc of accounts) {
        const isEmbeddedCapable =
          acc.channel === "browser_bridge" || acc.configJson?.embeddedAuth === true;
        if (isEmbeddedCapable) {
          const sessionKey =
            acc.configJson?.isolatedPartition === true ? acc.id : "default";
          const auth = await embedded
            .checkAuth(acc.platform, sessionKey)
            .catch(() => null);
          if (auth?.ok && auth.loaded) {
            await api
              .reportEmbeddedAuth(acc.id, {
                loggedIn: auth.loggedIn,
                handle: auth.handle ?? undefined,
              })
              .catch(() => {});
            if (auth.loggedIn) okCount += 1;
          } else {
            unloadedCount += 1;
          }
        } else {
          try {
            await api.verifyAccount(acc.id);
            okCount += 1;
          } catch {
            // Keep checking remaining accounts.
          }
        }
      }
      if (unloadedCount > 0) {
        return isZh
          ? `连接检查完成：${okCount} / ${accounts.length} 个已连接，另有 ${unloadedCount} 个需先打开对应平台的「内置网页」标签页。`
          : `Checked ${accounts.length} accounts: ${okCount} connected, ${unloadedCount} require opening the Built-in Web tab first.`;
      }
      return isZh
        ? `连接检查完成：${okCount} / ${accounts.length} 个账号正常。`
        : `Checked all accounts: ${okCount} / ${accounts.length} connected.`;
    }, "verify-all");
  }, [accounts, isZh, runAction]);

  const handleSyncAccount = useCallback(
    async (id: string) => {
      const acc = accounts.find((a) => a.id === id);
      await runAction(async () => {
        const embedded = window.socialPilotDesktop?.embeddedBrowser;
        const isEmbeddedCapable =
          Boolean(embedded) &&
          acc != null &&
          (acc.channel === "browser_bridge" || acc.configJson?.embeddedAuth === true);
        if (embedded && acc && isEmbeddedCapable) {
          const sessionKey =
            acc.configJson?.isolatedPartition === true ? acc.id : "default";
          const res = await embedded
            .syncComments(acc.platform, sessionKey)
            .catch(() => null);
          if (res?.ok) {
            let added = 0;
            for (const c of res.comments.slice(0, 20)) {
              try {
                const ingested = await api.ingestComment({
                  platform: acc.platform,
                  accountId: acc.id,
                  externalCommentId: c.externalCommentId,
                  externalPostId: c.externalPostId,
                  externalPostTitle: c.externalPostTitle,
                  authorHandle: c.authorHandle,
                  authorName: c.authorName,
                  body: c.body,
                });
                if (!("skipped" in ingested)) added += 1;
              } catch {
                // Ignore duplicates or validation errors.
              }
            }
            return isZh
              ? `已从「${t.platforms[acc.platform].name}」内置页面同步 ${added} 条粉丝评论。`
              : `Synced ${added} fan comment(s) from ${t.platforms[acc.platform].name}.`;
          }
          return isZh
            ? `请先打开「${t.platforms[acc.platform].name}」的内置网页标签页后再拉取评论。`
            : `Open the Built-in Web tab for ${t.platforms[acc.platform].name} first before syncing comments.`;
        }
        await api.syncComments(id);
        return t.noticeSynced(acc ? t.platforms[acc.platform].name : id);
      }, `sync-${id}`);
    },
    [accounts, isZh, runAction, t]
  );

  const handleQuickAddAccount = useCallback(
    async (platform: PlatformId) => {
      const existingList = accountsByPlatform.get(platform) ?? [];
      const existingHandles = new Set(existingList.map((a) => a.handle.toLowerCase()));
      let index = existingList.length + 1;
      while (existingHandles.has(`${platform}-${index}`.toLowerCase())) {
        index += 1;
      }
      const pName = t.platforms[platform].name;
      await runAction(async () => {
        const created = await api.upsertAccount({
          platform,
          handle: `${platform}-${index}`,
          displayName: `${pName} #${index}`,
          channel: "browser_bridge",
          configJson: { isolatedPartition: true },
        });
        selectAccountForPlatform(platform, created.id);
        return isZh
          ? `已新建独立账号位「${created.displayName}」，可直接在内置浏览器中登录。`
          : `Created isolated account "${created.displayName}". Sign in using the built-in browser.`;
      }, `quick-add-${platform}`);
    },
    [accountsByPlatform, isZh, runAction, selectAccountForPlatform, t.platforms]
  );


  const handleSaveAccount = useCallback(
    async (payload: AccountModalSavePayload) => {
      await runAction(async () => {
        const isNewAccount = !payload.id;
        const hasEmbeddedDesktop = Boolean(window.socialPilotDesktop?.embeddedBrowser);
        const hasApiCredentials = Boolean(
          payload.configJson?.bearerToken ||
            payload.configJson?.appPassword ||
            payload.configJson?.appId ||
            payload.configJson?.appSecret
        );
        const normalizedPayload: AccountModalSavePayload =
          isNewAccount && hasEmbeddedDesktop && !hasApiCredentials
            ? {
                ...payload,
                channel: "browser_bridge",
                configJson: {
                  ...payload.configJson,
                  isolatedPartition: payload.configJson?.isolatedPartition ?? true,
                },
              }
            : payload;
        const saved = await api.upsertAccount(normalizedPayload);
        selectAccountForPlatform(saved.platform, saved.id);
        setAccountModalState({ open: false });
        return isZh
          ? `已保存账号 ${payload.displayName}。`
          : `Saved account ${payload.displayName}.`;
      }, "save-account");
    },
    [runAction, isZh, selectAccountForPlatform]
  );

  const handleDeleteAccount = useCallback(
    async (id: string) => {
      const target = accounts.find((a) => a.id === id);
      await runAction(async () => {
        if (target) {
          const sessionKey =
            target.configJson?.isolatedPartition === true ? target.id : "default";
          await window.socialPilotDesktop?.embeddedBrowser
            ?.hibernate(target.platform, sessionKey)
            .catch(() => {});
        }
        await api.deleteAccount(id);
        if (target) {
          const remaining = accounts.filter(
            (a) => a.platform === target.platform && a.id !== id
          );
          if (remaining.length === 0) {
            await window.socialPilotDesktop?.embeddedBrowser?.hide?.().catch(() => {});
          }
          setActiveAccountByPlatform((prev) => {
            if (prev[target.platform] !== id) return prev;
            const next = { ...prev };
            if (remaining.length > 0) {
              const nextConnected = remaining.find((a) => a.status === "connected");
              next[target.platform] = (nextConnected ?? remaining[0]).id;
            } else {
              delete next[target.platform];
            }
            try {
              localStorage.setItem("social-pilot-active-accounts", JSON.stringify(next));
            } catch {
              // Ignore storage errors.
            }
            return next;
          });
        }
        setAccountModalState({ open: false });
        return isZh ? "已删除该账号配置。" : "Account deleted.";
      }, `delete-account-${id}`);
    },
    [accounts, runAction, isZh]
  );

  return {
    accountModalState, setAccountModalState, selectAccountForPlatform,
    accountsByPlatform, accountByPlatform, handleVerifyAccount, handleVerifyAll,
    handleSyncAccount, handleQuickAddAccount, handleSaveAccount, handleDeleteAccount,
  };
}
