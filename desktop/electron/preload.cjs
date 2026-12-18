const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("socialPilotDesktop", {
  runtime: "electron",
  platform: process.platform,
});
