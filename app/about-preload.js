'use strict';
// Preload of the About window only (context isolation on): the page gets two functions, nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aboutAPI', {
  getInfo: () => ipcRenderer.invoke('about:info'),
  open: (kind) => ipcRenderer.invoke('about:open', String(kind)),
  close: () => ipcRenderer.send('about:close'),
});
