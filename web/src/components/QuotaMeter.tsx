import React, { useMemo, useState } from "react";
import type { PlatformId } from "../api";
import { PLATFORM_META, PlatformIcon } from "../platforms";

export interface PlatformQuota {
  platform: PlatformId;
  publishUsed: number;
  publishLimit: number;
  replyUsed: number;
  replyLimit: number;
}

export interface QuotaMeterProps {
  quotas: PlatformQuota[];
  lang: "zh" | "en";
  compact?: boolean;
  onSelectPlatform?: (platform: PlatformId) => void;
}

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
  ok: "var(--ok, #16a34a)",
  warn: "var(--warn, #d97706)",
  danger: "var(--danger, #dc2626)",
  radiusSm: "var(--radius-sm, 6px)",
  radiusMd: "var(--radius-md, 10px)",
  radiusLg: "var(--radius-lg, 14px)",
};

function getFillColor(percent: number): string {
  if (percent > 85) return TOKENS.danger;
  if (percent >= 60) return TOKENS.warn;
  return TOKENS.ok;
}

function safePercent(used: number, limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0) {
    return used > 0 ? 100 : 0;
  }
  const raw = (Math.max(0, used) / limit) * 100;
  return Math.max(0, Math.min(100, raw));
}

function QuotaBar({
  label,
  used,
  limit,
  pacePercent,
  paceTooltip,
  compact,
}: {
  label: string;
  used: number;
  limit: number;
  pacePercent: number;
  paceTooltip: string;
  compact: boolean;
}) {
  const pct = safePercent(used, limit);
  const fillColor = getFillColor(pct);
  const clampedMarker = Math.max(1, Math.min(99, pacePercent));
  const overPace = pct > pacePercent && pct > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: compact ? 3 : 4 }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 8,
          fontSize: compact ? 11 : 12,
          lineHeight: 1.25,
        }}
      >
        <span style={{ color: TOKENS.textSecondary, fontWeight: 500 }}>{label}</span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "baseline",
            gap: 6,
            fontVariantNumeric: "tabular-nums",
            color: TOKENS.textPrimary,
            fontWeight: 600,
          }}
        >
          <span>
            {used}
            <span style={{ color: TOKENS.textMuted, fontWeight: 400 }}> / {limit}</span>
          </span>
          <span
            style={{
              fontSize: compact ? 10 : 11,
              fontWeight: 600,
              color: pct > 85 ? TOKENS.danger : pct >= 60 ? TOKENS.warn : TOKENS.textMuted,
              minWidth: 32,
              textAlign: "right",
            }}
          >
            {Math.round(pct)}%
          </span>
        </span>
      </div>

      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
        title={`${label}: ${used} / ${limit} (${Math.round(pct)}%) · ${paceTooltip}`}
        style={{
          position: "relative",
          height: compact ? 10 : 12,
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: compact ? 5 : 6,
            borderRadius: 999,
            background: TOKENS.bgSubtle,
            overflow: "hidden",
            boxShadow: `inset 0 0 0 1px ${TOKENS.borderSubtle}`,
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: "100%",
              borderRadius: 999,
              background: fillColor,
              transition: "width 200ms ease, background-color 200ms ease",
            }}
          />
        </div>

        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            left: `${clampedMarker}%`,
            top: 0,
            bottom: 0,
            width: 2,
            transform: "translateX(-50%)",
            borderRadius: 999,
            background: overPace ? TOKENS.warn : TOKENS.textMuted,
            opacity: overPace ? 0.9 : 0.45,
            pointerEvents: "none",
          }}
        />
      </div>
    </div>
  );
}

export function QuotaMeter({
  quotas,
  lang,
  compact = false,
  onSelectPlatform,
}: QuotaMeterProps) {
  const [hoveredPlatform, setHoveredPlatform] = useState<PlatformId | null>(null);

  const { pacePercent, timeLabel } = useMemo(() => {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const pct = ((hours + minutes / 60) / 24) * 100;
    const hh = String(hours).padStart(2, "0");
    const mm = String(minutes).padStart(2, "0");
    return { pacePercent: pct, timeLabel: `${hh}:${mm}` };
  }, []);

  const copy =
    lang === "zh"
      ? {
          title: "每日配额进度",
          paceLegend: `今日时间进度 ${timeLabel} (${Math.round(pacePercent)}%)`,
          publish: "发布",
          reply: "回复",
          emptyTitle: "暂无配额数据",
          emptyHint: "连接账号或同步平台状态后将显示每日发布与回复额度。",
        }
      : {
          title: "Daily Quota Pace",
          paceLegend: `Day pace ${timeLabel} (${Math.round(pacePercent)}%)`,
          publish: "Publish",
          reply: "Reply",
          emptyTitle: "No quota data",
          emptyHint: "Daily publish and reply limits will appear once platforms are loaded.",
        };

  if (quotas.length === 0) {
    return (
      <div
        style={{
          background: TOKENS.bgCard,
          border: `1px solid ${TOKENS.borderSubtle}`,
          borderRadius: TOKENS.radiusLg,
          padding: compact ? "16px 14px" : "24px 18px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          gap: 8,
        }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke={TOKENS.textMuted}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 18h16" />
          <rect x="6" y="11" width="3" height="7" rx="1" />
          <rect x="10.5" y="7" width="3" height="11" rx="1" />
          <rect x="15" y="13" width="3" height="5" rx="1" />
        </svg>
        <div style={{ fontSize: 13, fontWeight: 600, color: TOKENS.textPrimary }}>
          {copy.emptyTitle}
        </div>
        <div style={{ fontSize: 12, color: TOKENS.textMuted, maxWidth: 280 }}>
          {copy.emptyHint}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        background: TOKENS.bgCard,
        border: `1px solid ${TOKENS.borderSubtle}`,
        borderRadius: TOKENS.radiusLg,
        padding: compact ? 12 : 16,
        display: "flex",
        flexDirection: "column",
        gap: compact ? 8 : 12,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: compact ? 13 : 14,
            fontWeight: 600,
            color: TOKENS.textPrimary,
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke={TOKENS.accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 20V10" />
            <path d="M18 20V4" />
            <path d="M6 20v-4" />
          </svg>
          <span>{copy.title}</span>
        </div>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11,
            color: TOKENS.textMuted,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "inline-block",
              width: 2,
              height: 10,
              borderRadius: 999,
              background: TOKENS.textMuted,
              opacity: 0.65,
            }}
          />
          <span>{copy.paceLegend}</span>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: compact ? 6 : 8 }}>
        {quotas.map((q) => {
          const meta = PLATFORM_META[q.platform];
          const displayName =
            lang === "zh" ? PLATFORM_ZH_NAMES[q.platform] : meta.name;
          const clickable = Boolean(onSelectPlatform);
          const hovered = hoveredPlatform === q.platform;

          return (
            <div
              key={q.platform}
              role={clickable ? "button" : undefined}
              tabIndex={clickable ? 0 : undefined}
              onClick={clickable ? () => onSelectPlatform?.(q.platform) : undefined}
              onKeyDown={
                clickable
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectPlatform?.(q.platform);
                      }
                    }
                  : undefined
              }
              onMouseEnter={() => setHoveredPlatform(q.platform)}
              onMouseLeave={() => setHoveredPlatform((prev) => (prev === q.platform ? null : prev))}
              style={{
                display: "grid",
                gridTemplateColumns: compact ? "108px 1fr 1fr" : "128px 1fr 1fr",
                alignItems: "center",
                gap: compact ? 10 : 14,
                padding: compact ? "7px 8px" : "9px 10px",
                borderRadius: TOKENS.radiusMd,
                border: `1px solid ${hovered && clickable ? TOKENS.borderStrong : TOKENS.borderSubtle}`,
                background: hovered && clickable ? TOKENS.bgHover : "transparent",
                cursor: clickable ? "pointer" : "default",
                transition: "background-color 140ms ease, border-color 140ms ease",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    width: compact ? 24 : 28,
                    height: compact ? 24 : 28,
                    borderRadius: TOKENS.radiusSm,
                    background:
                      q.platform === "x" ? "var(--platform-x-tint)" : meta.tintLight,
                    color: q.platform === "x" ? "var(--platform-x-fg)" : meta.accent,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <PlatformIcon platform={q.platform} size={compact ? 14 : 15} />
                </span>
                <span
                  style={{
                    fontSize: compact ? 12 : 13,
                    fontWeight: 600,
                    color: TOKENS.textPrimary,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={displayName}
                >
                  {displayName}
                </span>
              </div>

              <QuotaBar
                label={copy.publish}
                used={q.publishUsed}
                limit={q.publishLimit}
                pacePercent={pacePercent}
                paceTooltip={copy.paceLegend}
                compact={compact}
              />

              <QuotaBar
                label={copy.reply}
                used={q.replyUsed}
                limit={q.replyLimit}
                pacePercent={pacePercent}
                paceTooltip={copy.paceLegend}
                compact={compact}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default QuotaMeter;
