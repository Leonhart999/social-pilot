// 通过 Node 启动隔离的 Electron，确保测试不会读取默认的用户配置或登录会话。
if (!process.versions.electron) {
  const fs = require("node:fs");
  const dir = fs.mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "social-pilot-test-"));
  try {
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const res = require("node:child_process").spawnSync(
      require("electron"),
      ["--user-data-dir=" + dir, __filename],
      { env, encoding: "utf8", timeout: 60000 },
    );
    process.stdout.write(res.stdout || "");
    process.stderr.write(res.stderr || "");
    if (res.error) throw res.error;
    process.exitCode = res.status ?? 1;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
  return;
}
const { app, BrowserWindow, session } = require("electron");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const { pathToFileURL } = require("node:url");
const source = (f) => fs.readFileSync(path.join(root, "extension", f), "utf8");
const load = (n) =>
  import(pathToFileURL(path.join(root, "desktop", "electron", "embedded", n + ".mjs")).href);
const fixtures = {
  weibo: [
    '<div class="Nav_avatar"><img alt="Author" src="https://x.sinaimg.cn/1"></div>',
    '<textarea placeholder="有什么新鲜事想分享给大家"></textarea>',
    '<div class="CommentItem_item"><div class="CommentItem_text"><a usercard="1">Reader</a><span>Question</span></div></div>',
  ],
  douyin: [
    '<div id="header-avatar"><img src="/img" alt="Author"></div>',
    '<input placeholder="填写作品标题"><div contenteditable="true" class="zone-container"></div>',
    '<div class="comment-item-1"><b class="username-test">Reader</b><span class="comment-content-text-1">Question</span></div>',
  ],
  kuaishou: [
    '<div class="user-info-dpd"><span class="user-info-name">Author</span></div>',
    '<div contenteditable="true" id="work-description-edit"></div>',
    '<div class="comment-list"><div class="comment-item"><b class="comment-content__username">Reader</b><span class="comment-content__detail">Question</span></div></div>',
  ],
  wechat_channels: [
    '<div class="finder-info-container"><h2 class="finder-nickname">Author</h2></div>',
    '<input placeholder="填写短标题"><div contenteditable="true" class="input-editor"></div>',
    '<div class="comment-view"><div class="comment-item-main"><b class="comment-user-name">Reader</b><div class="comment-row__main"><span class="comment-content">Question</span></div></div></div>',
  ],
  toutiao: [
    '<div class="garr-header"><div class="user-auth-avator"><i class="auth-avator-name">Author</i></div></div>',
    '<textarea placeholder="请输入文章标题"></textarea><div class="syl-editor-wrap"><div contenteditable="true" class="ProseMirror"></div></div>',
    '<div class="all-comment-v2"><div class="comment-item"><b class="comment-item-title">Reader</b><div class="comment-item-content">Question</div></div></div>',
  ],
  baijiahao: [
    '<div class="bjh-header"><b class="user-name">Author</b></div>',
    '<textarea placeholder="请输入标题"></textarea><iframe id="ueditor_0" srcdoc=\'<body class="view" contenteditable="true"><p><br></p></body>\'></iframe>',
    '<div class="comment-list"><div class="comment-item"><b class="comment-user-name">Reader</b><p class="comment-content">Question</p></div></div>',
  ],
  douban: [
    '<div id="db-global-nav"><div class="nav-user-account"><a class="bn-more"><span>Author</span></a></div></div>',
    '<div id="db-isay"><textarea id="isay-cont" name="comment"></textarea></div>',
    '<div class="status-comments"><div class="comment-item"><div class="author"><a>Reader</a></div><div class="comment-content">Question</div></div></div>',
  ],
  tieba: [
    '<div id="j_u_username"><a class="u_username_title">Author</a></div>',
    '<div id="tb_rich_poster"><input id="title1"><div contenteditable="true" id="ueditor_replace" class="edui-body-container"></div></div>',
    '<div class="l_post j_l_post"><b class="p_author_name">Reader</b><div class="d_post_content">Question</div></div>',
  ],
  csdn: [
    '<div class="article-bar__user-box"><div class="btn-userinfo"><img src="/img" class="img-user-avatar" alt="Author"></div></div>',
    '<input class="article-bar__title--input" placeholder="请输入文章标题"><pre class="editor__inner markdown-highlighting" contenteditable="true"></pre>',
    '<div class="comment-list-box"><div class="comment-item-content"><div class="item-title-left"><b class="user-name">Reader</b></div></div><div class="comment-item-box"><span class="emoji-box">Question</span></div></div>',
  ],
  juejin: [
    '<div class="main-header"><div class="nav-item"><div class="avatar-wrapper"><span class="avatar">Author</span></div></div></div>',
    '<div class="editor-header"><input class="title-input"></div><div class="markdown-editor"><div contenteditable="true" class="cm-content"></div></div>',
    '<div class="comment-notification"><div class="message-info"><div class="profile"><b class="name">Reader</b></div><p class="comment">Question</p></div></div>',
  ],
};
app
  .whenReady()
  .then(async () => {
    const { PLATFORM_BROWSER_CONFIG: configs } = await load("platforms");
    const { checkAuthInView } = await load("auth");
    const { fillDraftInView } = await load("drafts");
    const { syncCommentsInView } = await load("comments");
    const media = await load("media");
    assert.deepEqual(
      Object.keys(configs)
        .filter((k) => configs[k].manualHandoff)
        .sort(),
      Object.keys(fixtures).sort(),
    );
    // 所有页面和子资源都由内存中的测试文档提供，不访问真实站点。
    const ses = session.fromPartition("offline-fixtures");
    let html = "";
    for (const scheme of ["http", "https"])
      ses.protocol.handle(
        scheme,
        () => new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
      );
    const win = new BrowserWindow({
      show: false,
      webPreferences: { session: ses, sandbox: true, contextIsolation: true, backgroundThrottling: false },
    });
    const wc = win.webContents;
    const manager = {
      getTargetFrames: media.getTargetFrames,
      injectFilesViaCdp: media.injectFilesViaCdp,
      waitForEditorReady: (...args) => media.waitForEditorReady(manager, ...args),
    };
    const ev = (s) => wc.executeJavaScript(s);
    const isolated = (s) => wc.executeJavaScriptInIsolatedWorld(1001, [{ code: s }]);
    const failures = [];
    const stub = `globalThis.chrome = {runtime:{id:'fixture', onMessage:{addListener(listener){globalThis.onRpc=listener}}}};`;
    const rpc = (method, params = {}) =>
      isolated(
        `new Promise(resolve=>globalThis.onRpc(${JSON.stringify({ kind: "platform", method, params })},{id:'fixture'},resolve))`,
      );
    for (const [id, [auth, editor, comment]] of Object.entries(fixtures)) {
      const cfg = configs[id];
      const url = id === "tieba" ? "https://tieba.baidu.com/f?kw=test" : cfg.publishUrl;
      const draft = {
        title: cfg.titleSelectors.length ? "Heading" : null,
        body: "Draft 1\nDraft 2",
        tags: ["话题", "Test"],
      };
      html =
        '<!doctype html><meta charset="utf-8"><style>[contenteditable]{min-height:40px}img{height:35px;width:35px}</style>' +
        auth +
        '<div role="search"><input type="search" id="unsafe"></div>' +
        editor +
        comment +
        '<button id="submit" onclick="window.submitted=true">发布</button>';
      for (const adapter of ["extension", "desktop"]) {
        await wc.loadURL(url);
        const inspect = () =>
          ev(
            `Array.from(document.querySelectorAll('textarea,input,[contenteditable],iframe')).map(n=>[n.nodeName,n.value??n.contentDocument?.body.innerText??n.innerText])`,
          );
        let login, fill, comments, second;
        try {
          if (adapter === "extension") {
            await isolated(
              stub + ["platforms-cn.js", "content-common.js", "content-cn.js"].map(source).join("\n"),
            );
            login = (await rpc("checkAuth")).data;
            comments = (await rpc("syncComments")).data;
            fill = (await rpc("publishPost", draft)).data;
            second = (await rpc("publishPost", { body: "Another" })).data;
          } else {
            login = await checkAuthInView(id, wc, cfg);
            comments = await syncCommentsInView(id, wc, cfg);
            fill = await fillDraftInView(manager, id, draft, wc, cfg);
            second = await fillDraftInView(manager, id, { body: "Another" }, wc, cfg);
          }
          assert.equal(login.loggedIn, true, "sign-in");
          assert.equal(comments.comments[0]?.body, "Question", "comment");
          assert.equal(comments.comments[0]?.authorName, "Reader", "author");
          assert.equal(fill.bodyFilled, true, "body");
          if (draft.title) assert.equal(fill.titleFilled, true, "title");
          assert.ok(!second.bodyFilled, "no overwrite");
          assert.equal(
            await ev('Boolean(window.submitted || document.querySelector("#unsafe").value)'),
            false,
          );
          const fields = await inspect();
          const normalized = fields.map(([, value]) => (value || "").replace(/\n+/g, "\n").trim());
          const suffix = cfg.tagFormat === "#tag#" ? "#话题# #Test#" : "#话题 #Test";
          assert.ok(normalized.includes(draft.body + "\n" + suffix), "full text and tags retained");
          if (draft.title) assert.ok(normalized.includes(draft.title), "title retained");
          console.log("PASS", id, adapter);
        } catch (err) {
          failures.push([id, adapter]);
          console.log(
            "FAIL",
            id,
            adapter,
            err.message,
            JSON.stringify({ login, fill, comments, fields: await inspect() }),
          );
        }
      }
    }
    {
      const cfg = configs.douyin;
      html =
        '<div id="header-avatar"><img src="/img" width="22" height="22" alt="Author"></div><input type="file" accept="video/*"><iframe srcdoc=\'<input type="file" accept="video/*">\'></iframe>';
      await wc.loadURL(cfg.publishUrl);
      const file = path.join(app.getPath("userData"), "fixture.mp4");
      fs.writeFileSync(file, "offline");
      const res = await media.injectFilesViaCdp(wc, [file], { manual: cfg, preferKind: "video" });
      console.log("offline video selection", res);
      assert.equal(res.injected, 1);
      assert.deepEqual(
        await ev(
          `[document.querySelector('input').files.length,document.querySelector('iframe').contentDocument.querySelector('input').files.length]`,
        ),
        [1, 0],
      );
    }
    console.log("failures", failures);
    win.destroy();
    app.exit(failures.length ? 1 : 0);
  })
  .catch((e) => {
    console.error(e);
    app.exit(2);
  });
