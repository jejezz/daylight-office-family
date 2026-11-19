'use strict';
// Font list preview sheets for an AllFonts.js folder, rendered by Electron's canvas (hidden window, nothing is shown).
// Run with Electron:  app\node_modules\electron\dist\electron.exe tools\gen-thumbs.js <dir with AllFonts.js>
// (tools\gen-allfonts.js --thumbs does this for you.) Writes fonts_thumbnail[_ea][@scale].png and .png.bin into <dir>.
const { app } = require('electron');
const path = require('path');
const { renderThumbs } = require('../app/font-thumbs.js');

const dir = path.resolve(process.argv.filter((a) => !a.startsWith('--')).pop());
app.disableHardwareAcceleration();
app.whenReady().then(() => renderThumbs(dir)).then((r) => {
  console.log('thumbnails: ' + r.sheets.length + ' sheets for ' + r.fonts + ' fonts (' + r.failed + ' font files not loadable), ' + r.ms + ' ms -> ' + dir + (r.bad.length ? '\n  ' + r.bad.join('\n  ') : ''));
  app.exit(0);
}).catch((e) => { console.error('FAILED ' + (e && e.stack || e)); app.exit(1); });
