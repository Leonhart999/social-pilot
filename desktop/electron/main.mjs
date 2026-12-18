import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { app, BrowserWindow, Menu, Tray, nativeImage, shell } from "electron";

const isSmokeTest = process.argv.includes("--smoke-test");

let mainWindow = null;
let tray = null;
let runningServer = null;
let isQuitting = false;

const gotLock = isSmokeTest ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

function resolveIconPath(appRoot) {
  const pngPath = path.join(appRoot, "desktop", "electron", "icon.png");
  return fs.existsSync(pngPath) ? pngPath : undefined;
}

function resolveDbPath(appRoot) {
  if (process.env.SOCIAL_PILOT_DB) {
    return process.env.SOCIAL_PILOT_DB;
  }
  const baseDir = app.isPackaged ? path.join(app.getPath("userData"), "data") : path.join(appRoot, "data");
  fs.mkdirSync(baseDir, { recursive: true });
  return path.join(baseDir, "social-pilot.sqlite");
}

async function bootBackend(appRoot) {
  const startModuleUrl = pathToFileURL(path.join(appRoot, "dist", "server", "start.js")).href;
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
    if (err && typeof err === "object" && "code" in err && err.code === "EADDRINUSE") {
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

function createWindow(appRoot, url) {
  const iconPath = resolveIconPath(appRoot);
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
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
  });

  win.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (targetUrl.startsWith("http://") || targetUrl.startsWith("https://")) {
      shell.openExternal(targetUrl);
    }
    return { action: "deny" };
  });

  win.on("close", (event) => {
    if (!isQuitting && tray && !isSmokeTest) {
      event.preventDefault();
      win.hide();
    }
  });

  win.loadURL(url);
  return win;
}

function createTray(appRoot, url, dbPath) {
  const iconPath = resolveIconPath(appRoot);
  if (!iconPath) return null;

  const trayImg = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  const appTray = new Tray(trayImg);
  appTray.setToolTip(`SocialPilot (${url})`);

  const showMain = () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  };

  appTray.on("double-click", showMain);
  appTray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open SocialPilot", click: showMain },
      { label: `Open in Browser (${url})`, click: () => shell.openExternal(url) },
      { label: "Open Data Folder", click: () => shell.openPath(path.dirname(dbPath)) },
      { type: "separator" },
      {
        label: "Quit SocialPilot",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ])
  );

  return appTray;
}

app.whenReady().then(async () => {
  const appRoot = app.getAppPath();
  const { running, dbPath } = await bootBackend(appRoot);
  runningServer = running;

  if (isSmokeTest) {
    try {
      const health = await fetch(`${running.url}/api/health`).then((r) => r.json());
      const html = await fetch(`${running.url}/`).then((r) => r.text());
      if (!health.ok || !html.includes('<div id="root">')) {
        throw new Error("Smoke test validation failed");
      }
      console.log(`ELECTRON_SMOKE_OK url=${running.url} node=${process.versions.node} electron=${process.versions.electron}`);
      await running.close();
      app.exit(0);
    } catch (err) {
      console.error("ELECTRON_SMOKE_FAILED:", err);
      await running.close();
      app.exit(1);
    }
    return;
  }

  mainWindow = createWindow(appRoot, running.url);
  tray = createTray(appRoot, running.url, dbPath);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && runningServer) {
      mainWindow = createWindow(appRoot, runningServer.url);
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on("before-quit", async (event) => {
  if (runningServer) {
    event.preventDefault();
    const srv = runningServer;
    runningServer = null;
    isQuitting = true;
    await srv.close();
    app.quit();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && (!tray || isQuitting)) {
    app.quit();
  }
});
