import React, { useMemo, useState } from "react";
import type { PlatformId, PlatformQuota, PostDraft, SocialAccount } from "../api";
import { ALL_PLATFORMS, PLATFORM_META, PlatformIcon } from "../platforms";

export interface PublishMatrixProps {
  accounts: SocialAccount[];
  drafts: PostDraft[];
  quotas?: PlatformQuota[];
  bridgePlatforms?: PlatformId[];
  lang: "zh" | "en";
  onSelectPlatform?: (platform: PlatformId) => void;
  onVerifyAccount?: (accountId: string) => void;
  onSyncAccount?: (accountId: string) => void;
}

type ColumnKey =
  | "platform"
  | "channel"
  | "status"
  | "bridge"
  | "drafts"
  | "quota"
  | "actions";

const PLATFORM_ZH_NAMES: Record<PlatformId, string> = {
  x: "X (Twitter)",
  bluesky: "Bluesky",
  xiaohongshu: "小红书",
  zhihu: "知乎",
  bilibili: "哔哩哔哩",
  wechat_mp: "微信公众号",
};

const TOKENS = {
  bgCard: "var(--bg-card, var(--bg-surface, #ffffff))",
  bgSubtle: "var(--bg-subtle, var(--bg-surface-subtle, #f4f4f5))",
  bgHover: "var(--bg-hover, rgba(0, 0, 0, 0.04))",
  borderSubtle: "var(--border-subtle, var(--border, rgba(0, 0, 0, 0.08)))",
  borderStrong: "var(--border-strong, rgba(0, 0, 0, 0.14))",
  textPrimary: "var(--text-primary, var(--text, #18181b))",
  textSecondary: "var(--text-secondary, #52525b)",
  textMuted: "var(--text-muted, #71717a)",
  accent: "var(--accent, #2563eb)",
  accentSoft: "var(--accent-soft, rgba(37, 99, 235, 0.10))",
  accentText: "var(--accent-text, #005bb5)",
  ok: "var(--ok, #16a34a)",
  okSoft: "var(--ok-soft, rgba(22, 163, 74, 0.12))",
  okText: "var(--ok-text, #15803d)",
  warn: "var(--warn, #d97706)",
  warnSoft: "var(--warn-soft, rgba(217, 119, 6, 0.12))",
  warnText: "var(--warn-text, #b45309)",
  danger: "var(--danger, #dc2626)",
  dangerSoft: "var(--danger-soft, rgba(220, 38, 38, 0.10))",
  dangerText: "var(--danger-text, #b91c1c)",
  radiusSm: "var(--radius-sm, 6px)",
  radiusMd: "var(--radius-md, 10px)",
  radiusLg: "var(--radius-lg, 14px)",
};

function StatusPill({
  tone,
  label,
}: {
  tone: "ok" | "warn" | "danger" | "neutral";
  label: string;
}) {
  const palette =
    tone === "ok"
      ? { bg: TOKENS.okSoft, fg: TOKENS.okText, dot: TOKENS.ok }
      : tone === "warn"
        ? { bg: TOKENS.warnSoft, fg: TOKENS.warnText, dot: TOKENS.warn }
        : tone === "danger"
          ? { bg: TOKENS.dangerSoft, fg: TOKENS.dangerText, dot: TOKENS.danger }
          : { bg: TOKENS.bgSubtle, fg: TOKENS.textMuted, dot: TOKENS.textMuted };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "3px 8px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 600,
        background: palette.bg,
        color: palette.fg,
        whiteSpace: "nowrap",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: palette.dot,
          flexShrink: 0,
        }}
      />
      <span>{label}</span>
    </span>
  );
}

function ActionButton({
  label,
  disabled,
  onClick,
  icon,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onClick();
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "4px 8px",
        borderRadius: TOKENS.radiusSm,
        border: `1px solid ${hovered && !disabled ? TOKENS.borderStrong : TOKENS.borderSubtle}`,
        background: hovered && !disabled ? TOKENS.bgHover : TOKENS.bgCard,
        color: disabled ? TOKENS.textMuted : TOKENS.textPrimary,
        fontSize: 11,
        fontWeight: 500,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        transition: "background-color 140ms ease, border-color 140ms ease",
        whiteSpace: "nowrap",
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function PublishMatrix({
  accounts,
  drafts,
  quotas = [],
  bridgePlatforms = [],
  lang,
  onSelectPlatform,
  onVerifyAccount,
  onSyncAccount,
}: PublishMatrixProps) {
  const [hoveredRow, setHoveredRow] = useState<PlatformId | null>(null);
  const [hoveredCol, setHoveredCol] = useState<ColumnKey | null>(null);

  const bridgeSet = useMemo(() => new Set<PlatformId>(bridgePlatforms), [bridgePlatforms]);

  const accountByPlatform = useMemo(() => {
    const map = new Map<PlatformId, SocialAccount>();
    for (const acc of accounts) {
      const existing = map.get(acc.platform);
      if (!existing || (existing.status !== "connected" && acc.status === "connected")) {
        map.set(acc.platform, acc);
      }
    }
    return map;
  }, [accounts]);

  const quotaByPlatform = useMemo(() => {
    const map = new Map<PlatformId, PlatformQuota>();
    for (const q of quotas) {
      map.set(q.platform, q);
    }
    return map;
  }, [quotas]);

  const draftStatsByPlatform = useMemo(() => {
    const map = new Map<PlatformId, { total: number; published: number }>();
    for (const p of ALL_PLATFORMS) {
      map.set(p, { total: 0, published: 0 });
    }
    for (const d of drafts) {
      const entry = map.get(d.platform);
      if (entry) {
        entry.total += 1;
        if (d.status === "published") {
          entry.published += 1;
        }
      }
    }
    return map;
  }, [drafts]);

  const copy =
    lang === "zh"
      ? {
          title: "跨平台发布与能力矩阵",
          subtitle: "覆盖 6 大平台的通道、账号状态、浏览器桥接与今日额度",
          colPlatform: "平台",
          colChannel: "通道",
          colStatus: "账号状态",
          colBridge: "桥接标签页",
          colDrafts: "草稿 / 已发布",
          colQuota: "今日额度",
          colActions: "快捷操作",
          officialApi: "官方 API",
          browserBridge: "浏览器桥接",
          connected: "已连接",
          disconnected: "未连接",
          expired: "已过期",
          error: "异常",
          unconfigured: "未配置",
          bridgeReady: "已就绪",
          bridgeOffline: "未检测到",
          bridgeNa: "API 直连",
          verify: "校验",
          sync: "同步",
          pubShort: "发",
          repShort: "回",
          noHandle: "尚未绑定账号",
        }
      : {
          title: "Cross-Platform Publish Matrix",
          subtitle: "Channel, account status, bridge readiness, drafts, and daily quota across all 6 platforms",
          colPlatform: "Platform",
          colChannel: "Channel",
          colStatus: "Account Status",
          colBridge: "Bridge Tab",
          colDrafts: "Drafts / Published",
          colQuota: "Daily Quota",
          colActions: "Quick Actions",
          officialApi: "Official API",
          browserBridge: "Browser Bridge",
          connected: "Connected",
          disconnected: "Disconnected",
          expired: "Expired",
          error: "Error",
          unconfigured: "Unconfigured",
          bridgeReady: "Tab Ready",
          bridgeOffline: "Offline",
          bridgeNa: "API Direct",
          verify: "Verify",
          sync: "Sync",
          pubShort: "Pub",
          repShort: "Rep",
          noHandle: "No account linked",
        };

  const columns: Array<{ key: ColumnKey; label: string; align?: "left" | "right" }> = [
    { key: "platform", label: copy.colPlatform, align: "left" },
    { key: "channel", label: copy.colChannel, align: "left" },
    { key: "status", label: copy.colStatus, align: "left" },
    { key: "bridge", label: copy.colBridge, align: "left" },
    { key: "drafts", label: copy.colDrafts, align: "right" },
    { key: "quota", label: copy.colQuota, align: "left" },
    { key: "actions", label: copy.colActions, align: "right" },
  ];

  const cellHighlight = (row: PlatformId, col: ColumnKey): string => {
    const isRow = hoveredRow === row;
    const isCol = hoveredCol === col;
    if (isRow && isCol) return TOKENS.accentSoft;
    if (isRow || isCol) return TOKENS.bgHover;
    return "transparent";
  };

  return (
    <div
      style={{
        background: TOKENS.bgCard,
        border: `1px solid ${TOKENS.borderSubtle}`,
        borderRadius: TOKENS.radiusLg,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "14px 16px 12px",
          borderBottom: `1px solid ${TOKENS.borderSubtle}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: TOKENS.textPrimary }}>
            {copy.title}
          </div>
          <div style={{ fontSize: 12, color: TOKENS.textMuted }}>{copy.subtitle}</div>
        </div>
        <div
          style={{
            fontSize: 11,
            color: TOKENS.textMuted,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {accounts.filter((a) => a.status === "connected").length} / {ALL_PLATFORMS.length}{" "}
          {copy.connected}
        </div>
      </div>

      <div style={{ width: "100%", overflowX: "auto" }}>
        <table
          onMouseLeave={() => {
            setHoveredRow(null);
            setHoveredCol(null);
          }}
          style={{
            width: "100%",
            borderCollapse: "collapse",
            minWidth: 740,
            fontSize: 12,
          }}
        >
          <thead>
            <tr>
              {columns.map((col) => {
                const active = hoveredCol === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    onMouseEnter={() => setHoveredCol(col.key)}
                    style={{
                      textAlign: col.align ?? "left",
                      padding: "9px 12px",
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.02em",
                      color: active ? TOKENS.accentText : TOKENS.textMuted,
                      background: active ? TOKENS.accentSoft : TOKENS.bgSubtle,
                      borderBottom: `1px solid ${TOKENS.borderSubtle}`,
                      whiteSpace: "nowrap",
                      transition: "background-color 120ms ease, color 120ms ease",
                    }}
                  >
                    {col.label}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {ALL_PLATFORMS.map((platform, idx) => {
              const meta = PLATFORM_META[platform];
              const account = accountByPlatform.get(platform);
              const quota = quotaByPlatform.get(platform);
              const stats = draftStatsByPlatform.get(platform) ?? { total: 0, published: 0 };
              const channel = account?.channel ?? meta.channelType;
              const isBridge = channel === "browser_bridge";
              const bridgeReady = bridgeSet.has(platform);
              const displayName = lang === "zh" ? PLATFORM_ZH_NAMES[platform] : meta.name;
              const isLast = idx === ALL_PLATFORMS.length - 1;
              const rowBorder = isLast ? "none" : `1px solid ${TOKENS.borderSubtle}`;

              const statusBadge = !account
                ? { tone: "neutral" as const, label: copy.unconfigured }
                : account.status === "connected"
                  ? { tone: "ok" as const, label: copy.connected }
                  : account.status === "expired"
                    ? { tone: "warn" as const, label: copy.expired }
                    : account.status === "error"
                      ? { tone: "danger" as const, label: copy.error }
                      : { tone: "neutral" as const, label: copy.disconnected };

              const pubPct =
                quota && quota.publishLimit > 0
                  ? Math.min(100, (quota.publishUsed / quota.publishLimit) * 100)
                  : 0;
              const pubBarColor =
                pubPct > 85 ? TOKENS.danger : pubPct >= 60 ? TOKENS.warn : TOKENS.ok;

              return (
                <tr
                  key={platform}
                  onClick={onSelectPlatform ? () => onSelectPlatform(platform) : undefined}
                  style={{
                    cursor: onSelectPlatform ? "pointer" : "default",
                  }}
                >
                  {/* Platform */}
                  <td
                    onMouseEnter={() => {
                      setHoveredRow(platform);
                      setHoveredCol("platform");
                    }}
                    style={{
                      padding: "10px 12px",
                      borderBottom: rowBorder,
                      background: cellHighlight(platform, "platform"),
                      transition: "background-color 120ms ease",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                      <span
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: TOKENS.radiusSm,
                          background:
                            platform === "x" ? "var(--platform-x-tint)" : meta.tintLight,
                          color: platform === "x" ? "var(--platform-x-fg)" : meta.accent,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <PlatformIcon platform={platform} size={15} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            color: TOKENS.textPrimary,
                            lineHeight: 1.25,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {displayName}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: TOKENS.textMuted,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            maxWidth: 140,
                          }}
                        >
                          {account ? account.handle || account.displayName : copy.noHandle}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Channel */}
                  <td
                    onMouseEnter={() => {
                      setHoveredRow(platform);
                      setHoveredCol("channel");
                    }}
                    style={{
                      padding: "10px 12px",
                      borderBottom: rowBorder,
                      background: cellHighlight(platform, "channel"),
                      transition: "background-color 120ms ease",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "3px 8px",
                        borderRadius: TOKENS.radiusSm,
                        border: `1px solid ${TOKENS.borderSubtle}`,
                        background: TOKENS.bgSubtle,
                        color: TOKENS.textSecondary,
                        fontSize: 11,
                        fontWeight: 500,
                      }}
                    >
                      {isBridge ? (
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect x="3" y="4" width="18" height="16" rx="2" />
                          <path d="M3 9h18" />
                        </svg>
                      ) : (
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0V8ZM12 17v4" />
                        </svg>
                      )}
                      <span>{isBridge ? copy.browserBridge : copy.officialApi}</span>
                    </span>
                  </td>

                  {/* Account Status */}
                  <td
                    onMouseEnter={() => {
                      setHoveredRow(platform);
                      setHoveredCol("status");
                    }}
                    style={{
                      padding: "10px 12px",
                      borderBottom: rowBorder,
                      background: cellHighlight(platform, "status"),
                      transition: "background-color 120ms ease",
                    }}
                    title={account?.lastError ?? undefined}
                  >
                    <StatusPill tone={statusBadge.tone} label={statusBadge.label} />
                  </td>

                  {/* Bridge Tab Ready */}
                  <td
                    onMouseEnter={() => {
                      setHoveredRow(platform);
                      setHoveredCol("bridge");
                    }}
                    style={{
                      padding: "10px 12px",
                      borderBottom: rowBorder,
                      background: cellHighlight(platform, "bridge"),
                      transition: "background-color 120ms ease",
                    }}
                  >
                    {isBridge ? (
                      <StatusPill
                        tone={bridgeReady ? "ok" : "warn"}
                        label={bridgeReady ? copy.bridgeReady : copy.bridgeOffline}
                      />
                    ) : (
                      <span style={{ fontSize: 11, color: TOKENS.textMuted }}>{copy.bridgeNa}</span>
                    )}
                  </td>

                  {/* Drafts / Published */}
                  <td
                    onMouseEnter={() => {
                      setHoveredRow(platform);
                      setHoveredCol("drafts");
                    }}
                    style={{
                      padding: "10px 12px",
                      borderBottom: rowBorder,
                      background: cellHighlight(platform, "drafts"),
                      transition: "background-color 120ms ease",
                      textAlign: "right",
                      fontVariantNumeric: "tabular-nums",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span style={{ fontWeight: 600, color: TOKENS.textPrimary }}>
                      {stats.total}
                    </span>
                    <span style={{ color: TOKENS.textMuted }}> / </span>
                    <span style={{ fontWeight: 600, color: TOKENS.okText }}>
                      {stats.published}
                    </span>
                  </td>

                  {/* Daily Quota */}
                  <td
                    onMouseEnter={() => {
                      setHoveredRow(platform);
                      setHoveredCol("quota");
                    }}
                    style={{
                      padding: "10px 12px",
                      borderBottom: rowBorder,
                      background: cellHighlight(platform, "quota"),
                      transition: "background-color 120ms ease",
                      minWidth: 132,
                    }}
                  >
                    {quota ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            fontSize: 11,
                            fontVariantNumeric: "tabular-nums",
                            color: TOKENS.textSecondary,
                          }}
                        >
                          <span>
                            {copy.pubShort} {quota.publishUsed}/{quota.publishLimit}
                          </span>
                          <span style={{ color: TOKENS.textMuted }}>
                            {copy.repShort} {quota.replyUsed}/{quota.replyLimit}
                          </span>
                        </div>
                        <div
                          style={{
                            width: "100%",
                            height: 4,
                            borderRadius: 999,
                            background: TOKENS.bgSubtle,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${pubPct}%`,
                              height: "100%",
                              borderRadius: 999,
                              background: pubBarColor,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: TOKENS.textMuted }}>—</span>
                    )}
                  </td>

                  {/* Quick Actions */}
                  <td
                    onMouseEnter={() => {
                      setHoveredRow(platform);
                      setHoveredCol("actions");
                    }}
                    style={{
                      padding: "10px 12px",
                      borderBottom: rowBorder,
                      background: cellHighlight(platform, "actions"),
                      transition: "background-color 120ms ease",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        gap: 6,
                      }}
                    >
                      <ActionButton
                        label={copy.verify}
                        disabled={!account || !onVerifyAccount}
                        onClick={() => account && onVerifyAccount?.(account.id)}
                        icon={
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                        }
                      />
                      <ActionButton
                        label={copy.sync}
                        disabled={!account || !onSyncAccount}
                        onClick={() => account && onSyncAccount?.(account.id)}
                        icon={
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M20 11a8 8 0 1 0 2 5.3" />
                            <path d="M20 4v7h-7" />
                          </svg>
                        }
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default PublishMatrix;
