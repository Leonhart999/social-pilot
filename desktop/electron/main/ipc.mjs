import { app, BrowserWindow, clipboard, ipcMain, shell } from "electron";
import { runtime, getAllowedOrigin, isSafeExternalUrl } from "./runtime.mjs";
import { getEmbeddedManager } from "./embedded-adapter.mjs";

let ipcRegistered = false;

export function registerIpcHandlers() {
  if (ipcRegistered) return;
  ipcRegistered = true;

  function assertAllowedSender(event) {
    const allowedOrigin = getAllowedOrigin();
    const senderUrl = event?.senderFrame?.url;
    if (!allowedOrigin || typeof senderUrl !== "string" || !senderUrl) {
      throw new Error("Unauthorized IPC sender");
    }
    let senderOrigin;
    try {
      senderOrigin = new URL(senderUrl).origin;
    } catch {
      throw new Error("Unauthorized IPC sender");
    }
    if (senderOrigin !== allowedOrigin) {
      throw new Error("Unauthorized IPC sender");
    }
  }

  ipcMain.handle("socialpilot:get-info", (event) => {
    assertAllowedSender(event);
    return {
      version: app.getVersion(),
      platform: process.platform,
      port: runtime.runningServer?.port ?? null,
      url: runtime.runningServer?.url ?? null,
      isPackaged: app.isPackaged,
      runtime: "electron",
    };
  });

  ipcMain.handle("socialpilot:open-external", async (event, rawUrl) => {
    assertAllowedSender(event);
    const safeUrl = isSafeExternalUrl(rawUrl);
    if (!safeUrl) {
      return { ok: false, error: "Only http:// and https:// URLs are allowed" };
    }
    await shell.openExternal(safeUrl);
    return { ok: true };
  });

  ipcMain.handle("socialpilot:copy-text", (event, text) => {
    assertAllowedSender(event);
    if (typeof text !== "string") {
      return { ok: false, error: "Text must be a string" };
    }
    clipboard.writeText(text);
    return { ok: true };
  });

  ipcMain.handle("socialpilot:set-titlebar-theme", (event) => {
    assertAllowedSender(event);
    return { ok: true };
  });

  ipcMain.handle("socialpilot:window:minimize", (event) => {
    assertAllowedSender(event);
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) {
      win.minimize();
    }
    return { ok: true };
  });

  ipcMain.handle("socialpilot:window:toggle-maximize", (event) => {
    assertAllowedSender(event);
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win.isDestroyed()) {
      return { ok: false, isMaximized: false };
    }
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
    return { ok: true, isMaximized: win.isMaximized() };
  });

  ipcMain.handle("socialpilot:window:is-maximized", (event) => {
    assertAllowedSender(event);
    const win = BrowserWindow.fromWebContents(event.sender);
    return Boolean(win && !win.isDestroyed() && win.isMaximized());
  });

  ipcMain.handle("socialpilot:window:close", (event) => {
    assertAllowedSender(event);
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && !win.isDestroyed()) {
      win.close();
    }
    return { ok: true };
  });

  ipcMain.handle("socialpilot:embedded:show", (event, platform, bounds, url, accountKey) => {
    assertAllowedSender(event);
    return getEmbeddedManager().show(platform, bounds, url, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:hide", (event) => {
    assertAllowedSender(event);
    return getEmbeddedManager().hide();
  });

  ipcMain.handle("socialpilot:embedded:set-bounds", (event, bounds) => {
    assertAllowedSender(event);
    return getEmbeddedManager().setBounds(bounds);
  });

  ipcMain.handle("socialpilot:embedded:set-zoom", (event, platform, factor, accountKey) => {
    assertAllowedSender(event);
    return getEmbeddedManager().setZoom(platform, factor, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:navigate", (event, platform, url, accountKey) => {
    assertAllowedSender(event);
    return getEmbeddedManager().navigate(platform, url, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:reload", (event, platform, accountKey) => {
    assertAllowedSender(event);
    return getEmbeddedManager().reload(platform, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:go-back", (event, platform, accountKey) => {
    assertAllowedSender(event);
    return getEmbeddedManager().goBack(platform, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:go-forward", (event, platform, accountKey) => {
    assertAllowedSender(event);
    return getEmbeddedManager().goForward(platform, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:hibernate", (event, platform, accountKey) => {
    assertAllowedSender(event);
    return getEmbeddedManager().hibernate(platform, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:get-state", (event) => {
    assertAllowedSender(event);
    return getEmbeddedManager().getState();
  });

  ipcMain.handle("socialpilot:embedded:fill-draft", async (event, platform, draft, accountKey) => {
    assertAllowedSender(event);
    return await getEmbeddedManager().fillDraft(platform, draft, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:sync-comments", async (event, platform, accountKey) => {
    assertAllowedSender(event);
    return await getEmbeddedManager().syncComments(platform, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:check-auth", async (event, platform, accountKey) => {
    assertAllowedSender(event);
    return await getEmbeddedManager().checkAuth(platform, accountKey);
  });

  ipcMain.handle("socialpilot:embedded:pick-files", async (event, kind) => {
    assertAllowedSender(event);
    return await getEmbeddedManager().pickFiles(kind);
  });
}
