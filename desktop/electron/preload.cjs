const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld(
  "socialPilotDesktop",
  Object.freeze({
    runtime: "electron",
    platform: process.platform,
    getInfo: () => ipcRenderer.invoke("socialpilot:get-info"),
    openExternal: (url) => ipcRenderer.invoke("socialpilot:open-external", url),
    copyText: (text) => ipcRenderer.invoke("socialpilot:copy-text", text),
    setTitleBarTheme: (theme) =>
      ipcRenderer.invoke("socialpilot:set-titlebar-theme", theme),
    windowControls: Object.freeze({
      minimize: () => ipcRenderer.invoke("socialpilot:window:minimize"),
      toggleMaximize: () => ipcRenderer.invoke("socialpilot:window:toggle-maximize"),
      isMaximized: () => ipcRenderer.invoke("socialpilot:window:is-maximized"),
      close: () => ipcRenderer.invoke("socialpilot:window:close"),
      onMaximizedChange: (listener) => {
        if (typeof listener !== "function") return () => {};
        const handler = (_event, isMaximized) => listener(Boolean(isMaximized));
        ipcRenderer.on("socialpilot:window-maximized", handler);
        return () => ipcRenderer.removeListener("socialpilot:window-maximized", handler);
      },
    }),
    embeddedBrowser: Object.freeze({
      show: (platform, bounds, url, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:show", platform, bounds, url, accountKey),
      hide: () => ipcRenderer.invoke("socialpilot:embedded:hide"),
      setBounds: (bounds) =>
        ipcRenderer.invoke("socialpilot:embedded:set-bounds", bounds),
      setZoom: (platform, factor, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:set-zoom", platform, factor, accountKey),
      navigate: (platform, url, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:navigate", platform, url, accountKey),
      reload: (platform, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:reload", platform, accountKey),
      goBack: (platform, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:go-back", platform, accountKey),
      goForward: (platform, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:go-forward", platform, accountKey),
      hibernate: (platform, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:hibernate", platform, accountKey),
      getState: () => ipcRenderer.invoke("socialpilot:embedded:get-state"),
      fillDraft: (platform, draft, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:fill-draft", platform, draft, accountKey),
      syncComments: (platform, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:sync-comments", platform, accountKey),
      checkAuth: (platform, accountKey) =>
        ipcRenderer.invoke("socialpilot:embedded:check-auth", platform, accountKey),
      pickFiles: (kind) =>
        ipcRenderer.invoke("socialpilot:embedded:pick-files", kind),
      onStateChange: (listener) => {
        if (typeof listener !== "function") return () => {};
        const handler = (_event, state) => listener(state);
        ipcRenderer.on("socialpilot:embedded-state", handler);
        return () => ipcRenderer.removeListener("socialpilot:embedded-state", handler);
      },
    }),
  })
);
