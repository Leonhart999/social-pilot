import { type PlatformId } from "../../api";
import "../../../../extension/platforms-cn.js";

type BrowserEntry = {
  homeUrl: string;
  publishUrl: string;
  commentsUrl: string;
  publishPaths: string[];
  videoFirst: boolean;
};
const sites = (globalThis as typeof globalThis & {
  SocialPilotCN: Partial<Record<PlatformId, BrowserEntry>>;
}).SocialPilotCN;

export const isVideoFirst = (platform: PlatformId) => sites[platform]?.videoFirst === true;

function matchesPathPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  const normalized = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;
  return pathname === normalized || pathname.startsWith(`${normalized}/`);
}

export function matchesShortcut(
  platform: PlatformId,
  shortcut: PlatformShortcut,
  currentUrl: string,
): boolean {
  try {
    const current = new URL(currentUrl);
    const target = new URL(shortcut.url);
    const sameHost =
      current.protocol === target.protocol &&
      current.port === target.port &&
      (current.hostname === target.hostname ||
        (platform === "weibo" &&
          (current.hostname === "weibo.com" || current.hostname === "www.weibo.com") &&
          (target.hostname === "weibo.com" || target.hostname === "www.weibo.com")));
    if (!sameHost) return false;
    const site = sites[platform];
    if (site && shortcut.id === "publish") {
      return site.publishPaths.some((prefix) => matchesPathPrefix(current.pathname, prefix));
    }
    return matchesPathPrefix(current.pathname, target.pathname);
  } catch {
    return currentUrl.startsWith(shortcut.url);
  }
}

function shortcuts(platform: PlatformId, labelZh: string, labelEn: string): PlatformShortcut[] {
  const site = sites[platform]!;
  const links = [{ id: "publish", labelZh, labelEn, url: site.publishUrl }];
  if (site.homeUrl !== site.publishUrl) {
    links.unshift({ id: "site_home", labelZh: "首页", labelEn: "Home", url: site.homeUrl });
  }
  if (site.commentsUrl && !links.some((s) => s.url === site.commentsUrl)) {
    links.push({ id: "comments", labelZh: "互动", labelEn: "Activity", url: site.commentsUrl });
  }
  return links;
}

export interface PlatformShortcut {
  id: string;
  labelZh: string;
  labelEn: string;
  url: string;
}

export const PLATFORM_SHORTCUTS: Record<PlatformId, PlatformShortcut[]> = {
  weibo: shortcuts("weibo", "发微博", "Compose"),
  douyin: shortcuts("douyin", "发视频", "Upload"),
  kuaishou: shortcuts("kuaishou", "发视频", "Upload"),
  wechat_channels: shortcuts("wechat_channels", "发表视频", "Upload"),
  toutiao: shortcuts("toutiao", "发文章", "Write"),
  baijiahao: shortcuts("baijiahao", "发图文", "Write"),
  douban: shortcuts("douban", "发广播", "Broadcast"),
  tieba: shortcuts("tieba", "选择贴吧", "Choose forum"),
  csdn: shortcuts("csdn", "写博客", "Write"),
  juejin: shortcuts("juejin", "写文章", "Write"),
  xiaohongshu: [
    {
      id: "site_home",
      labelZh: "平台首页",
      labelEn: "Home",
      url: "https://www.xiaohongshu.com/explore",
    },
    {
      id: "publish",
      labelZh: "发笔记",
      labelEn: "Publish",
      url: "https://creator.xiaohongshu.com/publish/publish",
    },
    {
      id: "creator_home",
      labelZh: "创作首页",
      labelEn: "Creator",
      url: "https://creator.xiaohongshu.com/new/home",
    },
    {
      id: "comments",
      labelZh: "评论管理",
      labelEn: "Comments",
      url: "https://creator.xiaohongshu.com/creator/comment",
    },
  ],
  bilibili: [
    {
      id: "site_home",
      labelZh: "平台首页",
      labelEn: "Home",
      url: "https://www.bilibili.com/",
    },
    {
      id: "video",
      labelZh: "投稿视频",
      labelEn: "Upload",
      url: "https://member.bilibili.com/platform/upload/video/frame",
    },
    {
      id: "dynamic",
      labelZh: "发动态",
      labelEn: "Dynamic",
      url: "https://t.bilibili.com/",
    },
    {
      id: "comments",
      labelZh: "评论管理",
      labelEn: "Comments",
      url: "https://member.bilibili.com/platform/comment/article",
    },
    {
      id: "creator_home",
      labelZh: "创作首页",
      labelEn: "Creator",
      url: "https://member.bilibili.com/platform/home",
    },
  ],
  zhihu: [
    {
      id: "site_home",
      labelZh: "平台首页",
      labelEn: "Home",
      url: "https://www.zhihu.com/",
    },
    {
      id: "creator",
      labelZh: "创作中心",
      labelEn: "Creator",
      url: "https://www.zhihu.com/creator",
    },
    {
      id: "write",
      labelZh: "写文章",
      labelEn: "Write",
      url: "https://zhuanlan.zhihu.com/write",
    },
  ],
  wechat_mp: [
    {
      id: "site_home",
      labelZh: "平台首页",
      labelEn: "Home",
      url: "https://mp.weixin.qq.com/",
    },
  ],
  x: [
    {
      id: "site_home",
      labelZh: "平台首页",
      labelEn: "Home",
      url: "https://x.com/home",
    },
    {
      id: "compose",
      labelZh: "发帖",
      labelEn: "Compose",
      url: "https://x.com/compose/post",
    },
  ],
  bluesky: [
    {
      id: "site_home",
      labelZh: "平台首页",
      labelEn: "Home",
      url: "https://bsky.app/",
    },
    {
      id: "notifs",
      labelZh: "通知",
      labelEn: "Notifications",
      url: "https://bsky.app/notifications",
    },
  ],
};
