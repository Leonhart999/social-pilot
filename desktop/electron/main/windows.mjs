import fs from "node:fs";
import path from "node:path";
import { app, BrowserWindow, clipboard, Menu, nativeImage, screen, shell, Tray } from "electron";
import { runtime, isSmokeTest, isSafeExternalUrl, getAllowedOrigin } from "./runtime.mjs";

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

let windowStateTimer = null;
let lastKnownWindowState = { ...DEFAULT_WINDOW_STATE };

export function focusMainWindow() {
  if (!runtime.mainWindow || runtime.mainWindow.isDestroyed()) return false;
  if (runtime.mainWindow.isMinimized()) {
    runtime.mainWindow.restore();
  }
  runtime.mainWindow.show();
  runtime.mainWindow.focus();
  return true;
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

export function flushWindowState(win) {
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

export function createWindow(appRoot, url) {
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
    titleBarStyle: "hidden",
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
  }
  win.on("maximize", () => {
    if (!isSmokeTest) scheduleWindowStateSave(win);
    if (!win.isDestroyed()) {
      win.webContents.send("socialpilot:window-maximized", win.isMaximized());
    }
  });
  win.on("unmaximize", () => {
    if (!isSmokeTest) scheduleWindowStateSave(win);
    if (!win.isDestroyed()) {
      win.webContents.send("socialpilot:window-maximized", win.isMaximized());
    }
  });

  win.on("close", (event) => {
    flushWindowState(win);
    if (!runtime.isQuitting && runtime.tray && !runtime.tray.isDestroyed() && !isSmokeTest) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on("closed", () => {
    if (runtime.mainWindow === win) {
      runtime.mainWindow = null;
    }
  });

  win.webContents.on("did-start-loading", () => {
    if (runtime.embeddedBrowser) {
      runtime.embeddedBrowser.hide();
    }
  });

  win.loadURL(url);
  return win;
}

export function createTray(appRoot, url) {
  try {
    const trayImg = resolveTrayImage(appRoot);
    const appTray = new Tray(trayImg);
    appTray.setToolTip(`SocialPilot (${url})`);

    const openMain = () => {
      if (!focusMainWindow() && runtime.runningServer) {
        runtime.mainWindow = createWindow(appRoot, runtime.runningServer.url);
      }
    };

    const reloadMain = () => {
      openMain();
      if (runtime.mainWindow && !runtime.mainWindow.isDestroyed()) {
        runtime.mainWindow.webContents.reload();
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
            runtime.isQuitting = true;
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

export function destroyTray() {
  if (runtime.tray && !runtime.tray.isDestroyed()) {
    runtime.tray.destroy();
  }
  runtime.tray = null;
}
