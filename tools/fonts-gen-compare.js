'use strict';
// Diff the own AllFonts.js generator (app/fonts-gen.js) against a stock-generated cache (ground truth).
// Usage: node tools\fonts-gen-compare.js [stockAllFonts.js]   (default: build\fonts-cache\AllFonts.js)
// The stock cache lists fonts of the tree it was made in; the same tree's fonts folder is added here from its own file list.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const gen = require('../app/fonts-gen.js');

const ref = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build', 'fonts-cache', 'AllFonts.js'));
const load = (t) => { const w = {}; vm.runInNewContext(t.replace(/^﻿/, ''), { window: w }); return w; };
const R = load(fs.readFileSync(ref, 'utf8'));

// use exactly the stock file list, so only the reading (names, styles, coverage) is compared
const t0 = Date.now();
const g = gen.generate({ dirs: [], files: R.__fonts_files.filter((f) => fs.existsSync(f)) });
const ms = Date.now() - t0;
const G = load(g.js);

const norm = (p) => p.toLowerCase();
const refFiles = R.__fonts_files, myFiles = G.__fonts_files;
const missingFiles = R.__fonts_files.filter((f) => !fs.existsSync(f)).length;
console.log('files: stock ' + refFiles.length + ' (missing on disk ' + missingFiles + '), own ' + myFiles.length + ', time ' + ms + ' ms, unreadable ' + g.bad.length);

const fileOf = (W, i) => (i < 0 ? '-' : norm(W.__fonts_files[i]));
const key = (W, x) => [x[2 - 1], x[1] < 0 ? '-' : fileOf(W, x[1]) + '#' + x[2], x[3] < 0 ? '-' : fileOf(W, x[3]) + '#' + x[4], x[5] < 0 ? '-' : fileOf(W, x[5]) + '#' + x[6], x[7] < 0 ? '-' : fileOf(W, x[7]) + '#' + x[8]].slice(1).join('|');
const rm = new Map(R.__fonts_infos.filter((x) => x[0] !== 'ASCW3').map((x) => [x[0], x]));
const mm = new Map(G.__fonts_infos.map((x) => [x[0], x]));
const onlyRef = [...rm.keys()].filter((n) => !mm.has(n)), onlyMine = [...mm.keys()].filter((n) => !rm.has(n));
let same = 0; const diff = [];
for (const [n, x] of rm) { const y = mm.get(n); if (!y) continue; if (key(R, x) === key(G, y)) same++; else diff.push(n); }
console.log('families: stock ' + rm.size + ', own ' + mm.size + ', identical slots ' + same + ', different ' + diff.length);
console.log('only in stock (' + onlyRef.length + '): ' + onlyRef.slice(0, 15).join(' ; '));
console.log('only in own   (' + onlyMine.length + '): ' + onlyMine.slice(0, 15).join(' ; '));
console.log('different slots: ' + diff.slice(0, 15).join(' ; '));

// coverage: per code point, does the font chosen by the range table really have the glyph? (own table vs stock table)
function covered(W) { const s = new Set(); for (let i = 0; i < W.__fonts_ranges.length; i += 3) for (let c = W.__fonts_ranges[i]; c <= W.__fonts_ranges[i + 1]; c++) s.add(c); return s; }
const cr = covered(R), cm = covered(G);
let lost = 0, extra = 0; for (const c of cr) if (!cm.has(c)) lost++; for (const c of cm) if (!cr.has(c)) extra++;
console.log('ranges: stock ' + R.__fonts_ranges.length / 3 + ' (' + cr.size + ' code points), own ' + G.__fonts_ranges.length / 3 + ' (' + cm.size + '); in stock not own ' + lost + ', in own not stock ' + extra);
