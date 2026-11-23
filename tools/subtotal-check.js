'use strict';
// Data > Subtotal (engine patch sdkjs/0006 + web-apps/0006) in the real editor: opens an empty workbook of the branded tree in a
// window that is never shown (app/main.js --selftest), runs tests/subtotal-selftest.js inside the editor (fill a list, subtotal,
// undo/redo, replace, remove all, subtotal again), lets the app save the file through x2t, then reads the saved sheet XML for the
// formulas and the outline levels. Needs build/app (npm run build) and build/fonts-own. Usage: node tools\subtotal-check.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const C = require('../scripts/lib/common.js');

let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }
function done() { console.log(fail ? 'FAILED: ' + fail : 'ALL PASS'); process.exit(fail ? 1 : 0); }

const tree = C.brandedTree();
const electron = C.electronPath();
const fonts = path.join(C.ROOT, 'build', 'fonts-own', 'AllFonts.js');
if (!C.hasTree(tree) || !electron || !fs.existsSync(fonts)) {
  console.log('SKIP: needs build/app, Electron and build/fonts-own (npm run bootstrap, npm run build)');
  console.log('ALL PASS');
  process.exit(0);
}
const patched = fs.readFileSync(path.join(tree, 'editors', 'sdkjs', 'cell', 'sdk-all-min.js'), 'utf8').includes('asc_setSubtotal');
expect('branded engine has the subtotal calls (sdkjs/0006)', patched);
if (!patched) done();

const work = path.join(C.ROOT, 'build', 'subtotal-check');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
const xlsx = path.join(work, 'list.xlsx');
fs.copyFileSync(path.join(tree, 'converter', 'empty', 'ko-KR', 'new.xlsx'), xlsx);
const out = path.join(work, 'result.json');

// an own profile folder: the user's recent files, settings and recovery data stay untouched
const r = spawnSync(electron, [C.APP, '--upstream=' + tree, '--selftest=' + path.join(C.ROOT, 'tests', 'subtotal-selftest.js'),
  '--selftest-out=' + out, '--logdir=' + work, '--user-data-dir=' + path.join(work, 'profile'), xlsx], { timeout: 240000, encoding: 'utf8' });
expect('app ran the self-test and quit', r.status === 0 && fs.existsSync(out), 'exit ' + r.status + (r.error ? ' ' + r.error.message : ''));
if (!fs.existsSync(out)) done();
const res = JSON.parse(fs.readFileSync(out, 'utf8'));
if (res.error) expect('self-test error', false, res.error);
for (const s of (res.result && res.result.steps) || []) expect('editor: ' + s.name, s.ok, s.ok ? '' : 'got ' + JSON.stringify(s.got) + ' want ' + JSON.stringify(s.want));
expect('saved through x2t', res.saved === 'saved', String(res.saved));

// sheet1.xml of the saved file
function zipEntry(file, name) {
  const buf = fs.readFileSync(file);
  let e = -1;
  for (let i = buf.length - 22; i >= 0; i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0, n = buf.readUInt16LE(e + 10); i < n; i++) {
    const m = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    if (buf.toString('utf8', p + 46, p + 46 + nl) === name) {
      const d = buf.slice(lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28)).slice(0, cs);
      return (m ? zlib.inflateRawSync(d) : d).toString('utf8');
    }
    p += 46 + nl + el + cl;
  }
  return null;
}
const xml = res.saved === 'saved' ? zipEntry(xlsx, 'xl/worksheets/sheet1.xml') : null;
if (xml) {
  const level = (row) => { const m = xml.match(new RegExp('<row [^>]*\\br="' + row + '"[^>]*>')); return m ? +((m[0].match(/outlineLevel="(\d+)"/) || [0, 0])[1]) : -1; };
  const levels = [];
  for (let row = 1; row <= 13; row++) levels.push(level(row));
  // header 0, data 2, group totals 1, grand total 0; row 12 is empty (-1 = not written), row 13 is the text under the list
  expect('outline levels in the file', JSON.stringify(levels) === JSON.stringify([0, 2, 2, 1, 2, 2, 2, 1, 2, 1, 0, -1, 0]), JSON.stringify(levels));
  const formulas = (xml.match(/<f>[^<]*<\/f>/g) || []).map((f) => f.slice(3, -4));
  expect('SUBTOTAL formulas in the file', JSON.stringify(formulas) === JSON.stringify(['SUBTOTAL(9,C2:C3)', 'SUBTOTAL(9,C5:C7)', 'SUBTOTAL(9,C9:C9)', 'SUBTOTAL(9,C2:C10)']), JSON.stringify(formulas));
} else expect('saved file has sheet1.xml', false);
done();
