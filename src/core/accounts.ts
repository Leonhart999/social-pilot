import crypto from "node:crypto";
import { getPlatformRule, requiresBrowserHandoff } from "../shared/platform-rules.js";
import type { AccountStatus, AuthChannel, PlatformId, SocialAccount } from "../shared/types.js";
import type { SocialPilotService } from "./service.js";
import { logAudit } from "./helpers.js";

export function resolveAccountKey(service: SocialPilotService, account: SocialAccount): string {
  return account.configJson?.isolatedPartition === true ? account.id : "default";
}

export function shouldUseEmbeddedAdapter(service: SocialPilotService, account: SocialAccount): boolean {
  return (
    Boolean(service.embeddedAdapter) &&
    (account.channel === "browser_bridge" || account.configJson?.embeddedAuth === true) &&
    !(account.configJson?.demo === true || account.configJson?.simulate === true)
  );
}

export function listAccounts(service: SocialPilotService): SocialAccount[] {
  return service.store.accounts.list();
}

export type UpsertAccountInput = {
  id?: string;
  platform: PlatformId;
  handle: string;
  displayName: string;
  channel?: AuthChannel;
  configJson?: Record<string, unknown>;
};

export function upsertAccount(service: SocialPilotService, input: UpsertAccountInput): SocialAccount {
  const now = new Date().toISOString();
  const existing = input.id ? service.store.accounts.get(input.id) : undefined;
  if (existing) {
    const updated: SocialAccount = {
      ...existing,
      handle: input.handle,
      displayName: input.displayName,
      channel: input.channel ?? existing.channel,
      configJson: input.configJson ?? existing.configJson,
      updatedAt: now,
    };
    service.store.accounts.update(updated);
    logAudit(service.store, {
      actor: "user",
      action: "account.update",
      platform: updated.platform,
      targetId: updated.id,
      status: "ok",
      detailJson: { handle: updated.handle, channel: updated.channel },
    });
    return updated;
  }

  const rule = getPlatformRule(input.platform);
  const created: SocialAccount = {
    id: input.id ?? `acc-${input.platform}-${crypto.randomUUID().slice(0, 6)}`,
    platform: input.platform,
    handle: input.handle,
    displayName: input.displayName,
    channel: input.channel ?? rule.defaultChannel,
    status: "disconnected",
    configJson: input.configJson ?? { simulate: true },
    lastVerifiedAt: null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  };
  service.store.accounts.create(created);
  logAudit(service.store, {
    actor: "user",
    action: "account.create",
    platform: created.platform,
    targetId: created.id,
    status: "ok",
    detailJson: { handle: created.handle, channel: created.channel },
  });
  return created;
}

export function reportEmbeddedAuth(
  service: SocialPilotService,
  accountId: string,
  input: { loggedIn: boolean; handle?: string | null }
): SocialAccount {
  const account = service.store.accounts.get(accountId);
  if (!account) throw new Error(`Account not found: ${accountId}`);
  if (requiresBrowserHandoff(account.platform) && (account.configJson.simulate || account.configJson.demo)) {
    return account;
  }
  const now = new Date().toISOString();
  const cleanHandle = typeof input.handle === "string" ? input.handle.trim().slice(0, 60) : "";
  const nextConfig = { ...account.configJson };
  if (input.loggedIn) {
    delete nextConfig.demo;
    delete nextConfig.simulate;
    nextConfig.embeddedAuth = true;
    nextConfig.embeddedVerifiedAt = now;
  } else {
    delete nextConfig.embeddedAuth;
    delete nextConfig.embeddedVerifiedAt;
  }
  const updated: SocialAccount = {
    ...account,
    handle: input.loggedIn && cleanHandle ? cleanHandle : account.handle,
    displayName:
      input.loggedIn &&
      cleanHandle &&
      (account.handle === account.platform ||
        account.handle === "fieldnotes" ||
        account.displayName === account.handle)
        ? cleanHandle
        : account.displayName,
    status: input.loggedIn ? "connected" : "disconnected",
    configJson: nextConfig,
    lastVerifiedAt: now,
    lastError: input.loggedIn ? null : account.lastError,
    updatedAt: now,
  };
  service.store.accounts.update(updated);
  logAudit(service.store, {
    actor: "system",
    action: "account.embedded_auth",
    platform: updated.platform,
    targetId: updated.id,
    status: "ok",
    detailJson: { loggedIn: input.loggedIn, handle: updated.handle },
  });
  return updated;
}

export async function verifyAccount(service: SocialPilotService, accountId: string): Promise<{
  account: SocialAccount;
  ok: boolean;
  status?: AccountStatus;
  message?: string;
  error?: string;
}> {
  const account = service.store.accounts.get(accountId);
  if (!account) throw new Error(`Account not found: ${accountId}`);
  const now = new Date().toISOString();

  if (
    service.shouldUseEmbeddedAdapter(account) &&
    (requiresBrowserHandoff(account.platform) || !service.bridgeHub.hasConnectedPlatform(account.platform))
  ) {
    const accountKey = service.resolveAccountKey(account);
    const auth = await service.embeddedAdapter!.checkAuth(account.platform, accountKey);
    if (auth.ok && auth.loaded) {
      const cleanHandle = typeof auth.handle === "string" ? auth.handle.trim().slice(0, 60) : "";
      const nextConfig = { ...account.configJson };
      if (auth.loggedIn) {
        delete nextConfig.demo;
        delete nextConfig.simulate;
        nextConfig.embeddedAuth = true;
        nextConfig.embeddedVerifiedAt = now;
      } else {
        delete nextConfig.embeddedAuth;
        delete nextConfig.embeddedVerifiedAt;
      }
      const updated: SocialAccount = {
        ...account,
        handle: auth.loggedIn && cleanHandle ? cleanHandle : account.handle,
        displayName:
          auth.loggedIn &&
          cleanHandle &&
          (account.handle === account.platform ||
            account.handle === "fieldnotes" ||
            account.displayName === account.handle)
            ? cleanHandle
            : account.displayName,
        status: auth.loggedIn ? "connected" : "disconnected",
        configJson: nextConfig,
        lastVerifiedAt: now,
        lastError: auth.loggedIn ? null : "EMBEDDED_NOT_SIGNED_IN",
        updatedAt: now,
      };
      service.store.accounts.update(updated);
      logAudit(service.store, {
        actor: "system",
        action: "account.verify",
        platform: updated.platform,
        targetId: updated.id,
        status: auth.loggedIn ? "ok" : "error",
        detailJson: {
          status: updated.status,
          source: "embedded_browser",
          error: updated.lastError,
        },
      });
      return {
        account: updated,
        ok: auth.loggedIn,
        status: updated.status,
        message: auth.loggedIn ? `Connected as ${updated.handle}` : "EMBEDDED_NOT_SIGNED_IN",
        error: updated.lastError ?? undefined,
      };
    }

    if (!auth.loaded) {
      if (account.configJson?.embeddedAuth === true) {
        const updated: SocialAccount = {
          ...account,
          status: "connected",
          lastVerifiedAt: now,
          lastError: null,
          updatedAt: now,
        };
        service.store.accounts.update(updated);
        logAudit(service.store, {
          actor: "system",
          action: "account.verify",
          platform: updated.platform,
          targetId: updated.id,
          status: "ok",
          detailJson: { status: "connected", source: "embedded_browser" },
        });
        return {
          account: updated,
          ok: true,
          status: "connected",
          message: "Embedded session verified",
        };
      }
      return {
        account,
        ok: false,
        status: account.status,
        message: "EMBEDDED_PAGE_NOT_OPEN",
        error: "EMBEDDED_PAGE_NOT_OPEN",
      };
    }

    const errMsg = auth.error ?? "EMBEDDED_AUTH_CHECK_FAILED";
    const updated: SocialAccount = {
      ...account,
      lastVerifiedAt: now,
      lastError: errMsg,
      updatedAt: now,
    };
    service.store.accounts.update(updated);
    logAudit(service.store, {
      actor: "system",
      action: "account.verify",
      platform: updated.platform,
      targetId: updated.id,
      status: "error",
      detailJson: { status: updated.status, source: "embedded_browser", error: errMsg },
    });
    return {
      account: updated,
      ok: false,
      status: updated.status,
      message: errMsg,
      error: errMsg,
    };
  }

  const provider = service.providers.get(account.platform);
  const res = await provider.checkAuth(account);

  // Preserve desktop built-in browser login when no external Chrome/Edge extension is attached.
  if (!res.ok && account.configJson?.embeddedAuth === true) {
    const updated: SocialAccount = {
      ...account,
      status: "connected",
      lastVerifiedAt: now,
      lastError: null,
      updatedAt: now,
    };
    service.store.accounts.update(updated);
    logAudit(service.store, {
      actor: "system",
      action: "account.verify",
      platform: updated.platform,
      targetId: updated.id,
      status: "ok",
      detailJson: { status: "connected", source: "embedded_browser" },
    });
    return { account: updated, ok: true, status: "connected", message: "Embedded session verified" };
  }

  const updated: SocialAccount = {
    ...account,
    status: res.status,
    handle: res.handle ?? account.handle,
    displayName: res.displayName ?? account.displayName,
    lastVerifiedAt: now,
    lastError: res.error ?? null,
    updatedAt: now,
  };
  service.store.accounts.update(updated);
  logAudit(service.store, {
    actor: "system",
    action: "account.verify",
    platform: updated.platform,
    targetId: updated.id,
    status: res.ok ? "ok" : "error",
    detailJson: { status: res.status, error: res.error ?? null },
  });
  return { account: updated, ok: res.ok, status: updated.status, error: res.error };
}

export function deleteAccount(service: SocialPilotService, id: string): { deleted: boolean; id: string } {
  const existing = service.store.accounts.get(id);
  if (!existing) throw new Error(`Account not found: ${id}`);
  service.store.accounts.delete(id);
  logAudit(service.store, {
    actor: "user",
    action: "account.delete",
    platform: existing.platform,
    targetId: id,
    status: "ok",
    detailJson: { handle: existing.handle },
  });
  return { deleted: true, id };
}

export async function verifyAllAccounts(service: SocialPilotService): Promise<
  Array<{ accountId: string; platform: PlatformId; ok: boolean; status: string; message: string }>
> {
  const accounts = service.store.accounts.list();
  const settled = await Promise.allSettled(accounts.map((acc) => service.verifyAccount(acc.id)));
  return settled.map((result, idx) => {
    const acc = accounts[idx]!;
    if (result.status === "fulfilled") {
      const { account, ok, error, message } = result.value;
      return {
        accountId: account.id,
        platform: account.platform,
        ok,
        status: account.status,
        message: ok
          ? (message ?? `Connected as ${account.handle}`)
          : (error ?? message ?? `Status: ${account.status}`),
      };
    }
    const errMsg = result.reason instanceof Error ? result.reason.message : String(result.reason);
    return {
      accountId: acc.id,
      platform: acc.platform,
      ok: false,
      status: "error",
      message: errMsg,
    };
  });
}
