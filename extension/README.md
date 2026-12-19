# SocialPilot Local Bridge (Chrome / Edge MV3)

Load this directory unpacked in `chrome://extensions` or `edge://extensions` (enable **Developer mode**, then **Load unpacked**). No build step is needed. After an update, reload the extension, review any new site permissions and refresh already-open platform tabs.

## Setup and sharing

1. Start your local SocialPilot server or desktop app. If it uses a custom port, set **Server WebSocket URL** in the popup to `ws://127.0.0.1:<port>/bridge` and click **Save**. The default port is `4318`.
2. Open the platform, sign in yourself, and navigate to the page you want to use. Open the extension popup and click **Share this tab**. One tab per platform can be shared; sharing another tab for that platform replaces the previous one. Selections clear when the browser session ends.
3. Use **Open SocialPilot Console** to request a draft or comment sync. Use **Focus**, **Stop sharing** or **Unshare** in the popup to manage shared tabs.

## Supported pages

Xiaohongshu, Zhihu and Bilibili retain their existing platform adapters. The following adapters share the same site rules as the desktop browser (`platforms-cn.js`). Only the HTTPS hosts below are enabled for these adapters.

| Platform | Hosts | Before filling a draft |
| --- | --- | --- |
| Weibo | `weibo.com`, `www.weibo.com` | Open the home feed composer. |
| Douyin | `creator.douyin.com` | Select a video and wait for the caption form. |
| Kuaishou | `cp.kuaishou.com` | Select a video and wait for the caption form. |
| WeChat Channels | `channels.weixin.qq.com` | Select a video in Channels Assistant and open the post form. |
| Toutiao | `mp.toutiao.com` | Open a new article, not a short feed post. |
| Baijiahao | `baijiahao.baidu.com` | Open a new article. |
| Douban Broadcast | `www.douban.com` | Open the broadcast composer on the home page. |
| Baidu Tieba | `tieba.baidu.com` | Enter the destination forum and open the new topic editor. |
| CSDN | `editor.csdn.net`, `mp.csdn.net` | Use the Markdown editor on `editor.csdn.net` for drafts. |
| Juejin | `juejin.cn` | Open the Markdown article editor. |

## What the bridge does

- **Drafts:** Open an empty editor yourself. The ten adapters above only fill recognized fields on configured publishing pages and never use an arbitrary focused input as the post body. Topics are appended after a blank line, separated by spaces: `#topic#` for Weibo, Toutiao and Baidu Tieba, `#topic` for the other seven. Review the text, add media, check categories, covers and any site-specific topic controls yourself. The extension does not upload files or click Publish.
- **Comment sync:** Open the comment list and expand the comments you need. The bridge reads up to 100 visible comments from the page, without scrolling, opening replies or accessing private APIs. On the ten new platforms it requires a matching comment item and body. Missing stable IDs are estimated from the page, author and text, so identical comments can merge.
- **Replies:** Open the original comment and focus its empty reply box before requesting a reply draft. Verify the recipient and send manually.
- **Troubleshooting:** Complete login or verification yourself. If no editor is detected, check the page, wait for media processing, focus the intended empty field and retry. If an editor rejects the text or only part of a draft appears, check the page before copying the draft manually. Site layouts and editor implementations vary; a filled draft is not confirmation of saving or publishing.

## Privacy

The extension uses `storage` and `alarms`, plus the listed site permissions. The browser injects isolated scripts on matching pages, but only tabs you share receive platform requests. Sign-in detection uses visible page elements and login URL hints, not cookies or passwords. The extension contacts the local bridge over loopback only (heartbeat every 25 seconds). Only share tabs on a trusted machine while your own SocialPilot server owns the port.
