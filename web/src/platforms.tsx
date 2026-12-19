import React from "react";
import {
  ArrowRight as LucideArrowRight,
  Check as LucideCheck,
  Clock as LucideClock,
  Copy as LucideCopy,
  Inbox as LucideInbox,
  LayoutGrid as LucideLayoutGrid,
  Moon as LucideMoon,
  Plug as LucidePlug,
  RefreshCw as LucideRefreshCw,
  ShieldAlert as LucideShieldAlert,
  ShieldCheck as LucideShieldCheck,
  SlidersHorizontal as LucideSlidersHorizontal,
  Sparkles as LucideSparkles,
  Sun as LucideSun,
} from "lucide-react";
import type { PlatformId } from "./api";
import { en } from "./i18n/en";
import { getPlatformRule } from "../../src/shared/platform-rules";
export { ALL_PLATFORMS } from "../../src/shared/platform-rules";

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  shortName: string;
  channelType: "official_api" | "browser_bridge";
  accent: string;
  tintLight: string;
  tintDark: string;
  ruleHint: string;
  description?: string;
}

function platformMeta(id: PlatformId, accent: string): PlatformMeta {
  return {
    id, accent, ...en.platforms[id], channelType: getPlatformRule(id).defaultChannel,
    tintLight: `${accent}1a`, tintDark: `${accent}30`,
  };
}

export const PLATFORM_META: Record<PlatformId, PlatformMeta> = {
  x: {
    id: "x",
    name: "X (Twitter)",
    shortName: "X",
    channelType: "official_api",
    accent: "#111827",
    tintLight: "rgba(17, 24, 39, 0.08)",
    tintDark: "rgba(255, 255, 255, 0.12)",
    ruleHint: "≤280 chars · link in reply",
  },
  bluesky: {
    id: "bluesky",
    name: "Bluesky",
    shortName: "Bluesky",
    channelType: "official_api",
    accent: "#0085FF",
    tintLight: "rgba(0, 133, 255, 0.10)",
    tintDark: "rgba(0, 133, 255, 0.18)",
    ruleHint: "≤300 chars",
  },
  xiaohongshu: {
    id: "xiaohongshu",
    name: "Xiaohongshu",
    shortName: "RedNote",
    channelType: "browser_bridge",
    accent: "#FF2442",
    tintLight: "rgba(255, 36, 66, 0.10)",
    tintDark: "rgba(255, 36, 66, 0.18)",
    ruleHint: "Title ≤20 · Body ≤1000",
  },
  zhihu: {
    id: "zhihu",
    name: "Zhihu",
    shortName: "Zhihu",
    channelType: "browser_bridge",
    accent: "#0066FF",
    tintLight: "rgba(0, 102, 255, 0.10)",
    tintDark: "rgba(0, 102, 255, 0.18)",
    ruleHint: "Long-form",
  },
  bilibili: {
    id: "bilibili",
    name: "Bilibili",
    shortName: "Bilibili",
    channelType: "browser_bridge",
    accent: "#FB7299",
    tintLight: "rgba(251, 114, 153, 0.12)",
    tintDark: "rgba(251, 114, 153, 0.20)",
    ruleHint: "Feed",
  },
  weibo: platformMeta("weibo", "#E63B26"),
  douyin: platformMeta("douyin", "#E9235D"),
  kuaishou: platformMeta("kuaishou", "#FA541C"),
  wechat_channels: platformMeta("wechat_channels", "#E88A1A"),
  toutiao: platformMeta("toutiao", "#E33739"),
  baijiahao: platformMeta("baijiahao", "#2866FE"),
  douban: platformMeta("douban", "#159953"),
  tieba: platformMeta("tieba", "#347DF6"),
  csdn: platformMeta("csdn", "#E74734"),
  juejin: platformMeta("juejin", "#1E80FF"),
  wechat_mp: {
    id: "wechat_mp",
    name: "WeChat MP",
    shortName: "WeChat",
    channelType: "official_api",
    accent: "#07C160",
    tintLight: "rgba(7, 193, 96, 0.10)",
    tintDark: "rgba(7, 193, 96, 0.18)",
    ruleHint: "Draft Box",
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
          <text
            x="12"
            y="12.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill="currentColor"
            fontSize="17"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
          >
            红
          </text>
        </svg>
      );
    case "zhihu":
      return (
        <svg {...common}>
          <text
            x="12"
            y="12.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill="currentColor"
            fontSize="17"
            fontWeight="800"
            fontFamily="system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
          >
            知
          </text>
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
    case "weibo":
      return <svg {...common}><g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <ellipse cx="10" cy="14" rx="8" ry="5.8" transform="rotate(-12 10 14)" />
        <path d="M14 7a4 4 0 0 1 4 4M14 3a8 8 0 0 1 8 8" />
      </g><ellipse cx="10" cy="14" rx="3.6" ry="2.7" fill="currentColor" /></svg>;
    case "douyin":
      return <svg {...common}><path fill="currentColor" d="M13 2h3c.3 3.2 2.3 5.2 5 5.5v3.6a9.2 9.2 0 0 1-5-1.8v6.1a6.6 6.6 0 1 1-6.7-6.6v3.6a3 3 0 1 0 3.7 3Z" /></svg>;
    case "kuaishou":
      return <svg {...common}><g stroke="currentColor" strokeWidth="2.3">
        <rect x="3" y="10" width="18" height="11" rx="4" />
        <circle cx="8" cy="5.5" r="3" /><circle cx="16" cy="5.5" r="3" />
      </g><path d="M10 12.5v6l5-3Z" fill="currentColor" /></svg>;
    case "wechat_channels":
      return <svg {...common}><path d="M12 12C8 4 2 5 2 12s6 8 10 0 10-7 10 0-6 8-10 0Z" stroke="currentColor" strokeWidth="3" /></svg>;
    case "juejin":
      return <svg {...common}><path d="m2 12 10 7 10-7M6 8l6 4 6-4M10 4l2 1.5L14 4" stroke="currentColor" strokeWidth="2.8" /></svg>;
    case "toutiao":
    case "baijiahao":
    case "tieba":
    case "douban":
    case "csdn":
      return <svg {...common}><text x="12" y="12.5" textAnchor="middle" dominantBaseline="central"
        fill="currentColor" fontSize="18" fontWeight="800" fontFamily="system-ui, 'Microsoft YaHei', sans-serif">
        {{ toutiao: "头", baijiahao: "百", tieba: "贴", douban: "豆", csdn: "C" }[platform]}
      </text></svg>;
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

const iconBase = (size = 16, className?: string) => ({
  size,
  strokeWidth: 1.85,
  className,
  "aria-hidden": true as const,
});

export const Icons = {
  Grid: ({ size, className }: IconProps) => <LucideLayoutGrid {...iconBase(size, className)} />,
  Sparkles: ({ size, className }: IconProps) => <LucideSparkles {...iconBase(size, className)} />,
  Inbox: ({ size, className }: IconProps) => <LucideInbox {...iconBase(size, className)} />,
  ShieldCheck: ({ size, className }: IconProps) => (
    <LucideShieldCheck {...iconBase(size, className)} />
  ),
  Sliders: ({ size, className }: IconProps) => (
    <LucideSlidersHorizontal {...iconBase(size, className)} />
  ),
  Refresh: ({ size, className }: IconProps) => <LucideRefreshCw {...iconBase(size, className)} />,
  Sun: ({ size, className }: IconProps) => <LucideSun {...iconBase(size, className)} />,
  Moon: ({ size, className }: IconProps) => <LucideMoon {...iconBase(size, className)} />,
  Plug: ({ size, className }: IconProps) => <LucidePlug {...iconBase(size, className)} />,
  Check: ({ size, className }: IconProps) => <LucideCheck {...iconBase(size, className)} />,
  Copy: ({ size, className }: IconProps) => <LucideCopy {...iconBase(size, className)} />,
  ArrowRight: ({ size, className }: IconProps) => (
    <LucideArrowRight {...iconBase(size, className)} />
  ),
  ShieldAlert: ({ size, className }: IconProps) => (
    <LucideShieldAlert {...iconBase(size, className)} />
  ),
  Clock: ({ size, className }: IconProps) => <LucideClock {...iconBase(size, className)} />,
};
