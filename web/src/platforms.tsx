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
      return (
        <svg {...common} viewBox="0 0 48 48">
          <path
            fill="currentColor"
            d="M36.883 44h-25.77C7.192 44 4 40.808 4 36.883v-25.77C4 7.192 7.192 4 11.113 4h25.77c3.92 0 7.113 3.192 7.113 7.113v25.77C44 40.808 40.808 44 36.883 44M11.113 4.303a6.82 6.82 0 0 0-6.81 6.81v25.77a6.82 6.82 0 0 0 6.814 6.814h25.77a6.82 6.82 0 0 0 6.815-6.814v-25.77a6.82 6.82 0 0 0-6.815-6.815H11.113z"
          />
          <path
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
            d="m4 36.887l40-2.092V11.113L4 13.205zm20.963-18.333s.933.677 1.035.745c.667.459 1.548 1.065 2.917 1.694c-1.26.386-2.709.768-4.382 1.136v2.314c3.191-.686 5.692-1.463 7.667-2.251c1.95.564 4.472 1.079 7.781 1.446v-2.314a52 52 0 0 1-4.474-.702a17.5 17.5 0 0 0 3.614-2.682v-.354h.004v-2.169h-.004l-.525.028l-8.974.47l-2.324-.963zm3.547-.412l7.475-.392c-.82.6-1.978 1.305-3.715 2.04c-1.73-.553-2.902-1.137-3.76-1.648m-11.798-2.094l2.459-.128c-.062 4.621-.148 7.388-.82 9.557l5.095-.267v2.17l-6.107.318c-.976 1.569-2.493 3.046-4.867 5.14l-3.874.205q.215-.183.416-.358l.074-.064c2.388-2.07 4.03-3.494 5.142-4.76l-6.228.324V26.02l7.718-.405c.86-1.97.928-4.717.992-9.567m-1.81 1.419v2.42L9.43 19.39v-2.417zM9.43 21.064v2.42l5.472.499v-2.42zm21.552 5.922l-6.449.338v-2.17l6.45-.337v-1.235l2.518-.128v1.23l6.48-.339v2.17l-6.48.34v4.888l-2.519.132zM21.06 28.59l-2.97.153l2.386 3.682l2.97-.153zm13.587-.712l2.966-.154l2.386 3.682l-2.966.154zm-4.75.247l-2.97.158l-2.386 3.929l2.97-.154z"
          />
        </svg>
      );
    case "baijiahao":
      return (
        <svg {...common} viewBox="39 42 116 116">
          <path
            fill="currentColor"
            d="M138.752 62.4549V60.5285L126.678 53.8789L120.902 57.9045H45.9983L47.9236 62.4549H82.0443L78.024 82.2193L64.7237 81.3435L55.273 79.7691V146.119H72.9488V139.983H111.8V146.119H129.311V113.986C128.417 114.338 127.505 114.675 126.571 114.995C121.472 116.74 116.488 117.739 111.985 118.049V135.781H72.9488V86.0796H111.976V90.7313C113.783 89.9161 115.628 89.1871 117.504 88.5468C121.334 87.2188 125.29 86.2845 129.311 85.7585V82.0539L112.326 79.5953V81.8694H88.8753L100.564 62.4443L138.752 62.4549Z"
          />
          <path
            fill="currentColor"
            d="M75.4 134.559L88.5265 120.734C88.5265 120.734 103.927 123.709 114.953 115.483C114.953 115.483 108.828 111.633 108.129 111.809C108.129 111.809 124.231 116.36 136.655 103.584C136.655 103.584 134.205 102.361 127.468 101.835C127.468 101.835 143.306 103.058 148.381 88.2709C148.381 88.2709 124.491 84.8149 100.996 101.745C77.5003 118.675 75.4 134.559 75.4 134.559Z"
          />
        </svg>
      );
    case "douban":
      return (
        <svg {...common} viewBox="-1 -1 26 26">
          <path
            fill="currentColor"
            d="M.51 3.06h22.98V.755H.51zm20.976 2.537v9.608h-2.137l-1.669 5.76H24v2.28H0v-2.28h6.32l-1.67-5.76H2.515V5.597h18.972Zm-5.066 9.608H7.58l1.67 5.76h5.501zM18.367 7.9H5.634v5.025h12.733z"
          />
        </svg>
      );
    case "tieba":
      return (
        <svg {...common} viewBox="51.2 51.2 921.6 921.6">
          <path
            fill="currentColor"
            d="M750.351 541.056H600.827v214.467h115.522c35.456 0 34.002-41.124 34.002-41.124z"
          />
          <path
            fill="currentColor"
            d="M849.92 51.2H174.08c-67.866 0-122.88 55.014-122.88 122.88v675.84c0 67.866 55.014 122.88 122.88 122.88h675.84c67.866 0 122.88-55.014 122.88-122.88V174.08c0-67.866-55.014-122.88-122.88-122.88zm-358.707 768c-97.598 0-141.599-73.252-141.599-73.252-51.85 80.44-141.594 73.073-141.594 73.073v-63.504c108.729 0 108.78-107.228 108.78-107.228V317.466h65.623v330.823c0 102.907 108.785 107.228 108.785 107.228V819.2zm0-608.584V658.35H425.59V273.388H314.435c-41.529 0-40.781 33.136-40.781 33.136V658.34h-65.628V306.53c0-98.085 106.403-96.64 106.403-96.64h176.784zm324.761 503.778c0 103.915-99.625 104.632-99.625 104.632H535.204V477.558h60.518V204.8h65.623v67.855h154.532v67.738H661.345v137.16h154.63z"
          />
        </svg>
      );
    case "csdn":
      return (
        <svg {...common} viewBox="0 0 24 24">
          <path
            fill="currentColor"
            fillRule="evenodd"
            clipRule="evenodd"
            d="M5 2h14a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3ZM16.24 15.52c-1.07 1.22 -2.93 1.35 -3.68 1.35c-1.39 0 -2.46 -.35 -3.17 -1.05c-.67 -.66 -1.03 -1.63 -1.05 -2.89c-.05 -2.92 1.60 -5.94 4.46 -5.94c1.37 0 2.42 .98 2.82 1.38a.73 .73 0 0 0 .61 .21a.82 .82 0 0 0 .52 -.34c.15 -.19 .29 -.51 .30 -.86s-.12 -.74 -.52 -1.05a5.68 5.68 0 0 0 -3.59 -1.27c-1.76 0 -3.50 .81 -4.77 2.22c-1.34 1.49 -2.05 3.50 -2.01 5.69c.03 1.75 .61 3.22 1.66 4.26c1.14 1.11 2.79 1.70 4.81 1.70c2.36 0 3.82 -.70 4.63 -1.28a1.25 1.25 0 0 0 .52 -.98a1.50 1.50 0 0 0 -.45 -1.07c-.49 -.53 -.96 -.22 -1.08 -.08Z"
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
