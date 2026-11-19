'use strict';
// Headless check of the About screen data (no window). Verifies the things the upstream licence asks for:
// original developer, modified version + date, licence access, trademark line, and that the window cannot be
// used to open arbitrary files or URLs. Usage: node tools\about-check.js [upstream-tree]
const fs = require('fs');
const path = require('path');
const about = require('../app/about.js');
const { UPSTREAM_DEFAULT } = require('../app/x2t.js');

let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }

const electronDir = path.dirname(require('../app/node_modules/electron'));
const trees = process.argv[2] ? [process.argv[2]] : [UPSTREAM_DEFAULT, path.join(UPSTREAM_DEFAULT, '..', '..', 'build', 'app')];
const ctx0 = { appVersion: '0.0.1', versions: { electron: '39.8.10', chrome: '142', node: '22' }, electronDir };

// ---- static content ----
const b = about.brand;
expect('brand: product name is not ONLYOFFICE', !/onlyoffice/i.test(b.product) && !/onlyoffice/i.test(b.name), b.product);
expect('brand: original developer + base product + version', /Ascensio/.test(b.originalDeveloper) && /ONLYOFFICE/.test(b.baseProduct) && /^\d+\.\d+\.\d+\.\d+$/.test(b.baseVersion));
expect('brand: modification date (YYYY-MM-DD)', /^\d{4}-\d{2}-\d{2}$/.test(b.modified), b.modified);
expect('brand: trademark line', /ONLYOFFICE is a trademark of Ascensio System SIA/.test(b.trademark));
expect('brand: URLs are https', Object.values(b.urls).every((u) => /^https:\/\//.test(u)));
const notice = fs.readFileSync(path.join(__dirname, '..', 'app', 'NOTICE.txt'), 'utf8');
expect('NOTICE: developer, modified, trademark, AGPL, source', /Ascensio System SIA/.test(notice) && /modified version/i.test(notice) && /trademark of Ascensio/.test(notice) && /AGPL/.test(notice) && /Source/i.test(notice));
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'about.html'), 'utf8');
expect('about.html: no innerHTML / eval / external script', !/innerHTML|eval\(|<script[^>]+src=/i.test(html));
expect('about.html: CSP present', /Content-Security-Policy/.test(html));
expect('app icon exists', fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'app.ico')));

// ---- per tree ----
for (const up of trees) {
  if (!fs.existsSync(up)) { console.log('SKIP tree not found: ' + up); continue; }
  console.log('-- tree: ' + up);
  const ctx = Object.assign({ upstream: up }, ctx0);
  const info = about.getInfo(ctx);
  const text = JSON.stringify(info);
  expect('shows original developer', /Ascensio System SIA/.test(info.developerLine) && /ONLYOFFICE/.test(info.developerLine), info.developerLine);
  expect('shows "modified version" and the date', /수정본/.test(info.modifiedLine) && info.modifiedLine.indexOf(b.modified) >= 0, info.modifiedLine);
  expect('shows trademark and "not endorsed"', /trademark of Ascensio/.test(info.trademark) && /Not endorsed/.test(info.notEndorsed));
  expect('shows licence (AGPLv3) and warranty line', /AGPL/.test(info.license) && /WARRANTY/.test(info.warranty));
  expect('licence access buttons present (license, third-party, notice)', ['license', 'thirdparty', 'notice'].every((k) => info.buttons.some((x) => x.id === k)), info.buttons.map((x) => x.id).join(','));
  for (const k of ['license', 'thirdparty', 'notice', 'electron', 'chromium']) {
    const r = about.resolveTarget(k, ctx);
    expect('target ' + k + ' resolves to an existing file', !!r && r.type === 'file' && fs.existsSync(r.path), r && r.path ? path.basename(r.path) : String(r));
  }
  for (const k of ['upstream', 'agpl', 'patches']) {
    const r = about.resolveTarget(k, ctx);
    expect('target ' + k + ' is an https URL', !!r && r.type === 'url' && /^https:\/\//.test(r.url), r && r.url);
  }
  expect('component list names the shell and the editor version', /Electron/.test(text) && text.indexOf(b.baseVersion) >= 0);
  const lic = about.resolveTarget('license', ctx);
  const licText = fs.readFileSync(lic.path, 'utf8');
  expect('LICENSE.txt of the tree is the AGPL text with the upstream additional terms', /GNU AFFERO GENERAL PUBLIC LICENSE/i.test(licText) && /ONLYOFFICE|Ascensio/i.test(licText), (licText.length / 1024).toFixed(0) + ' KB');
  // the window may only open known ids
  for (const bad of ['../../../Windows/win.ini', 'C:\\Windows\\win.ini', 'file:///C:/Windows/win.ini', 'https://evil.example/', '', 'constructor', '__proto__', null, undefined]) {
    expect('refuses unknown target ' + JSON.stringify(bad), about.resolveTarget(bad, ctx) === null);
  }
}
console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
