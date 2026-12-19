import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { app, BrowserWindow } from "electron";
import { runtime, isSmokeTest } from "./main/runtime.mjs";
import { createEmbeddedHttpAdapter } from "./main/embedded-adapter.mjs";
import { registerIpcHandlers } from "./main/ipc.mjs";
import { createWindow, createTray, destroyTray, focusMainWindow, flushWindowState } from "./main/windows.mjs";

const SMOKE_TEST_LOAD_TIMEOUT_MS = 15000;

let isSmokeTesting = false;
let cleanupPromise = null;
let cleanupCompleted = false;

const gotLock = isSmokeTest ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

if (!isSmokeTest) {
  app.on("second-instance", () => {
    focusMainWindow();
  });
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
  const embeddedAdapter = createEmbeddedHttpAdapter();

  try {
    const running = await startControlPlaneServer({
      host: "127.0.0.1",
      port: preferredPort,
      dbPath,
      webDistDir,
      seedIfEmpty: false,
      embeddedAdapter,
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
        seedIfEmpty: false,
        embeddedAdapter,
      });
      return { running, dbPath };
    }
    throw err;
  }
}

function cleanupResources() {
  if (cleanupCompleted) {
    return Promise.resolve();
  }
  if (cleanupPromise) {
    return cleanupPromise;
  }

  cleanupPromise = (async () => {
    flushWindowState(runtime.mainWindow);
    if (runtime.embeddedBrowser) {
      runtime.embeddedBrowser.destroyAll();
      runtime.embeddedBrowser = null;
    }
    destroyTray();

    const srv = runtime.runningServer;
    runtime.runningServer = null;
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
    runtime.runningServer = running;

    if (isSmokeTest) {
      await runSmokeTest(appRoot, running);
      return;
    }

    runtime.mainWindow = createWindow(appRoot, running.url);
    runtime.tray = createTray(appRoot, running.url);

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0 && runtime.runningServer) {
        runtime.mainWindow = createWindow(appRoot, runtime.runningServer.url);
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
  runtime.isQuitting = true;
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
  if (runtime.isQuitting || (process.platform !== "darwin" && !runtime.tray)) {
    runtime.isQuitting = true;
    app.quit();
  }
});
