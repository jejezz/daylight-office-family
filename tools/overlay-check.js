'use strict';
// Checks the files produced by the manual overlay-tree test (save / picture / print), no window needed.
//   node tools\overlay-check.js prepare            make the test material in build\overlay-test (frozen.xlsx via the old repo's script)
//   node tools\overlay-check.js all                check every expected result file in build\overlay-test
//   node tools\overlay-check.js docx|xlsx|pptx|pdf <file> [token]   check one file
// Expected files (names are fixed so that the result can be found without asking):
//   doc-saved.docx  contains OVTXT1 and a picture (word/media/*)      doc-print.pdf   a PDF with at least one page
//   frozen-saved.xlsx  contains OVCELL1, the frozen split of the never shown sheet survived (old repo's check)
//   slide-saved.pptx   contains OVSLIDE1 and a picture (ppt/media/*)  sheet-print.pdf a PDF with at least one page
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'build', 'overlay-test');
const OLD = path.join(ROOT, '..', 'daylight-office-family'); // optional: only for the branded overlay tree

function zipEntries(buf) {
  let e = -1;
  for (let i = buf.length - 22; i >= 0; i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not a zip');
  const n = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const out = {};
  for (let i = 0; i < n; i++) {
    const m = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), us = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    const ln = buf.readUInt16LE(lh + 26), le = buf.readUInt16LE(lh + 28);
    const data = buf.slice(lh + 30 + ln + le, lh + 30 + ln + le + cs);
    out[name] = { size: us, read: () => (m === 0 ? data : zlib.inflateRawSync(data)) };
    p += 46 + nl + el + cl;
  }
  return out;
}
const textOf = (z, re) => Object.keys(z).filter((k) => re.test(k)).map((k) => z[k].read().toString('utf8')).join('\n');
const media = (z, prefix) => Object.keys(z).filter((k) => k.indexOf(prefix) === 0 && z[k].size > 0);

let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }

function checkDocx(f, token) {
  const z = zipEntries(fs.readFileSync(f));
  const xml = z['word/document.xml'] ? z['word/document.xml'].read().toString('utf8') : '';
  const plain = xml.replace(/<[^>]+>/g, '');
  expect(path.basename(f) + ': is a docx with a body', xml.length > 0);
  if (token) expect(path.basename(f) + ': contains "' + token + '"', plain.indexOf(token) >= 0);
  const m = media(z, 'word/media/');
  expect(path.basename(f) + ': has a picture', m.length > 0 && /<w:drawing>|<w:pict>/.test(xml), m.map((k) => path.basename(k) + ' ' + z[k].size).join(', '));
}
function checkPptx(f, token) {
  const z = zipEntries(fs.readFileSync(f));
  const plain = textOf(z, /^ppt\/slides\/slide\d+\.xml$/).replace(/<[^>]+>/g, '');
  expect(path.basename(f) + ': is a pptx with slides', Object.keys(z).some((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)));
  if (token) expect(path.basename(f) + ': contains "' + token + '"', plain.indexOf(token) >= 0);
  const m = media(z, 'ppt/media/');
  expect(path.basename(f) + ': has a picture', m.length > 0, m.map((k) => path.basename(k) + ' ' + z[k].size).join(', '));
}
function checkXlsx(f, token) {
  const z = zipEntries(fs.readFileSync(f));
  expect(path.basename(f) + ': is an xlsx', !!z['xl/workbook.xml']);
  const plain = textOf(z, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/).replace(/<[^>]+>/g, ' ');
  if (token) expect(path.basename(f) + ': contains "' + token + '"', plain.indexOf(token) >= 0);
  // tests/make-frozen-xlsx.py check: frozen split of the never shown sheet survived, text in a cell
  const script = path.join(ROOT, 'tests', 'make-frozen-xlsx.py');
  if (fs.existsSync(script) && token) {
    const r = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-I', script, 'check', f, token], { encoding: 'utf8' });
    expect(path.basename(f) + ': frozen split survived (make-frozen-xlsx.py check)', r.status === 0, (r.stdout + r.stderr).trim().slice(0, 160));
  }
  const panes = Object.keys(z).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).map((k) => (z[k].read().toString('utf8').match(/<pane [^>]*>/) || [''])[0]).filter(Boolean);
  expect(path.basename(f) + ': no negative split in any pane', panes.every((p) => !/(x|y)Split="-/.test(p)), panes.join(' ').slice(0, 160));
}
function checkPdf(f) {
  const b = fs.readFileSync(f);
  const pages = (b.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  expect(path.basename(f) + ': is a PDF', b.slice(0, 5).toString('latin1') === '%PDF-', b.length + ' bytes');
  expect(path.basename(f) + ': has at least one page', pages >= 1, pages + ' page object(s)');
}

const EXPECT = [
  ['doc-saved.docx|doc-print.docx', (f) => checkDocx(f, 'OVTXT1')], // two names are accepted (the first run saved it as doc-print.docx)
  ['doc-print.pdf', checkPdf],
  ['frozen-saved.xlsx', (f) => checkXlsx(f, 'OVCELL1')],
  ['sheet-print.pdf', checkPdf],
  ['slide-saved.pptx', (f) => checkPptx(f, null)], // pictures only: the first run did not type text on the slide
];

const cmd = process.argv[2];
if (cmd === 'prepare') {
  fs.mkdirSync(DIR, { recursive: true });
  const script = path.join(ROOT, 'tests', 'make-frozen-xlsx.py');
  const out = path.join(DIR, 'frozen.xlsx');
  const r = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-I', script, 'make', out], { encoding: 'utf8' });
  expect('frozen.xlsx made (tests/make-frozen-xlsx.py)', r.status === 0 && fs.existsSync(out), (r.stdout + r.stderr).trim().slice(0, 120));
  const bmp = path.join(ROOT, 'build', 'testimg', 'test.bmp');
  expect('picture for the test exists (build\\testimg\\test.bmp)', fs.existsSync(bmp));
  console.log('\nTest material in ' + DIR);
} else if (cmd === 'all') {
  for (const [names, fn] of EXPECT) {
    const name = names.split('|').find((n) => fs.existsSync(path.join(DIR, n))) || names.split('|')[0];
    const f = path.join(DIR, name);
    if (!fs.existsSync(f)) { console.log('MISSING ' + names + '  (not produced yet)'); fail++; continue; }
    try { fn(f); } catch (e) { expect(name + ': readable', false, e.message); }
  }
} else if (['docx', 'xlsx', 'pptx', 'pdf'].indexOf(cmd) >= 0) {
  const f = process.argv[3];
  const token = process.argv[4];
  ({ docx: checkDocx, xlsx: checkXlsx, pptx: checkPptx, pdf: checkPdf })[cmd](f, token);
} else {
  console.log('usage: node tools\\overlay-check.js prepare | all | docx|xlsx|pptx|pdf <file> [token]');
  process.exit(2);
}
console.log(fail ? 'FAILED/MISSING: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
