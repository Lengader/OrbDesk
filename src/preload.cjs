const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desk", {
  settings: () => ipcRenderer.invoke("desk:settings"),
  pickDiscord: () => ipcRenderer.invoke("desk:pick-discord"),
  autoDiscord: () => ipcRenderer.invoke("desk:auto-discord"),
  github: () => ipcRenderer.invoke("desk:github"),
  snapshot: () => ipcRenderer.invoke("desk:snapshot"),
  start: () => ipcRenderer.invoke("desk:start"),
  stop: () => ipcRenderer.invoke("desk:stop"),
  skip: () => ipcRenderer.invoke("desk:skip"),
  copy: text => ipcRenderer.invoke("desk:copy", text),
  minimize: () => ipcRenderer.invoke("desk:minimize"),
  close: () => ipcRenderer.invoke("desk:close"),
  onView: callback => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("desk:view", handler);
    return () => ipcRenderer.removeListener("desk:view", handler);
  },
  onLog: callback => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on("desk:log", handler);
    return () => ipcRenderer.removeListener("desk:log", handler);
  }
});
