'use strict';
// Preload of the themed dialog window (sandboxed, context isolated): the page only gets these three calls.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dlg', {
  ready: () => ipcRenderer.invoke('dlg:ready'),
  size: (h) => ipcRenderer.send('dlg:size', h),
  choose: (i) => ipcRenderer.send('dlg:choose', i),
});
