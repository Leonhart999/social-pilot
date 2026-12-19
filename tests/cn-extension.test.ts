import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = (name: string) => readFileSync(new URL(`../extension/${name}`, import.meta.url), "utf8");
const manifest = JSON.parse(source("manifest.json"));
const script = manifest.content_scripts.find((entry: { js: string[] }) => entry.js.includes("content-cn.js"));
const hosts = {
  weibo: ["weibo.com", "www.weibo.com"],
  douyin: ["creator.douyin.com"],
  kuaishou: ["cp.kuaishou.com"],
  wechat_channels: ["channels.weixin.qq.com"],
  toutiao: ["mp.toutiao.com"],
  baijiahao: ["baijiahao.baidu.com"],
  douban: ["www.douban.com"],
  tieba: ["tieba.baidu.com"],
  csdn: ["editor.csdn.net", "mp.csdn.net"],
  juejin: ["juejin.cn"],
};
const config = createContext({});
runInContext(source("platforms-cn.js"), config);
const rules = config.SocialPilotCN;

// Stub the extension APIs rather than opening a real browser profile or a network socket.
async function worker() {
  const tabs = [1, 2].map((id) => ({ id, url: "https://weibo.com/" }));
  const session = {};
  let popupListener: Function;
  let socket: Socket;
  class Socket {
    static OPEN = 1;
    readyState = 1;
    send = vi.fn();
    onmessage!: (event: { data: string }) => Promise<void>;
    constructor() { socket = this; }
  }
  const sendMessage = vi.fn(async () => ({ ok: true, data: { platform: "weibo" } }));
  const chrome = {
    runtime: { getURL: (name: string) => name, onMessage: { addListener: (fn: Function) => { popupListener = fn; } } },
    tabs: {
      query: async ({ active }: { active?: boolean }) => active ? [tabs[0]] : tabs,
      sendMessage, onRemoved: { addListener() {} }, onUpdated: { addListener() {} },
    },
    storage: {
      session: { get: async () => session, set: async (data: object) => Object.assign(session, data) },
      local: { get: async () => ({ clientId: "fixture" }) },
    },
    alarms: { create() {}, onAlarm: { addListener() {} } },
  };
  const ctx = createContext({
    chrome, URL, WebSocket: Socket,
    importScripts: (name: string) => runInContext(source(name), ctx),
  });
  runInContext(source(manifest.background.service_worker), ctx);
  await vi.waitFor(() => expect(socket?.onmessage).toBeTypeOf("function"));
  const toggle = () => new Promise((resolve) => popupListener({ action: "toggleCurrentTab" }, { url: "popup.html" }, resolve));
  const request = async (platform: string) => {
    const data = JSON.stringify({ type: "rpc_request", requestId: "123", platform, method: "publishPost" });
    await socket.onmessage({ data });
    return JSON.parse(socket.send.mock.lastCall![0]);
  };
  return { detect: ctx.detectPlatform, tabs, toggle, request, sendMessage };
}

class FixtureNode {
  nodes = new Map<string, FixtureNode[]>();
  attrs: Record<string, string> = {};
  parent: FixtureNode | null = null;
  hidden = false;
  isConnected = true;
  tagName = "DIV";
  isContentEditable = false;
  textContent = "";
  value = "";
  maxLength = -1;
  getAttribute(name: string) { return this.attrs[name] ?? null; }
  getClientRects() { return this.hidden ? [] : [{}]; }
  querySelectorAll(selector: string) { return this.nodes.get(selector) || []; }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector: string) {
    return Object.values(rules).some((r: any) => r.commentItemSelectors?.join(",") === selector) ? this.parent : null;
  }
  dispatchEvent = vi.fn();
  focus() {}
}
class Textarea extends FixtureNode {}
class Input extends FixtureNode {}
class MockTransfer {
  value = "";
  setData(_type: string, value: string) { this.value = value; }
}
class MockPaste extends Event {
  clipboardData: MockTransfer;
  constructor(type: string, init: EventInit & { clipboardData: MockTransfer }) {
    super(type, init);
    this.clipboardData = init.clipboardData;
  }
}
class RichEditor extends FixtureNode {
  constructor(doc: { activeElement: FixtureNode }) {
    super();
    this.attrs.contenteditable = "true";
    this.focus = () => { doc.activeElement = this; };
    this.dispatchEvent.mockImplementation((event: MockPaste) => {
      if (event.type === "paste") {
        event.preventDefault();
        this.textContent = event.clipboardData.value;
      }
    });
  }
}

function page(platform: string, url = rules[platform].publishUrl) {
  const cfg = rules[platform];
  const document = Object.assign(new FixtureNode(), { activeElement: new FixtureNode() });
  const profile = new FixtureNode();
  profile.textContent = "Fixture Author";
  document.nodes.set(cfg.authSelectors[0], [profile]);
  let listener: Function | undefined;
  const ctx = createContext({
    chrome: { runtime: { id: "fixture", onMessage: { addListener: (fn: Function) => { listener = fn; } } } },
    URL, document, location: new URL(url), Event, InputEvent: Event, DataTransfer: MockTransfer, ClipboardEvent: MockPaste,
    setTimeout: (fn: () => void) => queueMicrotask(fn),
    HTMLInputElement: Input, HTMLTextAreaElement: Textarea, getComputedStyle: () => ({}),
  });
  for (const file of script.js) runInContext(source(file), ctx);
  const rpc = (method: string, params = {}) => new Promise<any>((resolve, reject) => {
    if (!listener) throw new Error("No matching content script");
    listener({ kind: "platform", platform, method, params }, { id: "fixture" }, (result: any) => {
      if (result.ok) resolve(result.data);
      else reject(new Error(result.error));
    });
  });
  return { document, cfg, ctx, rpc, installed: Boolean(listener) };
}

describe("MV3 Chinese platform bridge (isolated fixtures)", () => {
  it("keeps exact HTTPS grants in sync with both scripts and preserves existing adapters", async () => {
    expect(Object.keys(rules).sort()).toEqual(Object.keys(hosts).sort());
    expect(manifest.permissions.sort()).toEqual(["alarms", "storage"]);
    const matches = Object.values(hosts).flat().map((host) => `https://${host}/*`);
    expect([...script.matches].sort()).toEqual([...matches].sort());
    const legacy = ["xiaohongshu", "zhihu", "bilibili"];
    expect([...manifest.host_permissions].sort()).toEqual([...matches, ...legacy.map((id) => `https://*.${id}.com/*`)].sort());
    const { detect } = await worker();
    for (const [platform, names] of Object.entries(hosts)) {
      expect(rules[platform].matchHosts).toEqual(names);
      for (const host of names) {
        expect(detect(`https://${host}/`)).toBe(platform);
        expect(page(platform, `https://${host}/`).installed).toBe(true);
        for (const url of [`http://${host}/`, `https://other.${host}/`, `https://${host}.invalid/`, `https://${host}:9443/`]) {
          expect(detect(url)).toBeNull();
          expect(page(platform, url).installed).toBe(false);
        }
      }
    }
    for (const id of legacy) expect(detect(`https://www.${id}.com`)).toBe(id);
  });

  it.each(["xiaohongshu", "zhihu", "bilibili"])("keeps the %s classic content script working", async (platform) => {
    const legacy = manifest.content_scripts.find((entry: { js: string[] }) => entry.js.includes(`content-${platform}.js`));
    const doc = new FixtureNode();
    const listener = vi.fn();
    const ctx = createContext({
      document: doc, location: new URL(`https://www.${platform}.com/`),
      chrome: { runtime: { id: "fixture", onMessage: { addListener: listener } } },
      Event, InputEvent: Event, HTMLInputElement: Input, HTMLTextAreaElement: Textarea, getComputedStyle: () => ({}),
    });
    for (const file of legacy.js) runInContext(source(file), ctx);
    const body = new Textarea();
    const cfg = runInContext(source(`content-${platform}.js`), createContext({ installPlatform: (c: object) => c }));
    doc.nodes.set(cfg.authSelectors[0], [new FixtureNode()]);
    doc.nodes.set(cfg.bodySelectors[0], [body]);
    const result = await new Promise((resolve) => listener.mock.calls[0]![0](
      { kind: "platform", method: "publishPost", platform, params: { body: "Post", tags: ["tag"] } }, { id: "fixture" }, resolve,
    ));
    expect(result).toMatchObject({ ok: true, data: { bodyFilled: true, humanHandoffRequired: true } });
    expect(body.value).toBe("Post\n\n#tag#");
  });

  it("dispatches only to the one explicitly shared tab and drops it on cross-platform navigation", async () => {
    const { tabs, toggle, request, sendMessage } = await worker();
    expect((await request("weibo")).ok).toBe(false);
    expect(sendMessage).not.toHaveBeenCalled();
    await toggle();
    tabs.reverse();
    await toggle();
    sendMessage.mockClear();
    expect((await request("weibo")).ok).toBe(true);
    expect(sendMessage).toHaveBeenCalledExactlyOnceWith(2, expect.objectContaining({ method: "publishPost", platform: "weibo" }));
    tabs[0]!.url = "https://juejin.cn/";
    expect((await request("juejin")).ok).toBe(false);
    expect((await request("weibo")).ok).toBe(false);
    expect(sendMessage).toHaveBeenCalledTimes(1);
  });

  it.each(Object.keys(hosts))("%s fills configured empty fields and leaves submission to the user", async (platform) => {
    const { document, cfg, rpc } = page(platform);
    const bodySelector = cfg.bodySelectors.find((sel: string) => !sel.endsWith(".CodeMirror"));
    const rich = bodySelector.includes("contenteditable");
    const body = rich ? new RichEditor(document) : new Textarea();
    const title = new Input();
    document.nodes.set(bodySelector, [body]);
    if (cfg.titleSelectors.length) document.nodes.set(cfg.titleSelectors[0], [title]);
    const titleExpected = !["weibo", "douban", "kuaishou"].includes(platform);
    const draft = { title: titleExpected ? "Heading" : null, body: "Body", tags: ["#one#", "two"], autoSubmit: true };
    expect(await rpc("publishPost", draft)).toMatchObject({
      drafted: true, titleFilled: titleExpected, bodyFilled: true, humanHandoffRequired: true,
    });
    const suffix = ["weibo", "toutiao", "tieba"].includes(platform) ? "#one# #two#" : "#one #two";
    expect(rich ? body.textContent : body.value).toBe(`Body\n\n${suffix}`);
    expect(title.value).toBe(draft.title || "");
    expect(body.dispatchEvent.mock.calls.map(([event]) => event.type)).toEqual(rich ? ["paste"] : ["input", "change"]);
    expect(await rpc("publishPost", { body: "Replacement" })).toMatchObject({ drafted: false, bodyFilled: false });
    expect(rich ? body.textContent : body.value).toBe(`Body\n\n${suffix}`);
  });

  it("supports a configured same-origin UEditor frame but skips frames in reply panels", async () => {
    const { document, cfg, rpc } = page("baijiahao");
    const frameDoc = { activeElement: new FixtureNode(), defaultView: { origin: new URL(cfg.publishUrl).origin } };
    const body = Object.assign(new RichEditor(frameDoc), {
      ownerDocument: frameDoc,
      matches: (selector: string) => selector.startsWith("body."),
    });
    const frame = Object.assign(new FixtureNode(), { contentDocument: { body } });
    document.nodes.set("iframe", [frame]);
    frame.attrs.class = "reply-panel";
    expect((await rpc("publishPost", { body: "Post" })).drafted).toBe(false);
    expect(body.textContent).toBe("");
    frame.attrs.class = "editor";
    expect((await rpc("publishPost", { body: "Post" })).drafted).toBe(true);
    expect(body.textContent).toBe("Post");
  });

  it("does not report a handoff if updating the title causes a controlled body to reset", async () => {
    const { cfg, document, rpc } = page("douyin");
    const body = new Textarea();
    const title = new Input();
    document.nodes.set(cfg.bodySelectors[0], [body]);
    document.nodes.set(cfg.titleSelectors[0], [title]);
    title.dispatchEvent.mockImplementation(() => { body.value = ""; });
    expect(await rpc("publishPost", { title: "Video", body: "Caption" })).toMatchObject({
      drafted: false, bodyFilled: false, titleFilled: true,
    });
  });

  it("pastes through CodeMirror's input handler only when the rendered document is empty", async () => {
    const { cfg, document, rpc } = page("juejin");
    const editor = Object.assign(new FixtureNode(), { matches: (sel: string) => sel === ".CodeMirror" });
    const scroll = Object.assign(new FixtureNode(), { scrollTop: 0, scrollHeight: 400, clientHeight: 300 });
    const line = new FixtureNode();
    const input = new Textarea();
    input.focus = () => { document.activeElement = input; };
    input.dispatchEvent.mockImplementation((event: MockPaste) => {
      line.textContent = event.clipboardData.value;
      event.preventDefault();
    });
    editor.nodes.set(".CodeMirror-scroll", [scroll]);
    editor.nodes.set(".CodeMirror-code .CodeMirror-line", [line]);
    editor.nodes.set('textarea, .CodeMirror-code[contenteditable="true"]', [input]);
    document.nodes.set(cfg.bodySelectors.find((s: string) => s.endsWith(".CodeMirror")), [editor]);
    const draft = { body: "## Draft" };
    expect((await rpc("publishPost", draft)).drafted).toBe(false);
    expect(input.dispatchEvent).not.toHaveBeenCalled();
    scroll.scrollHeight = scroll.clientHeight;
    expect((await rpc("publishPost", draft)).drafted).toBe(true);
    expect(line.textContent).toBe(draft.body);
    expect(input.value).toBe("");
    expect((await rpc("publishPost", draft)).drafted).toBe(false);
    expect(input.dispatchEvent).toHaveBeenCalledOnce();
  });

  it("limits writes to publishing hosts and paths, including the Weibo alias and exact root", async () => {
    for (const [id, url, writable] of [
      ["weibo", "https://www.weibo.com/", true],
      ["weibo", "https://weibo.com/search?q=/", false],
      ["douban", "https://www.douban.com/group/", false],
      ["csdn", rules.csdn.publishUrl.replace("editor.csdn.net", "mp.csdn.net"), false],
    ] as const) {
      const { cfg, document, rpc } = page(id, url);
      const body = new Textarea();
      document.nodes.set(cfg.bodySelectors[0], [body]);
      expect((await rpc("publishPost", { body: "Draft" })).bodyFilled).toBe(writable);
      expect(body.value).toBe(writable ? "Draft" : "");
    }
  });

  it.each(["douyin", "kuaishou", "wechat_channels"])("%s asks for video selection, never falls back to a search or reply field", async (platform) => {
    const { cfg, document, rpc } = page(platform);
    const search = new Input();
    search.attrs.type = "search";
    const title = new Input();
    const reply = new Textarea();
    reply.attrs.placeholder = "回复";
    document.activeElement = search;
    if (cfg.titleSelectors.length) document.nodes.set(cfg.titleSelectors[0], [title]);
    document.nodes.set(cfg.bodySelectors[0], [reply, search]);
    const result = await rpc("publishPost", { title: "Video", body: "Caption" });
    expect(result).toMatchObject({ drafted: false, bodyFilled: false, titleFilled: false });
    expect(result.reason).toMatch(/video/i);
    expect([title.value, search.value, reply.value]).toEqual(["", "", ""]);
  });

  it("rejects visible verification challenges, login pages and truncated input", async () => {
    const { cfg, document, rpc } = page("weibo");
    const body = new Textarea();
    document.nodes.set(cfg.bodySelectors[0], [body]);
    const challenge = new FixtureNode();
    document.nodes.set("[class*='captcha' i]", [challenge]);
    expect(await rpc("checkAuth")).toMatchObject({ loggedIn: false });
    expect(await rpc("publishPost", { body: "Draft" })).toMatchObject({ drafted: false, reason: expect.stringMatching(/verification/i) });
    expect(body.value).toBe("");
    challenge.hidden = true;
    expect(await rpc("checkAuth")).toMatchObject({ loggedIn: true });
    body.dispatchEvent.mockImplementation(() => queueMicrotask(() => { body.value = "Dr"; }));
    expect(await rpc("publishPost", { body: "Draft" })).toMatchObject({ drafted: false, bodyFilled: false });
    const login = page("weibo", `https://weibo.com/${cfg.loginUrlHints[0]}`);
    expect(await login.rpc("checkAuth")).toMatchObject({ loggedIn: false });
  });

  it("syncs only scoped comments and fills the reply box for that item, not the focused input", async () => {
    const { cfg, document, rpc } = page("tieba", "https://tieba.baidu.com/p/10?token=private");
    const row = new FixtureNode();
    const author = new FixtureNode();
    author.parent = row;
    author.textContent = "Reader";
    const message = new FixtureNode();
    message.parent = row;
    message.textContent = "Question";
    const reply = new Textarea();
    reply.parent = row;
    const unrelated = new Textarea();
    document.activeElement = unrelated;
    document.nodes.set(cfg.commentBodySelectors[0], [message]);
    expect((await rpc("syncComments")).comments).toEqual([]);
    document.nodes.set(cfg.commentItemSelectors[0], [row]);
    row.nodes.set(cfg.commentAuthorSelectors[0], [author]);
    row.nodes.set(cfg.commentBodySelectors[0], [message]);
    document.nodes.set(cfg.replySelectors[0], [reply]);
    const [comment] = (await rpc("syncComments")).comments;
    expect(comment).toMatchObject({ externalPostId: "https://tieba.baidu.com/p/10", authorName: "Reader", body: "Question" });
    const params = { ...comment, replyText: "Answer" };
    expect((await rpc("replyComment", { ...params, externalCommentId: "other" })).drafted).toBe(false);
    expect((await rpc("replyComment", params)).drafted).toBe(true);
    expect(reply.value).toBe("Answer");
    expect(unrelated.value).toBe("");
    expect((await rpc("replyComment", params)).drafted).toBe(false);
  });

  it("refuses reply drafts on duplicate comment fingerprints or detached focused dialogs", async () => {
    const { cfg, document, rpc } = page("tieba", "https://tieba.baidu.com/p/11");
    const makeRow = () => {
      const row = new FixtureNode();
      const author = new FixtureNode();
      author.parent = row;
      author.textContent = "SameUser";
      const msg = new FixtureNode();
      msg.parent = row;
      msg.textContent = "SameText";
      row.nodes.set(cfg.commentAuthorSelectors[0], [author]);
      row.nodes.set(cfg.commentBodySelectors[0], [msg]);
      const reply = new Textarea();
      reply.parent = row;
      return { row, reply };
    };
    const first = makeRow();
    const second = makeRow();
    document.nodes.set(cfg.commentItemSelectors[0], [first.row, second.row]);
    document.nodes.set(cfg.replySelectors[0], [first.reply, second.reply]);
    const [comment] = (await rpc("syncComments")).comments;
    expect(await rpc("replyComment", { ...comment, replyText: "Hi" })).toMatchObject({ drafted: false, bodyFilled: false });
    expect([first.reply.value, second.reply.value]).toEqual(["", ""]);

    // Single matched comment without an inline reply box must not fall back to a detached focused dialog.
    const detached = new Textarea();
    detached.parent = null;
    document.activeElement = detached;
    document.nodes.set(cfg.commentItemSelectors[0], [first.row]);
    document.nodes.set(cfg.replySelectors[0], [detached]);
    expect(await rpc("replyComment", { ...comment, replyText: "Hi" })).toMatchObject({ drafted: false, bodyFilled: false });
    expect(detached.value).toBe("");
  });

  it("aborts post and reply fills if URL, auth, or element state changes during focus or async wait", async () => {
    const postPage = page("weibo");
    const body = new Textarea();
    postPage.document.nodes.set(postPage.cfg.bodySelectors[0], [body]);
    body.focus = () => { postPage.ctx.location.href = "https://weibo.com/other"; };
    expect(await postPage.rpc("publishPost", { body: "Draft" })).toMatchObject({ drafted: false, bodyFilled: false });
    expect(body.value).toBe("");

    const asyncPost = page("douyin");
    const asyncBody = new Textarea();
    asyncPost.document.nodes.set(asyncPost.cfg.bodySelectors[0], [asyncBody]);
    asyncBody.dispatchEvent.mockImplementation(() => {
      asyncPost.document.nodes.get(asyncPost.cfg.authSelectors[0])![0]!.hidden = true;
    });
    expect(await asyncPost.rpc("publishPost", { body: "Caption" })).toMatchObject({ drafted: false, bodyFilled: false });

    const replyPage = page("tieba", "https://tieba.baidu.com/p/12");
    const row = new FixtureNode();
    const author = new FixtureNode();
    author.parent = row;
    author.textContent = "User";
    const msg = new FixtureNode();
    msg.parent = row;
    msg.textContent = "Text";
    const reply = new Textarea();
    reply.parent = row;
    replyPage.document.nodes.set(replyPage.cfg.commentItemSelectors[0], [row]);
    row.nodes.set(replyPage.cfg.commentAuthorSelectors[0], [author]);
    row.nodes.set(replyPage.cfg.commentBodySelectors[0], [msg]);
    replyPage.document.nodes.set(replyPage.cfg.replySelectors[0], [reply]);
    const [comment] = (await replyPage.rpc("syncComments")).comments;
    reply.dispatchEvent.mockImplementation(() => { reply.isConnected = false; });
    expect(await replyPage.rpc("replyComment", { ...comment, replyText: "Reply" })).toMatchObject({ drafted: false, bodyFilled: false });
  });

  it("enforces normalized expectedHandle matching for manual handoff methods", async () => {
    const { cfg, document, rpc } = page("weibo");
    const body = new Textarea();
    document.nodes.set(cfg.bodySelectors[0], [body]);
    expect(await rpc("checkAuth", { expectedHandle: "@other" })).toMatchObject({ loggedIn: true, handle: "Fixture Author" });
    expect(await rpc("publishPost", { body: "Hello", expectedHandle: " @other " })).toMatchObject({
      drafted: false, bodyFilled: false, humanHandoffRequired: true,
      reason: "The shared tab is signed in to a different account.",
    });
    expect(body.value).toBe("");
    expect(await rpc("syncComments", { expectedHandle: "other" })).toEqual({
      humanHandoffRequired: true,
      reason: "The shared tab is signed in to a different account.",
    });
    expect(await rpc("publishPost", { body: "Hello", expectedHandle: "  @FIXTURE AUTHOR  " })).toMatchObject({
      drafted: true, bodyFilled: true,
    });
  });

  it("scopes nested comment reads to the owning item and prioritizes full body containers", async () => {
    expect(rules.weibo.commentBodySelectors[0]).toBe('[class*="CommentItem_text"] > span');
    expect(rules.weibo.commentBodySelectors).toContain('[class*="CommentItem_text"]');
    expect(rules.kuaishou.commentBodySelectors[0]).toBe(".comment-content__detail");
    expect(rules.csdn.commentBodySelectors[0]).toBe(".comment-item-box");

    const { cfg, document, rpc } = page("kuaishou", "https://cp.kuaishou.com/article/comment");
    const parentItem = new FixtureNode();
    const childItem = new FixtureNode();
    const childAuthor = new FixtureNode();
    childAuthor.parent = childItem;
    childAuthor.textContent = "ChildUser";
    const childBody = new FixtureNode();
    childBody.parent = childItem;
    childBody.textContent = "Child reply text";
    // Parent lacks its own body; querySelectorAll inside parent sees child's body/author.
    parentItem.nodes.set(cfg.commentBodySelectors[0], [childBody]);
    parentItem.nodes.set(cfg.commentAuthorSelectors[0], [childAuthor]);
    childItem.nodes.set(cfg.commentBodySelectors[0], [childBody]);
    childItem.nodes.set(cfg.commentAuthorSelectors[0], [childAuthor]);
    document.nodes.set(cfg.commentItemSelectors[0], [parentItem, childItem]);

    const synced = await rpc("syncComments");
    expect(synced.comments).toHaveLength(1);
    expect(synced.comments[0]).toMatchObject({ authorName: "ChildUser", body: "Child reply text" });
  });

  it("preserves Markdown newline checks for CSDN pre.editor__inner and warns on virtualized CodeMirror", async () => {
    const csdn = page("csdn");
    const pre = Object.assign(new RichEditor(csdn.document), {
      tagName: "PRE",
      isContentEditable: true,
      matches: (sel: string) => sel === "pre.editor__inner",
    });
    pre.attrs.class = "editor__inner markdown-highlighting";
    pre.dispatchEvent.mockImplementation((event: MockPaste) => {
      if (event.type === "paste") {
        event.preventDefault();
        // Simulate blank line loss.
        pre.textContent = event.clipboardData.value.replace(/\n\n+/g, "\n");
      }
    });
    csdn.document.nodes.set(csdn.cfg.bodySelectors[0], [pre]);
    expect(await csdn.rpc("publishPost", { body: "Para 1\n\nPara 2" })).toMatchObject({ drafted: false, bodyFilled: false });

    const juejin = page("juejin");
    const editor = Object.assign(new FixtureNode(), { matches: (sel: string) => sel === ".CodeMirror" });
    const scroll = Object.assign(new FixtureNode(), { scrollTop: 0, scrollHeight: 300, clientHeight: 300 });
    const line = new FixtureNode();
    const input = new Textarea();
    input.focus = () => { juejin.document.activeElement = input; };
    input.dispatchEvent.mockImplementation((event: MockPaste) => {
      // Simulate virtualized viewport rendering only the first line.
      line.textContent = event.clipboardData.value.split("\n")[0]!;
      event.preventDefault();
    });
    editor.nodes.set(".CodeMirror-scroll", [scroll]);
    editor.nodes.set(".CodeMirror-code .CodeMirror-line", [line]);
    editor.nodes.set('textarea, .CodeMirror-code[contenteditable="true"]', [input]);
    juejin.document.nodes.set(juejin.cfg.bodySelectors.find((s: string) => s.endsWith(".CodeMirror")), [editor]);
    const res = await juejin.rpc("publishPost", { body: "Line 1\n\nLine 2\n\nLine 3" });
    expect(res).toMatchObject({ drafted: false, bodyFilled: false });
    expect(res.reason).toMatch(/partially or fully written/i);
  });

  it("filters generic avatar alt text in checkAuth and falls back to element metadata or null", async () => {
    const { cfg, document, rpc } = page("csdn");
    const img = new FixtureNode();
    img.tagName = "IMG";
    img.attrs.alt = "用户头像";
    document.nodes.set(cfg.authSelectors[0], [img]);
    expect(await rpc("checkAuth")).toEqual({ platform: "csdn", loggedIn: true, handle: null });

    img.attrs.alt = "Avatar";
    img.attrs["data-user-id"] = "u_42";
    expect(await rpc("checkAuth")).toEqual({ platform: "csdn", loggedIn: true, handle: "u_42" });
  });

  it("omits externalUrl from login and captcha failure handoffs on legacy platforms", async () => {
    const legacy = manifest.content_scripts.find((entry: { js: string[] }) => entry.js.includes("content-xiaohongshu.js"));
    const doc = new FixtureNode();
    const listener = vi.fn();
    const ctx = createContext({
      document: doc, location: new URL("https://www.xiaohongshu.com/login?token=secret#frag"),
      chrome: { runtime: { id: "fixture", onMessage: { addListener: listener } } },
      Event, InputEvent: Event, HTMLInputElement: Input, HTMLTextAreaElement: Textarea, getComputedStyle: () => ({}),
    });
    for (const file of legacy.js) runInContext(source(file), ctx);
    const handler = listener.mock.calls[0]?.[0];
    const result: any = await new Promise((resolve) => handler(
      { kind: "platform", method: "publishPost", platform: "xiaohongshu", params: { body: "Post" } }, { id: "fixture" }, resolve,
    ));
    expect(result).toMatchObject({ ok: true, data: { drafted: false, bodyFilled: false, humanHandoffRequired: true } });
    expect("externalUrl" in result.data).toBe(false);
    expect(result.data.externalUrl).toBeUndefined();
  });
});
