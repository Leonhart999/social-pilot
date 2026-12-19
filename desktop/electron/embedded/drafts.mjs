import path from "node:path";
import { IMAGE_EXTS, VIDEO_EXTS } from "./media.mjs";
import { pageContextScript, trustedPage } from "./handoff.mjs";

// Serialized into the top-level document. A probe never sends the draft to the page.
async function manualEditor(page, body, title) {
  if (!page) return { error: "Sign in and complete verification on the platform first." };
  const { cfg, visible, postField, allowed } = page;
  function find(selectors) {
    const nodes = new Set();
    for (const selector of selectors) {
      for (const el of document.querySelectorAll(selector)) {
        if (el.isContentEditable || el.CodeMirror || el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type === "text")) nodes.add(el);
      }
    }
    // UEditor uses a same-origin iframe with a contenteditable body. Never run
    // scripts in descendant frames or fall back to arbitrary editable elements.
    if (selectors.some((s) => s.startsWith("body."))) {
      for (const frame of document.querySelectorAll("iframe")) {
        if (!visible(frame) || !postField(frame)) continue;
        const el = frame.contentDocument?.body;
        if (el?.isContentEditable && el.ownerDocument.defaultView.origin === location.origin && selectors.some((s) => el.matches(s))) nodes.add(el);
      }
    }
    const candidates = [...nodes].filter((el) => visible(el) && postField(el));
    return candidates.length === 1 ? candidates[0] : candidates.find((el) => el === document.activeElement);
  }
  const normalize = (s) => s.replace(/\r\n?/g, "\n").replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " ").trim();
  const read = (el) => normalize(el.CodeMirror?.getValue() ?? el.cmView?.view?.state.doc.toString() ?? el.value ?? el.innerText ?? el.textContent);
  const empty = (el) => !read(el) && (el.CodeMirror || el.cmView?.view || !el.querySelector('img, video, audio, iframe, [contenteditable="false"], .cm-gap'));
  const matches = (el, text) => {
    if (!el.isConnected || !visible(el)) return false;
    const actual = read(el);
    if (!actual) return false;
    const expected = normalize(text);
    // Chromium 的 innerText 可能把同一个空段落读成多个换行；只对富文本回读做归一化。
    if (el.isContentEditable && !el.CodeMirror && !el.cmView?.view) {
      return actual.replace(/\n+/g, "\n") === expected.replace(/\n+/g, "\n");
    }
    return actual === expected;
  };
  async function insert(el, text) {
    if (!empty(el) || !allowed() || el.CodeMirror?.getOption("readOnly") || el.cmView?.view?.state.readOnly) return false;
    const doc = el.ownerDocument;
    const win = doc.defaultView;
    if (el.CodeMirror) {
      el.CodeMirror.setValue(text);
    } else if (el.cmView?.view) {
      el.cmView.view.dispatch({ changes: { from: 0, insert: text } });
    } else {
      el.focus();
      if (doc.activeElement !== el || !el.isConnected || !empty(el) || !allowed() || !postField(el)) return false;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
        if (el.maxLength >= 0 && text.length > el.maxLength) return false;
        const proto = el.tagName === "INPUT" ? win.HTMLInputElement.prototype : win.HTMLTextAreaElement.prototype;
        Object.getOwnPropertyDescriptor(proto, "value").set.call(el, text);
        el.dispatchEvent(new win.InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
        el.dispatchEvent(new win.Event("change", { bubbles: true }));
      } else {
        const range = doc.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const selection = win.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        // Managed editors can consume a plain-text paste into their own model.
        let handled = false;
        if (win.DataTransfer && win.ClipboardEvent) {
          const clipboardData = new win.DataTransfer();
          clipboardData.setData("text/plain", text);
          handled = !el.dispatchEvent(new win.ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
        }
        if (!handled && doc.activeElement === el && empty(el) && allowed() && el.contains(selection.anchorNode)) {
          doc.execCommand("insertText", false, text);
        }
      }
    }
    // Controlled editors may reject, truncate or reset input on the next render.
    await new Promise((resolve) => setTimeout(resolve, 100));
    return allowed() && matches(el, text);
  }

  const editor = find(cfg.bodySelectors);
  if (!editor) return { ready: false };
  if (!empty(editor)) return { error: "The post editor already has content. Open an empty draft to avoid overwriting it." };
  if (!body) return { ready: true };
  if (!await insert(editor, body)) return { error: "The editor did not retain the full post. Review it manually." };
  const heading = title && find(cfg.titleSelectors);
  const titleFilled = Boolean(heading && heading !== editor && await insert(heading, title));
  return { bodyFilled: allowed() && matches(editor, body), titleFilled, url: page.url };
}

async function fillManualDraft(manager, wc, cfg, draft, video, mediaCount) {
  const result = { ok: false, bodyFilled: false, titleFilled: false, submitted: false, mediaInjected: 0 };
  const fail = (error) => ({ ...result, error });
  const title = typeof draft?.title === "string" ? draft.title.trim() : "";
  let body = typeof draft?.body === "string" ? draft.body : "";
  const mediaOnly = cfg.videoFirst && video && draft.body === undefined && !title && !draft.tags?.length;
  if (!mediaOnly && !body.replace(/[\u200b\ufeff]/g, "").trim()) return fail("A nonempty post body is required. Upload attachments manually on the platform.");
  if (!cfg.titleSelectors.length && title && title !== body) body = title + "\n\n" + body;
  const tags = (Array.isArray(draft.tags) ? draft.tags : []).map((t) => String(t).trim().replace(/^#+|#+$/g, "")).filter(Boolean);
  if (tags.length) body = body.trimEnd() + "\n\n" + tags.map((tag) => cfg.tagFormat.replace("tag", () => tag)).join(" ");
  const run = (write = false) => {
    if (!trustedPage(cfg, wc.getURL(), true)) return { error: "Open the platform's HTTPS publishing page and sign in before filling." };
    const args = write ? `, ${JSON.stringify(body)}, ${JSON.stringify(title)}` : "";
    return wc.executeJavaScript(`(${manualEditor})(${pageContextScript(cfg, true)}${args})`);
  };
  try {
    let state = await run();
    if (state.error) return fail(state.error);
    if (cfg.videoFirst && video) {
      const media = await manager.injectFilesViaCdp(wc, [video], { manual: cfg, preferKind: "video" });
      result.mediaInjected = media.injected;
    }
    if (cfg.videoFirst && !result.mediaInjected) result.mediaReason = "Check the selected video or upload one manually before publishing.";
    else if (mediaCount > result.mediaInjected) result.mediaReason = "Add the remaining attachments manually on the platform.";
    if (mediaOnly) return fail(result.mediaReason || "Video selected. Fill the post body when the editor opens.");
    if (result.mediaInjected) {
      const deadline = Date.now() + 15000;
      do {
        await new Promise((resolve) => setTimeout(resolve, 350));
        try {
          state = await run();
        } catch {
          state = { ready: false };
        }
      } while (
        !state.ready &&
        (!state.error || (state.error === "Sign in and complete verification on the platform first." && trustedPage(cfg, wc.getURL(), true))) &&
        Date.now() < deadline
      );
    }
    if (state.error) return fail(state.error);
    if (!state.ready) return fail(cfg.videoFirst
      ? "Check the upload or select a video manually, then retry when the caption editor opens."
      : "Open and focus an empty post editor on the publishing page, then retry.");
    const filled = await run(true);
    if (!filled.bodyFilled || !trustedPage(cfg, wc.getURL(), true)) return fail(filled.error || "Check the post editor before retrying.");
    return { ...result, ok: true, bodyFilled: true, titleFilled: filled.titleFilled, tagsFilled: tags.length, url: filled.url };
  } catch {
    return fail("The editor changed or could not be filled. Check the page and retry manually.");
  }
}

export async function fillDraftInView(manager, platform, draft, wc, cfg) {
  const allMedia = (Array.isArray(draft?.mediaPaths) ? draft.mediaPaths : [])
    .filter((p) => typeof p === "string" && p.trim());
  const videoFiles = allMedia.filter((p) => VIDEO_EXTS.has(path.extname(p.trim()).toLowerCase()));
  if (cfg.manualHandoff) return fillManualDraft(manager, wc, cfg, draft, videoFiles[0], allMedia.length);
  const imageFiles = allMedia.filter((p) => IMAGE_EXTS.has(path.extname(p.trim()).toLowerCase()));
  const coverPath =
    typeof draft?.coverPath === "string" && draft.coverPath.trim()
      ? draft.coverPath.trim()
      : (platform === "bilibili" || platform === "xiaohongshu") &&
          videoFiles.length > 0 &&
          imageFiles.length > 0
        ? imageFiles[0]
        : null;
  const cover43Path =
    typeof draft?.cover43Path === "string" && draft.cover43Path.trim()
      ? draft.cover43Path.trim()
      : platform === "bilibili" && videoFiles.length > 0 && imageFiles.length > 1
        ? imageFiles[1]
        : null;

  let mediaResult = { injected: 0 };
  if (platform === "bilibili" && videoFiles.length > 0) {
    mediaResult = await manager.injectFilesViaCdp(wc, videoFiles, { preferKind: "video" });
    if (mediaResult.injected > 0) {
      // Bilibili expands the title/category/tags/description form after video selection.
      await manager.waitForEditorReady(wc, cfg.titleSelectors, 15000);
      await new Promise((r) => setTimeout(r, 800));
    }
  } else if (platform === "xiaohongshu" && videoFiles.length > 0) {
    // Ensure Xiaohongshu creator page is on the "上传视频" tab before injecting video.
    await manager.runInTargetFrames(
      wc,
      `(() => {
          const nodes = document.querySelectorAll("div, span, button, a, li");
          for (const el of nodes) {
            if (!el || typeof el.getClientRects !== "function" || !el.getClientRects().length) continue;
            const txt = (el.textContent || "").trim().replace(/\\s+/g, "");
            if (txt === "上传视频") {
              el["click"]();
              return true;
            }
          }
          return false;
        })()`
    );
    await new Promise((r) => setTimeout(r, 400));
    mediaResult = await manager.injectFilesViaCdp(wc, videoFiles, { preferKind: "video" });
    if (mediaResult.injected > 0) {
      // Xiaohongshu expands the title/body/cover editor asynchronously after video selection.
      await manager.waitForEditorReady(wc, cfg.titleSelectors, 20000);
      await new Promise((r) => setTimeout(r, 1000));
    }
  } else if (allMedia.length > 0) {
    mediaResult = await manager.injectFilesViaCdp(wc, allMedia, { preferKind: "any" });
  }

  let coverInjected = false;
  let cover43Injected = false;
  let coverReason;
  if (platform === "bilibili" && coverPath) {
    const coverRes = await manager.uploadBilibiliCover(wc, coverPath, cover43Path);
    coverInjected = Boolean(coverRes.coverInjected);
    cover43Injected = Boolean(coverRes.cover43Injected);
    coverReason = coverRes.coverReason;
  } else if (platform === "xiaohongshu" && coverPath) {
    const coverRes = await manager.uploadXiaohongshuCover(wc, coverPath);
    coverInjected = Boolean(coverRes.coverInjected);
    coverReason = coverRes.coverReason;
  }

  const payload = {
    platform,
    title: typeof draft?.title === "string" ? draft.title.trim() : "",
    body: typeof draft?.body === "string" ? draft.body : "",
    tags: Array.isArray(draft?.tags) ? draft.tags : [],
    tagFormat: cfg.tagFormat || "#tag#",
    titleSelectors: cfg.titleSelectors || [],
    bodySelectors: cfg.bodySelectors || [],
    copyright: draft?.copyright === "repost" ? "repost" : "original",
    sourceUrl: typeof draft?.sourceUrl === "string" ? draft.sourceUrl.trim() : "",
    category: typeof draft?.category === "string" ? draft.category.trim() : "",
    autoSubmit: Boolean(draft?.autoSubmit),
    injectedMediaCount: mediaResult.injected || 0,
    coverInjected,
    cover43Injected,
  };

  const fillScript = `(async () => {
      const p = ${JSON.stringify(payload)};
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      function getAllDocs() {
        const docs = [document];
        const frames = document.querySelectorAll("iframe");
        for (const f of frames) {
          try {
            if (f.contentDocument) docs.push(f.contentDocument);
          } catch {}
        }
        return docs;
      }
      function isVisible(el) {
        if (!el || typeof el.getClientRects !== "function") return false;
        if (!el.getClientRects().length) return false;
        const s = (el.ownerDocument.defaultView || window).getComputedStyle(el);
        return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
      }
      function isEditable(el) {
        if (!el || !isVisible(el)) return false;
        if (el.closest && el.closest('[role="search"]')) return false;
        const tag = (el.tagName || "").toUpperCase();
        if (tag === "INPUT") {
          const type = (el.type || "text").toLowerCase();
          return ["text", "search", ""].includes(type) && !el.readOnly && !el.disabled;
        }
        if (tag === "TEXTAREA") return !el.readOnly && !el.disabled;
        return el.getAttribute?.("contenteditable") === "true" || Boolean(el.isContentEditable);
      }
      function queryFirst(selectors) {
        for (const doc of getAllDocs()) {
          for (const sel of selectors) {
            try {
              const list = doc.querySelectorAll(sel);
              for (const node of list) {
                if (isEditable(node)) return node;
              }
            } catch {}
          }
        }
        return null;
      }
      function setText(el, value) {
        const win = el.ownerDocument.defaultView || window;
        const tag = (el.tagName || "").toUpperCase();
        if (tag === "INPUT" || tag === "TEXTAREA") {
          const proto = tag === "TEXTAREA" ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, "value");
          if (desc && typeof desc.set === "function") desc.set.call(el, value);
          else el.value = value;
          el.focus();
          el.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, inputType: "insertText", data: value }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        }
        el.focus();
        try {
          const sel = win.getSelection();
          if (sel) {
            const range = el.ownerDocument.createRange();
            range.selectNodeContents(el);
            sel.removeAllRanges();
            sel.addRange(range);
          }
          el.ownerDocument.execCommand("insertText", false, value);
          if ((el.innerText || el.textContent || "").trim().length > 0) {
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            return true;
          }
        } catch {}
        el.textContent = value;
        el.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, inputType: "insertText", data: value }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
      function formatTags(tags, tpl) {
        if (!Array.isArray(tags) || !tags.length) return "";
        return tags
          .map((r) => String(r || "").trim().replace(/^#+|#+$/g, ""))
          .filter(Boolean)
          .map((t) => tpl.replace("tag", t))
          .join(" ");
      }

      let titleFilled = false;
      let bodyFilled = false;
      let tagsFilled = 0;
      let copyrightSet = false;
      let categorySelected = false;
      let submitted = false;
      let titleEl = null;

      // 1. Bilibili copyright radio (自制 / 转载)
      if (p.platform === "bilibili") {
        const targetLabel = p.copyright === "repost" ? "转载" : "自制";
        outerCopyright: for (const doc of getAllDocs()) {
          const candidates = doc.querySelectorAll(
            ".check-radio-v2-container, .bcc-radio, label, .type-check-radio-wrp span, .radio-item"
          );
          for (const node of candidates) {
            if (!isVisible(node)) continue;
            const text = (node.textContent || "").trim();
            if (text === targetLabel) {
              node.click();
              copyrightSet = true;
              break outerCopyright;
            }
          }
        }
        if (copyrightSet && p.copyright === "repost" && p.sourceUrl) {
          await sleep(250);
          const sourceEl = queryFirst([
            'input[placeholder*="转载来源"]',
            'input[placeholder*="来源"]',
          ]);
          if (sourceEl) setText(sourceEl, p.sourceUrl);
        }
      }

      // 2. Bilibili partition/category dropdown
      if (p.platform === "bilibili" && p.category) {
        const parts = p.category.split(/[>\/]/).map((s) => s.trim()).filter(Boolean);
        const primaryCat = parts[0] || "";
        const subCat = parts[1] || "";
        for (const doc of getAllDocs()) {
          const trigger =
            doc.querySelector(".select-controller") ||
            doc.querySelector(".type-select .select-container") ||
            doc.querySelector('[class*="type-select"] [class*="select"]');
          if (trigger && isVisible(trigger)) {
            trigger.click();
            await sleep(300);
            const items = doc.querySelectorAll(".drop-list-v2-item, .drop-item, li, .f-item-content, .item-main");
            let clickedPrimary = false;
            for (const item of items) {
              if (!isVisible(item)) continue;
              const t = (item.textContent || "").trim();
              if (t === primaryCat || (primaryCat && t.startsWith(primaryCat) && t.length <= primaryCat.length + 4)) {
                item.click();
                clickedPrimary = true;
                break;
              }
            }
            if (clickedPrimary) {
              if (subCat) {
                await sleep(250);
                const subItems = doc.querySelectorAll(".drop-list-v2-item, .drop-item, li, .item-main, .children-item");
                for (const sItem of subItems) {
                  if (!isVisible(sItem)) continue;
                  const st = (sItem.textContent || "").trim();
                  if (st === subCat || st.includes(subCat)) {
                    sItem.click();
                    categorySelected = true;
                    break;
                  }
                }
              } else {
                categorySelected = true;
              }
            }
            if (categorySelected) break;
          }
        }
      }

      // 3. Title
      if (p.title) {
        titleEl = queryFirst(p.titleSelectors);
        if (titleEl) titleFilled = setText(titleEl, p.title);
      }

      // 4. Bilibili dedicated tag input box
      if (p.platform === "bilibili" && Array.isArray(p.tags) && p.tags.length > 0) {
        const tagInput = queryFirst([
          'input[placeholder*="按回车键Enter创建标签"]',
          'input[placeholder*="创建标签"]',
          'input[placeholder*="输入标签"]',
          '.tag-input-wrp input',
        ]);
        if (tagInput) {
          const cleanTags = p.tags
            .map((r) => String(r || "").trim().replace(/^#+|#+$/g, "").slice(0, 20))
            .filter(Boolean)
            .slice(0, 10);
          for (const tag of cleanTags) {
            setText(tagInput, tag);
            await sleep(80);
            tagInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
            tagInput.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
            tagInput.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
            tagsFilled += 1;
            await sleep(140);
          }
        }
      }

      // 5. Body / Description (avoid duplicating #tag# in Bilibili description when dedicated tags were filled)
      const isXhsInteractiveTags = p.platform === "xiaohongshu" && Array.isArray(p.tags) && p.tags.length > 0;
      const tagStr = (tagsFilled > 0 || isXhsInteractiveTags) ? "" : formatTags(p.tags, p.tagFormat);
      const finalBody = tagStr && p.body ? (p.body.trimEnd() + "\\n\\n" + tagStr) : (p.body || tagStr);
      let bodyEl = null;
      if (finalBody || isXhsInteractiveTags) {
        for (const doc of getAllDocs()) {
          for (const sel of p.bodySelectors) {
            try {
              const list = doc.querySelectorAll(sel);
              for (const node of list) {
                if (node !== titleEl && isEditable(node)) { bodyEl = node; break; }
              }
              if (bodyEl) break;
            } catch {}
          }
          if (bodyEl) break;
        }
        if (bodyEl && finalBody) bodyFilled = setText(bodyEl, finalBody);
      }

      // 5b. Xiaohongshu ProseMirror interactive #topic insertion (triggers suggestion popup so tags become clickable)
      if (isXhsInteractiveTags && bodyEl) {
        const cleanTags = p.tags
          .map((r) => String(r || "").trim().replace(/^#+|#+$/g, "").slice(0, 20))
          .filter(Boolean)
          .slice(0, 10);
        const doc = bodyEl.ownerDocument;
        const win = doc.defaultView || window;
        const moveCaretToEnd = () => {
          bodyEl.focus();
          const sel = win.getSelection();
          if (sel) {
            const range = doc.createRange();
            range.selectNodeContents(bodyEl);
            range.collapse(false);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        };
        const findTopicSuggestion = () => {
          const popupSelectors = [
            "#creator-editor-topic-container .item",
            ".topic-list .item",
            ".ql-mention-list-item",
            '[class*="topic-container"] [class*="item"]',
            '[class*="tippy"] [class*="item"]',
          ];
          for (const d of getAllDocs()) {
            for (const s of popupSelectors) {
              try {
                const items = d.querySelectorAll(s);
                for (const item of items) {
                  if (isVisible(item) && (item.textContent || "").trim()) return item;
                }
              } catch {}
            }
          }
          return null;
        };
        if (cleanTags.length > 0) {
          moveCaretToEnd();
          if (finalBody) {
            doc.execCommand("insertText", false, "\\n\\n");
            await sleep(120);
          }
          for (const tag of cleanTags) {
            moveCaretToEnd();
            doc.execCommand("insertText", false, "#");
            await sleep(120);
            doc.execCommand("insertText", false, tag);
            bodyEl.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, inputType: "insertText", data: tag }));
            let picked = false;
            const deadline = Date["now"]() + 1200;
            while (Date["now"]() < deadline) {
              await sleep(120);
              const cand = findTopicSuggestion();
              if (cand) {
                cand["click"]();
                tagsFilled += 1;
                picked = true;
                await sleep(220);
                break;
              }
            }
            if (!picked) {
              doc.execCommand("insertText", false, " ");
              await sleep(100);
            }
          }
          if (!bodyFilled) bodyFilled = true;
        }
      }

      // 6. Optional explicit autoSubmit (off by default for Human-in-the-Loop safety)
      if (p.platform === "bilibili" && p.autoSubmit) {
        await sleep(300);
        for (const doc of getAllDocs()) {
          const submitBtn =
            doc.querySelector(".submit-add") ||
            Array.from(doc.querySelectorAll("button, span.submit-add")).find(
              (el) => isVisible(el) && (el.textContent || "").trim() === "立即投稿"
            );
          if (submitBtn && isVisible(submitBtn)) {
            submitBtn.click();
            submitted = true;
            break;
          }
        }
      }

      const parts = [];
      if (p.injectedMediaCount > 0) parts.push("已注入 " + p.injectedMediaCount + " 个媒体文件");
      if (p.coverInjected) parts.push(p.cover43Injected ? "已传双比例封面" : "已传封面");
      if (titleFilled) parts.push("已填标题");
      if (copyrightSet) parts.push("已设" + (p.copyright === "repost" ? "转载" : "自制"));
      if (categorySelected) parts.push("已选分区");
      if (tagsFilled > 0) parts.push("已填 " + tagsFilled + " 个标签");
      if (bodyFilled) parts.push("已填正文");
      if (submitted) parts.push("已点击投稿");

      if (parts.length > 0) {
        try {
          const old = document.getElementById("sp-embedded-toast");
          if (old) old.remove();
          const el = document.createElement("div");
          el.id = "sp-embedded-toast";
          el.textContent = "SocialPilot: " + parts.join(" · ") + (submitted ? "" : "，请核对后发布");
          Object.assign(el.style, {
            position: "fixed", bottom: "20px", right: "20px", zIndex: "2147483647",
            background: "rgba(24,24,27,0.92)", color: "#fff", padding: "10px 14px",
            borderRadius: "10px", fontSize: "13px", boxShadow: "0 8px 24px rgba(0,0,0,0.28)",
            fontFamily: "system-ui, -apple-system, sans-serif"
          });
          document.body.appendChild(el);
          setTimeout(() => el.remove(), 8000);
        } catch {}
      }

      return { titleFilled, bodyFilled, tagsFilled, copyrightSet, categorySelected, submitted };
    })()`;
  const fillResult = { titleFilled: false, bodyFilled: false, tagsFilled: 0, copyrightSet: false, categorySelected: false, submitted: false };
  for (const frame of manager.getTargetFrames(wc)) {
    try {
      const r = await frame.executeJavaScript(fillScript);
      if (r && typeof r === "object") {
        fillResult.titleFilled = fillResult.titleFilled || Boolean(r.titleFilled);
        fillResult.bodyFilled = fillResult.bodyFilled || Boolean(r.bodyFilled);
        fillResult.tagsFilled = Math.max(fillResult.tagsFilled, Number(r.tagsFilled || 0));
        fillResult.copyrightSet = fillResult.copyrightSet || Boolean(r.copyrightSet);
        fillResult.categorySelected = fillResult.categorySelected || Boolean(r.categorySelected);
        fillResult.submitted = fillResult.submitted || Boolean(r.submitted);
      }
    } catch {}
  }

  return {
    ok: true,
    titleFilled: Boolean(fillResult?.titleFilled),
    bodyFilled: Boolean(fillResult?.bodyFilled),
    tagsFilled: Number(fillResult?.tagsFilled || 0),
    coverInjected,
    cover43Injected,
    coverReason,
    copyrightSet: Boolean(fillResult?.copyrightSet),
    categorySelected: Boolean(fillResult?.categorySelected),
    submitted: Boolean(fillResult?.submitted),
    mediaInjected: mediaResult.injected || 0,
    mediaReason: mediaResult.reason,
    url: wc.getURL() || undefined,
  };
}
