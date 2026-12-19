function installPlatform(cfg) {
  const MAX_DRAFT_LENGTH = 20000;
  const MAX_COMMENTS = 100;
  const TOAST_ID = "socialpilot-toast";
  const DEFAULT_CAPTCHA_SELECTORS = [
    "iframe[src*='captcha' i]",
    "[class*='captcha' i]",
    "[id*='captcha' i]",
    ".geetest_panel",
    "iframe[src*='geetest' i]",
    "input[placeholder*='验证码']"
  ];

  let toastTimer = null;

  function toSelectorList(value) {
    if (Array.isArray(value)) {
      return value.filter((item) => typeof item === "string" && item.trim().length > 0);
    }
    if (typeof value === "string" && value.trim().length > 0) {
      return [value.trim()];
    }
    return [];
  }

  function isVisible(el) {
    if (!el || typeof el.getClientRects !== "function") return false;
    if (!el.getClientRects().length) return false;
    if (cfg.manualHandoff && el.closest?.('[hidden], [inert], [aria-hidden="true"]')) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
  }

  function queryFirstVisible(selectors, root = document) {
    for (const sel of toSelectorList(selectors)) {
      try {
        const nodes = root.querySelectorAll(sel);
        for (const node of nodes) {
          if (isVisible(node)) return node;
        }
      } catch {
        // Ignore invalid selector in platform config.
      }
    }
    return null;
  }

  function queryAllVisible(selectors, root = document) {
    const seen = new Set();
    const results = [];
    for (const sel of toSelectorList(selectors)) {
      try {
        const nodes = root.querySelectorAll(sel);
        for (const node of nodes) {
          if (!seen.has(node) && isVisible(node)) {
            seen.add(node);
            results.push(node);
          }
        }
      } catch {
        // Ignore invalid selector in platform config.
      }
    }
    return results;
  }

  function fnv1aHash(input) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function extractHandleFromElement(el) {
    if (!el) return null;
    const dataId =
      el.getAttribute?.("data-user-id") ||
      el.getAttribute?.("data-usercard-mid") ||
      el.getAttribute?.("data-uid");
    if (dataId && dataId.trim()) return dataId.trim().slice(0, 80);

    const anchor = el.tagName === "A" ? el : el.querySelector?.("a[href]") || el.closest?.("a[href]");
    const href = anchor?.getAttribute?.("href") || "";
    if (href) {
      const match = href.match(/\/(?:user\/profile|people|space|u)\/([^/?#]+)/i);
      if (match && match[1]) return match[1].slice(0, 80);
    }

    const text = (el.textContent || "").trim();
    if (text) return text.slice(0, 80);
    return null;
  }

  // Creator URLs can contain temporary login data. Keep only the page path in new adapters.
  function pageReference() {
    return cfg.manualHandoff ? location.origin + location.pathname : location.href;
  }

  function extractCommentId(itemEl, authorHandle, body) {
    const candidates = [
      itemEl?.getAttribute?.("data-comment-id"),
      itemEl?.getAttribute?.("data-rpid"),
      itemEl?.getAttribute?.("data-reply-id"),
      itemEl?.getAttribute?.("data-id"),
      itemEl?.id
    ];
    for (const raw of candidates) {
      if (typeof raw === "string" && raw.trim()) {
        return raw.trim().slice(0, 120);
      }
    }
    const fingerprint = `${pageReference()}|${authorHandle}|${body}`;
    return `dom-${cfg.platform}-${fnv1aHash(fingerprint)}`;
  }

  function checkAuth() {
    if (cfg.manualHandoff) {
      const url = location.href.toLowerCase();
      const loginPage = cfg.loginUrlHints.some((hint) => url.includes(hint.toLowerCase())) ||
        queryFirstVisible(['input[type="password"]', '[class*="login-dialog" i]', '[class*="login-modal" i]']);
      if (loginPage || hasCaptcha()) {
        return {
          platform: cfg.platform,
          loggedIn: false,
          handle: null,
          reason: loginPage ? "Sign in on the platform and retry." : "Complete verification in the shared tab and retry."
        };
      }
    }
    const authSelectors = toSelectorList(cfg.authSelectors || cfg.profile);
    const profile = queryFirstVisible(authSelectors);
    const rawAltText =
      profile?.tagName === "IMG"
        ? (profile.getAttribute("alt") || "").trim()
        : (profile?.textContent || "").trim();
    const altText =
      profile?.tagName === "IMG" && /^(avatar|头像|用户头像)$/i.test(rawAltText)
        ? ""
        : rawAltText;
    if (cfg.manualHandoff && (!profile || /^(登录|注册|未登录|log in|sign in)$/i.test(altText))) {
      return { platform: cfg.platform, loggedIn: false, handle: null, reason: "Check your login in the shared tab and retry." };
    }
    const handle = altText.slice(0, 80) || extractHandleFromElement(profile) || null;
    return {
      platform: cfg.platform,
      loggedIn: Boolean(profile),
      handle
    };
  }

  function hasCaptcha() {
    const selectors = toSelectorList(cfg.captchaSelectors);
    return Boolean(queryFirstVisible(selectors.length ? selectors : DEFAULT_CAPTCHA_SELECTORS));
  }

  function showToast(message) {
    try {
      let host = document.getElementById(TOAST_ID);
      if (!host) {
        host = document.createElement("div");
        host.id = TOAST_ID;
        host.style.position = "fixed";
        host.style.bottom = "24px";
        host.style.right = "24px";
        host.style.zIndex = "2147483647";
        host.style.pointerEvents = "auto";
        (document.body || document.documentElement).appendChild(host);

        const shadow = host.attachShadow({ mode: "open" });
        shadow.innerHTML = `
          <style>
            :host {
              all: initial;
              font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif;
            }
            .sp-toast {
              display: flex;
              align-items: center;
              gap: 10px;
              max-width: 360px;
              padding: 11px 14px;
              border-radius: 12px;
              background: rgba(24, 24, 27, 0.92);
              color: #fafafa;
              border: 1px solid rgba(255, 255, 255, 0.14);
              box-shadow: 0 12px 32px rgba(0, 0, 0, 0.24), 0 2px 6px rgba(0, 0, 0, 0.12);
              backdrop-filter: blur(12px);
              -webkit-backdrop-filter: blur(12px);
              font-size: 13px;
              line-height: 1.4;
              letter-spacing: -0.01em;
              animation: sp-in 180ms ease-out;
            }
            @media (prefers-color-scheme: light) {
              .sp-toast {
                background: rgba(255, 255, 255, 0.95);
                color: #18181b;
                border: 1px solid rgba(0, 0, 0, 0.1);
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.06);
              }
            }
            .sp-dot {
              width: 8px;
              height: 8px;
              border-radius: 50%;
              background: #22c55e;
              flex-shrink: 0;
              box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.22);
            }
            .sp-msg {
              flex: 1;
              word-break: break-word;
            }
            .sp-close {
              appearance: none;
              border: none;
              background: transparent;
              color: inherit;
              opacity: 0.55;
              cursor: pointer;
              font-size: 15px;
              line-height: 1;
              padding: 2px 4px;
              border-radius: 4px;
            }
            .sp-close:hover {
              opacity: 1;
              background: rgba(128, 128, 128, 0.16);
            }
            @keyframes sp-in {
              from {
                opacity: 0;
                transform: translateY(8px) scale(0.98);
              }
              to {
                opacity: 1;
                transform: translateY(0) scale(1);
              }
            }
          </style>
          <div class="sp-toast" role="status" aria-live="polite">
            <span class="sp-dot" aria-hidden="true"></span>
            <span class="sp-msg"></span>
            <button class="sp-close" type="button" aria-label="Dismiss">&times;</button>
          </div>
        `;
        const closeBtn = shadow.querySelector(".sp-close");
        if (closeBtn) {
          closeBtn.addEventListener("click", () => {
            if (toastTimer) {
              clearTimeout(toastTimer);
              toastTimer = null;
            }
            host.remove();
          });
        }
      }

      const msgEl = host.shadowRoot?.querySelector(".sp-msg");
      if (msgEl) msgEl.textContent = message;

      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        const current = document.getElementById(TOAST_ID);
        if (current) current.remove();
        toastTimer = null;
      }, 8000);
    } catch {
      // Never fail an RPC because of toast rendering.
    }
  }

  function canEditHere(el) {
    if (!el || !isVisible(el)) return false;
    if (el.closest?.('[role="search"]')) return false;
    if (cfg.manualHandoff) {
      if (el.closest?.(':disabled, [aria-disabled="true"], [aria-readonly="true"], [role="searchbox"], input[type="search"], [class*="search" i], [id*="search" i]')) return false;
      if (/search|搜索|搜一搜/i.test(editorHints(el))) return false;
    }
    return true;
  }

  function isEditableElement(el) {
    if (!canEditHere(el)) return false;
    if (el instanceof HTMLInputElement) {
      const type = (el.type || "text").toLowerCase();
      if (!["text", "search", ""].includes(type)) return false;
      return !el.readOnly && !el.disabled;
    }
    if (el instanceof HTMLTextAreaElement) {
      return !el.readOnly && !el.disabled;
    }
    if (el.getAttribute?.("contenteditable") === "true" || el.isContentEditable) {
      return true;
    }
    return false;
  }

  function editorHints(el) {
    return ["id", "name", "class", "type", "placeholder", "data-placeholder", "aria-label"]
      .map((attr) => {
        const value = el.getAttribute?.(attr) || "";
        return cfg.platform === "douban" && el.id === "isay-cont" && attr === "name" && value === "comment" ? "" : value;
      }).join(" ");
  }

  function isPublishPage() {
    const page = new URL(location.href);
    const target = new URL(cfg.publishUrl);
    const sameHost = page.host === target.host || (cfg.platform === "weibo" && page.host === "www.weibo.com");
    return page.protocol === "https:" && sameHost && cfg.publishPaths.some(
      (prefix) => prefix === "/" ? page.pathname === "/"
        : page.pathname === prefix || page.pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
    );
  }

  function isPostField(el) {
    if (!canEditHere(el) || el.closest?.(cfg.commentItemSelectors.join(",")) || el.closest?.(cfg.replySelectors.join(","))) return false;
    for (let node = el; node; node = node.parentElement) {
      if (/search|comment|reply|搜索|搜一搜|回复|评论/i.test(editorHints(node))) return false;
    }
    return true;
  }

  function selectComposer(selectors) {
    const nodes = queryAllVisible(selectors);
    // UEditor can put its editing body inside a same-origin, visible iframe.
    if (selectors.some((sel) => sel.startsWith("body."))) {
      for (const frame of queryAllVisible("iframe")) {
        if (!isPostField(frame)) continue;
        const body = frame.contentDocument?.body;
        if (body?.ownerDocument.defaultView.origin === location.origin && selectors.some((sel) => body.matches(sel))) nodes.push(body);
      }
    }
    const candidates = nodes.filter((el) => isPostField(el) && (el.matches?.(".CodeMirror") || isEditableElement(el)));
    if (candidates.length === 1) return candidates[0];
    return candidates.find((el) => el === document.activeElement) || null;
  }

  function getElementText(el) {
    if (!el) return "";
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      return el.value || "";
    }
    return el.innerText || el.textContent || "";
  }

  function normalizedText(text) {
    return text.replace(/\r\n?/g, "\n").replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " ").trim();
  }

  function isBlankEditor(el) {
    if (!cfg.manualHandoff) return !getElementText(el).trim();
    if (el.querySelector?.('img, video, audio, iframe, [contenteditable="false"], .cm-gap')) return false;
    return !normalizedText(getElementText(el));
  }

  function setNativeInputValue(el, value) {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    if (!cfg.manualHandoff) el.focus();
    el.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: value
      })
    );
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function pasteText(el, text) {
    const dt = new DataTransfer();
    dt.setData("text/plain", text);
    const event = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt });
    el.dispatchEvent(event);
    return event.defaultPrevented;
  }

  function normalizeHandle(value) {
    if (typeof value !== "string") return "";
    return value.trim().replace(/^@+/, "").trim().toLowerCase();
  }

  function isExpectedAccount(info, expectedHandle) {
    const expected = normalizeHandle(expectedHandle);
    const actual = normalizeHandle(info?.handle);
    return !(expected && actual && actual !== expected);
  }

  function fillContentEditable(el, text, guard) {
    const doc = el.ownerDocument || document;
    el.focus();
    if (cfg.manualHandoff && (doc.activeElement !== el || !isBlankEditor(el) || (guard && !guard()))) return false;

    // Strategy 1: ClipboardEvent paste (best compatibility with Draft.js, Quill, TipTap, ProseMirror).
    try {
      const handled = pasteText(el, text);
      if (cfg.manualHandoff && handled) return true;
    } catch {
      // Fall through to execCommand / direct insertion.
    }

    if (!isBlankEditor(el)) {
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    if (cfg.manualHandoff && (doc.activeElement !== el || (guard && !guard()))) return false;
    // Strategy 2: execCommand('insertText') fallback.
    try {
      const selection = doc.getSelection();
      if (selection) {
        const range = doc.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      doc.execCommand("insertText", false, text);
    } catch {
      // Fall through to direct textContent + InputEvent.
    }

    if (getElementText(el).trim().length > 0) {
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    // Never replace the DOM of a managed rich text editor: it may not update the backing document.
    if (cfg.manualHandoff) return false;
    // Strategy 3: Direct textContent + InputEvent fallback.
    el.textContent = text;
    el.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: text
      })
    );
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return getElementText(el).trim().length > 0;
  }

  // The isolated world cannot access the page's CodeMirror 5 instance. Send paste to its
  // input handler, never set the hidden textarea's value or replace the rendered lines.
  function codeMirrorText(editor) {
    const lines = editor.querySelectorAll(".CodeMirror-code .CodeMirror-line");
    return Array.from(lines, (line) => line.textContent || "").join("\n");
  }

  function fillCodeMirror(editor, text, guard) {
    const input = editor.querySelector('textarea, .CodeMirror-code[contenteditable="true"]');
    const scroll = editor.querySelector(".CodeMirror-scroll");
    const lines = editor.querySelectorAll(".CodeMirror-code .CodeMirror-line");
    if (!input || input.disabled || input.readOnly || !scroll || lines.length !== 1) return false;
    // A virtualized document scrolled to a blank line is not an empty document.
    if (scroll.scrollTop || scroll.scrollHeight > scroll.clientHeight + 1 || normalizedText(codeMirrorText(editor))) return false;
    input.focus();
    if (document.activeElement !== input || input.isConnected === false || normalizedText(codeMirrorText(editor)) || (guard && !guard())) return false;
    try {
      pasteText(input, text);
    } catch {
      return false;
    }
    return true;
  }

  function fillEditor(el, text, guard) {
    if (cfg.manualHandoff && el?.matches?.(".CodeMirror")) return fillCodeMirror(el, text, guard);
    if (!isEditableElement(el) || !isBlankEditor(el)) return false;
    if (guard && !guard()) return false;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (cfg.manualHandoff) {
        if (el.maxLength >= 0 && text.length > el.maxLength) return false;
        el.focus();
        if (el.isConnected === false || !isEditableElement(el) || !isBlankEditor(el) || (guard && !guard())) return false;
      }
      setNativeInputValue(el, text);
    } else if (!fillContentEditable(el, text, guard)) {
      return false;
    }
    return cfg.manualHandoff || getElementText(el).trim().length > 0;
  }

  function isMarkdownEditor(el) {
    if (!el) return false;
    if (el.matches?.(".CodeMirror") || el.matches?.("pre.editor__inner")) return true;
    const tag = String(el.tagName || "").toUpperCase();
    const cls = String(el.getAttribute?.("class") || "");
    return tag === "PRE" && /\beditor__inner\b/.test(cls);
  }

  function retainsText(el, text) {
    if (el.isConnected === false || !isVisible(el)) return false;
    const rendered = el.matches?.(".CodeMirror") ? codeMirrorText(el) : getElementText(el);
    const actual = normalizedText(rendered);
    const expected = normalizedText(text);
    // Chromium 可能将空段落渲染为多个换行，原始输入内容不做改动。
    if ((el.isContentEditable || el.getAttribute?.("contenteditable") === "true") && !isMarkdownEditor(el)) {
      return Boolean(actual) && actual.replace(/\n+/g, "\n") === expected.replace(/\n+/g, "\n");
    }
    return Boolean(actual) && actual === expected;
  }

  // Let framework input handlers and Markdown renderers commit before reporting a handoff.
  async function fillAndVerify(el, text, guard) {
    if (!el || (guard && !guard())) return false;
    if (!fillEditor(el, text, guard)) return false;
    await new Promise((resolve) => setTimeout(resolve, 80));
    if (guard && !guard()) return false;
    return retainsText(el, text);
  }

  function formatTags(tags) {
    if (!Array.isArray(tags) || !tags.length) return "";
    const template = typeof cfg.tagFormat === "string" && cfg.tagFormat.includes("tag")
      ? cfg.tagFormat
      : "#tag#";
    const formatted = tags
      .map((raw) => String(raw || "").trim().replace(/^#+|#+$/g, ""))
      .filter(Boolean)
      .map((clean) => template.replace("tag", () => clean));
    return formatted.join(" ");
  }

  function queryFirstOwnedVisible(selectors, item, itemSelector) {
    if (!cfg.manualHandoff || !itemSelector) {
      return queryFirstVisible(selectors, item);
    }
    for (const el of queryAllVisible(selectors, item)) {
      if (el.closest?.(itemSelector) === item) return el;
    }
    return null;
  }

  function readComment(item) {
    const itemSelector = toSelectorList(cfg.commentItemSelectors).join(",");
    const bodyEl = queryFirstOwnedVisible(cfg.commentBodySelectors || cfg.comments, item, itemSelector);
    if (!bodyEl && cfg.manualHandoff) return null;
    const body = getElementText(bodyEl || item).trim().slice(0, 2000);
    if (!body) return null;
    const authorEl = queryFirstOwnedVisible(cfg.commentAuthorSelectors, item, itemSelector);
    const authorName = (authorEl?.textContent || "").trim().slice(0, 80) || "Unknown";
    const authorHandle = extractHandleFromElement(authorEl) || authorName;
    const externalCommentId = extractCommentId(item, authorHandle, body);
    return { authorName, authorHandle, body, externalCommentId };
  }

  function handleSyncComments() {
    const receivedAt = new Date().toISOString();
    const externalPostId = pageReference();
    const externalPostTitle = document.title ? document.title.trim().slice(0, 200) : undefined;
    const seenIds = new Set();
    const comments = [];

    const itemNodes = queryAllVisible(cfg.commentItemSelectors);
    if (itemNodes.length > 0) {
      for (const item of itemNodes) {
        if (comments.length >= MAX_COMMENTS) break;
        const comment = readComment(item);
        if (!comment || seenIds.has(comment.externalCommentId)) continue;
        seenIds.add(comment.externalCommentId);
        comments.push({
          ...comment,
          externalPostId,
          ...(externalPostTitle ? { externalPostTitle } : {}),
          receivedAt
        });
      }
    } else if (!cfg.manualHandoff) {
      const bodyNodes = queryAllVisible(cfg.commentBodySelectors || cfg.comments);
      for (const node of bodyNodes) {
        if (comments.length >= MAX_COMMENTS) break;
        const body = (node.innerText || node.textContent || "").trim().slice(0, 2000);
        if (!body) continue;
        const authorHandle = "unknown";
        const authorName = "Unknown";
        const externalCommentId = extractCommentId(node, authorHandle, body);
        if (seenIds.has(externalCommentId)) continue;
        seenIds.add(externalCommentId);

        comments.push({
          externalCommentId,
          externalPostId,
          ...(externalPostTitle ? { externalPostTitle } : {}),
          authorHandle,
          authorName,
          body,
          receivedAt
        });
      }
    }

    return {
      comments,
      humanHandoffRequired: comments.length === 0
    };
  }

  function handoff(reason, bodyFilled = false, titleFilled = false, includeUrl = true) {
    showToast(reason);
    return {
      drafted: bodyFilled,
      titleFilled,
      bodyFilled,
      ...(includeUrl ? { externalUrl: pageReference() } : {}),
      humanHandoffRequired: true,
      reason
    };
  }

  async function fillManualPost(title, body, expectedHandle) {
    const startHref = location.href;
    const isPostContextValid = (el) => {
      if (location.href !== startHref || !isPublishPage()) return false;
      const auth = checkAuth();
      if (!auth.loggedIn || !isExpectedAccount(auth, expectedHandle)) return false;
      if (!el) return true;
      return el.isConnected !== false && isPostField(el) && (Boolean(el.matches?.(".CodeMirror")) || isEditableElement(el));
    };

    if (!isPublishPage()) {
      return handoff("Open the platform's new post editor in this tab and retry.");
    }
    const bodyEl = selectComposer(cfg.bodySelectors);
    if (!bodyEl) {
      return handoff(cfg.videoFirst
        ? "Select a video on the platform first, then retry when the caption editor opens."
        : "Open and focus the empty post editor on this page and retry.");
    }
    const bodyGuard = () => isPostContextValid(bodyEl);
    const isCodeMirror = Boolean(bodyEl.matches?.(".CodeMirror"));
    // Fill the body first: never leave a title behind on a failed handoff.
    if (!fillEditor(bodyEl, body, bodyGuard)) {
      return handoff("The editor is not empty or did not accept the full draft. Check it before retrying.");
    }
    await new Promise((resolve) => setTimeout(resolve, 80));
    if (!bodyGuard()) {
      return handoff("The post editor changed while filling. Review the draft manually.");
    }
    if (!retainsText(bodyEl, body)) {
      return handoff(isCodeMirror
        ? "Could not verify the full Markdown draft in CodeMirror (it may be virtualized). Content may have been partially or fully written; review the editor before deciding whether to retry."
        : "The editor is not empty or did not accept the full draft. Check it before retrying.");
    }
    if (!bodyGuard()) {
      return handoff("The post editor changed while filling. Review the draft manually.");
    }
    const titleEl = title ? selectComposer(cfg.titleSelectors) : null;
    const titleFilled = Boolean(
      titleEl &&
      titleEl !== bodyEl &&
      await fillAndVerify(titleEl, title, () => bodyGuard() && isPostContextValid(titleEl))
    );
    if (!bodyGuard() || !retainsText(bodyEl, body)) {
      return handoff("The post editor changed while filling. Review the draft manually.", false, titleFilled);
    }
    const reason = title && !titleFilled
      ? "Body filled. Check the title and publish manually."
      : "Draft filled. Review and publish manually.";
    return handoff(reason, true, titleFilled);
  }

  function handlePublishPost(params) {
    const rawBody = params?.body ?? params?.content ?? params?.text;
    if (typeof rawBody !== "string" || !rawBody.trim() || rawBody.length > MAX_DRAFT_LENGTH) {
      throw new Error(`Expected a nonempty draft of up to ${MAX_DRAFT_LENGTH} characters.`);
    }

    const title = typeof params?.title === "string" ? params.title.trim() : "";
    const tagSuffix = formatTags(params?.tags);
    const mergeTitle = cfg.manualHandoff && !cfg.titleSelectors.length && title && title !== rawBody;
    const body = mergeTitle ? `${title}\n\n${rawBody}` : rawBody;
    const finalBody = tagSuffix ? `${body.trimEnd()}\n\n${tagSuffix}` : body;
    if (cfg.manualHandoff) return fillManualPost(cfg.titleSelectors.length ? title : "", finalBody, params?.expectedHandle);

    let titleEl = null;
    let titleFilled = false;
    if (title) {
      titleEl = queryFirstVisible(cfg.titleSelectors);
      if (titleEl && isEditableElement(titleEl) && !getElementText(titleEl).trim()) {
        titleFilled = fillEditor(titleEl, title);
      }
    }

    let bodyEl = null;
    const bodyCandidates = queryAllVisible(cfg.bodySelectors);
    for (const candidate of bodyCandidates) {
      if (candidate !== titleEl && isEditableElement(candidate)) {
        bodyEl = candidate;
        break;
      }
    }
    if (!bodyEl && document.activeElement && document.activeElement !== titleEl && isEditableElement(document.activeElement)) {
      bodyEl = document.activeElement;
    }

    const bodyFilled = bodyEl ? fillEditor(bodyEl, finalBody) : false;
    const drafted = bodyFilled || titleFilled;

    if (drafted) {
      showToast("Draft filled by SocialPilot — review and click Publish");
    }

    return {
      drafted,
      titleFilled,
      bodyFilled,
      externalUrl: location.href,
      humanHandoffRequired: true,
      reason: drafted
        ? "Draft filled by SocialPilot — review and click Publish."
        : "Focus an empty composer on this page and retry."
    };
  }

  function selectReply(params) {
    const postId = params?.externalPostId;
    if (typeof postId === "string" && postId.startsWith("https://") && postId !== pageReference()) return null;
    const candidates = queryAllVisible(cfg.replySelectors).filter(isEditableElement);
    const commentId = params?.externalCommentId;
    if (!commentId) {
      return candidates.length === 1 ? candidates[0] : candidates.find((el) => el === document.activeElement) || null;
    }
    const itemSelector = toSelectorList(cfg.commentItemSelectors).join(",");
    if (!itemSelector) return null;
    const items = queryAllVisible(cfg.commentItemSelectors);
    const targets = items.filter((item) => readComment(item)?.externalCommentId === commentId);
    if (targets.length !== 1) return null;
    const target = targets[0];
    const replies = candidates.filter((el) => el.closest?.(itemSelector) === target);
    return replies.length === 1 ? replies[0] : null;
  }

  async function handleReplyComment(params) {
    const replyText = params?.replyText ?? params?.text ?? params?.content ?? params?.body;
    if (typeof replyText !== "string" || !replyText.trim() || replyText.length > MAX_DRAFT_LENGTH) {
      throw new Error(`Expected a nonempty reply of up to ${MAX_DRAFT_LENGTH} characters.`);
    }

    if (cfg.manualHandoff) {
      const startHref = location.href;
      const replyEl = selectReply(params);
      const isReplyContextValid = () => {
        if (location.href !== startHref) return false;
        const auth = checkAuth();
        if (!auth.loggedIn || !isExpectedAccount(auth, params?.expectedHandle)) return false;
        return Boolean(replyEl) && replyEl.isConnected !== false && isEditableElement(replyEl);
      };
      if (!isReplyContextValid()) {
        return handoff("Open and focus the empty reply box for the original comment and retry.");
      }
      const filled = await fillAndVerify(replyEl, replyText, isReplyContextValid);
      if (!filled || !isReplyContextValid() || !retainsText(replyEl, replyText)) {
        return handoff("Open and focus the empty reply box for the original comment and retry.");
      }
      return handoff("Reply draft filled. Review and submit manually.", true);
    }

    let targetEl = null;
    if (document.hasFocus() && isEditableElement(document.activeElement)) {
      targetEl = document.activeElement;
    }
    if (!targetEl) {
      const candidates = queryAllVisible(cfg.replySelectors);
      targetEl = candidates.find((el) => isEditableElement(el) && !getElementText(el).trim()) || null;
    }

    const drafted = targetEl ? fillEditor(targetEl, replyText) : false;
    if (drafted) {
      showToast("Reply draft filled by SocialPilot — review and submit manually");
    }

    return {
      drafted,
      humanHandoffRequired: true,
      reason: drafted
        ? "Reply draft filled — review and submit manually."
        : "Focus an empty reply composer and retry."
    };
  }

  async function handleRequest(message) {
    if (message.platform && message.platform !== cfg.platform) throw new Error("The shared tab changed platform.");
    const info = checkAuth();
    if (message.method === "checkAuth") return info;
    if (!info.loggedIn || (!cfg.manualHandoff && hasCaptcha())) {
      const reason = info.reason || "Check login or verification in the shared tab.";
      return message.method === "syncComments"
        ? { humanHandoffRequired: true, reason }
        : handoff(reason, false, false, false);
    }
    if (cfg.manualHandoff && !isExpectedAccount(info, message.params?.expectedHandle)) {
      const reason = "The shared tab is signed in to a different account.";
      return message.method === "syncComments"
        ? { humanHandoffRequired: true, reason }
        : handoff(reason);
    }
    if (message.method === "syncComments") return handleSyncComments();
    if (message.method === "publishPost") return handlePublishPost(message.params || {});
    if (message.method === "replyComment") return handleReplyComment(message.params || {});
    throw new Error("Unsupported method.");
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !message || message.kind !== "platform") return;
    handleRequest(message).then(
      (data) => reply({ ok: true, data }),
      (err) => reply({ ok: false, error: String(err?.message || err) })
    );
    return true;
  });
}
