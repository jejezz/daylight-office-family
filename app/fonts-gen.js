'use strict';
// AllFonts.js generator (step A of docs/EXPERIMENTS.md 54): scans font folders with an own sfnt reader (no native code)
// and writes the file the editors load (window.__fonts_files / __fonts_infos / __fonts_ranges). x2t needs none of this.
//
//   __fonts_files   absolute paths (forward slashes), sorted
//   __fonts_infos   [family, regFile, regFace, italicFile, italicFace, boldFile, boldFace, boldItalicFile, boldItalicFace]
//                   (indices into __fonts_files, -1 = none; face = index inside a .ttc), sorted by family
//   __fonts_ranges  flat triples first, last, infoIndex: for every code point a font that has it (fallback font)
// g_fonts_selection_bin (core renderer only, no editor reads it) is not written.
const fs = require('fs');
const path = require('path');

const FONT_EXT = /\.(ttf|otf|ttc|otc)$/i;

// ---- sfnt reading: only the tables we need, by offset, so a 20 MB CJK font is not read whole ----
function readAt(fd, pos, len) {
  const b = Buffer.alloc(len);
  const n = fs.readSync(fd, b, 0, len, pos);
  return n === len ? b : b.subarray(0, n);
}

function tables(fd, base) {
  const h = readAt(fd, base, 12);
  if (h.length < 12) return null;
  const tag = h.toString('latin1', 0, 4);
  if (!['\0\x01\0\0', 'OTTO', 'true', 'typ1'].includes(tag)) return null;
  const n = h.readUInt16BE(4);
  const d = readAt(fd, base + 12, n * 16);
  const t = {};
  for (let i = 0; i + 16 <= d.length; i += 16) t[d.toString('latin1', i, i + 4)] = { off: d.readUInt32BE(i + 8), len: d.readUInt32BE(i + 12) };
  return t;
}

function decodeName(b, platform) {
  if (platform === 3 || platform === 0) { // UTF-16BE
    const s = Buffer.from(b); s.swap16();
    return s.toString('utf16le');
  }
  return b.toString('latin1'); // Mac Roman, ASCII range is enough for the names we keep
}

// name records: Map id -> [{platform, lang, text}]
function names(fd, t) {
  if (!t.name) return {};
  const nt = readAt(fd, t.name.off, Math.min(t.name.len, 1 << 20));
  const count = nt.readUInt16BE(2), so = nt.readUInt16BE(4);
  const out = {};
  for (let i = 0; i < count; i++) {
    const p = 6 + i * 12;
    if (p + 12 > nt.length) break;
    const platform = nt.readUInt16BE(p), lang = nt.readUInt16BE(p + 4), id = nt.readUInt16BE(p + 6);
    const len = nt.readUInt16BE(p + 8), off = nt.readUInt16BE(p + 10);
    if (![1, 2, 4, 16, 17].includes(id) || (platform !== 3 && platform !== 1 && platform !== 0)) continue;
    const raw = nt.subarray(so + off, so + off + len);
    (out[id] = out[id] || []).push({ platform, lang, text: decodeName(raw, platform).replace(/\0/g, '').trim() });
  }
  return out;
}

function english(list) {
  if (!list) return '';
  const pick = list.find((r) => r.platform === 3 && r.lang === 0x409) || list.find((r) => r.platform === 1 && r.lang === 0) || list.find((r) => r.platform === 3 && (r.lang & 0xff) === 9) || list[0];
  return pick ? pick.text : '';
}

// coverage as sorted [first, last] pairs from the best cmap subtable
function coverage(fd, t) {
  if (!t.cmap) return [];
  const c = readAt(fd, t.cmap.off, Math.min(t.cmap.len, 1 << 22));
  const n = c.readUInt16BE(2);
  const subs = [];
  for (let i = 0; i < n; i++) subs.push({ p: c.readUInt16BE(4 + i * 8), e: c.readUInt16BE(6 + i * 8), off: c.readUInt32BE(8 + i * 8) });
  const rank = (s) => (s.p === 3 && s.e === 10 ? 0 : s.p === 0 && s.e >= 4 ? 1 : s.p === 3 && s.e === 1 ? 2 : s.p === 0 ? 3 : s.p === 3 && s.e === 0 ? 4 : 9);
  subs.sort((a, b) => rank(a) - rank(b));
  const s = subs[0];
  if (!s || rank(s) === 9) return [];
  const o = s.off, fmt = c.readUInt16BE(o), r = [];
  if (fmt === 12 || fmt === 13) {
    const g = c.readUInt32BE(o + 12);
    for (let i = 0; i < g; i++) { const q = o + 16 + i * 12; if (q + 12 > c.length) break; r.push([c.readUInt32BE(q), c.readUInt32BE(q + 4)]); }
  } else if (fmt === 4) {
    const sc = c.readUInt16BE(o + 6) / 2;
    const endP = o + 14, startP = endP + sc * 2 + 2, deltaP = startP + sc * 2, rangeP = deltaP + sc * 2;
    for (let i = 0; i < sc; i++) {
      const end = c.readUInt16BE(endP + i * 2), start = c.readUInt16BE(startP + i * 2);
      if (start === 0xFFFF || end < start) continue;
      const ro = c.readUInt16BE(rangeP + i * 2), dl = c.readInt16BE(deltaP + i * 2);
      if (ro === 0) { if (((start + dl) & 0xFFFF) !== 0 || end > start) r.push([start, end]); continue; }
      // glyph index array: take only code points that map to a non-zero glyph
      let a = -1;
      for (let ch = start; ch <= end; ch++) {
        const gp = rangeP + i * 2 + ro + (ch - start) * 2;
        const gi = gp + 2 <= c.length ? c.readUInt16BE(gp) : 0;
        if (gi !== 0) { if (a < 0) a = ch; } else if (a >= 0) { r.push([a, ch - 1]); a = -1; }
      }
      if (a >= 0) r.push([a, end]);
    }
  } else if (fmt === 6) {
    const first = c.readUInt16BE(o + 6), cnt = c.readUInt16BE(o + 8);
    if (cnt) r.push([first, first + cnt - 1]);
  } else if (fmt === 0) r.push([0, 255]);
  r.sort((x, y) => x[0] - y[0]);
  return r;
}

// fields of one font-selection record (g_fonts_selection_bin, read by CFontSelectList in sdkjs): OS/2 values scaled to 1000 units / em
function selection(fd, t, base, nm, family) {
  const o2 = t['OS/2'] ? readAt(fd, t['OS/2'].off, Math.min(t['OS/2'].len, 100)) : Buffer.alloc(0);
  const upm = t.head ? readAt(fd, t.head.off + 18, 2).readUInt16BE(0) || 1000 : 1000;
  const sc = (v) => Math.trunc((v * 1000) / upm);
  const u16 = (i) => (o2.length >= i + 2 ? o2.readUInt16BE(i) : 0);
  const i16 = (i) => (o2.length >= i + 2 ? o2.readInt16BE(i) : 0);
  const u32 = (i) => (o2.length >= i + 4 ? o2.readUInt32BE(i) : 0);
  const ver = u16(0);
  const sig = readAt(fd, base, 4).toString('latin1');
  const others = [];
  for (const r of (nm[1] || [])) if (r.platform === 3 && r.text && r.text !== family && !others.includes(r.text)) others.push(r.text);
  return {
    names: others,
    fixed: t.post ? readAt(fd, t.post.off + 12, 4).readUInt32BE(0) !== 0 : false,
    panose: [...o2.subarray(32, 42), ...Array(10).fill(0)].slice(0, 10),
    ur: [u32(42), u32(46), u32(50), u32(54)],
    cp: ver >= 1 ? [u32(78), u32(82)] : [0, 0],
    weight: u16(4), width: u16(6), famClass: i16(30), fmt: sig === 'OTTO' ? 2 : 1,
    avg: sc(i16(2)), asc: sc(i16(68)), desc: sc(i16(70)), gap: sc(i16(72)),
    xh: ver >= 2 ? sc(i16(86)) : 0, cap: ver >= 2 ? sc(i16(88)) : 0, type: u16(8),
  };
}

// one face of a file -> {family, italic, bold, cover} or null
function readFace(fd, base) {
  const t = tables(fd, base);
  if (!t) return null;
  const nm = names(fd, t);
  let family = english(nm[1]) || english(nm[16]);
  if (!family) return null;
  let bold = false, italic = false;
  if (t['OS/2'] && t['OS/2'].len >= 64) {
    const sel = readAt(fd, t['OS/2'].off + 62, 2).readUInt16BE(0);
    italic = !!(sel & 1); bold = !!(sel & 32);
  } else if (t.head) {
    const ms = readAt(fd, t.head.off + 44, 2).readUInt16BE(0);
    bold = !!(ms & 1); italic = !!(ms & 2);
  }
  // Apple's fonts keep ONE family name for all weights (Apple SD Gothic Neo: Thin ... Heavy, nine faces; only the style name differs:
  // Regular, Medium, SemiBold, Bold, Heavy ...), and the Bold face does not set the bold bit. The editors pick a face by family name and
  // style, so with nine "Regular" faces of one name x2t took the last one, Heavy, for every Hangul syllable of a PDF. Like Windows does with
  // "Segoe UI Semibold": a weight other than Regular / Bold becomes its own family name, and Bold is marked as bold (a real bold face).
  const sub = english(nm[17]) || english(nm[2]) || '';
  if (/^bold( italic| oblique)?$/i.test(sub)) bold = true;
  if (/(italic|oblique)$/i.test(sub)) italic = true;
  const std = /^(regular|italic|oblique|bold|bold italic|bold oblique|book|normal|roman)$/i;
  if (sub && !std.test(sub) && !family.toLowerCase().endsWith(sub.toLowerCase())) family = family + ' ' + sub;
  // localized family names (win platform): used for the East-Asian preview sheet
  const loc = (ids) => { const l = (nm[1] || []).concat(nm[16] || []).find((r) => r.platform === 3 && ids.includes(r.lang) && r.text); return l ? l.text : ''; };
  const local = { ko: loc([0x412]), ja: loc([0x411]), zh: loc([0x804, 0x404, 0xC04, 0x1004, 0x1404]) };
  return { family, bold, italic, local, cover: coverage(fd, t), sel: selection(fd, t, base, nm, family) };
}

function readFile(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const head = readAt(fd, 0, 12);
    const faces = [];
    if (head.toString('latin1', 0, 4) === 'ttcf') {
      const n = Math.min(head.readUInt32BE(8), 64);
      const offs = readAt(fd, 12, n * 4);
      for (let i = 0; i < n; i++) faces.push(readFace(fd, offs.readUInt32BE(i * 4)));
    } else faces.push(readFace(fd, 0));
    return faces;
  } finally { fs.closeSync(fd); }
}

// ---- scanning ----
function scanDir(dir, out, recursive) {
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (recursive) scanDir(p, out, true); } else if (FONT_EXT.test(e.name)) out.push(p);
  }
}

function systemFontDirs() {
  if (process.platform === 'win32') {
    const la = process.env.LOCALAPPDATA || '';
    return [
      { dir: path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts'), recursive: false },
      { dir: path.join(la, 'Microsoft', 'Windows', 'Fonts'), recursive: false },
      { dir: path.join(la, 'Microsoft', 'FontCache', '4', 'CloudFonts'), recursive: true },
    ];
  }
  if (process.platform === 'darwin') {
    return ['/System/Library/Fonts', '/Library/Fonts', path.join(process.env.HOME || '', 'Library', 'Fonts')].map((dir) => ({ dir, recursive: true }));
  }
  return ['/usr/share/fonts', '/usr/local/share/fonts', path.join(process.env.HOME || '', '.fonts')].map((dir) => ({ dir, recursive: true }));
}

// Fallback preference: first covering font in this list wins, then the others (symbol / icon fonts last).
// (macOS names: Apple SD Gothic Neo = Korean, Hiragino Sans = Japanese, PingFang SC = Chinese; they sit behind their Windows counterparts)
const PREFER = ['Arial', 'Times New Roman', 'Segoe UI', 'Malgun Gothic', 'Apple SD Gothic Neo', 'Batang', 'SimSun', 'MS Gothic', 'Hiragino Sans', 'PingFang SC',
  'Nirmala UI', 'Segoe UI Historic', 'Segoe UI Symbol', 'Ebrima', 'Gadugi', 'Microsoft Yi Baiti', 'DejaVu Sans', 'Asana Math', 'OpenSymbol', 'SimSun-ExtB', 'SimSun-ExtG'];

function buildRanges(infos, covers) {
  const prio = infos.map((x, i) => {
    const p = PREFER.indexOf(x[0]);
    return p >= 0 ? p : 1000 + (/nerd|symbol|icon|awesome|wingdings|webdings/i.test(x[0]) ? 5000 : 0) + i;
  });
  const order = infos.map((_, i) => i).filter((i) => covers[i].length).sort((a, b) => prio[a] - prio[b]);
  const cuts = new Set();
  for (const i of order) for (const [a, b] of covers[i]) { cuts.add(a); cuts.add(b + 1); }
  const pts = [...cuts].sort((a, b) => a - b);
  const has = (c, cp) => { let lo = 0, hi = c.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (c[m][1] < cp) lo = m + 1; else if (c[m][0] > cp) hi = m - 1; else return true; } return false; };
  const out = [];
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k], b = pts[k + 1] - 1;
    const last = out.length - 3;
    // keep the font of the touching previous range while it still has the code point: fewer, longer ranges
    const keep = last >= 0 && out[last + 1] + 1 === a && has(covers[out[last + 2]], a) ? out[last + 2] : undefined;
    const f = keep !== undefined ? keep : order.find((i) => has(covers[i], a));
    if (f === undefined) continue;
    if (last >= 0 && out[last + 2] === f && out[last + 1] + 1 === a) out[last + 1] = b; else out.push(a, b, f);
  }
  return out;
}

// font_selection.bin: count, then one record per face (little endian; layout of CFontSelect.fromStream, version 2)
function selectionBin(recs) {
  const i32 = (v) => { const b = Buffer.alloc(4); b.writeInt32LE(v); return b; };
  const u32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v >>> 0); return b; };
  const u16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16LE(v & 0xFFFF); return b; };
  const str = (t) => { const b = Buffer.from(t, 'utf8'); return Buffer.concat([i32(b.length), b]); };
  const parts = [i32(recs.length)];
  for (const r of recs) {
    const body = Buffer.concat([
      str(r.family), i32(r.names.length), ...r.names.map(str), str(r.file.split('/').join('\\')),
      i32(r.index), i32(r.italic ? 1 : 0), i32(r.bold ? 1 : 0), i32(r.fixed ? 1 : 0), i32(10), Buffer.from(r.panose),
      ...r.ur.map(u32), ...r.cp.map(u32), u16(r.weight), u16(r.width), u16(r.famClass), u16(r.fmt),
      u16(r.avg), u16(r.asc), u16(r.desc), u16(r.gap), u16(r.xh), u16(r.cap), u16(r.type),
    ]);
    parts.push(i32(body.length + 4), body); // the record length counts its own 4 bytes
  }
  return Buffer.concat(parts);
}

// opts: {dirs: [{dir, recursive}], files: [path], onlyFiles: bool}; returns {js, stats}
function generate(opts) {
  opts = opts || {};
  const list = [];
  for (const d of opts.dirs || systemFontDirs()) scanDir(d.dir, list, d.recursive);
  for (const f of opts.files || []) list.push(f);
  const seen = new Set(), files = [];
  for (const f of list) { const k = path.resolve(f).split('\\').join('/'); if (!seen.has(k.toLowerCase())) { seen.add(k.toLowerCase()); files.push(k); } }
  files.sort();
  const fam = new Map(); // family -> {slots: [fileIdx, face]x4, cover}
  const bad = [];
  const selRecs = [];
  files.forEach((f, fi) => {
    let faces;
    try { faces = readFile(f); } catch (e) { bad.push(f + ': ' + e.message); return; }
    faces.forEach((face, idx) => {
      // macOS keeps hidden system fonts whose family starts with a dot (.LastResort has a glyph, a box, for EVERY code point, so it won the
      // fallback of all characters above 127 and every Hangul syllable was drawn as a box). They are not for documents: leave them out.
      if (face && face.family.charAt(0) === '.') return;
      if (face) selRecs.push(Object.assign({ file: f, index: idx, family: face.family, bold: face.bold, italic: face.italic }, face.sel));
      if (!face) return;
      let e = fam.get(face.family);
      if (!e) { e = { slots: [-1, -1, -1, -1, -1, -1, -1, -1], cover: [], local: face.local }; fam.set(face.family, e); }
      const s = (face.bold ? 2 : 0) + (face.italic ? 1 : 0); // 0 regular, 1 italic, 2 bold, 3 bold italic
      if (e.slots[s * 2] < 0) { e.slots[s * 2] = fi; e.slots[s * 2 + 1] = idx; }
      if (s === 0 || !e.cover.length) e.cover = face.cover;
    });
  });
  const names = [...fam.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const infos = names.map((n) => {
    const s = fam.get(n).slots;
    // slot order in the file: regular, italic, bold, bold italic
    return [n, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7]];
  });
  const ranges = buildRanges(infos, names.map((n) => fam.get(n).cover));
  const q = (s) => JSON.stringify(s);
  let js = '\uFEFFwindow["__all_fonts_js_version__"] = 2;\n\nwindow["__fonts_files"] = [\n' + files.map(q).join(',\n') + '\n];\n\n';
  js += 'window["__fonts_infos"] = [\n' + infos.map((x) => '[' + x.map((v) => (typeof v === 'string' ? q(v) : v)).join(',') + ']').join(',\n') + '\n];\n\n';
  js += 'window["__fonts_ranges"] = [\n' + ranges.join(',') + '\n];\n';
  const local = names.map((n) => fam.get(n).local);
  const selBin = selectionBin(selRecs);
  js += '\nwindow["g_fonts_selection_bin"] = "' + selBin.toString('base64') + '";\n';
  return { js, files, infos, ranges, bad, local, selBin, selCount: selRecs.length };
}

// scan, write AllFonts.js into outDir (and fonts.log like the native tool); extra = [{dir, recursive}] or files
function writeAllFonts(outDir, opts) {
  const r = generate(opts);
  fs.mkdirSync(outDir, { recursive: true });
  const tmp = path.join(outDir, 'AllFonts.js.tmp');
  fs.writeFileSync(tmp, r.js);
  fs.renameSync(tmp, path.join(outDir, 'AllFonts.js'));
  const loc = {};
  r.infos.forEach((x, i) => { if (r.local[i].ko || r.local[i].ja || r.local[i].zh) loc[x[0]] = r.local[i]; });
  fs.writeFileSync(path.join(outDir, 'font_selection.bin'), r.selBin);
  fs.writeFileSync(path.join(outDir, 'fonts-local.json'), JSON.stringify(loc)); // localized names for the East-Asian preview sheet
  fs.writeFileSync(path.join(outDir, 'fonts.log'), 'DAYLIGHT_FONTS_GEN_1\n' + r.files.join('\n') + '\n');
  return r;
}

// The fonts of this PC plus the fonts folder of an editor tree (bundled fonts such as Gowun Dodum) -> outDir. The preview sheets
// (font-thumbs.js) and the marker file fonts-source.txt are the caller's job: the marker goes last, so an interrupted run is redone.
function buildInto(outDir, upstream, extraDirs) {
  const dirs = systemFontDirs().concat([{ dir: path.join(upstream, 'fonts'), recursive: true }], extraDirs || []);
  return writeAllFonts(outDir, { dirs });
}
const SOURCE_FILE = 'fonts-source.txt';
// Raise when the generator changes what it writes (2: macOS hidden fonts left out, Apple fallback fonts): lists made by an older
// generator are then made again, in a checkout (scripts/run.js) and in an installed app (main.js).
const GEN_VERSION = 3; // 3: weights of one family (Apple SD Gothic Neo ...) become their own families
const sourceTag = (upstream) => upstream + '|gen' + GEN_VERSION;
// true when outDir holds a complete, current font list for this editor tree
// (the preview sheets are NOT part of this test: they are made on demand, see sheetsMissing / neededSheet below)
function isCurrent(outDir, upstream) {
  try {
    const need = ['AllFonts.js', 'font_selection.bin'];
    if (!need.every((f) => fs.existsSync(path.join(outDir, f)))) return false;
    return fs.readFileSync(path.join(outDir, SOURCE_FILE), 'utf8').trim() === sourceTag(upstream);
  } catch (e) { return false; }
}
// "did the installed fonts change?" test: hash of the name and size of every font file. A folder's modification time is NOT used:
// it moves without any font changing (install then remove, font cache refresh), which redid the list for nothing.
function fingerprint() {
  const lines = [];
  for (const d of systemFontDirs()) {
    const files = []; scanDir(d.dir, files, d.recursive);
    for (const f of files) { try { lines.push(f.toLowerCase() + '|' + fs.statSync(f).size); } catch (e) { /* vanished while scanning */ } }
  }
  lines.sort();
  return 'v2:' + lines.length + ':' + require('crypto').createHash('sha1').update(lines.join('\n')).digest('hex');
}
// ---- preview sheets (fonts_thumbnail[_ea][@scale].png + .png.bin) ----
// The editor reads ONE sheet per run: the scale nearest to its pixel ratio, and the _ea (East-Asian: zh / ja / ko, localized names) one
// for those UI languages. So only that one is made before the program starts; the others are filled in later in the background.
// A sheet is valid only for the list it was drawn for: it is deleted when the list is made again (clearSheets).
const SHEET_SCALES = [1, 1.25, 1.5, 1.75, 2];
const sheetName = (ea, scale) => 'fonts_thumbnail' + (ea ? '_ea' : '') + (scale === 1 ? '' : '@' + scale + 'x') + '.png';
const allSheets = () => [false, true].flatMap((ea) => SHEET_SCALES.map((s) => sheetName(ea, s)));
const isEaLang = (lang) => /^(zh|ja|ko)([-_]|$)/i.test(String(lang || ''));
// sheet the editor will ask for: same choice as ComboBoxFonts.js (first nearest scale wins)
function neededSheet(lang, ratio) {
  let best = SHEET_SCALES[0];
  for (const s of SHEET_SCALES) if (Math.abs(ratio - s) < Math.abs(ratio - best) - 0.0001) best = s;
  return sheetName(isEaLang(lang), best);
}
const sheetExists = (dir, name) => fs.existsSync(path.join(dir, name)) && fs.existsSync(path.join(dir, name + '.bin'));
const sheetsMissing = (dir) => allSheets().filter((n) => !sheetExists(dir, n));
function clearSheets(dir) {
  let ents = []; try { ents = fs.readdirSync(dir); } catch (e) { return; }
  for (const f of ents) if (/^fonts_thumbnail[A-Za-z0-9_@.]*\.png(\.bin|\.tmp)?$/.test(f)) { try { fs.unlinkSync(path.join(dir, f)); } catch (e) { /* in use */ } }
}
// file name asked for (fonts_thumbnail_ea@2x.png[.bin]) -> an existing sheet to serve instead, or '' (none at all).
// Same language first (nearest scale), else the other one: a sheet of another scale is only scaled by the browser.
function fallbackSheet(dir, asked) {
  const m = /^fonts_thumbnail(_ea)?(?:@([\d.]+)x)?\.png(\.bin)?$/.exec(asked);
  if (!m) return '';
  const want = m[2] ? parseFloat(m[2]) : 1, ext = m[3] || '';
  for (const ea of [!!m[1], !m[1]]) {
    const have = SHEET_SCALES.filter((s) => sheetExists(dir, sheetName(ea, s))).sort((a, b) => Math.abs(a - want) - Math.abs(b - want));
    if (have.length) return sheetName(ea, have[0]) + ext;
  }
  return '';
}
// why the list has to be made again ('' = it does not); only for the log
function staleReason(outDir, upstream, fpOld, fp) {
  if (!fs.existsSync(path.join(outDir, 'AllFonts.js'))) return 'first start (no font list)';
  if (!isCurrent(outDir, upstream)) return 'editor tree or generator version changed (' + sourceTag(upstream) + ')';
  if (fpOld !== fp) return 'installed fonts changed (' + (fpOld.startsWith('v2:') ? 'fingerprint differs' : 'old fingerprint format, one-time') + ')';
  return '';
}
const markCurrent = (outDir, upstream) => fs.writeFileSync(path.join(outDir, SOURCE_FILE), sourceTag(upstream) + '\n');

module.exports = { generate, writeAllFonts, buildInto, isCurrent, markCurrent, sourceTag, fingerprint, staleReason, SHEET_SCALES, sheetName, allSheets, neededSheet, sheetsMissing, clearSheets, fallbackSheet, readFile, systemFontDirs, scanDir };
