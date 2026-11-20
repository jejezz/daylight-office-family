'use strict';
// Headless check of the HWP/HWPX import path (no window): x2t timeout/kill, HWP / HWPX -> Editor.bin, main.js wiring.
// Needs a few samples in external/hwp-samples (see tests/hwp-convert.js); missing samples are reported as SKIP.
// Usage: node tools/hwp-open-check.js
const fs = require('fs'), path = require('path');
const x2t = require('../app/x2t.js');
let bad = 0;
const expect = (n, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const main = fs.readFileSync(path.join(__dirname, '..', 'app', 'main.js'), 'utf8');
expect('main.js lists hwp and hwpx as import-only word kinds', /hwp: \{ doctype: 'word'[^}]*hwp: true \}, hwpx: \{ doctype: 'word'[^}]*hwp: true \}/.test(main));
expect('main.js has no hwp save format (Save always asks for DOCX/PDF)', !/SAVE_FORMATS[\s\S]{0,900}ext: 'hwp'/.test(main));
expect('main.js checks HWP 3.0, passes a timeout and shows the import note', /isHwp3\(file\)/.test(main) && /timeoutMs: kind\.hwp/.test(main) && /hwpImportNote/.test(main));
const S = path.join(x2t.ROOT, 'external', 'hwp-samples');
const pick = (d, f) => path.join(S, d, fs.existsSync(path.join(S, d)) ? (fs.readdirSync(path.join(S, d)).find((x) => x.includes(f)) || '#') : '#');
const run = async (name, file, timeoutMs, wantCode) => {
  if (!fs.existsSync(file)) { console.log('SKIP ' + name + ' (sample missing)'); return null; }
  const tmp = path.join(x2t.ROOT, 'build', 'hwp-open-check', name); fs.rmSync(tmp, { recursive: true, force: true });
  const bin = path.join(tmp, 'Editor.bin');
  const r = await x2t.runX2t({ from: file, to: bin, format: 8193, tempDir: path.join(tmp, 'tmp'), timeoutMs });
  const ok = wantCode === 0 ? r.code === 0 && fs.existsSync(bin) && fs.statSync(bin).size > 100 : r.code === wantCode;
  expect(name + ' -> exit ' + r.code, ok);
  return r;
};
(async () => {
  await run('hwpx-table', pick('hwpxlib', 'testFile__reader_writer__SimpleTable'), 60000, 0);
  await run('hwp5-table', pick('hwplib', '표.hwp'), 60000, 0);
  await run('timeout-kills-x2t', pick('hwplib', '표.hwp'), 1, 'TIMEOUT');
  await run('hwp3-refused-by-x2t', pick('rhwp', 'hwp3-curve.hwp'), 60000, 80);
  console.log(bad ? 'FAILED: ' + bad : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
