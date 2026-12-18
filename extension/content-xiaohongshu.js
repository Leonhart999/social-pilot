installPlatform({
  platform: "xiaohongshu",
  tagFormat: "#tag#",
  authSelectors: [
    'a.user[href*="/user/profile/"]',
    '.user.side-bar-component a[href*="/user/profile/"]',
    ".creator-header .user-info",
    ".account-wrapper .name",
    ".user-side-bar .user-name"
  ],
  captchaSelectors: [
    "iframe[src*='captcha' i]",
    "[class*='captcha' i]",
    ".red-captcha-modal",
    "#red-captcha"
  ],
  titleSelectors: [
    'input.d-text[placeholder*="标题"]',
    'input[placeholder*="填写标题"]',
    'input[placeholder*="标题"]',
    ".titleInput input",
    'input[type="text"].c-input_inner'
  ],
  bodySelectors: [
    '#quillEditor .ql-editor[contenteditable="true"]',
    '.tiptap.ProseMirror[contenteditable="true"]',
    'div.ql-editor[contenteditable="true"]',
    'div[contenteditable="true"][data-placeholder*="正文"]',
    'div[contenteditable="true"]'
  ],
  replySelectors: [
    'p#content-textarea[contenteditable="true"]',
    '.comment-input [contenteditable="true"]',
    '.input-box [contenteditable="true"]',
    'textarea[placeholder*="评论"]',
    'textarea[placeholder*="回复"]'
  ],
  commentItemSelectors: [
    ".comment-item",
    ".parent-comment",
    ".list-container .comment-inner-container"
  ],
  commentAuthorSelectors: [
    ".author-wrapper a.name",
    ".author a.name",
    ".user-info .name",
    'a[href*="/user/profile/"]'
  ],
  commentBodySelectors: [
    ".content .note-text",
    ".comment-item .content",
    ".content"
  ]
});
