'use strict';
// Headless check of app/backup.js (backup of a file before a save overwrites it). Usage: node tools/backup-check.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const B = require('../app/backup.js');

let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-backup-'));
const dir = path.join(tmp, 'data', 'backup'); // does not exist yet: must be created
const doc = path.join(tmp, '내 문서 (1).docx');
fs.writeFileSync(doc, 'ORIGINAL BYTES');

const t0 = new Date(2026, 10, 20, 9, 5, 7);
const b1 = B.backupFile(doc, dir, 50, t0);
expect('the backup folder is created and the copy has the same bytes', fs.readFileSync(b1, 'utf8') === 'ORIGINAL BYTES');
expect('name is <yyyymmdd-hhmmss>_<name>, Korean name and spaces kept', path.basename(b1) === '20261120-090507_내 문서 (1).docx', path.basename(b1));
expect('the original is untouched', fs.readFileSync(doc, 'utf8') === 'ORIGINAL BYTES');

const b2 = B.backupFile(doc, dir, 50, t0); // same second, same name
expect('two backups in the same second do not overwrite each other', b2 !== b1 && fs.existsSync(b1) && fs.existsSync(b2), b2);

let threw = false;
try { B.backupFile(path.join(tmp, 'missing.docx'), dir, 50); } catch (e) { threw = true; }
expect('a missing source throws (the save must then not overwrite anything)', threw);

// pruning: keep the newest N
for (let i = 0; i < 8; i++) {
  const f = path.join(dir, 'old' + i + '.bin');
  fs.writeFileSync(f, 'x');
  const t = new Date(2020, 0, 1 + i);
  fs.utimesSync(f, t, t); // old0 oldest ... old7 newest of the old ones; all older than the real backups
}
const b3 = B.backupFile(doc, dir, 5, new Date(2026, 10, 20, 9, 6, 0));
const left = fs.readdirSync(dir);
expect('only the newest 5 files are kept', left.length === 5, String(left.length) + ': ' + left.join(', '));
expect('the copy just made is among them', left.includes(path.basename(b3)));
expect('the oldest ones were removed, the newest old ones stayed', !left.includes('old0.bin') && !left.includes('old1.bin') && left.includes('old7.bin'), left.join(', '));
expect('keep 0 or garbage still keeps the new copy', (() => { const b = B.backupFile(doc, dir, 0, new Date(2026, 10, 20, 9, 7, 0)); return fs.existsSync(b); })());
expect('stamp format', B.stampOf(new Date(2026, 0, 2, 3, 4, 5)) === '20260102-030405');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
process.exit(bad ? 1 : 0);
