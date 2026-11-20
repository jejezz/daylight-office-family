'use strict';
// Backup of a file that is about to be overwritten by a save: a copy in <dir> named <yyyymmdd-hhmmss>_<name>
// (the data folder, not next to the document, so the user's folders stay clean). Only the newest `keep` files of <dir> are kept.
const fs = require('fs');
const path = require('path');

const p2 = (n) => String(n).padStart(2, '0');
function stampOf(d) {
  return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds());
}

// Copies `file` into `dir` and prunes old backups. Returns the path of the copy; throws when the copy could not be made.
function backupFile(file, dir, keep, now) {
  fs.mkdirSync(dir, { recursive: true });
  const stamp = stampOf(now || new Date());
  const name = path.basename(file);
  let dst = path.join(dir, stamp + '_' + name);
  for (let i = 2; fs.existsSync(dst); i++) dst = path.join(dir, stamp + '_' + i + '_' + name);
  fs.copyFileSync(file, dst, fs.constants.COPYFILE_EXCL);
  prune(dir, keep, dst);
  return dst;
}

// Deletes everything but the newest `keep` files of `dir` (never `protect`, the copy just made). Errors are ignored: a
// failed prune must not fail the save.
function prune(dir, keep, protect) {
  try {
    const all = fs.readdirSync(dir).map((n) => {
      const f = path.join(dir, n);
      const st = fs.statSync(f);
      return { f, t: st.mtimeMs, file: st.isFile() };
    }).filter((x) => x.file).sort((a, b) => b.t - a.t || (a.f < b.f ? 1 : -1));
    for (const x of all.slice(Math.max(1, keep | 0))) if (x.f !== protect) fs.unlinkSync(x.f);
  } catch (e) { /* ignore */ }
}

module.exports = { backupFile, prune, stampOf };
