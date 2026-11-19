'use strict';
// docx -> Editor.bin with x2t as a child process (Windows and macOS). Used by scripts/run.js --docx.
// Usage: node tools/x2t-docx-to-bin.js [--docx <file>] [--out build/x2t-out] [--upstream <tree>]
const path = require('path');
const fs = require('fs');
const x2t = require('../app/x2t.js');

const a = process.argv.slice(2);
const arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const upstream = path.resolve(arg('upstream', x2t.UPSTREAM_DEFAULT));
const docx = path.resolve(arg('docx', path.join(x2t.ROOT, '..', 'daylight-office-family', 'tests', 'data', 'hello.docx')));
const out = path.resolve(arg('out', path.join(x2t.ROOT, 'build', 'x2t-out')));
const exe = path.join(upstream, 'converter', x2t.X2T_NAME);
for (const p of [exe, docx]) if (!fs.existsSync(p)) { console.error('missing: ' + p); process.exit(2); }
const bin = path.join(out, 'Editor.bin');
fs.mkdirSync(out, { recursive: true });
fs.rmSync(bin, { force: true });
console.log('x2t: ' + exe);
x2t.runX2t({ from: docx, to: bin, format: 8193, upstream, tempDir: path.join(out, 'tmp') }).then((r) => { // 8193 = canvas word
  console.log('exit code: ' + r.code);
  if (r.stdout.trim()) console.log(r.stdout.trim());
  if (r.stderr.trim()) console.error(r.stderr.trim());
  if (fs.existsSync(bin)) { console.log('Editor.bin: ' + fs.statSync(bin).size + ' bytes'); process.exit(r.code === 0 ? 0 : 1); }
  console.log('Editor.bin NOT created'); process.exit(1);
});
