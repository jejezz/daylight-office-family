'use strict';
// Headless check of app/recovery.js (which work folders are offered for recovery, which are removed). Usage: node tools/recovery-check.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const R = require('../app/recovery.js');

let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const DAY = 24 * 3600 * 1000;
const NOW = Date.now();
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-recovery-'));
const docs = path.join(root, 'docs');
fs.mkdirSync(docs);

// make a work folder: opts {meta, changes (string), bin, ageDays, pid}
function mk(name, o) {
  const w = path.join(docs, name);
  fs.mkdirSync(path.join(w, 'changes'), { recursive: true });
  if (o.bin !== false) fs.writeFileSync(path.join(w, 'Editor.bin'), o.binData || 'BIN');
  if (o.meta !== false) R.writeMeta(w, { source: 'C:\\x\\' + name + '.docx', title: name + '.docx', ext: 'docx', doctype: o.doctype || 'word', isNew: false, created: NOW, pid: o.pid });
  if (o.changes) fs.writeFileSync(path.join(w, 'changes', 'changes0.json'), o.changes);
  const t = new Date(NOW - (o.ageDays || 0) * DAY);
  for (const f of [path.join(w, 'changes', 'changes0.json'), path.join(w, 'changes'), w]) { try { fs.utimesSync(f, t, t); } catch (e) { /* no such file */ } }
  return w;
}
const CH2 = '"64;AgAAADEA//8B==","18;BgAAADIA==",';
const DEAD = 2147483000; // no such process
mk('A-crashed', { changes: CH2, pid: DEAD, ageDays: 1 });
mk('B-no-edits-fresh', { pid: DEAD, ageDays: 0 });
mk('C-no-edits-old', { pid: DEAD, ageDays: 4 });
mk('D-no-meta-old', { meta: false, changes: CH2, ageDays: 4 });
mk('E-open-here', { changes: CH2, pid: process.pid });
mk('F-other-running-copy', { changes: CH2, pid: process.ppid || 1, ageDays: 1 });
mk('G-crashed-newer', { changes: '"1;x==",', pid: DEAD, ageDays: 0 });
mk('H-too-old', { changes: CH2, pid: DEAD, ageDays: 31 });
mk('I-no-bin', { changes: CH2, pid: DEAD, bin: false, ageDays: 1 });
mk('J-no-meta-fresh', { meta: false, ageDays: 0 });
const TRAILER = (extra) => Buffer.from('trailer\n<< /Root 2 0 R ' + extra + '/Size 87 >>\nstartxref\n1\n%%EOF');
mk('K-encrypted-pdf', { doctype: 'pdf', changes: CH2, pid: DEAD, ageDays: 1, binData: Buffer.concat([Buffer.alloc(100000, 'x'), TRAILER('/Encrypt 9 0 R ')]) });
mk('L-plain-pdf', { doctype: 'pdf', changes: CH2, pid: DEAD, ageDays: 2, binData: Buffer.concat([Buffer.from('%PDF-1.7 /Encrypt in the middle of the file is not the trailer '), Buffer.alloc(100000, 'x'), TRAILER('')]) });

expect('countChanges counts quoted strings', R.countChanges(path.join(docs, 'A-crashed')) === 2 && R.countChanges(path.join(docs, 'G-crashed-newer')) === 1 && R.countChanges(path.join(docs, 'B-no-edits-fresh')) === 0);
expect('readMeta: valid, missing, damaged', R.readMeta(path.join(docs, 'A-crashed')).title === 'A-crashed.docx' && R.readMeta(path.join(docs, 'D-no-meta-old')) === null && (() => { fs.writeFileSync(path.join(docs, 'J-no-meta-fresh', 'session.json'), '{oops'); return R.readMeta(path.join(docs, 'J-no-meta-fresh')) === null; })());

const open = new Set([path.resolve(path.join(docs, 'E-open-here')).toLowerCase()]);
const r = R.scan(docs, { openWorks: open, now: NOW });
const names = r.items.map((i) => path.basename(i.work));
expect('offered: the crashed ones only, newest first (a plain PDF yes, a password-protected PDF no)', JSON.stringify(names) === JSON.stringify(['G-crashed-newer', 'A-crashed', 'L-plain-pdf']), names.join(','));
expect('a password-protected PDF is recognised by /Encrypt near the end of the file, only for PDFs', R.isEncryptedPdf(path.join(docs, 'K-encrypted-pdf'), R.readMeta(path.join(docs, 'K-encrypted-pdf'))) && !R.isEncryptedPdf(path.join(docs, 'L-plain-pdf'), R.readMeta(path.join(docs, 'L-plain-pdf'))) && !R.isEncryptedPdf(path.join(docs, 'A-crashed'), R.readMeta(path.join(docs, 'A-crashed'))) && !R.isEncryptedPdf(path.join(docs, 'nope'), null));
expect('the item carries meta and the number of edits', r.items[1].meta.title === 'A-crashed.docx' && r.items[1].count === 2);
const left = fs.readdirSync(docs).sort();
expect('removed: no edits and old, no meta and old, too old', !left.includes('C-no-edits-old') && !left.includes('D-no-meta-old') && !left.includes('H-too-old'), left.join(','));
expect('kept: fresh without edits, open here, another running copy, no bin, no meta fresh, the protected PDF', ['B-no-edits-fresh', 'E-open-here', 'F-other-running-copy', 'I-no-bin', 'J-no-meta-fresh', 'K-encrypted-pdf'].every((n) => left.includes(n)), left.join(','));
expect('removed count', r.removed === 3, String(r.removed));
const desc = R.describe(r.items);
expect('describe: plain data for the start page, id = work folder name, no path', desc.length === 3 && desc[0].id === 'G-crashed-newer' && desc[1].id === 'A-crashed' && desc[1].title === 'A-crashed.docx'
  && desc[1].count === 2 && desc[1].doctype === 'word' && desc[1].ext === 'docx' && typeof desc[1].mtime === 'number' && !JSON.stringify(desc).includes('docs'), JSON.stringify(desc[1]));
expect('findById: the item of a known id, null for unknown / empty / path-like ids', R.findById(r.items, 'A-crashed') === r.items[1] && R.findById(r.items, 'nope') === null && R.findById(r.items, '') === null
  && R.findById(r.items, '..\\A-crashed') === null && R.findById(r.items, path.join(docs, 'A-crashed')) === null && R.findById(undefined, 'x') === null);
expect('an unknown folder is no problem', R.scan(path.join(root, 'none'), {}).items.length === 0);
expect('pidAlive: this process yes, nonsense no', R.pidAlive(process.pid) && !R.pidAlive(DEAD) && !R.pidAlive(0) && !R.pidAlive('x'));
expect('removeWork removes a folder with files', (() => { const w = path.join(docs, 'A-crashed'); const ok = R.removeWork(w); return ok && !fs.existsSync(w); })());

fs.rmSync(root, { recursive: true, force: true });
console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
process.exit(bad ? 1 : 0);
