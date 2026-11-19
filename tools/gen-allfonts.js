'use strict';
// Write AllFonts.js, font_selection.bin and (with --thumbs) the preview sheets from the fonts of this PC plus the fonts folder of an
// editor tree. The installed app does the same on its first start (app/main.js); this is the command-line version for checkouts.
// Usage: node tools\gen-allfonts.js [--out build\fonts-own] [--upstream <tree>] [--extra <dir>]... [--thumbs]
const path = require('path');
const fs = require('fs');
const gen = require('../app/fonts-gen.js');
const x2t = require('../app/x2t.js');

const a = process.argv.slice(2);
const arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const out = path.resolve(arg('out', path.join(x2t.dataDir(), 'fonts-own')));
const up = path.resolve(arg('upstream', x2t.UPSTREAM_DEFAULT));
const extra = [];
a.forEach((v, i) => { if (v === '--extra') extra.push({ dir: path.resolve(a[i + 1]), recursive: true }); });
const t0 = Date.now();
const r = gen.buildInto(out, up, extra);
console.log('AllFonts.js: ' + r.files.length + ' files, ' + r.infos.length + ' families, ' + r.ranges.length / 3 + ' ranges, ' + (Date.now() - t0) + ' ms -> ' + out);
if (a.includes('--thumbs')) { // preview sheets, drawn by Electron (hidden window)
  // the npm package knows its binary (Windows: electron.exe, macOS: Electron.app/Contents/MacOS/Electron); resolve it from app/
  const exe = process.env.ELECTRON_EXE || require(require.resolve('electron', { paths: [path.join(x2t.ROOT, 'app')] }));
  const p = require('child_process').spawnSync(exe, [path.join(__dirname, 'gen-thumbs.js'), out], { encoding: 'utf8' });
  process.stdout.write(p.stdout || ''); process.stderr.write(p.stderr || '');
  if (p.status !== 0) process.exit(p.status || 1);
  gen.markCurrent(out, up); // npm run execute and the installed app regenerate when this names another editor tree
} else if (fs.existsSync(path.join(out, 'fonts-source.txt'))) fs.unlinkSync(path.join(out, 'fonts-source.txt')); // no sheets yet: not current
if (r.bad.length) console.log('unreadable: ' + r.bad.length + '\n  ' + r.bad.slice(0, 5).join('\n  '));
