installPlatform({
  platform: "bilibili",
  tagFormat: "#tag#",
  authSelectors: [
    ".header-avatar-wrap img.bili-avatar-img",
    ".header-entry-mini .bili-avatar-img",
    ".header-avatar-wrap",
    ".bili-header .v-popover-wrap .bili-avatar"
  ],
  captchaSelectors: [
    "iframe[src*='captcha' i]",
    "[class*='captcha' i]",
    ".geetest_panel",
    ".bili-mini-mask"
  ],
  titleSelectors: [
    "input.bili-dyn-publishing__title__input",
    'input[placeholder*="好的标题"]',
    'textarea[placeholder*="请输入标题"]',
    'input[placeholder*="标题"]'
  ],
  bodySelectors: [
    'div[placeholder="有什么想和大家分享的？"][contenteditable="true"]',
    '.bili-rich-textarea__inner[contenteditable="true"]',
    '.ql-editor[contenteditable="true"]',
    'div[contenteditable="true"]'
  ],
  replySelectors: [
    "textarea.reply-box-textarea",
    'textarea[placeholder*="发一条友善的评论"]',
    'textarea[placeholder*="回复"]',
    '.reply-box [contenteditable="true"]'
  ],
  commentItemSelectors: [
    ".reply-item",
    ".sub-reply-item",
    ".list-item.reply-wrap"
  ],
  commentAuthorSelectors: [
    ".user-name",
    ".sub-user-name",
    "a[data-usercard-mid]",
    ".user .name"
  ],
  commentBodySelectors: [
    ".reply-content",
    ".sub-reply-content",
    ".reply-content-container .reply-content",
    "p.text"
  ]
});
