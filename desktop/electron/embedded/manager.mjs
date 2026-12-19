import fs from "node:fs";
import path from "node:path";
import { dialog, session, shell, WebContentsView } from "electron";
import { PLATFORM_BROWSER_CONFIG } from "./platforms.mjs";
import * as media from "./media.mjs";
import { fillDraftInView } from "./drafts.mjs";
import { checkAuthInView } from "./auth.mjs";
import { syncCommentsInView, handOffReply } from "./comments.mjs";
import { trustedPage } from "./handoff.mjs";

const VALID_PLATFORMS = new Set(Object.keys(PLATFORM_BROWSER_CONFIG));

function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function hostMatchesAllowed(urlString, allowedHosts) {
  try {
    const host = new URL(urlString).hostname.toLowerCase();
    return allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

function buildCleanChromeUserAgent(rawUa) {
  return String(rawUa || "")
    .replace(/\s*Electron\/[^\s]+/gi, "")
    .replace(/\s*SocialPilot\/[^\s]+/gi, "")
    .trim();
}

function normalizeBounds(bounds) {
  if (!bounds || typeof bounds !== "object") return null;
  const x = Math.max(0, Math.round(Number(bounds.x) || 0));
  const y = Math.max(0, Math.round(Number(bounds.y) || 0));
  const width = Math.max(0, Math.round(Number(bounds.width) || 0));
  const height = Math.max(0, Math.round(Number(bounds.height) || 0));
  if (width < 10 || height < 10) return null;
  return { x, y, width, height };
}

function normalizeAccountKey(accountKey) {
  if (typeof accountKey !== "string") return "default";
  const clean = accountKey.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
  return clean || "default";
}

function makeViewKey(platform, accountKey) {
  const ak = normalizeAccountKey(accountKey);
  return ak === "default" ? platform : `${platform}::${ak}`;
}

function makePartition(platform, accountKey) {
  const ak = normalizeAccountKey(accountKey);
  return ak === "default"
    ? `persist:socialpilot-${platform}`
    : `persist:socialpilot-${platform}-${ak}`;
}

export class EmbeddedBrowserManager {
  constructor(getMainWindow) {
    this.getMainWindow = getMainWindow;
    /** @type {Map<string, { platform: string, accountKey: string, viewKey: string, view: WebContentsView, url: string, title: string, loading: boolean, canGoBack: boolean, canGoForward: boolean }>} */
    this.views = new Map();
    this.activeViewKey = null;
    this.lastBounds = null;
  }

  isValidPlatform(platform) {
    return typeof platform === "string" && VALID_PLATFORMS.has(platform);
  }

  getState() {
    const loadedPlatforms = [];
    const meta = {};
    for (const [viewKey, entry] of this.views.entries()) {
      if (entry.view.webContents.isDestroyed()) continue;
      loadedPlatforms.push(viewKey);
      meta[viewKey] = {
        platform: entry.platform,
        accountKey: entry.accountKey,
        url: entry.url,
        title: entry.title,
        loading: entry.loading,
        canGoBack: entry.canGoBack,
        canGoForward: entry.canGoForward,
        zoomFactor: entry.zoomFactor ?? 1,
        zoomMode: entry.zoomMode ?? "auto",
      };
    }
    const activeEntry = this.activeViewKey ? this.views.get(this.activeViewKey) : null;
    return {
      activePlatform: activeEntry?.platform ?? null,
      activeViewKey: this.activeViewKey,
      loadedPlatforms,
      meta,
    };
  }

  emitState() {
    const win = this.getMainWindow();
    if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
    try {
      win.webContents.send("socialpilot:embedded-state", this.getState());
    } catch {
      // Ignore if renderer is closing.
    }
  }

  ensureView(platform, initialUrl, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      throw new Error(`Unsupported platform: ${String(platform)}`);
    }
    const ak = normalizeAccountKey(accountKey);
    const viewKey = makeViewKey(platform, ak);
    const existing = this.views.get(viewKey);
    if (existing && !existing.view.webContents.isDestroyed()) {
      return existing;
    }

    const cfg = PLATFORM_BROWSER_CONFIG[platform];
    const partition = makePartition(platform, ak);
    const ses = session.fromPartition(partition);

    // Allow common media/clipboard permissions inside trusted platform views while denying dangerous ones.
    ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
      const allowed = new Set(["clipboard-read", "clipboard-sanitized-write", "notifications", "fullscreen"]);
      callback(allowed.has(permission) && (!cfg.manualHandoff || (details.isMainFrame && trustedPage(cfg, details.requestingUrl))));
    });

    const view = new WebContentsView({
      webPreferences: {
        partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    const wc = view.webContents;
    const cleanUa = buildCleanChromeUserAgent(wc.getUserAgent());
    if (cleanUa) {
      wc.setUserAgent(cleanUa);
    }

    const targetUrl = isSafeHttpUrl(initialUrl) || cfg.homeUrl;
    const entry = {
      platform,
      accountKey: ak,
      viewKey,
      view,
      url: targetUrl,
      title: "",
      loading: true,
      canGoBack: false,
      canGoForward: false,
      zoomFactor: 1,
      zoomMode: "auto",
    };
    this.views.set(viewKey, entry);

    const syncNav = () => {
      if (wc.isDestroyed()) return;
      entry.url = wc.getURL() || entry.url;
      entry.title = wc.getTitle() || entry.title;
      entry.canGoBack = wc.navigationHistory.canGoBack();
      entry.canGoForward = wc.navigationHistory.canGoForward();
      this.applyZoom(entry);
      this.emitState();
    };

    wc.on("did-start-loading", () => {
      entry.loading = true;
      this.emitState();
    });
    wc.on("did-stop-loading", () => {
      entry.loading = false;
      syncNav();
    });
    wc.on("did-finish-load", () => {
      this.applyZoom(entry);
    });
    wc.on("did-navigate", syncNav);
    wc.on("did-navigate-in-page", syncNav);
    wc.on("page-title-updated", (_ev, title) => {
      entry.title = title || "";
      this.emitState();
    });

    // Handle popups (QR login / OAuth / new-tab editor) seamlessly within the same session partition.
    wc.setWindowOpenHandler(({ url: popupUrl }) => {
      const safe = isSafeHttpUrl(popupUrl);
      if (!safe) return { action: "deny" };
      if (hostMatchesAllowed(safe, cfg.allowedHosts)) {
        // Keep same-platform navigation inside the embedded view for smoother creator UX unless it's an OAuth/login popup.
        const isAuthPopup = /login|oauth|qr|passport|connect\.qq|open\.weixin/i.test(safe);
        if (!isAuthPopup) {
          wc.loadURL(safe).catch(() => {});
          return { action: "deny" };
        }
        return {
          action: "allow",
          overrideBrowserWindowOptions: {
            width: 520,
            height: 680,
            autoHideMenuBar: true,
            webPreferences: {
              partition,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
            },
          },
        };
      }
      shell.openExternal(safe).catch(() => {});
      return { action: "deny" };
    });

    wc.loadURL(targetUrl).catch(() => {});
    this.emitState();
    return entry;
  }

  attachIfNeeded(win, view) {
    const children = win.contentView.children;
    if (!children.includes(view)) {
      win.contentView.addChildView(view);
    }
  }

  detachView(win, view) {
    try {
      view.setVisible(false);
    } catch {
      // Ignore if view is already destroyed.
    }
    try {
      view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    } catch {
      // Ignore if view is already destroyed.
    }
    try {
      if (win && !win.isDestroyed() && win.contentView.children.includes(view)) {
        win.contentView.removeChildView(view);
      }
    } catch {
      // Ignore if already detached.
    }
  }

  show(platform, bounds, targetUrl, accountKey = "default") {
    const win = this.getMainWindow();
    if (!win || win.isDestroyed()) return { ok: false, error: "Main window unavailable" };
    if (!this.isValidPlatform(platform)) {
      return { ok: false, error: `Unsupported platform: ${String(platform)}` };
    }

    const viewKey = makeViewKey(platform, accountKey);
    const normalized = normalizeBounds(bounds) || this.lastBounds;
    if (normalized) {
      this.lastBounds = normalized;
    }

    // Detach any other visible views from the window contentView (keeps session/DOM alive).
    for (const [key, entry] of this.views.entries()) {
      if (key !== viewKey && !entry.view.webContents.isDestroyed()) {
        this.detachView(win, entry.view);
      }
    }

    const entry = this.ensureView(platform, targetUrl, accountKey);

    if (targetUrl) {
      const safe = isSafeHttpUrl(targetUrl);
      if (safe && entry.view.webContents.getURL() !== safe) {
        entry.view.webContents.loadURL(safe).catch(() => {});
      }
    }

    if (normalized) {
      this.attachIfNeeded(win, entry.view);
      entry.view.setBounds(normalized);
      this.applyZoom(entry);
      entry.view.setVisible(true);
    } else {
      this.detachView(win, entry.view);
    }

    this.activeViewKey = viewKey;
    this.emitState();
    return { ok: true, state: this.getState() };
  }

  applyZoom(entry) {
    if (!entry || entry.view.webContents.isDestroyed()) return;
    let targetFactor = entry.zoomFactor ?? 1;
    if ((entry.zoomMode ?? "auto") === "auto") {
      const cfg = PLATFORM_BROWSER_CONFIG[entry.platform];
      const designWidth = cfg?.minDesignWidth || 1280;
      const viewWidth = this.lastBounds?.width || 0;
      if (viewWidth > 0 && viewWidth < designWidth) {
        targetFactor = Math.max(
          0.7,
          Math.min(1, Math.floor(((viewWidth - 8) / designWidth) * 100) / 100)
        );
      } else {
        targetFactor = 1;
      }
    }
    entry.zoomFactor = targetFactor;
    try {
      const current = entry.view.webContents.getZoomFactor();
      if (Math.abs(current - targetFactor) > 0.005) {
        entry.view.webContents.setZoomFactor(targetFactor);
      }
    } catch {
      // Ignore transient zoom errors while loading.
    }
  }

  setZoom(platform, factorOrAuto, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      return { ok: false, error: `Unsupported platform: ${String(platform)}` };
    }
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) {
      return { ok: false, error: "Platform page is not open yet." };
    }
    if (factorOrAuto === "auto" || factorOrAuto == null) {
      entry.zoomMode = "auto";
      this.applyZoom(entry);
    } else {
      const num = Number(factorOrAuto);
      if (!Number.isFinite(num)) return { ok: false, error: "Invalid zoom factor" };
      entry.zoomMode = "manual";
      entry.zoomFactor = Math.max(0.6, Math.min(1.5, Math.round(num * 100) / 100));
      this.applyZoom(entry);
    }
    this.emitState();
    return { ok: true, zoomFactor: entry.zoomFactor, zoomMode: entry.zoomMode };
  }

  setBounds(bounds) {
    const normalized = normalizeBounds(bounds);
    if (!normalized) return { ok: true };
    this.lastBounds = normalized;
    if (!this.activeViewKey) return { ok: true };
    const win = this.getMainWindow();
    if (!win || win.isDestroyed()) return { ok: true };
    const entry = this.views.get(this.activeViewKey);
    if (
      entry &&
      !entry.view.webContents.isDestroyed() &&
      win.contentView.children.includes(entry.view)
    ) {
      const prevZoom = entry.zoomFactor;
      entry.view.setBounds(normalized);
      this.applyZoom(entry);
      entry.view.setVisible(true);
      if (prevZoom !== entry.zoomFactor) {
        this.emitState();
      }
    }
    return { ok: true };
  }

  hide() {
    const win = this.getMainWindow();
    for (const entry of this.views.values()) {
      if (!entry.view.webContents.isDestroyed()) {
        this.detachView(win, entry.view);
      }
    }
    this.activeViewKey = null;
    this.emitState();
    return { ok: true };
  }

  navigate(platform, rawUrl, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      return { ok: false, error: `Unsupported platform: ${String(platform)}` };
    }
    const safe = isSafeHttpUrl(rawUrl);
    if (!safe) return { ok: false, error: "Invalid URL" };
    const entry = this.ensureView(platform, safe, accountKey);
    entry.view.webContents.loadURL(safe).catch(() => {});
    return { ok: true };
  }

  reload(platform, accountKey = "default") {
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) return { ok: false, error: "View not loaded" };
    entry.view.webContents.reload();
    return { ok: true };
  }

  goBack(platform, accountKey = "default") {
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) return { ok: false, error: "View not loaded" };
    if (entry.view.webContents.navigationHistory.canGoBack()) {
      entry.view.webContents.navigationHistory.goBack();
    }
    return { ok: true };
  }

  goForward(platform, accountKey = "default") {
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) return { ok: false, error: "View not loaded" };
    if (entry.view.webContents.navigationHistory.canGoForward()) {
      entry.view.webContents.navigationHistory.goForward();
    }
    return { ok: true };
  }

  hibernate(platform, accountKey = "default") {
    const viewKey = this.views.has(platform) ? platform : makeViewKey(platform, accountKey);
    const win = this.getMainWindow();
    const entry = this.views.get(viewKey);
    if (!entry) return { ok: true };
    try {
      if (win && !win.isDestroyed()) {
        win.contentView.removeChildView(entry.view);
      }
    } catch {
      // Ignore if not attached.
    }
    try {
      if (!entry.view.webContents.isDestroyed()) {
        entry.view.webContents.close({ waitForBeforeUnload: false });
      }
    } catch {
      // Ignore close errors.
    }
    this.views.delete(viewKey);
    if (this.activeViewKey === viewKey) {
      this.activeViewKey = null;
    }
    this.emitState();
    return { ok: true, state: this.getState() };
  }

  destroyAll() {
    for (const viewKey of Array.from(this.views.keys())) {
      this.hibernate(viewKey);
    }
  }

  async pickFiles(kind = "any") {
    const win = this.getMainWindow();
    const filters =
      kind === "video"
        ? [{ name: "Videos", extensions: ["mp4", "mov", "mkv", "webm", "avi", "flv", "m4v"] }]
        : kind === "image"
          ? [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }]
          : [
              {
                name: "Videos & Images",
                extensions: ["mp4", "mov", "mkv", "webm", "avi", "png", "jpg", "jpeg", "webp", "gif"],
              },
            ];
    const result = await dialog.showOpenDialog(win ?? undefined, {
      title: kind === "video" ? "Select Video" : kind === "image" ? "Select Images" : "Select Media Files",
      properties: kind === "video" ? ["openFile"] : ["openFile", "multiSelections"],
      filters,
    });
    if (result.canceled) {
      return { ok: true, canceled: true, paths: [] };
    }
    return { ok: true, canceled: false, paths: result.filePaths };
  }

  async openPlatform(platform, targetUrl, accountKey = "default") {
    const win = this.getMainWindow();
    if (!win || win.isDestroyed()) {
      return { ok: false, error: "Main window unavailable" };
    }
    if (!this.isValidPlatform(platform)) {
      return { ok: false, error: `Unsupported platform: ${String(platform)}` };
    }

    const cfg = PLATFORM_BROWSER_CONFIG[platform];
    const desiredUrl = isSafeHttpUrl(targetUrl) || cfg.publishUrl || cfg.homeUrl;
    const viewKey = makeViewKey(platform, accountKey);

    if (win.isMinimized()) {
      win.restore();
    }
    win.show();
    win.focus();

    let bounds = this.lastBounds;
    if (!bounds) {
      const contentBounds = win.getContentBounds();
      const sidebarW = 240;
      const topBarH = 108;
      bounds = normalizeBounds({
        x: sidebarW,
        y: topBarH,
        width: Math.max(640, contentBounds.width - sidebarW - 16),
        height: Math.max(460, contentBounds.height - topBarH - 16),
      });
    }

    const existing = this.views.get(viewKey);
    const currentUrl =
      existing && !existing.view.webContents.isDestroyed()
        ? existing.view.webContents.getURL() || ""
        : "";
    const shouldNavigate =
      !existing ||
      existing.view.webContents.isDestroyed() ||
      (targetUrl ? currentUrl !== desiredUrl : !currentUrl || currentUrl === "about:blank") ||
      (!targetUrl && cfg.manualHandoff && trustedPage(cfg, currentUrl) && !trustedPage(cfg, currentUrl, true));

    this.show(platform, bounds, shouldNavigate ? desiredUrl : undefined, accountKey);

    const entry = this.views.get(viewKey);
    if (!entry || entry.view.webContents.isDestroyed()) {
      return { ok: false, error: "Failed to initialize embedded browser view." };
    }

    const wc = entry.view.webContents;
    if (wc.isLoading() || shouldNavigate) {
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          wc.removeListener("did-stop-loading", finish);
          wc.removeListener("did-fail-load", finish);
          resolve();
        };
        const timer = setTimeout(finish, 15000);
        wc.once("did-stop-loading", finish);
        wc.once("did-fail-load", finish);
        if (!wc.isLoading() && !shouldNavigate) {
          finish();
        }
      });
    }

    return { ok: true, url: wc.getURL() || desiredUrl };
  }

  getTargetFrames(wc) {
    return media.getTargetFrames(wc);
  }

  async waitForEditorReady(wc, selectors, timeoutMs = 15000) {
    return media.waitForEditorReady(this, wc, selectors, timeoutMs);
  }

  async injectFilesViaCdp(wc, filePaths, options = {}) {
    return media.injectFilesViaCdp(wc, filePaths, options);
  }

  async runInTargetFrames(wc, script) {
    return media.runInTargetFrames(this, wc, script);
  }

  async uploadBilibiliCover(wc, coverPath, cover43Path) {
    return media.uploadBilibiliCover(this, wc, coverPath, cover43Path);
  }

  async uploadXiaohongshuCover(wc, coverPath) {
    return media.uploadXiaohongshuCover(this, wc, coverPath);
  }

  async fillDraft(platform, draft, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      return { ok: false, error: `Unsupported platform: ${String(platform)}` };
    }
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) {
      return { ok: false, error: "Platform page is not open yet." };
    }

    const cfg = PLATFORM_BROWSER_CONFIG[platform];
    const wc = entry.view.webContents;
    return fillDraftInView(this, platform, draft, wc, cfg);
  }

  async checkAuth(platform, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      return { ok: false, loggedIn: false, error: `Unsupported platform: ${String(platform)}` };
    }
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) {
      return { ok: true, loggedIn: false, loaded: false };
    }
    const cfg = PLATFORM_BROWSER_CONFIG[platform];
    return checkAuthInView(platform, entry.view.webContents, cfg);
  }

  async syncComments(platform, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      return { ok: false, comments: [], error: `Unsupported platform: ${String(platform)}` };
    }
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) {
      return { ok: false, comments: [], error: "Platform page is not open yet." };
    }
    const cfg = PLATFORM_BROWSER_CONFIG[platform];
    return syncCommentsInView(platform, entry.view.webContents, cfg);
  }

  async replyComment(platform, target, replyText, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      return { ok: false, error: `Unsupported platform: ${String(platform)}` };
    }
    const cfg = PLATFORM_BROWSER_CONFIG[platform];
    const targetUrl = isSafeHttpUrl(target?.externalPostId);
    if (cfg.manualHandoff && !targetUrl && /^(?:[a-z][\w+.-]*:|\/\/)/i.test(target?.externalPostId?.trim())) {
      return { ok: false, error: "Invalid comment page URL." };
    }
    const url = targetUrl || cfg.commentsUrl || cfg.homeUrl;
    return handOffReply(this, platform, url, replyText, accountKey, cfg);
  }

  getLoadedEntry(platform, accountKey = "default") {
    if (!this.isValidPlatform(platform)) {
      return { ok: false, error: `Unsupported platform: ${String(platform)}` };
    }
    const entry = this.views.get(makeViewKey(platform, accountKey));
    if (!entry || entry.view.webContents.isDestroyed()) {
      return { ok: false, error: "Platform page is not open yet." };
    }
    const cfg = PLATFORM_BROWSER_CONFIG[platform];
    if (cfg.manualHandoff && !trustedPage(cfg, entry.view.webContents.getURL())) {
      return { ok: false, error: "Sign in and open the platform page first." };
    }
    return { ok: true, entry };
  }

  async readPage(platform, options = {}, accountKey = "default") {
    const resolved = this.getLoadedEntry(platform, accountKey);
    if (!resolved.ok) return resolved;
    const wc = resolved.entry.view.webContents;
    const opts = {
      selector: typeof options?.selector === "string" && options.selector.trim() ? options.selector.trim() : null,
      maxTextLength: Number.isFinite(Number(options?.maxTextLength))
        ? Math.min(Math.max(Math.floor(Number(options.maxTextLength)), 200), 100000)
        : 15000,
      includeImages: options?.includeImages !== false,
      includeLinks: options?.includeLinks !== false,
      includeInteractive: Boolean(options?.includeInteractive),
      includeHtml: Boolean(options?.includeHtml),
    };
    try {
      const data = await wc.executeJavaScript(`(() => {
        const opts = ${JSON.stringify(opts)};
        const root = opts.selector ? document.querySelector(opts.selector) : document.body;
        if (!root) {
          return { ok: false, error: "Selector not found: " + opts.selector, url: location.href, title: document.title || "" };
        }
        const meta = {};
        for (const key of ["description", "og:title", "og:description", "og:image"]) {
          const el = document.querySelector('meta[name="' + key + '"], meta[property="' + key + '"]');
          const content = el && el.getAttribute("content");
          if (content) meta[key] = content.trim();
        }
        const rawText = (root.innerText || root.textContent || "").replace(/\\r\\n/g, "\\n").replace(/\\n{3,}/g, "\\n\\n").trim();
        const totalTextLength = rawText.length;
        const truncated = totalTextLength > opts.maxTextLength;
        const text = truncated ? rawText.slice(0, opts.maxTextLength) : rawText;

        const images = [];
        if (opts.includeImages) {
          const seenImg = new Set();
          for (const img of root.querySelectorAll("img")) {
            const src = img.currentSrc || img.src || img.getAttribute("data-src") || "";
            if (!src || src.startsWith("data:") || seenImg.has(src)) continue;
            const rect = img.getBoundingClientRect();
            const w = Math.round(img.naturalWidth || rect.width || 0);
            const h = Math.round(img.naturalHeight || rect.height || 0);
            if (w > 0 && h > 0 && w < 48 && h < 48) continue;
            seenImg.add(src);
            images.push({ src, alt: (img.alt || "").trim().slice(0, 120), width: w, height: h });
            if (images.length >= 50) break;
          }
          if (images.length < 50) {
            for (const el of root.querySelectorAll('[style*="background-image"]')) {
              const bg = el.style && el.style.backgroundImage;
              if (!bg) continue;
              const m = bg.match(/url\\(["']?(https?:\\/\\/[^"')]+)["']?\\)/i);
              if (!m || seenImg.has(m[1])) continue;
              const rect = el.getBoundingClientRect();
              if (rect.width < 60 || rect.height < 60) continue;
              seenImg.add(m[1]);
              images.push({ src: m[1], alt: "", width: Math.round(rect.width), height: Math.round(rect.height) });
              if (images.length >= 50) break;
            }
          }
        }

        const links = [];
        if (opts.includeLinks) {
          const seenHref = new Set();
          for (const a of root.querySelectorAll("a[href]")) {
            const href = a.href || "";
            if (!href || href.startsWith("javascript:") || seenHref.has(href)) continue;
            const label = (a.innerText || a.textContent || a.getAttribute("aria-label") || "").replace(/\\s+/g, " ").trim().slice(0, 120);
            seenHref.add(href);
            links.push({ text: label, href });
            if (links.length >= 80) break;
          }
        }

        const result = {
          ok: true,
          url: location.href,
          title: document.title || "",
          meta,
          text,
          totalTextLength,
          truncated,
          images,
          links,
        };

        if (opts.includeInteractive) {
          const interactive = [];
          const nodes = root.querySelectorAll('a[href], button, input, textarea, select, [role="button"], [contenteditable="true"]');
          for (const el of nodes) {
            const rects = typeof el.getClientRects === "function" ? el.getClientRects() : [];
            if (!rects.length) continue;
            const st = window.getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden" || st.opacity === "0") continue;
            const tag = el.tagName.toLowerCase();
            const label = (el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 80);
            const idPart = el.id ? "#" + el.id : "";
            const clsPart = typeof el.className === "string" && el.className.trim()
              ? "." + el.className.trim().split(/\\s+/).slice(0, 2).join(".")
              : "";
            interactive.push({
              tag,
              role: el.getAttribute("role") || null,
              type: el.getAttribute("type") || null,
              text: label,
              placeholder: el.getAttribute("placeholder") || null,
              ariaLabel: el.getAttribute("aria-label") || null,
              selector: idPart || (tag + clsPart),
            });
            if (interactive.length >= 80) break;
          }
          result.interactive = interactive;
        }

        if (opts.includeHtml) {
          const rawHtml = opts.selector ? root.outerHTML : root.innerHTML;
          result.html = rawHtml.length > opts.maxTextLength ? rawHtml.slice(0, opts.maxTextLength) : rawHtml;
        }

        return result;
      })()`);
      return data && typeof data === "object" ? data : { ok: false, error: "Empty page read result" };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async captureScreenshot(platform, options = {}, accountKey = "default") {
    const resolved = this.getLoadedEntry(platform, accountKey);
    if (!resolved.ok) return resolved;
    const wc = resolved.entry.view.webContents;
    const format = options?.format === "jpeg" ? "jpeg" : "png";
    const quality = Number.isFinite(Number(options?.quality))
      ? Math.min(Math.max(Math.floor(Number(options.quality)), 10), 100)
      : 85;
    const includeBase64 = options?.includeBase64 !== false;
    const savePath = typeof options?.savePath === "string" && options.savePath.trim() ? options.savePath.trim() : null;

    try {
      let image = await wc.capturePage();
      if (!image || image.isEmpty()) {
        const current = PLATFORM_BROWSER_CONFIG[platform].manualHandoff ? wc.getURL() : undefined;
        await this.openPlatform(platform, current, accountKey);
        await new Promise((r) => setTimeout(r, 350));
        image = await wc.capturePage();
      }
      if (!image || image.isEmpty()) {
        return { ok: false, error: "Captured screenshot is empty (view may be hidden or minimized)." };
      }
      const size = image.getSize();
      const buffer = format === "jpeg" ? image.toJPEG(quality) : image.toPNG();
      const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
      let resolvedSavePath = null;
      if (savePath) {
        resolvedSavePath = path.resolve(savePath);
        fs.mkdirSync(path.dirname(resolvedSavePath), { recursive: true });
        fs.writeFileSync(resolvedSavePath, buffer);
      }
      return {
        ok: true,
        url: wc.getURL(),
        format,
        mimeType,
        width: size.width,
        height: size.height,
        byteLength: buffer.length,
        ...(resolvedSavePath ? { savePath: resolvedSavePath } : {}),
        ...(includeBase64 ? { base64: buffer.toString("base64") } : {}),
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async interact(platform, action = {}, accountKey = "default") {
    const resolved = this.getLoadedEntry(platform, accountKey);
    if (!resolved.ok) return resolved;
    const wc = resolved.entry.view.webContents;
    const type = action?.type;
    if (PLATFORM_BROWSER_CONFIG[platform].manualHandoff && !["scroll", "wait"].includes(type)) {
      return { ok: false, error: "Use draft filling and review the result manually on this platform." };
    }

    try {
      if (type === "press") {
        const key = typeof action.key === "string" ? action.key.trim() : "";
        if (!key) return { ok: false, error: "Missing key for press action." };
        wc.sendInputEvent({ type: "keyDown", keyCode: key });
        if (key.length === 1) {
          wc.sendInputEvent({ type: "char", keyCode: key });
        }
        wc.sendInputEvent({ type: "keyUp", keyCode: key });
        return { ok: true, action: "press", key, url: wc.getURL() };
      }

      if (type === "wait") {
        const timeoutMs = Number.isFinite(Number(action.timeoutMs))
          ? Math.min(Math.max(Math.floor(Number(action.timeoutMs)), 100), 30000)
          : 5000;
        const selector = typeof action.selector === "string" && action.selector.trim() ? action.selector.trim() : null;
        const text = typeof action.text === "string" && action.text.trim() ? action.text.trim() : null;
        if (!selector && !text) {
          await new Promise((r) => setTimeout(r, timeoutMs));
          return { ok: true, action: "wait", waitedMs: timeoutMs, url: wc.getURL() };
        }
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
          if (wc.isDestroyed()) return { ok: false, error: "View was closed while waiting." };
          const matched = await wc.executeJavaScript(`(() => {
            const sel = ${JSON.stringify(selector)};
            const txt = ${JSON.stringify(text)};
            if (sel) {
              const el = document.querySelector(sel);
              if (!el || !el.getClientRects().length) return false;
              const st = window.getComputedStyle(el);
              if (st.display === "none" || st.visibility === "hidden" || st.opacity === "0") return false;
              if (txt) return (el.innerText || el.textContent || "").includes(txt);
              return true;
            }
            return (document.body && (document.body.innerText || "").includes(txt)) || false;
          })()`);
          if (matched) {
            return { ok: true, action: "wait", matched: true, url: wc.getURL() };
          }
          await new Promise((r) => setTimeout(r, 250));
        }
        return { ok: false, action: "wait", matched: false, error: "Timed out waiting for condition.", url: wc.getURL() };
      }

      if (type === "click") {
        const payload = {
          selector: typeof action.selector === "string" && action.selector.trim() ? action.selector.trim() : null,
          text: typeof action.text === "string" && action.text.trim() ? action.text.trim() : null,
          index: Number.isFinite(Number(action.index)) ? Math.max(0, Math.floor(Number(action.index))) : 0,
        };
        if (!payload.selector && !payload.text) {
          return { ok: false, error: "Provide selector or text for click action." };
        }
        const res = await wc.executeJavaScript(`(() => {
          const p = ${JSON.stringify(payload)};
          const isVisible = (el) => {
            if (!el || typeof el.getClientRects !== "function" || !el.getClientRects().length) return false;
            const st = window.getComputedStyle(el);
            return st.display !== "none" && st.visibility !== "hidden" && st.opacity !== "0";
          };
          let candidates = [];
          if (p.selector) {
            candidates = Array.from(document.querySelectorAll(p.selector)).filter(isVisible);
            if (p.text) {
              candidates = candidates.filter((el) => (el.innerText || el.textContent || "").includes(p.text));
            }
          } else if (p.text) {
            const all = Array.from(document.querySelectorAll('a, button, [role="button"], span, div, li, label'));
            candidates = all.filter((el) => {
              if (!isVisible(el)) return false;
              const t = (el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim();
              return t === p.text || (t.includes(p.text) && t.length <= p.text.length + 40);
            });
          }
          const target = candidates[p.index];
          if (!target) return { ok: false, error: "Target element not found." };
          target.scrollIntoView({ block: "center", inline: "center" });
          target.click();
          return {
            ok: true,
            action: "click",
            matchedCount: candidates.length,
            tag: target.tagName.toLowerCase(),
            text: (target.innerText || target.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 120),
            url: location.href,
          };
        })()`);
        return res;
      }

      if (type === "type") {
        const payload = {
          selector: typeof action.selector === "string" && action.selector.trim() ? action.selector.trim() : null,
          text: typeof action.text === "string" ? action.text : "",
          clear: action.clear !== false,
          pressEnter: Boolean(action.pressEnter),
        };
        const res = await wc.executeJavaScript(`(() => {
          const p = ${JSON.stringify(payload)};
          const el = p.selector ? document.querySelector(p.selector) : document.activeElement;
          if (!el || el === document.body) return { ok: false, error: "Editable element not found." };
          el.scrollIntoView({ block: "center", inline: "center" });
          el.focus();
          const tag = el.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA") {
            const nextVal = p.clear ? p.text : (el.value || "") + p.text;
            const proto = tag === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
            const desc = Object.getOwnPropertyDescriptor(proto, "value");
            if (desc && typeof desc.set === "function") desc.set.call(el, nextVal);
            else el.value = nextVal;
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          } else if (el.isContentEditable) {
            if (p.clear) el.textContent = "";
            document.execCommand("insertText", false, p.text);
            el.dispatchEvent(new Event("input", { bubbles: true }));
          } else {
            return { ok: false, error: "Matched element is not editable." };
          }
          if (p.pressEnter) {
            el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
            el.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
          }
          return { ok: true, action: "type", tag: tag.toLowerCase(), url: location.href };
        })()`);
        return res;
      }

      if (type === "scroll") {
        const payload = {
          selector: typeof action.selector === "string" && action.selector.trim() ? action.selector.trim() : null,
          deltaY: Number.isFinite(Number(action.deltaY)) ? Number(action.deltaY) : 600,
          x: Number.isFinite(Number(action.x)) ? Number(action.x) : null,
          y: Number.isFinite(Number(action.y)) ? Number(action.y) : null,
          to: action.to === "top" || action.to === "bottom" ? action.to : null,
        };
        const res = await wc.executeJavaScript(`(() => {
          const p = ${JSON.stringify(payload)};
          const container = p.selector ? document.querySelector(p.selector) : null;
          if (p.selector && !container) return { ok: false, error: "Scroll container not found: " + p.selector };
          if (container) {
            if (p.to === "top") container.scrollTop = 0;
            else if (p.to === "bottom") container.scrollTop = container.scrollHeight;
            else if (p.y !== null) container.scrollTo(p.x ?? container.scrollLeft, p.y);
            else container.scrollBy(p.x ?? 0, p.deltaY);
            return {
              ok: true,
              action: "scroll",
              scrollTop: Math.round(container.scrollTop),
              scrollHeight: Math.round(container.scrollHeight),
              clientHeight: Math.round(container.clientHeight),
              url: location.href,
            };
          }
          if (p.to === "top") window.scrollTo(0, 0);
          else if (p.to === "bottom") window.scrollTo(0, document.documentElement.scrollHeight);
          else if (p.y !== null) window.scrollTo(p.x ?? window.scrollX, p.y);
          else window.scrollBy(p.x ?? 0, p.deltaY);
          return {
            ok: true,
            action: "scroll",
            scrollTop: Math.round(window.scrollY),
            scrollHeight: Math.round(document.documentElement.scrollHeight),
            clientHeight: Math.round(window.innerHeight),
            url: location.href,
          };
        })()`);
        return res;
      }

      return { ok: false, error: `Unsupported interact action type: ${String(type)}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async evaluate(platform, script, accountKey = "default") {
    const resolved = this.getLoadedEntry(platform, accountKey);
    if (!resolved.ok) return resolved;
    if (PLATFORM_BROWSER_CONFIG[platform].manualHandoff) {
      return { ok: false, error: "Custom scripts are disabled on manual-review platforms." };
    }
    if (typeof script !== "string" || !script.trim()) {
      return { ok: false, error: "Missing script to evaluate." };
    }
    const wc = resolved.entry.view.webContents;
    try {
      const value = await wc.executeJavaScript(`(async () => {
        return await (${script});
      })()`);
      return { ok: true, url: wc.getURL(), value: value === undefined ? null : value };
    } catch (err) {
      try {
        const value = await wc.executeJavaScript(`(async () => {
          ${script}
        })()`);
        return { ok: true, url: wc.getURL(), value: value === undefined ? null : value };
      } catch (innerErr) {
        return {
          ok: false,
          url: wc.getURL(),
          error: innerErr instanceof Error ? innerErr.message : err instanceof Error ? err.message : String(err),
        };
      }
    }
  }
}
