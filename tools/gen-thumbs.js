'use strict';
// Font list preview sheets for an AllFonts.js folder, rendered by Electron's canvas (hidden window, nothing is shown).
// Run with Electron:  app\node_modules\electron\dist\electron.exe tools\gen-thumbs.js <dir with AllFonts.js>
// (tools\gen-allfonts.js --thumbs does this for you.) Writes fonts_thumbnail[_ea][@scale].png and .png.bin into <dir>.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const dir = path.resolve(process.argv.filter((a) => !a.startsWith('--')).pop());
app.disableHardwareAcceleration();
ipcMain.on('thumbs:arg', (e, k) => { e.returnValue = k === 'dir' ? dir : path.join(__dirname, '..', 'app', 'font-thumbs-enc.js'); });
ipcMain.on('thumbs:done', (e, r) => {
  if (r.error) { console.error('FAILED ' + r.error); app.exit(1); return; }
  console.log('thumbnails: ' + r.sheets.length + ' sheets for ' + r.fonts + ' fonts (' + r.failed + ' font files not loadable), ' + r.ms + ' ms -> ' + dir + (r.bad.length ? '\n  ' + r.bad.join('\n  ') : ''));
  app.exit(0);
});
app.whenReady().then(() => {
  const w = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: true, contextIsolation: false, webSecurity: false, backgroundThrottling: false } });
  w.loadFile(path.join(__dirname, 'gen-thumbs.html'));
});
setTimeout(() => { console.error('FAILED timeout'); app.exit(2); }, 240000).unref();
