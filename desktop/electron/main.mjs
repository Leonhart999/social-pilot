import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  shell,
  Tray,
} from "electron";

const isSmokeTest = process.argv.includes("--smoke-test");

const DEFAULT_WINDOW_STATE = Object.freeze({
  width: 1360,
  height: 860,
  x: undefined,
  y: undefined,
  isMaximized: false,
});
const MIN_WINDOW_WIDTH = 1024;
const MIN_WINDOW_HEIGHT = 680;
const WINDOW_STATE_SAVE_DEBOUNCE_MS = 300;
const SMOKE_TEST_LOAD_TIMEOUT_MS = 15000;

let mainWindow = null;
let tray = null;
let runningServer = null;
let isQuitting = false;
let isSmokeTesting = false;
let cleanupPromise = null;
let cleanupCompleted = false;
let ipcRegistered = false;
let windowStateTimer = null;
let lastKnownWindowState = { ...DEFAULT_WINDOW_STATE };

const gotLock = isSmokeTest ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
  return true;
}

if (!isSmokeTest) {
  app.on("second-instance", () => {
    focusMainWindow();
  });
}

function isSafeExternalUrl(rawUrl) {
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

function resolveIconPath(appRoot) {
  const candidates = [
    path.join(appRoot, "desktop", "electron", "icon.png"),
    path.join(appRoot, "desktop", "electron", "icon.ico"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function createFallbackTrayIcon() {
  const size = 16;
  const buffer = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      const isCorner =
        (x === 0 || x === size - 1) && (y === 0 || y === size - 1);
      if (isCorner) {
        buffer[offset] = 0;
        buffer[offset + 1] = 0;
        buffer[offset + 2] = 0;
        buffer[offset + 3] = 0;
        continue;
      }
      const isInnerDot = x >= 5 && x <= 10 && y >= 5 && y <= 10;
      if (isInnerDot) {
        buffer[offset] = 248;
        buffer[offset + 1] = 250;
        buffer[offset + 2] = 252;
        buffer[offset + 3] = 255;
      } else {
        buffer[offset] = 37;
        buffer[offset + 1] = 99;
        buffer[offset + 2] = 235;
        buffer[offset + 3] = 255;
      }
    }
  }
  return nativeImage.createFromBitmap(buffer, { width: size, height: size });
}

function resolveTrayImage(appRoot) {
  const iconPath = resolveIconPath(appRoot);
  if (iconPath) {
    const loaded = nativeImage.createFromPath(iconPath);
    if (!loaded.isEmpty()) {
      return loaded.resize({ width: 16, height: 16 });
    }
  }
  return createFallbackTrayIcon();
}

function getWindowStatePath() {
  return path.join(app.getPath("userData"), "window-state.json");
}

function isRectVisibleOnAnyDisplay(rect) {
  const displays = screen.getAllDisplays();
  if (!displays.length) return true;
  const minVisibleW = Math.min(120, rect.width);
  const minVisibleH = Math.min(80, rect.height);
  return displays.some(({ workArea }) => {
    const overlapX =
      Math.min(rect.x + rect.width, workArea.x + workArea.width) -
      Math.max(rect.x, workArea.x);
    const overlapY =
      Math.min(rect.y + rect.height, workArea.y + workArea.height) -
      Math.max(rect.y, workArea.y);
    return overlapX >= minVisibleW && overlapY >= minVisibleH;
  });
}

function loadWindowState() {
  const fallback = { ...DEFAULT_WINDOW_STATE };
  try {
    const raw = fs.readFileSync(getWindowStatePath(), "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;

    const primaryWorkArea = screen.getPrimaryDisplay().workArea;
    const rawWidth = Number(parsed.width);
    const rawHeight = Number(parsed.height);
    const width = Number.isFinite(rawWidth)
      ? Math.max(MIN_WINDOW_WIDTH, Math.min(Math.round(rawWidth), primaryWorkArea.width))
      : fallback.width;
    const height = Number.isFinite(rawHeight)
      ? Math.max(MIN_WINDOW_HEIGHT, Math.min(Math.round(rawHeight), primaryWorkArea.height))
      : fallback.height;

    const rawX = parsed.x === undefined || parsed.x === null ? NaN : Number(parsed.x);
    const rawY = parsed.y === undefined || parsed.y === null ? NaN : Number(parsed.y);
    const hasCoords = Number.isFinite(rawX) && Number.isFinite(rawY);
    const candidate = {
      width,
      height,
      x: hasCoords ? Math.round(rawX) : undefined,
      y: hasCoords ? Math.round(rawY) : undefined,
      isMaximized: Boolean(parsed.isMaximized),
    };

    if (
      candidate.x !== undefined &&
      candidate.y !== undefined &&
      !isRectVisibleOnAnyDisplay(candidate)
    ) {
      candidate.x = undefined;
      candidate.y = undefined;
    }

    return candidate;
  } catch {
    return fallback;
  }
}

function captureWindowState(win) {
  if (!win || win.isDestroyed() || win.isMinimized()) return;
  const isMaximized = win.isMaximized();
  const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
  if (bounds.x <= -10000 || bounds.y <= -10000) return;
  lastKnownWindowState = {
    width: Math.max(MIN_WINDOW_WIDTH, Math.round(bounds.width)),
    height: Math.max(MIN_WINDOW_HEIGHT, Math.round(bounds.height)),
    x: Math.round(bounds.x),
    y: Math.round(bounds.y),
    isMaximized,
  };
  return lastKnownWindowState;
}

function writeWindowStateNow(state) {
  if (isSmokeTest) return;
  try {
    const statePath = getWindowStatePath();
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Ignore persistence errors so window operations never fail.
  }
}

function scheduleWindowStateSave(win) {
  if (isSmokeTest || !win || win.isDestroyed()) return;
  captureWindowState(win);
  if (windowStateTimer) {
    clearTimeout(windowStateTimer);
  }
  windowStateTimer = setTimeout(() => {
    windowStateTimer = null;
    writeWindowStateNow(lastKnownWindowState);
  }, WINDOW_STATE_SAVE_DEBOUNCE_MS);
}

function flushWindowState(win) {
  if (windowStateTimer) {
    clearTimeout(windowStateTimer);
    windowStateTimer = null;
  }
  if (isSmokeTest) return;
  if (win && !win.isDestroyed()) {
    captureWindowState(win);
  }
  writeWindowStateNow(lastKnownWindowState);
}

function resolveDbPath(appRoot) {
  if (process.env.SOCIAL_PILOT_DB) {
    return process.env.SOCIAL_PILOT_DB;
  }
  const baseDir = app.isPackaged
    ? path.join(app.getPath("userData"), "data")
    : path.join(appRoot, "data");
  fs.mkdirSync(baseDir, { recursive: true });
  return path.join(baseDir, "social-pilot.sqlite");
}

async function bootBackend(appRoot) {
  const startModuleUrl = pathToFileURL(
    path.join(appRoot, "dist", "server", "start.js")
  ).href;
  const { startControlPlaneServer } = await import(startModuleUrl);
  const webDistDir = path.join(appRoot, "web", "dist");
  const dbPath = resolveDbPath(appRoot);
  const preferredPort = isSmokeTest ? 0 : Number(process.env.PORT ?? 4318);

  try {
    const running = await startControlPlaneServer({
      host: "127.0.0.1",
      port: preferredPort,
      dbPath,
      webDistDir,
      seedIfEmpty: true,
    });
    return { running, dbPath };
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      err.code === "EADDRINUSE"
    ) {
      const running = await startControlPlaneServer({
        host: "127.0.0.1",
        port: 0,
        dbPath,
        webDistDir,
        seedIfEmpty: true,
      });
      return { running, dbPath };
    }
    throw err;
  }
}

function getAllowedOrigin() {
  if (!runningServer?.url) return null;
  try {
    return new URL(runningServer.url).origin;
  } catch {
    return null;
  }
}

function registerIpcHandlers() {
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
      port: runningServer?.port ?? null,
      url: runningServer?.url ?? null,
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
}

function createWindow(appRoot, url) {
  const iconPath = resolveIconPath(appRoot);
  const savedState = isSmokeTest ? { ...DEFAULT_WINDOW_STATE } : loadWindowState();
  lastKnownWindowState = { ...savedState };

  const windowOptions = {
    width: savedState.width,
    height: savedState.height,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT,
    title: "SocialPilot",
    backgroundColor: "#0b0f19",
    autoHideMenuBar: true,
    icon: iconPath,
    show: !isSmokeTest,
    webPreferences: {
      preload: path.join(appRoot, "desktop", "electron", "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  };

  if (!isSmokeTest && savedState.x !== undefined && savedState.y !== undefined) {
    windowOptions.x = savedState.x;
    windowOptions.y = savedState.y;
  }

  const win = new BrowserWindow(windowOptions);

  if (!isSmokeTest && savedState.isMaximized) {
    win.maximize();
  }

  win.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    const safeUrl = isSafeExternalUrl(targetUrl);
    if (safeUrl) {
      shell.openExternal(safeUrl);
    }
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, targetUrl) => {
    const allowedOrigin = getAllowedOrigin();
    let targetOrigin = null;
    try {
      targetOrigin = new URL(targetUrl).origin;
    } catch {
      targetOrigin = null;
    }
    if (!allowedOrigin || targetOrigin !== allowedOrigin) {
      event.preventDefault();
      const safeUrl = isSafeExternalUrl(targetUrl);
      if (safeUrl) {
        shell.openExternal(safeUrl);
      }
    }
  });

  if (!isSmokeTest) {
    win.on("resize", () => scheduleWindowStateSave(win));
    win.on("move", () => scheduleWindowStateSave(win));
    win.on("maximize", () => scheduleWindowStateSave(win));
    win.on("unmaximize", () => scheduleWindowStateSave(win));
  }

  win.on("close", (event) => {
    flushWindowState(win);
    if (!isQuitting && tray && !tray.isDestroyed() && !isSmokeTest) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on("closed", () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  win.loadURL(url);
  return win;
}

function createTray(appRoot, url) {
  try {
    const trayImg = resolveTrayImage(appRoot);
    const appTray = new Tray(trayImg);
    appTray.setToolTip(`SocialPilot (${url})`);

    const openMain = () => {
      if (!focusMainWindow() && runningServer) {
        mainWindow = createWindow(appRoot, runningServer.url);
      }
    };

    const reloadMain = () => {
      openMain();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.reload();
      }
    };

    appTray.on("click", openMain);
    appTray.on("double-click", openMain);
    appTray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Open SocialPilot", click: openMain },
        {
          label: `Open in Browser (${url})`,
          click: () => {
            const safeUrl = isSafeExternalUrl(url);
            if (safeUrl) shell.openExternal(safeUrl);
          },
        },
        {
          label: "Copy Local URL",
          click: () => clipboard.writeText(url),
        },
        { label: "Reload", click: reloadMain },
        { type: "separator" },
        {
          label: "Quit",
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ])
    );

    return appTray;
  } catch {
    return null;
  }
}

function destroyTray() {
  if (tray && !tray.isDestroyed()) {
    tray.destroy();
  }
  tray = null;
}

function cleanupResources() {
  if (cleanupCompleted) {
    return Promise.resolve();
  }
  if (cleanupPromise) {
    return cleanupPromise;
  }

  cleanupPromise = (async () => {
    flushWindowState(mainWindow);
    destroyTray();

    const srv = runningServer;
    runningServer = null;
    if (srv) {
      try {
        await srv.close();
      } catch {
        // Ignore shutdown errors during exit.
      }
    }
    cleanupCompleted = true;
  })();

  return cleanupPromise;
}

async function runSmokeTest(appRoot, running) {
  isSmokeTesting = true;
  let smokeWin = null;
  let exitCode = 0;
  try {
    const health = await fetch(`${running.url}/api/health`).then((r) => r.json());
    const html = await fetch(`${running.url}/`).then((r) => r.text());
    if (!health?.ok || !html.includes('<div id="root">')) {
      throw new Error("Smoke test HTTP/API health validation failed");
    }

    smokeWin = createWindow(appRoot, running.url);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Smoke test window load timed out"));
      }, SMOKE_TEST_LOAD_TIMEOUT_MS);

      smokeWin.webContents.once("did-finish-load", () => {
        clearTimeout(timer);
        resolve();
      });
      smokeWin.webContents.once(
        "did-fail-load",
        (_event, errorCode, errorDescription) => {
          clearTimeout(timer);
          reject(new Error(`Window failed to load (${errorCode}): ${errorDescription}`));
        }
      );
    });

    const bridgeRuntime = await smokeWin.webContents.executeJavaScript(
      "window.socialPilotDesktop && window.socialPilotDesktop.runtime"
    );
    if (bridgeRuntime !== "electron") {
      throw new Error(`Unexpected preload bridge runtime: ${String(bridgeRuntime)}`);
    }

    const summary = {
      ok: true,
      runtime: "electron",
      version: app.getVersion(),
      platform: process.platform,
      port: running.port,
      url: running.url,
      node: process.versions.node,
      electron: process.versions.electron,
      health,
    };
    console.log(JSON.stringify(summary));
  } catch (err) {
    exitCode = 1;
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error(JSON.stringify({ ok: false, error: errorMessage }));
  } finally {
    if (smokeWin && !smokeWin.isDestroyed()) {
      smokeWin.destroy();
    }
    await cleanupResources();
    isSmokeTesting = false;
    app.exit(exitCode);
  }
}

app
  .whenReady()
  .then(async () => {
    const appRoot = app.getAppPath();
    registerIpcHandlers();

    const { running } = await bootBackend(appRoot);
    runningServer = running;

    if (isSmokeTest) {
      await runSmokeTest(appRoot, running);
      return;
    }

    mainWindow = createWindow(appRoot, running.url);
    tray = createTray(appRoot, running.url);

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0 && runningServer) {
        mainWindow = createWindow(appRoot, runningServer.url);
      } else {
        focusMainWindow();
      }
    });
  })
  .catch(async (err) => {
    if (isSmokeTest) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      console.error(JSON.stringify({ ok: false, error: errorMessage }));
    } else {
      console.error(err);
    }
    await cleanupResources();
    app.exit(1);
  });

app.on("before-quit", (event) => {
  isQuitting = true;
  if (!cleanupCompleted) {
    event.preventDefault();
    cleanupResources().finally(() => {
      cleanupCompleted = true;
      app.quit();
    });
  }
});

app.on("window-all-closed", () => {
  if (isSmokeTesting || isSmokeTest) {
    return;
  }
  if (isQuitting || (process.platform !== "darwin" && !tray)) {
    isQuitting = true;
    app.quit();
  }
});
