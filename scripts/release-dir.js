'use strict';
// Release folder of a version: dist/<version>/ with the installer (and the zip / dmg when made), release-note.txt and SHA256SUMS.txt.
// Nothing is uploaded (the site needs a token): this folder is what the person who publishes uploads by hand.
// Usage: node scripts/release-dir.js [--version 0.2.0]   (npm run distro calls it after the package is built)
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const C = require('./lib/common.js');
const notes = require('./release-notes.js');

function sha256(file) {
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(1 << 20);
  try { for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) h.update(buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('hex');
}

// moves the packages of this version out of dist/ into dist/<version>/, writes the notes and the checksums; returns {dir, files}
function make(version, opt) {
  const dist = path.join(C.ROOT, 'dist');
  const dir = path.join(dist, version);
  fs.mkdirSync(dir, { recursive: true });
  const isPkg = (n) => /^DaylightOffice-.+\.(exe|dmg|zip)$/.test(n) && n.includes('-' + version + '-') || n === 'DaylightOffice-Setup-' + version + '.exe';
  if (fs.existsSync(dist)) {
    for (const n of fs.readdirSync(dist).filter((x) => isPkg(x) && fs.statSync(path.join(dist, x)).isFile())) {
      fs.rmSync(path.join(dir, n), { force: true });
      fs.renameSync(path.join(dist, n), path.join(dir, n));
    }
  }
  fs.rmSync(path.join(dist, 'SHA256SUMS.txt'), { force: true }); // the old place (before the version folders)
  const rn = notes.make(version, opt && opt.since);
  fs.writeFileSync(path.join(dir, 'release-note.txt'), rn.text);
  const pkgs = fs.readdirSync(dir).filter((n) => /\.(exe|dmg|zip)$/.test(n));
  fs.writeFileSync(path.join(dir, 'SHA256SUMS.txt'), pkgs.map((n) => sha256(path.join(dir, n)) + '  ' + n).join('\n') + (pkgs.length ? '\n' : ''));
  return { dir, files: ['release-note.txt', 'SHA256SUMS.txt'].concat(pkgs), notes: rn.count };
}

module.exports = { make, sha256 };

if (require.main === module) {
  const a = C.parseArgs(process.argv.slice(2), ['version', 'since']);
  const version = a.opts.version || JSON.parse(fs.readFileSync(path.join(C.APP, 'package.json'), 'utf8')).version;
  const r = make(version, { since: a.opts.since });
  console.log('release folder: ' + r.dir);
  for (const f of r.files) console.log('  ' + f + (/\.(exe|dmg|zip)$/.test(f) ? '  (' + (fs.statSync(path.join(r.dir, f)).size / 1048576).toFixed(1) + ' MB)' : ''));
  console.log('release notes: ' + r.notes + ' items');
}
