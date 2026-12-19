import React from "react";
import { Image as ImageIcon } from "lucide-react";

export const TOKENS = {
  bgCard: "var(--bg-card, var(--bg-surface, #ffffff))",
  bgSubtle: "var(--bg-subtle, var(--bg-surface-subtle, #f4f4f5))",
  borderSubtle: "var(--border-subtle, var(--border, rgba(0, 0, 0, 0.08)))",
  borderStrong: "var(--border-strong, rgba(0, 0, 0, 0.14))",
  textPrimary: "var(--text-primary, var(--text, #18181b))",
  textSecondary: "var(--text-secondary, #52525b)",
  textMuted: "var(--text-muted, #71717a)",
  accent: "var(--accent, #2563eb)",
  accentSoft: "var(--accent-soft, rgba(37, 99, 235, 0.10))",
  accentText: "var(--accent-text, #005bb5)",
  ok: "var(--ok, #16a34a)",
  warn: "var(--warn, #d97706)",
  danger: "var(--danger, #dc2626)",
  radiusSm: "var(--radius-sm, 6px)",
  radiusMd: "var(--radius-md, 10px)",
  radiusLg: "var(--radius-lg, 14px)",
};

export function renderHighlightedBody(text: string, accentColor: string): React.ReactNode {
  const parts = text.split(/(#[^\s#]+|@[a-zA-Z0-9._-]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("#") || part.startsWith("@")) {
      return (
        <span key={idx} style={{ color: accentColor, fontWeight: 500 }}>
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function AvatarCircle({
  name,
  accent,
  size = 36,
}: {
  name: string;
  accent: string;
  size?: number;
}) {
  const initial = (name.trim().charAt(0) || "S").toUpperCase();
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: accent,
        color: "#ffffff",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: Math.round(size * 0.42),
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {initial}
    </span>
  );
}

export function CharCounterRing({
  length,
  limit,
}: {
  length: number;
  limit: number;
}) {
  const ratio = limit > 0 ? length / limit : 0;
  const clamped = Math.min(1, Math.max(0, ratio));
  const over = length > limit;
  const near = !over && ratio >= 0.85;
  const color = over ? TOKENS.danger : near ? TOKENS.warn : TOKENS.accent;
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped);

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontSize: 11,
        fontWeight: 600,
        fontVariantNumeric: "tabular-nums",
        color: over ? TOKENS.danger : near ? TOKENS.warn : TOKENS.textMuted,
      }}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke={TOKENS.borderSubtle}
          strokeWidth="2.2"
        />
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform="rotate(-90 10 10)"
        />
      </svg>
      <span>
        {length} / {limit}
      </span>
    </span>
  );
}

export function MediaPlaceholderStrip({
  mediaPaths,
  lang,
}: {
  mediaPaths: string[];
  lang: "zh" | "en";
}) {
  if (mediaPaths.length === 0) return null;
  const shown = mediaPaths.slice(0, 3);
  const extra = mediaPaths.length - shown.length;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns:
          shown.length === 1 ? "1fr" : shown.length === 2 ? "1fr 1fr" : "1fr 1fr 1fr",
        gap: 6,
      }}
    >
      {shown.map((path, i) => {
        const filename = path.split(/[\\/]/).pop() || path;
        return (
          <div
            key={`${path}-${i}`}
            style={{
              height: shown.length === 1 ? 132 : 84,
              borderRadius: TOKENS.radiusSm,
              background: TOKENS.bgSubtle,
              border: `1px solid ${TOKENS.borderSubtle}`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              padding: 8,
              color: TOKENS.textMuted,
              fontSize: 11,
              overflow: "hidden",
            }}
          >
            <ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" />
            <span
              style={{
                maxWidth: "100%",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={path}
            >
              {i === shown.length - 1 && extra > 0
                ? lang === "zh"
                  ? `+${extra} 个附件`
                  : `+${extra} more`
                : filename}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ActionIconRow({
  items,
}: {
  items: Array<{ label: string; icon: React.ReactNode }>;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 8,
        borderTop: `1px solid ${TOKENS.borderSubtle}`,
        color: TOKENS.textMuted,
        fontSize: 11,
      }}
    >
      {items.map((item) => (
        <span
          key={item.label}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
          }}
        >
          {item.icon}
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}
