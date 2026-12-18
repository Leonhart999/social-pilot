import React from "react";
import type { PlatformId } from "./api";

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  shortName: string;
  channelType: "official_api" | "browser_bridge";
  accent: string;
  tintLight: string;
  tintDark: string;
  ruleHint: string;
  description: string;
}

export const ALL_PLATFORMS: PlatformId[] = [
  "x",
  "bluesky",
  "xiaohongshu",
  "zhihu",
  "bilibili",
  "wechat_mp",
];

export const PLATFORM_META: Record<PlatformId, PlatformMeta> = {
  x: {
    id: "x",
    name: "X (Twitter)",
    shortName: "X",
    channelType: "official_api",
    accent: "#111827",
    tintLight: "rgba(17, 24, 39, 0.08)",
    tintDark: "rgba(255, 255, 255, 0.12)",
    ruleHint: "<= 280 chars · URLs auto-moved to follow-up reply",
    description: "Official OAuth 2.0 API channel with link-surcharge avoidance.",
  },
  bluesky: {
    id: "bluesky",
    name: "Bluesky",
    shortName: "Bluesky",
    channelType: "official_api",
    accent: "#0085FF",
    tintLight: "rgba(0, 133, 255, 0.10)",
    tintDark: "rgba(0, 133, 255, 0.18)",
    ruleHint: "<= 300 graphemes · AT Protocol native post",
    description: "Official AT Protocol app-password channel.",
  },
  xiaohongshu: {
    id: "xiaohongshu",
    name: "Xiaohongshu",
    shortName: "RedNote",
    channelType: "browser_bridge",
    accent: "#FF2442",
    tintLight: "rgba(255, 36, 66, 0.10)",
    tintDark: "rgba(255, 36, 66, 0.18)",
    ruleHint: "<= 20-char title · <= 1000-char note body",
    description: "Local Chrome/Edge MV3 browser session bridge.",
  },
  zhihu: {
    id: "zhihu",
    name: "Zhihu",
    shortName: "Zhihu",
    channelType: "browser_bridge",
    accent: "#0066FF",
    tintLight: "rgba(0, 102, 255, 0.10)",
    tintDark: "rgba(0, 102, 255, 0.18)",
    ruleHint: "Structured long-form post · technical breakdown",
    description: "Local Chrome/Edge MV3 browser session bridge.",
  },
  bilibili: {
    id: "bilibili",
    name: "Bilibili",
    shortName: "Bilibili",
    channelType: "browser_bridge",
    accent: "#FB7299",
    tintLight: "rgba(251, 114, 153, 0.12)",
    tintDark: "rgba(251, 114, 153, 0.20)",
    ruleHint: "Dynamic feed update · community-friendly tone",
    description: "Local Chrome/Edge MV3 browser session bridge.",
  },
  wechat_mp: {
    id: "wechat_mp",
    name: "WeChat MP",
    shortName: "WeChat",
    channelType: "official_api",
    accent: "#07C160",
    tintLight: "rgba(7, 193, 96, 0.10)",
    tintDark: "rgba(7, 193, 96, 0.18)",
    ruleHint: "Draft-box push only (manual publish in MP console)",
    description: "Official WeChat MP API targeting Draft Box.",
  },
};

export function PlatformIcon({
  platform,
  size = 16,
  className,
}: {
  platform: PlatformId;
  size?: number;
  className?: string;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    className,
    "aria-hidden": true as const,
  };

  switch (platform) {
    case "x":
      return (
        <svg {...common}>
          <path
            d="M17.53 3H20.8l-7.14 8.16L22 21h-6.56l-5.14-6.72L4.42 21H1.14l7.64-8.73L.8 3h6.72l4.64 6.13L17.53 3Zm-1.15 16.17h1.81L6.52 4.74H4.58l11.8 14.43Z"
            fill="currentColor"
          />
        </svg>
      );
    case "bluesky":
      return (
        <svg {...common}>
          <path
            d="M12 10.8c-1.4-2.7-4.5-6.1-7.4-7.2-1.8-.7-2.6.4-2.6 2.1 0 1.4.8 5.2 1.4 6.4.8 1.5 2.4 1.9 4.2 1.6-2.8.5-4.3 2-2.6 4.7 1.9 3 5.1 1.6 7-1.6 1.9 3.2 5.1 4.6 7 1.6 1.7-2.7.2-4.2-2.6-4.7 1.8.3 3.4-.1 4.2-1.6.6-1.2 1.4-5 1.4-6.4 0-1.7-.8-2.8-2.6-2.1-2.9 1.1-6 4.5-7.4 7.2Z"
            fill="currentColor"
          />
        </svg>
      );
    case "xiaohongshu":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="5" fill="currentColor" fillOpacity="0.16" />
          <path
            d="M7.5 8.5h9M7.5 12h6.5M7.5 15.5h8"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="16.8" cy="12" r="1.4" fill="currentColor" />
        </svg>
      );
    case "zhihu":
      return (
        <svg {...common}>
          <path
            d="M5 7h6.5M8.2 4.5v13.5M5.2 12.2h6.2M8.2 12.2c-.6 2.8-1.8 5-3.4 6.3M8.5 13.8c1.1 1.3 2 2.6 2.7 3.8M13.8 7h5.4v10.5h-5.4V7Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "bilibili":
      return (
        <svg {...common}>
          <path
            d="M8.5 4.5 10.5 7M15.5 4.5 13.5 7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <rect
            x="3.5"
            y="7"
            width="17"
            height="12.5"
            rx="3.2"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M9 12v2.2M15 12v2.2"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case "wechat_mp":
      return (
        <svg {...common}>
          <path
            d="M9.6 4.5c-4 0-7.1 2.7-7.1 6.1 0 1.9 1 3.6 2.6 4.7l-.7 2.2 2.4-1.2c.9.3 1.8.4 2.8.4.4 0 .8 0 1.2-.1-.2-.6-.3-1.2-.3-1.8 0-3 2.7-5.4 6.1-5.4.3 0 .6 0 .9.1-.6-2.9-3.9-5-7.9-5Z"
            fill="currentColor"
            fillOpacity="0.9"
          />
          <path
            d="M16.5 10.8c-2.9 0-5.2 1.9-5.2 4.3 0 2.4 2.3 4.3 5.2 4.3.7 0 1.4-.1 2-.3l1.8.9-.5-1.6c1.2-.8 1.9-2 1.9-3.3 0-2.4-2.3-4.3-5.2-4.3Z"
            fill="currentColor"
            fillOpacity="0.55"
          />
        </svg>
      );
  }
}

type IconProps = { size?: number; className?: string };

const svgBase = (size = 16, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true as const,
});

export const Icons = {
  Grid: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <rect x="3" y="3" width="7" height="7" rx="1.8" />
      <rect x="14" y="3" width="7" height="7" rx="1.8" />
      <rect x="3" y="14" width="7" height="7" rx="1.8" />
      <rect x="14" y="14" width="7" height="7" rx="1.8" />
    </svg>
  ),
  Sparkles: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
      <path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z" />
    </svg>
  ),
  Inbox: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M3 13l2.2-7.2A2 2 0 0 1 7.1 4.5h9.8a2 2 0 0 1 1.9 1.3L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z" />
      <path d="M3 13h5.5l1.5 2.5h4l1.5-2.5H21" />
    </svg>
  ),
  ShieldCheck: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M12 3l7.5 3v5.5c0 4.8-3.2 8.6-7.5 9.8-4.3-1.2-7.5-5-7.5-9.8V6L12 3Z" />
      <path d="M8.8 12.2l2.1 2.1 4.4-4.4" />
    </svg>
  ),
  Sliders: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M4 7h16M4 17h16" />
      <circle cx="9" cy="7" r="2.2" fill="var(--bg-surface)" />
      <circle cx="15" cy="17" r="2.2" fill="var(--bg-surface)" />
    </svg>
  ),
  Refresh: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M20 11a8 8 0 1 0 2 5.3" />
      <path d="M20 4v7h-7" />
    </svg>
  ),
  Sun: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  ),
  Moon: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M20.2 14.5A8.2 8.2 0 1 1 9.5 3.8a6.4 6.4 0 0 0 10.7 10.7Z" />
    </svg>
  ),
  Plug: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0V8ZM12 17v4" />
    </svg>
  ),
  Check: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  ),
  Copy: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  ),
  ArrowRight: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
  ShieldAlert: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <path d="M12 3l7.5 3v5.5c0 4.8-3.2 8.6-7.5 9.8-4.3-1.2-7.5-5-7.5-9.8V6L12 3Z" />
      <path d="M12 9v4M12 16.5h.01" />
    </svg>
  ),
  Clock: ({ size, className }: IconProps) => (
    <svg {...svgBase(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v4.8l3 1.8" />
    </svg>
  ),
};
