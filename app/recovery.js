'use strict';
// Recovery of work that was not saved when the program ended unexpectedly.
// Every document window has a work folder <data>/docs/<id>/ (Editor.bin = the document as opened, changes/changes0.json =
// the edits made since, written by the editor while the user types). A normal close removes the folder, so a folder that is
// still there at the next start belongs to a session that did not end normally. session.json says what it was.
const fs = require('fs');
const path = require('path');

const META = 'session.json';
const CHANGES_REL = path.join('changes', 'changes0.json');
const DAY = 24 * 3600 * 1000;
const KEEP_RECOVERABLE_MS = 30 * DAY; // work with edits waits this long for the user
const KEEP_OTHER_MS = 3 * DAY;        // folders without edits (or without a session.json: older versions, tests)

function writeMeta(work, meta) {
  try { fs.writeFileSync(path.join(work, META), JSON.stringify(Object.assign({ v: 1 }, meta))); return true; } catch (e) { return false; }
}
function readMeta(work) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(work, META), 'utf8'));
    return m && m.v === 1 && typeof m.title === 'string' && typeof m.ext === 'string' && typeof m.doctype === 'string' ? m : null;
  } catch (e) { return null; }
}
// the file is ["c1","c2",...,]: every change is one quoted string (base64 has no quotes)
function countChanges(work) {
  try {
    const b = fs.readFileSync(path.join(work, CHANGES_REL));
    let q = 0;
    for (let i = 0; i < b.length; i++) if (b[i] === 0x22) q++;
    return Math.floor(q / 2);
  } catch (e) { return 0; }
}
function lastTouched(work) {
  let t = 0;
  for (const f of [work, path.join(work, CHANGES_REL)]) { try { t = Math.max(t, fs.statSync(f).mtimeMs); } catch (e) { /* missing */ } }
  return t;
}
// A password-protected PDF cannot be recovered: merging the edits needs the password, which is never stored (without it x2t drops the
// edits without an error). The trailer / xref stream dictionary that names /Encrypt sits at the end of the file.
function isEncryptedPdf(work, meta) {
  if (!meta || meta.doctype !== 'pdf') return false;
  let fd;
  try {
    fd = fs.openSync(path.join(work, 'Editor.bin'), 'r');
    const size = fs.fstatSync(fd).size, n = Math.min(size, 65536), buf = Buffer.alloc(n);
    fs.readSync(fd, buf, 0, n, size - n);
    return /\/Encrypt\b/.test(buf.toString('latin1'));
  } catch (e) { return false; } finally { if (fd !== undefined) { try { fs.closeSync(fd); } catch (e2) { /* ignore */ } } }
}
function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}
function removeWork(work) {
  try { fs.rmSync(work, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); return true; } catch (e) { return false; }
}

// Looks at the folders of <docsDir> that are not open in this program: returns {items} (recoverable work, newest first) and
// removes what is not worth keeping. opts: {openWorks: Set of absolute lower-case paths, now, isAlive}
function scan(docsDir, opts) {
  const o = Object.assign({ openWorks: new Set(), now: Date.now(), isAlive: pidAlive }, opts);
  const items = [];
  let removed = 0;
  let names = [];
  try { names = fs.readdirSync(docsDir); } catch (e) { return { items, removed }; }
  for (const n of names) {
    const work = path.join(docsDir, n);
    let st;
    try { st = fs.statSync(work); } catch (e) { continue; }
    if (!st.isDirectory() || o.openWorks.has(path.resolve(work).toLowerCase())) continue;
    const meta = readMeta(work);
    if (meta && meta.pid && meta.pid !== process.pid && o.isAlive(meta.pid)) continue; // another running copy of the program owns it
    const t = lastTouched(work), age = o.now - t, count = countChanges(work);
    if (meta && count > 0 && fs.existsSync(path.join(work, 'Editor.bin')) && age <= KEEP_RECOVERABLE_MS && !isEncryptedPdf(work, meta)) {
      items.push({ work, meta, count, mtime: t });
    } else if (age > KEEP_OTHER_MS) {
      if (removeWork(work)) removed++;
    }
  }
  items.sort((a, b) => b.mtime - a.mtime);
  return { items, removed };
}

// What the start page needs to know about the items of scan(): plain data (no paths), the id is the name of the work folder.
function describe(items) {
  return (items || []).map((i) => ({
    id: path.basename(i.work), title: String(i.meta.title), ext: String(i.meta.ext || ''), doctype: String(i.meta.doctype || ''),
    count: i.count | 0, mtime: Math.round(i.mtime),
  }));
}
// the item of scan() for an id from the page ('' / unknown -> null): the page never names a path
function findById(items, id) {
  return (items || []).find((i) => path.basename(i.work) === String(id)) || null;
}

module.exports = { describe, findById, isEncryptedPdf, META, CHANGES_REL, KEEP_RECOVERABLE_MS, KEEP_OTHER_MS, writeMeta, readMeta, countChanges, lastTouched, pidAlive, removeWork, scan };
