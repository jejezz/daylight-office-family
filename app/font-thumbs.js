'use strict';
// Font list preview sheets for a folder that holds AllFonts.js (written by fonts-gen.js): a hidden window draws every family
// name in its own font (font-thumbs.html) and writes fonts_thumbnail[_ea][@scale].png and .png.bin into that folder.
// Used by main.js on the first start and by tools/gen-thumbs.js (command line).
const path = require('path');

// -> Promise<{fonts, failed, bad[], sheets[], ms}>; rejects on an error inside the page or after timeoutMs
// onProgress({f}) (optional): f = 0..1 of the work, a few times a second
// only (optional): array of sheet names (fonts_thumbnail_ea@2x.png ...) to draw; without it all ten
function renderThumbs(dir, timeoutMs, onProgress, only) {
  const { BrowserWindow, ipcMain } = require('electron');
  const token = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  const channel = 'thumbs:done:' + token, progressChannel = 'thumbs:progress:' + token;
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: true, contextIsolation: false, webSecurity: false, backgroundThrottling: false } });
    const finish = (err, rep) => {
      clearTimeout(timer); ipcMain.removeAllListeners(channel); ipcMain.removeAllListeners(progressChannel);
      try { win.destroy(); } catch (e) { /* already gone */ }
      if (err) reject(err); else resolve(rep);
    };
    const timer = setTimeout(() => finish(new Error('timeout')), timeoutMs || 240000);
    if (typeof onProgress === 'function') ipcMain.on(progressChannel, (e, p) => { try { onProgress({ f: Math.max(0, Math.min(1, Number(p && p.f) || 0)) }); } catch (err) { /* the caller's problem */ } });
    ipcMain.once(channel, (e, r) => (r && r.error ? finish(new Error(r.error)) : finish(null, r)));
    win.loadFile(path.join(__dirname, 'font-thumbs.html'), { query: only ? { dir, token, only: JSON.stringify(only) } : { dir, token } }).catch((e) => finish(e));
  });
}

module.exports = { renderThumbs };
