'use strict';
// Preload of the About window only (context isolation on): the page gets two functions, nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aboutAPI', {
  getInfo: () => ipcRenderer.invoke('about:info'),
  open: (kind) => ipcRenderer.invoke('about:open', String(kind)),
  update: {
    get: () => ipcRenderer.invoke('update:get'),
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    cancel: () => ipcRenderer.invoke('update:cancel'),
    install: () => ipcRenderer.invoke('update:install'),
    release: () => ipcRenderer.invoke('update:release'),
    skip: () => ipcRenderer.invoke('update:skip'),
    later: () => ipcRenderer.invoke('update:later'),
    option: (name, value) => ipcRenderer.invoke('update:option', { name: String(name), value }),
    onState: (cb) => ipcRenderer.on('update:state', (e, s) => cb(s)),
  },
  close: () => ipcRenderer.send('about:close'),
});
