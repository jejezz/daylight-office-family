'use strict';
// Prepare a fresh clone so that scripts/build.js and scripts/run.js work. Safe to run again: every step checks first.
// Usage: node scripts/bootstrap.js [--check-only] [--prepare-upstream] [--old-repo <dir>]
//   --check-only        only report, change nothing
//   --prepare-upstream  also make the editor tree (downloads the pinned official installer/dmg, about 300 MB)
const path = require('path');
const fs = require('fs');
const C = require('./lib/common.js');

const a = C.parseArgs(process.argv.slice(2), ['old-repo']);
const check = a.flags.has('check-only');
const old = C.oldRepo(a.opts['old-repo']);
const problems = [];
const todo = (m) => { console.log('  missing: ' + m); problems.push(m); };

console.log('Daylight Office (Electron shell) bootstrap' + (check ? '  [check only]' : '') + '   ' + process.platform + '/' + process.arch);

C.step('1. tools');
if (C.nodeMajor() >= 20) C.ok('node ' + process.version); else todo('node 20 or newer (found ' + process.version + ')');
const npmv = C.capture(C.npmCmd(), ['--version']);
if (npmv.code === 0) C.ok('npm ' + npmv.out.trim()); else todo('npm (comes with Node.js)');
const gitv = C.capture('git', ['--version']);
if (gitv.code === 0) C.ok(gitv.out.trim()); else C.say('git not found (only needed to clone / commit)');

C.step('2. app/node_modules (Electron)');
let electron = C.electronPath();
if (electron) C.ok('electron: ' + electron);
else if (check) todo('app/node_modules (run without --check-only)');
else if (npmv.code === 0) {
  C.say('npm ci in app/ ...');
  if (C.run(C.npmCmd(), ['ci', '--no-audit', '--no-fund'], { cwd: C.APP }) !== 0) todo('npm ci failed');
  electron = C.electronPath();
  if (electron) C.ok('electron installed: ' + electron); else todo('electron binary missing after npm ci');
} else todo('app/node_modules (needs npm)');

C.step('3. editor tree (old repo, read-only reference)');
const tree = C.stockTree(old);
if (!fs.existsSync(path.join(old, 'tools'))) todo('old repo not found at ' + old + ' (git clone https://github.com/jejezz/daylight-office-family next to this repo, or pass --old-repo)');
else {
  C.ok('old repo: ' + old);
  if (C.hasTree(tree)) C.ok('stock tree: ' + tree);
  else if (a.flags.has('prepare-upstream') && !check) {
    const code = C.run(process.execPath, [path.join(__dirname, 'prepare-upstream.js'), '--download', '--old-repo', old]);
    if (code === 0 && C.hasTree(tree)) C.ok('stock tree: ' + tree); else todo('stock tree still missing: ' + tree);
  } else todo('stock tree ' + tree + ' (run: node scripts/bootstrap.js --prepare-upstream)');
  if (fs.existsSync(path.join(C.overlayTree(old), 'editors', 'web-apps'))) C.ok('overlay tree (branded, optional): ' + C.overlayTree(old));
  else C.say('overlay tree not built (optional; run.js then uses the stock tree)');
}

C.step('4. fonts (build/fonts-own: AllFonts.js + preview sheets of THIS computer)');
const own = path.join(C.ROOT, 'build', 'fonts-own');
if (fs.existsSync(path.join(own, 'AllFonts.js')) && fs.existsSync(path.join(own, 'fonts_thumbnail.png.bin'))) C.ok('own font list present');
else if (check) todo('font list: run without --check-only (about 12 s)');
else if (!C.hasTree(tree) || !electron) todo('font list needs the editor tree and Electron first');
else {
  const code = C.run(process.execPath, [path.join(C.ROOT, 'tools', 'gen-allfonts.js'), '--out', own, '--upstream', tree, '--thumbs']);
  if (code === 0) C.ok('generated build/fonts-own'); else todo('font list: tools/gen-allfonts.js --thumbs failed');
}

console.log('');
if (!problems.length) console.log('READY. Next: node scripts/build.js (checks), node scripts/run.js (start screen).');
else { console.log('NOT READY: ' + problems.length + ' item(s) missing (listed above).'); process.exit(1); }
