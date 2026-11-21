'use strict';
// Themed dialogs (Tabler modal inside a small modal window) in place of dialog.showMessageBox.
//   show(parent, {title, message, detail, notes (scrolling box), notesTitle, buttons:[{label, kind: 'primary'|'danger'|'secondary'|'link'}], defaultId, cancelId, dark, lang}) -> Promise<index>
// Closing the window any other way (Alt+F4) answers cancelId. The system open / save dialogs stay native on purpose.
const { BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const WIDTH = 440;
const states = new Map(); // webContents.id -> {opts, win, parent, resolve, finished}

function finish(st, index) {
  if (st.finished) return;
  st.finished = true;
  st.resolve(index);
  if (!st.win.isDestroyed()) st.win.destroy();
  if (st.parent && !st.parent.isDestroyed()) st.parent.focus();
}

ipcMain.handle('dlg:ready', (e) => { const st = states.get(e.sender.id); return st ? st.opts : null; });
ipcMain.on('dlg:choose', (e, i) => {
  const st = states.get(e.sender.id);
  if (!st) return;
  const n = Number(i);
  finish(st, Number.isInteger(n) && n >= 0 && n < st.opts.buttons.length ? n : st.opts.cancelId);
});
ipcMain.on('dlg:size', (e, h) => {
  const st = states.get(e.sender.id);
  if (!st || st.win.isDestroyed() || st.finished) return;
  const height = Math.max(120, Math.min(600, Math.round(Number(h) || 240)));
  const place = () => {
    st.win.setContentSize(WIDTH, height);
    const pb = st.parent && !st.parent.isDestroyed() ? st.parent.getBounds() : null;
    if (pb) st.win.setPosition(Math.round(pb.x + (pb.width - WIDTH) / 2), Math.round(pb.y + (pb.height - height) / 2));
    else st.win.center();
  };
  place();
  st.win.show();
  // macOS: the size set on a modal child window that is not shown yet does not stick (measured: asked 232 px, got 200 px, so the card was
  // cut off at the bottom). Setting it again once the window is shown works.
  if (st.win.getContentSize()[1] !== height) place();
});

function show(parent, o) {
  const opts = Object.assign({ title: '', message: '', detail: '', buttons: [{ label: 'OK', kind: 'primary' }], defaultId: 0, cancelId: 0, dark: true, lang: 'ko' }, o);
  return new Promise((resolve) => {
    const hasParent = !!(parent && !parent.isDestroyed());
    const win = new BrowserWindow({
      parent: hasParent ? parent : undefined, modal: hasParent,
      show: false, frame: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
      useContentSize: true, width: WIDTH, height: 240, title: opts.title, backgroundColor: opts.dark ? '#141414' : '#ffffff',
      webPreferences: { preload: path.join(__dirname, 'dialog-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    const st = { opts, win, parent: hasParent ? parent : null, resolve, finished: false };
    const id = win.webContents.id;
    states.set(id, st);
    win.removeMenu();
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.on('closed', () => { states.delete(id); finish(st, opts.cancelId); });
    win.loadFile(path.join(__dirname, 'dialog.html'));
  });
}

module.exports = { show };
