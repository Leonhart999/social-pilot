installPlatform({
  platform: "zhihu",
  tagFormat: "#tag#",
  authSelectors: [
    ".AppHeader-profile button.AppHeader-profileEntry",
    ".AppHeader-profile .Avatar",
    ".AppHeader-profileAvatar",
    ".WriteIndex-avatar"
  ],
  captchaSelectors: [
    "iframe[src*='captcha' i]",
    "[class*='captcha' i]",
    ".Captcha-chineseImg",
    ".SignFlow-captcha"
  ],
  titleSelectors: [
    'textarea[name="title"]',
    'textarea[placeholder*="请输入标题"]',
    'textarea[placeholder*="标题"]',
    ".WriteIndex-titleInput textarea"
  ],
  bodySelectors: [
    'div[data-contents="true"]',
    '.public-DraftEditor-content[contenteditable="true"]',
    '.DraftEditor-root [contenteditable="true"]',
    '.PinEditor-editor [contenteditable="true"]',
    'div[contenteditable="true"]'
  ],
  replySelectors: [
    '.CommentEditorV2 [contenteditable="true"]',
    '.CommentEditor [contenteditable="true"]',
    'div[data-contents="true"]',
    'textarea[placeholder*="评论"]',
    'textarea[placeholder*="回复"]'
  ],
  commentItemSelectors: [
    ".CommentItemV2",
    ".CommentItem",
    '[data-za-detail-view-element_name="CommentItem"]'
  ],
  commentAuthorSelectors: [
    ".UserLink-link",
    'a[href*="/people/"]',
    ".CommentItemV2-meta a",
    ".CommentItem-meta a"
  ],
  commentBodySelectors: [
    ".CommentContent",
    ".CommentItem-content",
    '[data-za-detail-view-element_name="CommentContent"]',
    ".RichText"
  ]
});
