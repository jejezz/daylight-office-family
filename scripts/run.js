'use strict';
// Run the Electron shell (start screen by default).
// Usage: node scripts/run.js [--docx <file>] [--theme theme-night] [--autoquit <sec>] [--stock] [--upstream <tree>] [--no-font-gen] [--old-repo <dir>]
//   --stock   use the stock editor tree even when the branded overlay tree exists (macOS has no overlay tree yet: always stock)
// The bridge log of every run is written to build/bridge-log/bridge-<time>.log. Opens an application window: run it only when you want one.
const path = require('path');
const fs = require('fs');
const C = require('./lib/common.js');

const a = C.parseArgs(process.argv.slice(2), ['docx', 'theme', 'autoquit', 'upstream', 'old-repo']);
const old = C.oldRepo(a.opts['old-repo']);
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };

const electron = C.electronPath();
if (!electron) fail('Electron is not installed: run node scripts/bootstrap.js');

let up = a.opts.upstream ? path.resolve(a.opts.upstream) : '';
if (!up) {
  const overlay = C.overlayTree(old), stock = C.stockTree(old);
  if (!a.flags.has('stock') && fs.existsSync(path.join(overlay, 'editors', 'web-apps'))) up = overlay;
  else if (fs.existsSync(path.join(stock, 'editors', 'web-apps'))) up = stock;
  else fail('no editor tree found under ' + old + ' (run: node scripts/bootstrap.js --prepare-upstream)');
}
if (!fs.existsSync(path.join(up, 'editors', 'web-apps'))) fail('not an upstream-shaped tree: ' + up);
console.log('editor tree: ' + up);

// fonts: own AllFonts.js + preview sheets for THIS computer and this editor tree (about 12 s; only when missing or the tree changed)
const own = path.join(C.ROOT, 'build', 'fonts-own');
const srcFile = path.join(own, 'fonts-source.txt');
const need = !['AllFonts.js', 'fonts_thumbnail.png.bin', 'font_selection.bin'].every((f) => fs.existsSync(path.join(own, f))) ||
  !fs.existsSync(srcFile) || fs.readFileSync(srcFile, 'utf8').trim() !== up;
if (need && !a.flags.has('no-font-gen')) {
  console.log('fonts: generating build/fonts-own ...');
  if (C.run(process.execPath, [path.join(C.ROOT, 'tools', 'gen-allfonts.js'), '--out', own, '--upstream', up, '--thumbs']) !== 0) console.log('  font generation failed; the old build/fonts-cache is used if present');
}
if (!fs.existsSync(path.join(own, 'AllFonts.js')) && !fs.existsSync(path.join(C.ROOT, 'build', 'fonts-cache', 'AllFonts.js'))) fail('no font list: node tools/gen-allfonts.js --thumbs failed and build/fonts-cache is missing');

C.stopStale(electron);

const extra = ['--upstream=' + up];
if (a.opts.theme) extra.push('--theme=' + a.opts.theme);
if (a.opts.autoquit) extra.push('--autoquit=' + a.opts.autoquit);
const args = [C.APP];
if (a.opts.docx) {
  // legacy single-document mode: x2t makes Editor.bin first, then the shell shows it
  const docx = path.resolve(a.opts.docx);
  const conv = C.run(process.execPath, [path.join(C.ROOT, 'tools', 'x2t-docx-to-bin.js'), '--docx', docx, '--upstream', up]);
  const bin = path.join(C.ROOT, 'build', 'x2t-out', 'Editor.bin');
  if (conv !== 0 || !fs.existsSync(bin)) fail('Editor.bin was not produced');
  args.push('--bin=' + bin, '--title=' + path.basename(docx), '--docx=' + docx);
} else args.push('--start');
console.log('starting Electron (close all windows to exit)');
const code = C.run(electron, args.concat(extra));
console.log('electron exit code: ' + code);
