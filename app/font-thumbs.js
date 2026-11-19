'use strict';
// Font list preview sheets for a folder that holds AllFonts.js (written by fonts-gen.js): a hidden window draws every family
// name in its own font (font-thumbs.html) and writes fonts_thumbnail[_ea][@scale].png and .png.bin into that folder.
// Used by main.js on the first start and by tools/gen-thumbs.js (command line).
const path = require('path');

// -> Promise<{fonts, failed, bad[], sheets[], ms}>; rejects on an error inside the page or after timeoutMs
function renderThumbs(dir, timeoutMs) {
  const { BrowserWindow, ipcMain } = require('electron');
  const token = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  const channel = 'thumbs:done:' + token;
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: true, contextIsolation: false, webSecurity: false, backgroundThrottling: false } });
    const finish = (err, rep) => {
      clearTimeout(timer); ipcMain.removeAllListeners(channel);
      try { win.destroy(); } catch (e) { /* already gone */ }
      if (err) reject(err); else resolve(rep);
    };
    const timer = setTimeout(() => finish(new Error('timeout')), timeoutMs || 240000);
    ipcMain.once(channel, (e, r) => (r && r.error ? finish(new Error(r.error)) : finish(null, r)));
    win.loadFile(path.join(__dirname, 'font-thumbs.html'), { query: { dir, token } }).catch((e) => finish(e));
  });
}

module.exports = { renderThumbs };
