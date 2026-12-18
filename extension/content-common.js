function installPlatform(cfg) {
  const MAX_DRAFT_LENGTH = 20000;
  const MAX_COMMENTS = 100;
  const TOAST_ID = "socialpilot-toast";
  const DEFAULT_CAPTCHA_SELECTORS = [
    "iframe[src*='captcha' i]",
    "[class*='captcha' i]"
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
    const fingerprint = `${location.href}|${authorHandle}|${body}`;
    return `dom-${cfg.platform}-${fnv1aHash(fingerprint)}`;
  }

  function checkAuth() {
    const authSelectors = toSelectorList(cfg.authSelectors || cfg.profile);
    const profile = queryFirstVisible(authSelectors);
    const altText =
      profile?.tagName === "IMG"
        ? (profile.getAttribute("alt") || "").trim()
        : (profile?.textContent || "").trim();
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

  function isEditableElement(el) {
    if (!el || !isVisible(el)) return false;
    if (el.closest?.('[role="search"]')) return false;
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

  function getElementText(el) {
    if (!el) return "";
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      return el.value || "";
    }
    return el.innerText || el.textContent || "";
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
    el.focus();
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

  function fillContentEditable(el, text) {
    el.focus();

    // Strategy 1: ClipboardEvent paste (best compatibility with Draft.js, Quill, TipTap, ProseMirror).
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", text);
      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt
      });
      el.dispatchEvent(pasteEvent);
    } catch {
      // Fall through to execCommand / direct insertion.
    }

    if (getElementText(el).trim().length > 0) {
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    // Strategy 2: execCommand('insertText') fallback.
    try {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      document.execCommand("insertText", false, text);
    } catch {
      // Fall through to direct textContent + InputEvent.
    }

    if (getElementText(el).trim().length > 0) {
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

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

  function fillEditor(el, text) {
    if (!isEditableElement(el)) return false;
    if (getElementText(el).trim().length > 0) return false;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      setNativeInputValue(el, text);
      return getElementText(el).trim().length > 0;
    }
    return fillContentEditable(el, text);
  }

  function formatTags(tags) {
    if (!Array.isArray(tags) || !tags.length) return "";
    const template = typeof cfg.tagFormat === "string" && cfg.tagFormat.includes("tag")
      ? cfg.tagFormat
      : "#tag#";
    const formatted = tags
      .map((raw) => String(raw || "").trim().replace(/^#+|#+$/g, ""))
      .filter(Boolean)
      .map((clean) => template.replace("tag", clean));
    return formatted.join(" ");
  }

  function handleSyncComments() {
    const receivedAt = new Date().toISOString();
    const externalPostId = location.href;
    const externalPostTitle = document.title ? document.title.trim().slice(0, 200) : undefined;
    const seenIds = new Set();
    const comments = [];

    const itemNodes = queryAllVisible(cfg.commentItemSelectors);
    if (itemNodes.length > 0) {
      for (const item of itemNodes) {
        if (comments.length >= MAX_COMMENTS) break;
        const bodyEl = queryFirstVisible(cfg.commentBodySelectors || cfg.comments, item);
        const body = (bodyEl ? bodyEl.innerText || bodyEl.textContent : item.innerText || item.textContent || "")
          .trim()
          .slice(0, 2000);
        if (!body) continue;

        const authorEl = queryFirstVisible(cfg.commentAuthorSelectors, item);
        const authorName = (authorEl?.textContent || "").trim().slice(0, 80) || "Unknown";
        const authorHandle = extractHandleFromElement(authorEl) || authorName;
        const externalCommentId = extractCommentId(item, authorHandle, body);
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
    } else {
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

  function handlePublishPost(params) {
    const rawBody = params?.body ?? params?.content ?? params?.text;
    if (typeof rawBody !== "string" || !rawBody.trim() || rawBody.length > MAX_DRAFT_LENGTH) {
      throw new Error(`Expected a nonempty draft of up to ${MAX_DRAFT_LENGTH} characters.`);
    }

    const title = typeof params?.title === "string" ? params.title.trim() : "";
    const tagSuffix = formatTags(params?.tags);
    const finalBody = tagSuffix ? `${rawBody.trimEnd()}\n\n${tagSuffix}` : rawBody;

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

  function handleReplyComment(params) {
    const replyText = params?.replyText ?? params?.text ?? params?.content ?? params?.body;
    if (typeof replyText !== "string" || !replyText.trim() || replyText.length > MAX_DRAFT_LENGTH) {
      throw new Error(`Expected a nonempty reply of up to ${MAX_DRAFT_LENGTH} characters.`);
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

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !message || message.kind !== "platform") return;
    try {
      const info = checkAuth();
      if (message.method === "checkAuth") {
        reply({ ok: true, data: info });
        return;
      }
      if (!info.loggedIn || hasCaptcha()) {
        reply({
          ok: true,
          data: {
            humanHandoffRequired: true,
            reason: "Check login or verification in the tab."
          }
        });
        return;
      }
      if (message.method === "syncComments") {
        reply({ ok: true, data: handleSyncComments() });
        return;
      }
      if (message.method === "publishPost") {
        reply({ ok: true, data: handlePublishPost(message.params || {}) });
        return;
      }
      if (message.method === "replyComment") {
        reply({ ok: true, data: handleReplyComment(message.params || {}) });
        return;
      }
      throw new Error("Unsupported method.");
    } catch (err) {
      reply({ ok: false, error: String(err?.message || err) });
    }
  });
}
