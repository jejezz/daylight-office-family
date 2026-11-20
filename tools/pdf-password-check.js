'use strict';
// Headless check of how x2t treats a password-protected PDF, the facts main.js relies on (app/main.js proto:save / proto:print):
//   print copy: password only -> an UNPROTECTED copy (the hidden PDF viewer that prints cannot ask for a password);
//               no / wrong password, or password + save password -> the copy stays encrypted
// Usage: node tools/pdf-password-check.js   (needs the editor tree with x2t: npm run bootstrap -- --prepare-upstream; skips without it)
// "Unprotected" is told apart by the document information string /ModDate (D:...): readable in the clear only when the strings
// are not encrypted. (A reader such as pypdf shows the same; the repository has no PDF library.)
const fs = require('fs');
const os = require('os');
const path = require('path');
const x2t = require('../app/x2t.js');

const ROOT = path.resolve(__dirname, '..');
const up = fs.existsSync(path.join(ROOT, 'build', 'app', 'editors')) ? path.join(ROOT, 'build', 'app') : x2t.UPSTREAM_DEFAULT;
if (!fs.existsSync(path.join(up, 'converter', x2t.X2T_NAME))) { console.log('SKIP: no x2t at ' + up); process.exit(0); }
const fonts = path.join(ROOT, 'build', 'fonts-own');
const common = { upstream: up, fontsDir: fs.existsSync(fonts) ? fonts : undefined };
let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const plainText = (f) => fs.readFileSync(f).includes(Buffer.from('/ModDate (D:'));
const PRINT = JSON.stringify({ isPrint: true, nativeOptions: { copies: 1, pages: 'all', colorMode: true }, pdfLayout: { content: 0 }, documentLayout: {} });

(async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-pdfpw-'));
  const run = (name, from, to, o) => x2t.runX2t(Object.assign({ from, to, format: 513, tempDir: path.join(d, 't-' + name) }, common, o));
  const enc = path.join(d, 'enc.pdf'), plain = path.join(d, 'plain.pdf');
  const src = path.join(ROOT, 'tests', 'data', 'hello.docx');
  let r = await run('plain', src, plain, {});
  expect('x2t makes a PDF from a document', r.code === 0 && fs.existsSync(plain) && plainText(plain));
  r = await run('enc', src, enc, { savePassword: 'abc123' });
  expect('x2t makes a password-protected PDF (save password); its strings are encrypted', r.code === 0 && fs.existsSync(enc) && fs.readFileSync(enc).includes(Buffer.from('/Encrypt')) && !plainText(enc));
  const cases = [['password only', { password: 'abc123' }, true], ['no password', {}, false], ['wrong password', { password: 'nope' }, false], ['password + save password', { password: 'abc123', savePassword: 'abc123' }, false]];
  for (const [name, o, unprotected] of cases) {
    const out = path.join(d, 'print-' + name.replace(/\W+/g, '-') + '.pdf');
    r = await run(name, enc, out, Object.assign({ jsonParams: PRINT }, o));
    expect('print copy with ' + name + ': ' + (unprotected ? 'unprotected copy' : 'still encrypted'), r.code === 0 && fs.existsSync(out) && plainText(out) === unprotected, 'exit ' + r.code);
  }
  fs.rmSync(d, { recursive: true, force: true });
  console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
