import fs from "node:fs";
import { runInNewContext } from "node:vm";
import { clipboard } from "electron";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmbeddedBrowserManager } from "../desktop/electron/embedded/manager.mjs";
import { PLATFORM_BROWSER_CONFIG as platforms } from "../desktop/electron/embedded/platforms.mjs";
import { trustedPage } from "../desktop/electron/embedded/handoff.mjs";

vi.mock("electron", () => ({ clipboard: { writeText: vi.fn() } }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
});

// Exercise the actual serialized Electron scripts against a small in-memory page.
// Selectors map to fixture elements; no browser session, filesystem media or network.
function fixture(platform = "douyin") {
  const cfg = platforms[platform];
  const location = new URL(cfg.publishUrl);
  const nodes = new Map<string, ElementStub[]>();
  class ElementStub {
    constructor(public tagName = "TEXTAREA", public textContent = "") {}
    ownerDocument = document;
    isConnected = true;
    isContentEditable = false;
    type = "text";
    attrs: Record<string, string> = {};
    hidden = false;
    get value() { return this.textContent; }
    set value(text) { this.textContent = text; }
    getAttribute(name: string) { return this.attrs[name]; }
    getClientRects() { return this.hidden ? [] : [{}]; }
    closest() { return null; }
    querySelector(_sel: string): ElementStub | null { return null; }
    querySelectorAll() { return []; }
    focus() { document.activeElement = this; }
    contains(node: ElementStub) { return node === this; }
    dispatchEvent = vi.fn();
  }
  const window = {
    HTMLInputElement: ElementStub, HTMLTextAreaElement: ElementStub, Event, InputEvent: Event,
    getComputedStyle: () => ({}), getSelection: () => ({ addRange() {}, removeAllRanges() {}, anchorNode: document.activeElement }),
    get top() { return this; },
  };
  const document = {
    defaultView: window,
    activeElement: null as ElementStub | null,
    querySelectorAll: (sel: string) => nodes.get(sel.includes("captcha") ? "verification" : sel) ?? [],
    querySelector: () => null,
    createRange: () => ({ selectNodeContents() {}, collapse() {} }),
    execCommand: (_cmd: string, _ui: boolean, text: string) => { document.activeElement!.textContent = text; },
  };
  const execute = (script: string) => runInNewContext(script, { document, window, location, URL, setTimeout: (f: () => void) => f() });
  const fileInput = Object.assign(new ElementStub("INPUT"), { accept: "video/*", files: [] as string[] });
  const attached = vi.fn();
  const wc = {
    executeJavaScript: vi.fn(execute), getURL: () => location.href, isDestroyed: () => false,
    debugger: {
      isAttached: () => true,
      sendCommand: vi.fn(async (command: string, params: { expression: string }) => {
        if (command === "Runtime.evaluate") {
          return { result: execute(params.expression) === fileInput ? { subtype: "node", objectId: "upload" } : {} };
        }
        if (command === "DOM.setFileInputFiles") attached(params);
      }),
    },
  };
  const manager = new EmbeddedBrowserManager(() => null);
  manager.views.set(platform, { view: { webContents: wc } });
  const body = new ElementStub();
  const title = new ElementStub("INPUT");
  nodes.set(cfg.authSelectors[0], [new ElementStub("SPAN", "demo")]);
  nodes.set(cfg.bodySelectors[0], [body]);
  nodes.set(cfg.titleSelectors[0], [title]);
  nodes.set('input[type="file"]', [fileInput]);
  const fill = (draft: object) => manager.fillDraft(platform, draft);
  return { manager, wc, cfg, location, nodes, body, title, fileInput, attached, fill, ElementStub };
}

describe("manual desktop publishing", () => {
  it("allows each configured publish origin and path, not every match or navigation host", () => {
    const manual = Object.values(platforms).filter((p) => p.manualHandoff);
    expect(manual).toHaveLength(10);
    for (const cfg of manual) expect(trustedPage(cfg, cfg.publishUrl, true)).toBe(true);
    expect(trustedPage(platforms.weibo, "https://www.weibo.com/", true)).toBe(true);
    expect(trustedPage(platforms.weibo, "https://weibo.com/comment/inbox", true)).toBe(false);
    expect(trustedPage(platforms.csdn, "https://mp.csdn.net/md/", true)).toBe(false);
    expect(trustedPage(platforms.csdn, platforms.csdn.commentsUrl)).toBe(true);
    expect(trustedPage(platforms.douban, "https://www.douban.com/people/123", true)).toBe(false);
    expect(trustedPage(platforms.tieba, "https://tieba.baidu.com/f?kw=demo", true)).toBe(true);
    expect(trustedPage(platforms.tieba, "https://tieba.baidu.com/favorite", true)).toBe(false);
  });

  it.each(["http://creator.douyin.com", "https://evil.creator.douyin.com", "https://creator.douyin.com:444", "https://creator.douyin.com.evil.test", "https://name@creator.douyin.com"])('rejects %s before touching the DOM or files', async (origin) => {
    const f = fixture();
    f.location.href = origin + f.location.pathname;
    expect(await f.fill({ body: "draft", mediaPaths: ["clip.mp4"] })).toMatchObject({ ok: false, submitted: false });
    expect(await f.manager.checkAuth("douyin")).toMatchObject({ loggedIn: false });
    expect(await f.manager.syncComments("douyin")).toMatchObject({ ok: false, comments: [] });
    expect(f.wc.executeJavaScript).not.toHaveBeenCalled();
    expect(f.wc.debugger.sendCommand).not.toHaveBeenCalled();
  });

  it("fills only an empty post editor; never submits or injects media on a text platform", async () => {
    const f = fixture("toutiao");
    const other = ["search", "回复", "comment"].map((hint) => {
      const el = new f.ElementStub();
      el.attrs.placeholder = hint;
      return el;
    });
    f.nodes.set(f.cfg.bodySelectors[0], [...other, f.body]);
    const draft = { body: "hello\n", title: "title", tags: ["#news#", "", "test"], mediaPaths: ["clip.mp4"], autoSubmit: true };
    expect(await f.fill(draft)).toMatchObject({ ok: true, bodyFilled: true, titleFilled: true, mediaInjected: 0, submitted: false });
    expect(f.body.value).toBe("hello\n\n#news# #test#");
    expect(other.every((el) => !el.value)).toBe(true);
    expect(f.title.value).toBe("title");
    expect(f.wc.debugger.sendCommand).not.toHaveBeenCalled();
    expect(await f.fill({ body: "replacement" })).toMatchObject({ ok: false });
    expect(f.body.value).toContain("hello");
  });

  it("recognizes the Douban broadcast field even though the site calls it comment", async () => {
    const f = fixture("douban");
    Object.assign(f.body, { id: "isay-cont", attrs: { id: "isay-cont", name: "comment" } });
    expect((await f.fill({ body: "broadcast", tags: ["update"] })).bodyFilled).toBe(true);
    expect(f.body.value).toBe("broadcast\n\n#update");
  });

  it("rejects blank, ambiguous, reset, missing, unauthenticated and verification-gated editors", async () => {
    const f = fixture();
    const draft = { title: "title", body: "draft" };
    expect((await f.fill({ ...draft, body: "  ", tags: ["topic"] })).ok).toBe(false);
    f.nodes.set(f.cfg.bodySelectors[0], [f.body, new f.ElementStub()]);
    expect((await f.fill(draft)).ok).toBe(false);
    f.nodes.delete(f.cfg.bodySelectors[0]);
    expect((await f.fill(draft)).error).toMatch(/video manually/);
    f.nodes.set(f.cfg.bodySelectors[0], [f.body]);
    f.body.dispatchEvent.mockImplementation(() => { f.body.value = ""; });
    expect((await f.fill(draft)).ok).toBe(false);
    f.nodes.set("verification", [new f.ElementStub()]);
    expect((await f.manager.checkAuth("douyin")).loggedIn).toBe(false);
    expect((await f.fill(draft)).error).toMatch(/verification/);
    f.nodes.delete("verification");
    f.nodes.delete(f.cfg.authSelectors[0]);
    expect((await f.fill(draft)).error).toMatch(/Sign in/);
    expect(f.title.value).toBe("");
  });

  it("uses CodeMirror's full document and rich text editing, not hidden textareas or third-party frames", async () => {
    const f = fixture("juejin");
    let markdown = "";
    const cm = Object.assign(new f.ElementStub("DIV"), {
      CodeMirror: { getValue: () => markdown, getOption: () => false, setValue: (text: string) => { markdown = text; } },
    });
    f.nodes.set(f.cfg.bodySelectors[0], [cm]);
    expect((await f.fill({ body: "## Heading", tags: ["code"] })).ok).toBe(true);
    expect(markdown).toBe("## Heading\n\n#code");
    expect((await f.fill({ body: "replacement" })).ok).toBe(false);
    const g = fixture("baijiahao");
    const foreign = Object.assign(new g.ElementStub("IFRAME"), { contentDocument: null });
    g.nodes.set("iframe", [foreign]);
    g.nodes.delete(g.cfg.bodySelectors[0]);
    expect((await g.fill({ body: "draft" })).ok).toBe(false);
    const rich = new g.ElementStub("DIV");
    rich.isContentEditable = true;
    g.nodes.set(g.cfg.bodySelectors[0], [rich]);
    expect((await g.fill({ body: "draft" })).ok).toBe(true);
    expect(rich.textContent).toBe("draft");
  });

  it("selects one video via a main-frame object, then waits for the caption route", async () => {
    vi.useFakeTimers();
    vi.spyOn(fs, "existsSync").mockReturnValue(true);
    const f = fixture();
    f.nodes.delete(f.cfg.bodySelectors[0]);
    f.attached.mockImplementation(() => setTimeout(() => {
      f.location.pathname = "/creator-micro/content/post/video";
      f.nodes.set(f.cfg.bodySelectors[0], [f.body]);
    }, 600));
    const pending = f.fill({ body: "caption", mediaPaths: ["image.jpg", "first.mp4", "second.mov"] });
    await vi.runAllTimersAsync();
    expect(await pending).toMatchObject({ ok: true, bodyFilled: true, mediaInjected: 1, submitted: false });
    expect(f.attached).toHaveBeenCalledExactlyOnceWith({ objectId: "upload", files: [expect.stringMatching(/first\.mp4$/)] });
    expect(f.body.value).toBe("caption");
  });

  it("rejects generic upload fields and preserves manual uploads; video alone is never a successful draft", async () => {
    vi.spyOn(fs, "existsSync").mockReturnValue(true);
    const f = fixture();
    f.fileInput.accept = "";
    const draft = { body: "caption", mediaPaths: ["video.mp4"] };
    expect((await f.fill(draft)).mediaReason).toMatch(/manually/);
    expect(f.attached).not.toHaveBeenCalled();
    f.body.value = "";
    f.fileInput.accept = ".mp4";
    f.fileInput.files = ["manual.mp4"];
    expect(await f.fill(draft)).toMatchObject({ ok: true, bodyFilled: true, mediaInjected: 0 });
    expect(f.attached).not.toHaveBeenCalled();
    f.body.value = "";
    f.fileInput.files = [];
    expect(await f.fill({ mediaPaths: draft.mediaPaths })).toMatchObject({ ok: false, bodyFilled: false, mediaInjected: 1 });
  });

  it("rechecks the live route between probing, selecting files and writing the draft", async () => {
    vi.spyOn(fs, "existsSync").mockReturnValue(true);
    const f = fixture();
    const getURL = f.wc.getURL;
    f.wc.getURL = vi.fn().mockReturnValueOnce(f.cfg.publishUrl).mockReturnValueOnce(f.cfg.publishUrl).mockReturnValue("https://example.com/");
    expect((await f.fill({ body: "draft", mediaPaths: ["clip.mp4"] })).ok).toBe(false);
    expect(f.attached).not.toHaveBeenCalled();
    expect(f.body.value).toBe("");
    f.location.href = f.cfg.commentsUrl;
    f.wc.getURL = () => f.cfg.publishUrl;
    expect((await f.fill({ body: "draft" })).ok).toBe(false);
    f.wc.getURL = getURL;
    expect((await f.manager.interact("douyin", { type: "click", text: "Submit" })).ok).toBe(false);
    expect((await f.manager.evaluate("douyin", "submit()")).ok).toBe(false);
  });

  it("syncs visible comments without query tokens and never hands off a reply to another host", async () => {
    const f = fixture("weibo");
    f.location.href = f.cfg.commentsUrl + "?token=redacted";
    const item = new f.ElementStub("DIV");
    const author = new f.ElementStub("A", "author-name");
    const text = new f.ElementStub("SPAN", "a comment");
    item.querySelector = (sel) => sel === f.cfg.commentAuthorSelectors[0] ? author : sel === f.cfg.commentBodySelectors[0] ? text : null;
    f.nodes.set(f.cfg.commentItemSelectors[0], [item]);
    expect((await f.manager.syncComments("weibo")).comments).toMatchObject([{ authorName: "author-name", body: "a comment", externalPostId: f.cfg.commentsUrl }]);
    item.hidden = true;
    expect((await f.manager.syncComments("weibo")).comments).toEqual([]);
    f.manager.openPlatform = vi.fn().mockResolvedValueOnce({ ok: true, url: "https://example.com/" }).mockResolvedValue({ ok: true, url: f.cfg.commentsUrl });
    const reply = (externalPostId: string) => f.manager.replyComment("weibo", { externalPostId }, "answer");
    expect((await reply("https://example.com/")).ok).toBe(false);
    expect((await reply("//example.com/")).ok).toBe(false);
    expect((await reply("file:///tmp/post")).ok).toBe(false);
    expect(f.manager.openPlatform).not.toHaveBeenCalled();
    expect((await reply(f.cfg.commentsUrl)).ok).toBe(false);
    expect(clipboard.writeText).not.toHaveBeenCalled();
    expect((await reply(f.cfg.commentsUrl)).mode).toBe("embedded_handoff");
    expect(clipboard.writeText).toHaveBeenCalledExactlyOnceWith("answer");
  });

  it("keeps author names intact when stripping UP/Author suffix and tolerates transient header unmount after video upload", async () => {
    const c = fixture("weibo");
    const item = new c.ElementStub("DIV");
    const author = new c.ElementStub("A", "ChrisAuthor");
    const text = new c.ElementStub("SPAN", "nice post");
    item.querySelector = (sel) => sel === c.cfg.commentAuthorSelectors[0] ? author : sel === c.cfg.commentBodySelectors[0] ? text : null;
    c.nodes.set(c.cfg.commentItemSelectors[0], [item]);
    expect((await c.manager.syncComments("weibo")).comments).toMatchObject([{ authorName: "Chris", body: "nice post" }]);

    vi.spyOn(fs, "existsSync").mockReturnValue(true);
    const v = fixture("douyin");
    let probes = 0;
    const origExec = v.wc.executeJavaScript;
    v.wc.executeJavaScript = async (code: string) => {
      probes += 1;
      // Simulate header briefly unmounting right after CDP video upload (2nd probe).
      if (probes === 2) {
        v.profile.hidden = true;
        try { return await origExec(code); } finally { v.profile.hidden = false; }
      }
      return origExec(code);
    };
    const res = await v.fill({ title: "Clip", body: "Caption", mediaPaths: ["clip.mp4"] });
    expect(res).toMatchObject({ ok: true, mediaInjected: 1, bodyFilled: true });
    expect(probes).toBeGreaterThanOrEqual(4);
  });
});
