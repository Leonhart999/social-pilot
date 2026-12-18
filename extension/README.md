# SocialPilot local bridge
Load this directory unpacked in Chrome or Edge (Extensions > Developer mode > Load unpacked). Start your trusted SocialPilot server on 127.0.0.1:4318. In a Xiaohongshu, Zhihu or Bilibili tab, open the extension and click **Share this tab**. Only one tab per platform is shared; use **Stop sharing** to revoke access. Selection expires when the browser session ends. Reload an already open tab after installing.

The bridge receives platform, tab ID, origin, visible profile hints and visible comment text on request. Loopback does not authenticate a process: only share on a trusted computer while your own server owns the port. The extension does not inspect cookies, private APIs, hidden comments or passwords. Sign-in hints can be missing after a site redesign. Shadow-root comments may require manual review.

Drafting never navigates, clicks submit, solves challenges, or replaces a nonempty draft. Focus the intended empty text composer in the shared tab before requesting a draft. Check the recipient and review the result yourself before submitting. The popup shows connection status; reconnects back off and a periodic alarm checks the connection.
