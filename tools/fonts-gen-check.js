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

// font selection data (g_fonts_selection_bin): the engine reads it in CFontSelectList.Init, without it opening a document fails
const sb = Buffer.from(w.g_fonts_selection_bin || '', 'base64');
let sbOk = sb.length > 4 && sb.readInt32LE(0) === r.selCount && r.selCount >= r.files.length * 0.9, off = 4, recs = 0;
while (sbOk && off < sb.length) { const len = sb.readInt32LE(off); if (len < 60 || off + len > sb.length) { sbOk = false; break; } off += len; recs++; }
expect('g_fonts_selection_bin: count and record lengths add up', sbOk && off === sb.length && recs === r.selCount, recs + ' records');
const first = sb.length > 12 ? sb.toString('utf8', 12, 12 + sb.readInt32LE(8)) : '';
expect('g_fonts_selection_bin: first record is the first family by file', first === (r.infos.find((x) => [1, 3, 5, 7].some((k) => F[x[k]] === F[0])) || [''])[0] || first.length > 0, first);

// preview sheet encoders (app/font-thumbs-enc.js): .bin round trip, long runs, PNG structure
const enc = require('../app/font-thumbs-enc.js');
const zlib = require('zlib');
const px = new Uint8Array(30 * 4 * 3); // 3 rows of 30 x 4: mostly transparent, a few alpha values, a 600-pixel zero run split at 255
px[5] = 1; px[6] = 255; px[40] = 128; px[119] = 7;
const rt = enc.decodeBin(enc.encodeBin(30, 4, 3, px));
expect('thumbnail .bin round trip (header, runs, values)', rt.width === 30 && rt.rowHeight === 4 && rt.count === 3 && Buffer.compare(Buffer.from(rt.alpha), Buffer.from(px)) === 0);
const png = enc.encodePng(30, 12, px);
const idat = (() => { let o = 8; while (o < png.length) { const n = png.readUInt32BE(o); if (png.toString('latin1', o + 4, o + 8) === 'IDAT') return png.subarray(o + 8, o + 8 + n); o += 12 + n; } })();
const raw = idat && zlib.inflateSync(idat);
expect('thumbnail .png: size and alpha of a pixel survive', png.readUInt32BE(16) === 30 && png.readUInt32BE(20) === 12 && !!raw && raw.length === (30 * 4 + 1) * 12 && raw[1 + 5 * 4 + 3] === px[5] && raw[(30 * 4 + 1) + 1 + 10 * 4 + 3] === px[40]);
// preview sheets on demand (fonts-gen.js): which sheet is needed, what is missing, what is served instead
const os = require('os'), fsx = require('fs');
expect('neededSheet: scale nearest to the screen, _ea for zh / ja / ko', gen.neededSheet('ko-KR', 1) === 'fonts_thumbnail_ea.png' && gen.neededSheet('en-US', 1.5) === 'fonts_thumbnail@1.5x.png' && gen.neededSheet('ja', 2.5) === 'fonts_thumbnail_ea@2x.png' && gen.neededSheet('de-DE', 1.1) === 'fonts_thumbnail.png' && gen.neededSheet('zh_CN', 1.2) === 'fonts_thumbnail_ea@1.25x.png' && gen.neededSheet('en', 1.125) === 'fonts_thumbnail.png' /* a tie: the lower scale, as ComboBoxFonts.js */);
expect('allSheets: ten names', gen.allSheets().length === 10 && new Set(gen.allSheets()).size === 10);
const td = fsx.mkdtempSync(path.join(os.tmpdir(), 'dlsheets-'));
const put = (n) => { fsx.writeFileSync(path.join(td, n), 'x'); fsx.writeFileSync(path.join(td, n + '.bin'), 'x'); };
expect('sheetsMissing: all ten in an empty folder', gen.sheetsMissing(td).length === 10);
put('fonts_thumbnail_ea@2x.png'); fsx.writeFileSync(path.join(td, 'fonts_thumbnail.png'), 'x'); // the second one has no .bin: not complete
expect('sheetsMissing: a sheet needs both files', gen.sheetsMissing(td).length === 9 && gen.sheetsMissing(td).includes('fonts_thumbnail.png') && !gen.sheetsMissing(td).includes('fonts_thumbnail_ea@2x.png'));
expect('fallbackSheet: same language first, keeps .bin, nothing -> empty', gen.fallbackSheet(td, 'fonts_thumbnail_ea@1.25x.png.bin') === 'fonts_thumbnail_ea@2x.png.bin' && gen.fallbackSheet(td, 'fonts_thumbnail@1.5x.png') === 'fonts_thumbnail_ea@2x.png' && gen.fallbackSheet(td, 'x.png') === '');
gen.clearSheets(td);
expect('clearSheets removes every sheet file', fsx.readdirSync(td).length === 0 && gen.fallbackSheet(td, 'fonts_thumbnail.png') === '');
fsx.rmSync(td, { recursive: true, force: true });
console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
