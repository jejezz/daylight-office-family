'use strict';
// Headless reproduction of the frozen-pane save bug (engine patch sdkjs/0004 of the old repo): x2t applies the changes
// with the sdkjs that sits next to it (converter/DoctRenderer.config: <sdkjs>../editors/sdkjs</sdkjs>), so the tree whose
// x2t is used decides whether the patched engine writes the file. Usage: node tools\frozen-check.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');
const x2t = require('../app/x2t.js');

const ROOT = x2t.ROOT;
// old repo sits next to this one; from a worktree (.claude/worktrees/<name>) walk up until it is found
let OLD = path.join(ROOT, '..', 'daylight-office-family');
for (let d = ROOT, i = 0; i < 6; i++, d = path.dirname(d)) {
  const c = path.join(path.dirname(d), 'daylight-office-family');
  if (fs.existsSync(path.join(c, 'tests', 'make-xlsm.py'))) { OLD = c; break; }
}
const TREES = [
  ['stock tree (unpatched engine)', x2t.UPSTREAM_DEFAULT],
  ['overlay tree (patched engine)', path.join(OLD, 'build', 'app')],
];
const work = path.join(ROOT, 'build', 'frozen-check');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }

function panes(file) {
  const buf = fs.readFileSync(file);
  let e = -1;
  for (let i = buf.length - 22; i >= 0; i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const out = [];
  for (let i = 0; i < n; i++) {
    const m = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    if (/^xl\/worksheets\/sheet\d+\.xml$/.test(name)) {
      const ln = buf.readUInt16LE(lh + 26), le = buf.readUInt16LE(lh + 28);
      const d = buf.slice(lh + 30 + ln + le, lh + 30 + ln + le + cs);
      const x = (m ? zlib.inflateRawSync(d) : d).toString('utf8');
      out.push(name.replace('xl/worksheets/', '') + ' ' + ((x.match(/<pane [^>]*>/) || ['(no pane)'])[0]));
    }
    p += 46 + nl + el + cl;
  }
  return out;
}

(async () => {
  const src = path.join(work, 'frozen.xlsx');
  const r0 = spawnSync('python', ['-I', path.join(OLD, 'tests', 'make-xlsm.py'), 'make', src], { encoding: 'utf8' });
  expect('test workbook made', r0.status === 0 && fs.existsSync(src), r0.status === 0 ? '' : (r0.stderr || r0.error || '').toString().trim());
  console.log('source:', panes(src).join(' | '));
  const bin = path.join(work, 'Editor.bin');
  const c = await x2t.runX2t({ from: src, to: bin, format: 8194, tempDir: path.join(work, 't0') });
  expect('xlsx -> Editor.bin', c.code === 0 && fs.existsSync(bin), 'exit ' + c.code);
  fs.mkdirSync(path.join(work, 'changes'), { recursive: true });
  fs.writeFileSync(path.join(work, 'changes', 'changes0.json'), ''); // empty change set: x2t still runs the sdkjs engine
  const res = {};
  for (const [label, up] of TREES) {
    if (!fs.existsSync(path.join(up, 'converter', require('../app/x2t.js').X2T_NAME))) { console.log('SKIP ' + label + ': no x2t'); continue; }
    const out = path.join(work, 'out-' + label.split(' ')[0] + '.xlsx');
    const r = await x2t.runX2t({ from: bin, to: out, format: 257, tempDir: path.join(work, 't-' + label.split(' ')[0]), fromChanges: true, upstream: up });
    const ok = r.code === 0 && fs.existsSync(out);
    expect(label + ': save through x2t of that tree', ok, 'exit ' + r.code);
    if (ok) { res[label] = panes(out); console.log('   ' + res[label].join(' | ')); }
  }
  const stock = res[TREES[0][0]], over = res[TREES[1][0]];
  if (stock) expect('stock tree: reproduces the bug (negative split)', stock.some((p) => /Split="-/.test(p)));
  if (over) expect('overlay tree: no negative split, split kept (2 x 3)', over.every((p) => !/Split="-/.test(p)) && over.some((p) => /xSplit="2" ySplit="3"/.test(p)));
  console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})();
