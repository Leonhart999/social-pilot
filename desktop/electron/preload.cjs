const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld(
  "socialPilotDesktop",
  Object.freeze({
    runtime: "electron",
    getInfo: () => ipcRenderer.invoke("socialpilot:get-info"),
    openExternal: (url) => ipcRenderer.invoke("socialpilot:open-external", url),
    copyText: (text) => ipcRenderer.invoke("socialpilot:copy-text", text),
  })
);
