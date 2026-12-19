import { type PlatformId } from "../../api";

export interface PlatformShortcut {
  id: string;
  labelZh: string;
  labelEn: string;
  url: string;
}

export const PLATFORM_SHORTCUTS: Record<PlatformId, PlatformShortcut[]> = {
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
