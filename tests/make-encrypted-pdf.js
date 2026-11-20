'use strict';
// Makes a password-protected PDF with x2t (the same converter the app uses): <docx> -> PDF with m_sSavePassword.
//   node tests/make-encrypted-pdf.js <in.docx> <out.pdf> [password]        (password default: abc123)
// Test document with form fields: python tests/make-forms-docx.py <out.docx>
// Then open the PDF in the app: the password box must appear; after editing a field and saving, the file must still need the password.
const fs = require('fs');
const path = require('path');
const x2t = require('../app/x2t.js');

const [inFile, outFile, password] = process.argv.slice(2);
if (!inFile || !outFile) { console.error('usage: node tests/make-encrypted-pdf.js <in.docx> <out.pdf> [password]'); process.exit(2); }
const root = path.resolve(__dirname, '..');
const up = fs.existsSync(path.join(root, 'build', 'app', 'editors')) ? path.join(root, 'build', 'app') : x2t.UPSTREAM_DEFAULT;
const fonts = path.join(root, 'build', 'fonts-own');
(async () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dl-encpdf-'));
  const r = await x2t.runX2t({ from: path.resolve(inFile), to: path.resolve(outFile), format: 513, tempDir: tmp, savePassword: password || 'abc123', upstream: up, fontsDir: fs.existsSync(fonts) ? fonts : undefined });
  fs.rmSync(tmp, { recursive: true, force: true });
  const ok = r.code === 0 && fs.existsSync(outFile) && fs.readFileSync(outFile).includes(Buffer.from('/Encrypt'));
  console.log((ok ? 'OK ' : 'FAILED ') + outFile + ' (x2t exit ' + r.code + ')');
  process.exit(ok ? 0 : 1);
})();
