'use strict';
// Headless save check (no window): Editor.bin (+ optional changes file) -> docx via x2t, then verify
// that word/document.xml of the result contains the expected text.
// Usage: node tools/x2t-save-check.js [--changes=<file>] [--expect=<text>]... [--out=<docx>]
//   (expects build/x2t-out/Editor.bin from tools/x2t-docx-to-bin.js)
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const { runX2t, ROOT } = require('../app/x2t.js');

function arg(n, all) {
  const p = '--' + n + '=';
  const v = process.argv.filter((x) => x.startsWith(p)).map((x) => x.slice(p.length));
  return all ? v : v[0];
}

// minimal zip reader (central directory + deflate/stored), enough for docx
function readZipEntry(buf, name) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip (no end-of-central-directory)');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const lho = buf.readUInt32LE(p + 42);
    const fname = buf.toString('utf8', p + 46, p + 46 + nlen);
    if (fname === name) {
      const ln = buf.readUInt16LE(lho + 26), le = buf.readUInt16LE(lho + 28);
      const data = buf.slice(lho + 30 + ln + le, lho + 30 + ln + le + csize);
      return method === 0 ? data : zlib.inflateRawSync(data);
    }
    p += 46 + nlen + elen + clen;
  }
  return null;
}

(async () => {
  const work = path.join(ROOT, 'build', 'x2t-out');
  const bin = path.join(work, 'Editor.bin');
  if (!fs.existsSync(bin)) { console.error('FAIL: ' + bin + ' missing (run node tools/x2t-docx-to-bin.js)'); process.exit(2); }
  const out = path.resolve(arg('out') || path.join(work, 'saved-check.docx'));
  const changes = arg('changes');
  const chDir = path.join(work, 'changes');
  const chFile = path.join(chDir, 'changes0.json');
  // x2t looks for changes/changes0.json next to the input Editor.bin
  if (changes) { fs.mkdirSync(chDir, { recursive: true }); fs.copyFileSync(changes, chFile); }
  else if (fs.existsSync(chFile)) fs.renameSync(chFile, chFile + '.bak');
  if (fs.existsSync(out)) fs.unlinkSync(out);
  const r = await runX2t({ from: bin, to: out, format: 65, tempDir: path.join(work, 'tmp-save-check'), fromChanges: !!changes });
  if (!changes && fs.existsSync(chFile + '.bak')) fs.renameSync(chFile + '.bak', chFile);
  console.log('x2t exit code: ' + r.code + (changes ? ' (with changes)' : ' (no changes)'));
  if (r.code !== 0 || !fs.existsSync(out)) { console.error('FAIL: x2t did not produce ' + out + '\n' + r.stdout + r.stderr); process.exit(1); }
  const docx = fs.readFileSync(out);
  const xml = readZipEntry(docx, 'word/document.xml');
  if (!xml) { console.error('FAIL: word/document.xml not found in ' + out); process.exit(1); }
  const text = xml.toString('utf8').replace(/<[^>]+>/g, '');
  console.log('docx: ' + out + ' (' + docx.length + ' bytes); text: ' + JSON.stringify(text.slice(0, 200)));
  const expects = arg('expect', true);
  if (expects.length === 0) expects.push('Daylight smoke test document');
  let ok = true;
  for (const e of expects) {
    const hit = text.includes(e);
    console.log((hit ? 'OK   ' : 'MISS ') + JSON.stringify(e));
    if (!hit) ok = false;
  }
  console.log(ok ? 'PASS' : 'FAIL');
  process.exit(ok ? 0 : 1);
})();
