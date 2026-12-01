'use strict';
// Preload of the start page (app/start.html). Context isolation and the sandbox are ON: the page gets exactly the
// functions below, nothing else (no Node, no raw ipcRenderer). Both sides are ours, so the contract is small and plain.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const listeners = { recents: [], recovers: [], message: [] };
ipcRenderer.on('start:recents', (e, list) => listeners.recents.forEach((cb) => { try { cb(list); } catch (err) { /* page error */ } }));
ipcRenderer.on('start:recovers', (e, list) => listeners.recovers.forEach((cb) => { try { cb(list); } catch (err) { /* page error */ } }));
ipcRenderer.on('start:message', (e, cmd, param) => listeners.message.forEach((cb) => { try { cb(String(cmd), param); } catch (err) { /* page error */ } }));

// 'file:' addresses of a text/uri-list (dragged from programs that give no files: VS Code's explorer, browsers) -> local paths
function uriListPaths(text) {
  const paths = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line || line.charAt(0) === '#' || !/^file:/i.test(line)) continue;
    try {
      let p = decodeURIComponent(line.replace(/^file:\/\/\/?/i, ''));
      if (/^[A-Za-z]:/.test(p)) p = p.replace(/\//g, '\\');
      paths.push(p);
    } catch (err) { /* bad address */ }
  }
  return paths;
}

contextBridge.exposeInMainWorld('startAPI', {
  // data
  init: () => ipcRenderer.invoke('start:init'),
  recents: () => ipcRenderer.invoke('start:recents'),
  onRecents: (cb) => { if (typeof cb === 'function') listeners.recents.push(cb); },
  // documents that can be recovered after an abnormal end: [{id, title, ext, doctype, count, mtime}] (the page never sees a path)
  recovers: () => ipcRenderer.invoke('start:recovers'),
  onRecovers: (cb) => { if (typeof cb === 'function') listeners.recovers.push(cb); },
  restore: (id) => ipcRenderer.send('start:recover', String(id)),  // an id from recovers(), or 'all'
  discard: (id) => ipcRenderer.send('start:discard', String(id)),  // the shell asks again before it deletes
  // 'uitheme:changed' <theme id>, 'font:changed' <font name or ''>, 'renderervars:changed' <json>
  onMessage: (cb) => { if (typeof cb === 'function') listeners.message.push(cb); },
  // actions
  create: (kind) => ipcRenderer.send('start:cmd', 'create:new', String(kind)),
  openDialog: () => ipcRenderer.send('start:cmd', 'open:folder', ''),
  openRecent: (id, filePath) => ipcRenderer.send('start:cmd', 'open:recent', JSON.stringify({ id: Number(id), path: String(filePath || '') })),
  explore: (filePath) => ipcRenderer.send('start:cmd', 'files:explore', JSON.stringify({ path: String(filePath || '') })),
  pin: (id, pinned) => ipcRenderer.send('start:cmd', 'recent:pinned', JSON.stringify({ id: Number(id), pinned: !!pinned })),
  remove: (id) => ipcRenderer.send('start:remove', Number(id)),
  removeAll: () => ipcRenderer.send('start:removeAll'),
  applySettings: (s) => ipcRenderer.send('start:cmd', 'settings:apply', JSON.stringify({
    langid: String(s.lang || ''), uitheme: String(s.theme || ''), username: String(s.username || ''), uifont: String(s.font || ''),
    openpdf: s.openPdf !== false,
  })),
  fonts: () => ipcRenderer.invoke('start:fonts'),
  about: () => ipcRenderer.send('about:show'),
  // "default apps" help: opens the page of this program in Windows Settings (Windows only); copyText puts a file type like .docx on the clipboard
  openDefaultApps: () => ipcRenderer.send('start:default-apps'),
  copyText: (text) => ipcRenderer.send('start:copy', String(text)),
  log: (msg) => ipcRenderer.send('start:log', String(msg).slice(0, 200)),
  // Dropped files. A File object can be handed to ONE bridge function at a time (a whole FileList is not carried across
  // the isolated worlds: it arrives empty): the page asks for the path of each File, then sends the list of paths.
  pathOf: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch (err) { return ''; } },
  // resolves to the number of documents that were opened (0 = nothing the shell can open)
  openPaths: (paths) => ipcRenderer.invoke('start:open-paths', Array.isArray(paths) ? paths.map(String).filter(Boolean) : []),
  openUriList: (text) => ipcRenderer.invoke('start:open-paths', uriListPaths(text)),
});
