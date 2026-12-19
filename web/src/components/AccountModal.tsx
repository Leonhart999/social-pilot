import React, { useEffect, useId, useState } from "react";
import { X } from "lucide-react";
import type { PlatformId, SocialAccount } from "../api";
import { type Locale, MESSAGES } from "../i18n";
import { ALL_PLATFORMS, PLATFORM_META, PlatformIcon } from "../platforms";

export interface AccountModalSavePayload {
  id?: string;
  platform: PlatformId;
  handle: string;
  displayName: string;
  channel: "official_api" | "browser_bridge";
  configJson: Record<string, unknown>;
}

export interface AccountModalProps {
  open: boolean;
  initialAccount?: SocialAccount | null;
  defaultPlatform?: PlatformId;
  locale: Locale;
  uiMode?: "creator" | "pro";
  busy?: boolean;
  onClose: () => void;
  onSave: (payload: AccountModalSavePayload) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
}

function readStringField(obj: Record<string, unknown> | undefined, key: string): string {
  const val = obj?.[key];
  return typeof val === "string" ? val : "";
}

function isBrowserHelperPlatform(platform: PlatformId): boolean {
  return platform === "bilibili" || platform === "xiaohongshu" || platform === "zhihu";
}

function getDefaultChannel(platform: PlatformId): "official_api" | "browser_bridge" {
  if (isBrowserHelperPlatform(platform)) return "browser_bridge";
  return PLATFORM_META[platform].channelType;
}

export function AccountModal({
  open,
  initialAccount = null,
  defaultPlatform = "bilibili",
  locale,
  uiMode = "creator",
  busy = false,
  onClose,
  onSave,
  onDelete,
}: AccountModalProps) {
  const isEditing = Boolean(initialAccount);
  const isPro = uiMode === "pro";
  const hasEmbeddedDesktop = Boolean(
    typeof window !== "undefined" && window.socialPilotDesktop?.embeddedBrowser,
  );
  const t = MESSAGES[locale];
  const titleId = useId();

  const [platform, setPlatform] = useState<PlatformId>(
    initialAccount?.platform ?? defaultPlatform,
  );
  const [displayName, setDisplayName] = useState(initialAccount?.displayName ?? "");
  const [handle, setHandle] = useState(initialAccount?.handle ?? "");
  const [channel, setChannel] = useState<"official_api" | "browser_bridge">(
    initialAccount?.channel ?? getDefaultChannel(initialAccount?.platform ?? defaultPlatform),
  );
  const [simulate, setSimulate] = useState(Boolean(initialAccount?.configJson?.simulate));

  // Optional masked credentials merged into configJson
  const [bearerToken, setBearerToken] = useState(
    readStringField(initialAccount?.configJson, "bearerToken"),
  );
  const [appPassword, setAppPassword] = useState(
    readStringField(initialAccount?.configJson, "appPassword"),
  );
  const [appId, setAppId] = useState(readStringField(initialAccount?.configJson, "appId"));
  const [appSecret, setAppSecret] = useState(
    readStringField(initialAccount?.configJson, "appSecret"),
  );
  const [showSecrets, setShowSecrets] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const nextPlatform = initialAccount?.platform ?? defaultPlatform;
    setPlatform(nextPlatform);
    setDisplayName(initialAccount?.displayName ?? "");
    setHandle(initialAccount?.handle ?? "");
    setChannel(initialAccount?.channel ?? getDefaultChannel(nextPlatform));
    setSimulate(Boolean(initialAccount?.configJson?.simulate));
    setBearerToken(readStringField(initialAccount?.configJson, "bearerToken"));
    setAppPassword(readStringField(initialAccount?.configJson, "appPassword"));
    setAppId(readStringField(initialAccount?.configJson, "appId"));
    setAppSecret(readStringField(initialAccount?.configJson, "appSecret"));
    setShowSecrets(false);
    setConfirmDelete(false);
    setValidationError(null);
  }, [open, initialAccount, defaultPlatform]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const copy =
    locale === "zh"
      ? {
          titleCreate: "绑定社交平台账号",
          titleEdit: "编辑账号信息",
          platformLabel: "选择平台",
          displayNameLabel: isPro ? "显示名称" : "账号备注名",
          displayNamePlaceholder: "例如：B站主号",
          handleLabel: isPro ? "账号 Handle / ID" : "平台昵称或主页 ID",
          handlePlaceholder: "@昵称 或 ID",
          channelLabel: isPro ? "连接通道" : "连接方式",
          channelOfficial: isPro ? t.officialApi : "账号直连",
          channelBridge: hasEmbeddedDesktop ? "内置网页" : isPro ? t.browserBridge : "浏览器小助手",
          advancedSummary: "高级选项",
          simulateLabel: isPro
            ? "模拟 / Dry-Run"
            : "本地演练（不真实发布）",
          credentialsTitle: isPro
            ? "API 凭据（可选）"
            : "连接凭据（可选）",
          showSecrets: "显示内容",
          hideSecrets: "隐藏内容",
          bearerTokenLabel: isPro ? "X Bearer Token / OAuth Token" : "X 访问令牌 (Token)",
          bearerTokenPlaceholder: "粘贴 X 平台访问令牌...",
          appPasswordLabel: isPro ? "Bluesky App Password" : "Bluesky 应用专用密码",
          appPasswordPlaceholder: "输入应用专用密码 (xxxx-xxxx-xxxx-xxxx)...",
          wechatAppIdLabel: "微信公众号 AppID",
          wechatAppIdPlaceholder: "例如：wx1234567890abcdef",
          wechatAppSecretLabel: "微信公众号 AppSecret",
          wechatAppSecretPlaceholder: "输入公众号 AppSecret...",
          requiredError: "请填写账号备注名和平台昵称 / ID。",
          cancel: "取消",
          save: "保存修改",
          create: "绑定账号",
          saving: "保存中...",
          deleteAccount: "删除账号",
          confirmDelete: "再次点击确认删除",
          cancelDelete: "取消删除",
        }
      : {
          titleCreate: "Connect Account",
          titleEdit: "Edit Account",
          platformLabel: "Choose Platform",
          displayNameLabel: isPro ? "Display Name" : "Account Nickname",
          displayNamePlaceholder: "e.g. Main Channel",
          handleLabel: "Account Handle / ID",
          handlePlaceholder: "@handle or ID",
          channelLabel: isPro ? "Connection Channel" : "Connection Method",
          channelOfficial: isPro ? t.officialApi : "Direct Account",
          channelBridge: hasEmbeddedDesktop ? "Built-in Web" : isPro ? t.browserBridge : "Browser Helper",
          advancedSummary: "Advanced",
          simulateLabel: isPro
            ? "Dry-Run Mode"
            : "Dry-Run (no live posts)",
          credentialsTitle: "Credentials (optional)",
          showSecrets: "Show",
          hideSecrets: "Hide",
          bearerTokenLabel: isPro ? "X Bearer Token / OAuth Token" : "X Access Token",
          bearerTokenPlaceholder: "Paste your X access token...",
          appPasswordLabel: "Bluesky App Password",
          appPasswordPlaceholder: "Enter Bluesky app password (xxxx-xxxx-xxxx-xxxx)...",
          wechatAppIdLabel: "WeChat Official Account AppID",
          wechatAppIdPlaceholder: "e.g. wx1234567890abcdef",
          wechatAppSecretLabel: "WeChat Official Account AppSecret",
          wechatAppSecretPlaceholder: "Enter WeChat AppSecret...",
          requiredError: "Please enter an account nickname and handle.",
          cancel: "Cancel",
          save: "Save Changes",
          create: "Connect Account",
          saving: "Saving...",
          deleteAccount: "Delete Account",
          confirmDelete: "Click again to confirm",
          cancelDelete: "Cancel",
        };

  const handlePlatformSelect = (next: PlatformId) => {
    if (isEditing) return;
    setPlatform(next);
    setChannel(getDefaultChannel(next));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = displayName.trim();
    const trimmedHandle = handle.trim();
    if (!trimmedName || !trimmedHandle) {
      setValidationError(copy.requiredError);
      return;
    }
    setValidationError(null);

    const mergedConfig: Record<string, unknown> = {
      ...(initialAccount?.configJson ?? {}),
      simulate,
    };

    if (platform === "x") {
      const trimmed = bearerToken.trim();
      if (trimmed) mergedConfig.bearerToken = trimmed;
      else delete mergedConfig.bearerToken;
    } else if (platform === "bluesky") {
      const trimmed = appPassword.trim();
      if (trimmed) mergedConfig.appPassword = trimmed;
      else delete mergedConfig.appPassword;
    } else if (platform === "wechat_mp") {
      const trimmedId = appId.trim();
      const trimmedSecret = appSecret.trim();
      if (trimmedId) mergedConfig.appId = trimmedId;
      else delete mergedConfig.appId;
      if (trimmedSecret) mergedConfig.appSecret = trimmedSecret;
      else delete mergedConfig.appSecret;
    }

    try {
      await onSave({
        ...(initialAccount ? { id: initialAccount.id } : {}),
        platform,
        displayName: trimmedName,
        handle: trimmedHandle,
        channel,
        configJson: mergedConfig,
      });
    } catch {
      // Error notice is displayed by App; preserve modal input.
    }
  };

  const handleDeleteClick = async () => {
    if (!initialAccount || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await onDelete(initialAccount.id);
    } catch {
      // Error notice is displayed by App.
    }
  };

  const hasApiCredentials =
    platform === "x" || platform === "bluesky" || platform === "wechat_mp";

  const channelAndSimulateControls = (
    <div className="mac-stack-sm" style={{ gap: 12 }}>
      <div>
        <label className="mac-label">{copy.channelLabel}</label>
        <div className="mac-segmented" role="group" aria-label={copy.channelLabel}>
          <button
            type="button"
            className={`seg-btn${channel === "official_api" ? " active" : ""}`}
            disabled={busy}
            onClick={() => setChannel("official_api")}
          >
            {copy.channelOfficial}
          </button>
          <button
            type="button"
            className={`seg-btn${channel === "browser_bridge" ? " active" : ""}`}
            disabled={busy}
            onClick={() => setChannel("browser_bridge")}
          >
            {copy.channelBridge}
          </button>
        </div>
      </div>

      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 12px",
          borderRadius: "var(--radius-sm)",
          border: "1px solid var(--border)",
          background: "var(--bg-surface-subtle)",
          cursor: busy ? "not-allowed" : "pointer",
        }}
      >
        <input
          type="checkbox"
          checked={simulate}
          disabled={busy}
          onChange={(e) => setSimulate(e.target.checked)}
          style={{ accentColor: "var(--accent)" }}
        />
        <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>
          {copy.simulateLabel}
        </span>
      </label>
    </div>
  );

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(0, 0, 0, 0.44)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          width: "100%",
          maxWidth: 540,
          maxHeight: "90vh",
          overflowY: "auto",
          background: "var(--bg-surface)",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.28)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            padding: "18px 20px 14px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              className="platform-squircle"
              style={{
                background:
                  platform === "x" ? "var(--platform-x-tint)" : PLATFORM_META[platform].tintLight,
                color:
                  platform === "x" ? "var(--platform-x-fg)" : PLATFORM_META[platform].accent,
              }}
            >
              <PlatformIcon platform={platform} size={18} />
            </span>
            <h2
              id={titleId}
              style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em" }}
            >
              {isEditing ? copy.titleEdit : copy.titleCreate}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label={t.dismiss}
            disabled={busy}
            onClick={onClose}
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "16px 20px 20px" }}>
          <div className="mac-stack-sm" style={{ gap: 14 }}>
            <div>
              <label className="mac-label">{copy.platformLabel}</label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 8,
                }}
              >
                {ALL_PLATFORMS.map((pid) => {
                  const selected = pid === platform;
                  const meta = PLATFORM_META[pid];
                  return (
                    <button
                      key={pid}
                      type="button"
                      disabled={isEditing || busy}
                      onClick={() => handlePlatformSelect(pid)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: "var(--radius-sm)",
                        border: selected
                          ? "1.5px solid var(--accent)"
                          : "1px solid var(--border-strong)",
                        background: selected ? "var(--accent-soft)" : "var(--bg-surface-subtle)",
                        color: selected ? "var(--accent-text)" : "var(--text-secondary)",
                        fontSize: 12.5,
                        fontWeight: selected ? 600 : 500,
                        cursor: isEditing || busy ? "not-allowed" : "pointer",
                        opacity: isEditing && !selected ? 0.45 : 1,
                        textAlign: "left",
                        transition: "border-color 140ms ease, background 140ms ease",
                      }}
                    >
                      <span
                        style={{
                          color: pid === "x" ? "var(--platform-x-fg)" : meta.accent,
                          display: "inline-flex",
                          alignItems: "center",
                          flexShrink: 0,
                        }}
                      >
                        <PlatformIcon platform={pid} size={15} />
                      </span>
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {t.platforms[pid].shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 12,
              }}
            >
              <div>
                <label className="mac-label" htmlFor="account-display-name">
                  {copy.displayNameLabel}
                </label>
                <input
                  id="account-display-name"
                  className="mac-input"
                  type="text"
                  value={displayName}
                  disabled={busy}
                  placeholder={copy.displayNamePlaceholder}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div>
                <label className="mac-label" htmlFor="account-handle">
                  {copy.handleLabel}
                </label>
                <input
                  id="account-handle"
                  className="mac-input"
                  type="text"
                  value={handle}
                  disabled={busy}
                  placeholder={copy.handlePlaceholder}
                  onChange={(e) => setHandle(e.target.value)}
                />
              </div>
            </div>

            {hasApiCredentials && (
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border)",
                  background: "var(--bg-surface-subtle)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div className="mac-between">
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text)" }}>
                    {copy.credentialsTitle}
                  </span>
                  <button
                    type="button"
                    className="mac-btn subtle"
                    style={{ height: 26, padding: "0 9px", fontSize: 11.5 }}
                    onClick={() => setShowSecrets((prev) => !prev)}
                  >
                    {showSecrets ? copy.hideSecrets : copy.showSecrets}
                  </button>
                </div>

                {platform === "x" && (
                  <div>
                    <label className="mac-label" htmlFor="cred-x-bearer">
                      {copy.bearerTokenLabel}
                    </label>
                    <input
                      id="cred-x-bearer"
                      className="mac-input"
                      type={showSecrets ? "text" : "password"}
                      autoComplete="off"
                      disabled={busy}
                      value={bearerToken}
                      placeholder={copy.bearerTokenPlaceholder}
                      onChange={(e) => setBearerToken(e.target.value)}
                    />
                  </div>
                )}

                {platform === "bluesky" && (
                  <div>
                    <label className="mac-label" htmlFor="cred-bsky-password">
                      {copy.appPasswordLabel}
                    </label>
                    <input
                      id="cred-bsky-password"
                      className="mac-input"
                      type={showSecrets ? "text" : "password"}
                      autoComplete="off"
                      disabled={busy}
                      value={appPassword}
                      placeholder={copy.appPasswordPlaceholder}
                      onChange={(e) => setAppPassword(e.target.value)}
                    />
                  </div>
                )}

                {platform === "wechat_mp" && (
                  <div className="mac-stack-sm" style={{ gap: 10 }}>
                    <div>
                      <label className="mac-label" htmlFor="cred-wechat-appid">
                        {copy.wechatAppIdLabel}
                      </label>
                      <input
                        id="cred-wechat-appid"
                        className="mac-input"
                        type="text"
                        autoComplete="off"
                        disabled={busy}
                        value={appId}
                        placeholder={copy.wechatAppIdPlaceholder}
                        onChange={(e) => setAppId(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mac-label" htmlFor="cred-wechat-secret">
                        {copy.wechatAppSecretLabel}
                      </label>
                      <input
                        id="cred-wechat-secret"
                        className="mac-input"
                        type={showSecrets ? "text" : "password"}
                        autoComplete="off"
                        disabled={busy}
                        value={appSecret}
                        placeholder={copy.wechatAppSecretPlaceholder}
                        onChange={(e) => setAppSecret(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {isPro ? (
              channelAndSimulateControls
            ) : (
              <details
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-sm)",
                  padding: "9px 12px",
                  background: "var(--bg-surface-subtle)",
                }}
              >
                <summary
                  style={{
                    cursor: "pointer",
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                    userSelect: "none",
                  }}
                >
                  {copy.advancedSummary}
                </summary>
                <div style={{ marginTop: 12 }}>{channelAndSimulateControls}</div>
              </details>
            )}

            {validationError && <div className="mac-alert danger">{validationError}</div>}

            <div
              className="mac-between"
              style={{
                paddingTop: 12,
                marginTop: 4,
                borderTop: "1px solid var(--border)",
              }}
            >
              <div className="mac-row">
                {isEditing && onDelete && (
                  <>
                    <button
                      type="button"
                      className="mac-btn danger"
                      disabled={busy}
                      onClick={handleDeleteClick}
                    >
                      {confirmDelete ? copy.confirmDelete : copy.deleteAccount}
                    </button>
                    {confirmDelete && (
                      <button
                        type="button"
                        className="mac-btn subtle"
                        disabled={busy}
                        onClick={() => setConfirmDelete(false)}
                      >
                        {copy.cancelDelete}
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="mac-row">
                <button
                  type="button"
                  className="mac-btn"
                  disabled={busy}
                  onClick={onClose}
                >
                  {copy.cancel}
                </button>
                <button type="submit" className="mac-btn primary" disabled={busy}>
                  {busy ? copy.saving : isEditing ? copy.save : copy.create}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AccountModal;
