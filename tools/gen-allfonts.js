'use strict';
// Write AllFonts.js (+ fonts.log) from the fonts of this PC plus the fonts folder of an editor tree.
// Usage: node tools\gen-allfonts.js [--out build\fonts-own] [--upstream <tree>] [--extra <dir>]... [--thumbs]
const path = require('path');
const gen = require('../app/fonts-gen.js');
const x2t = require('../app/x2t.js');

const a = process.argv.slice(2);
const arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const out = path.resolve(arg('out', path.join(x2t.ROOT, 'build', 'fonts-own')));
const up = path.resolve(arg('upstream', x2t.UPSTREAM_DEFAULT));
const dirs = gen.systemFontDirs().concat([{ dir: path.join(up, 'fonts'), recursive: true }]);
a.forEach((v, i) => { if (v === '--extra') dirs.push({ dir: path.resolve(a[i + 1]), recursive: true }); });
const t0 = Date.now();
const r = gen.writeAllFonts(out, { dirs });
console.log('AllFonts.js: ' + r.files.length + ' files, ' + r.infos.length + ' families, ' + r.ranges.length / 3 + ' ranges, ' + (Date.now() - t0) + ' ms -> ' + out);
require('fs').writeFileSync(path.join(out, 'fonts-source.txt'), up + '\n'); // which editor tree's fonts folder went in (run.ps1 regenerates when it changes)
if (a.includes('--thumbs')) { // preview sheets, drawn by Electron (hidden window)
  const exe = process.env.ELECTRON_EXE || path.join(x2t.ROOT, 'app', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
  const p = require('child_process').spawnSync(exe, [path.join(__dirname, 'gen-thumbs.js'), out], { encoding: 'utf8' });
  process.stdout.write(p.stdout || ''); process.stderr.write(p.stderr || '');
  if (p.status !== 0) process.exit(p.status || 1);
}
if (r.bad.length) console.log('unreadable: ' + r.bad.length + '\n  ' + r.bad.slice(0, 5).join('\n  '));
