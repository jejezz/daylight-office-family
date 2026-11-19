'use strict';
// Headless check of app/fonts-gen.js: scan this PC's fonts, load the result like the editors do, check it is consistent.
// Usage: node tools\fonts-gen-check.js   (stock-cache diff: node tools\fonts-gen-compare.js)
const vm = require('vm');
const path = require('path');
const gen = require('../app/fonts-gen.js');

let fail = 0;
const expect = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!c) fail++; };

const r = gen.generate({});
const w = {};
let loaded = true;
try { vm.runInNewContext(r.js.replace(/^﻿/, ''), { window: w }); } catch (e) { loaded = false; }
expect('output is valid JS and defines the 3 tables', loaded && w.__all_fonts_js_version__ === 2 && Array.isArray(w.__fonts_files) && Array.isArray(w.__fonts_infos) && Array.isArray(w.__fonts_ranges), r.files.length + ' files, ' + r.infos.length + ' families');
expect('fonts found and none unreadable', r.files.length > 0 && r.infos.length > 0 && r.bad.length === 0, r.bad[0] || '');
const F = w.__fonts_files || [], I = w.__fonts_infos || [], R = w.__fonts_ranges || [];
expect('files absolute, forward slashes, sorted', F.every((f) => path.isAbsolute(f) && !f.includes('\\')) && F.every((f, i) => i === 0 || F[i - 1] <= f));
expect('infos: 9 fields, sorted, unique family names', I.every((x) => x.length === 9) && I.every((x, i) => i === 0 || I[i - 1][0] < x[0]));
const slotsOk = I.every((x) => [1, 3, 5, 7].every((k) => (x[k] === -1 && x[k + 1] === -1) || (x[k] >= 0 && x[k] < F.length && x[k + 1] >= 0)));
expect('infos: file indices in range or -1', slotsOk);
expect('infos: every family has at least one face', I.every((x) => [1, 3, 5, 7].some((k) => x[k] >= 0)));
let ordered = R.length % 3 === 0, inRange = true;
for (let i = 0; i < R.length; i += 3) {
  if (R[i] > R[i + 1] || (i && R[i] <= R[i - 2])) ordered = false;
  if (R[i + 2] < 0 || R[i + 2] >= I.length) inRange = false;
}
expect('ranges: triples, ascending, no overlap', ordered, R.length / 3 + ' ranges');
expect('ranges: font index points into infos', inRange);
const covers = (cp) => { for (let i = 0; i < R.length; i += 3) if (R[i] <= cp && cp <= R[i + 1]) return true; return false; };
expect('ranges cover Latin, Hangul syllables and CJK', covers(0x41) && covers(0xAC00) && covers(0x4E00));
console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
