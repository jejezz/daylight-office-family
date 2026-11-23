'use strict';
// Headless check of the About screen data (no window). Verifies the things the upstream licence asks for in EVERY
// UI language: original developer, modified version + date, licence access, trademark line; that every translation is
// complete; and that the window cannot be used to open arbitrary files or URLs. Usage: node tools\about-check.js [upstream-tree]
const fs = require('fs');
const path = require('path');
const about = require('../app/about.js');
const T = require('../app/about-text.js');
const start = require('../app/start.js');
const { UPSTREAM_DEFAULT } = require('../app/x2t.js');

let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }

const electronDir = about.electronLicenseDir(require('../app/node_modules/electron'));
const trees = process.argv[2] ? [process.argv[2]] : [UPSTREAM_DEFAULT, path.join(UPSTREAM_DEFAULT, '..', '..', 'build', 'app')];
const ctx0 = { logDir: __dirname, appVersion: '0.0.1', versions: { electron: '39.8.10', chrome: '142', node: '22' }, electronDir, lang: 'ko-KR', themeType: 'dark' };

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
expect('about.html: CSP present, no remote content', /Content-Security-Policy/.test(html) && !/https?:\/\//i.test(html));
const sampleTexts = Object.keys(about.getInfo({ upstream: UPSTREAM_DEFAULT, appVersion: '0', versions: { electron: '0', chrome: '0', node: '0' }, lang: 'en-US' }).texts);
expect('about.html: every text key sent to the window has an element (the title goes to the window title)',
  sampleTexts.filter((k) => k !== 'aboutTitle').every((k) => html.indexOf('id="' + k + '"') >= 0), sampleTexts.filter((k) => k !== 'aboutTitle' && html.indexOf('id="' + k + '"') < 0).join(','));
expect('app icon exists', fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'app.ico')));
expect('Phosphor licence text is shipped with the icons', /MIT License/.test(fs.readFileSync(path.join(__dirname, '..', 'app', 'assets', 'icons', 'phosphor', 'LICENSE.txt'), 'utf8')));

// ---- translations ----
const langs = Object.keys(T.TEXTS);
expect('languages with texts: en ko ja zh de fr es ru', ['en', 'ko', 'ja', 'zh', 'de', 'fr', 'es', 'ru'].every((l) => langs.indexOf(l) >= 0), langs.join(' '));
const keys = Object.keys(T.EN);
for (const l of langs) {
  const miss = keys.filter((k) => T.TEXTS[l][k] === undefined);
  const empty = keys.filter((k) => k !== 'legalNote' && !String(T.TEXTS[l][k]).trim());
  const extra = Object.keys(T.TEXTS[l]).filter((k) => keys.indexOf(k) < 0);
  expect('texts "' + l + '": complete (no missing / empty / unknown key)', !miss.length && !empty.length && !extra.length, (miss.concat(empty, extra)).join(','));
}
expect('legal note present in every language except English', langs.every((l) => (l === 'en') === !T.TEXTS[l].legalNote));
expect('placeholders in every text are the known ones', langs.every((l) => keys.every((k) => (String(T.TEXTS[l][k]).match(/\{[a-z]+\}/g) || []).every((p) => ['{base}', '{ver}', '{dev}', '{date}'].indexOf(p) >= 0))));
expect('every placeholder of the English text is used by every translation (developer, modified, tagline, notEndorsed)',
  langs.every((l) => ['developer', 'modified', 'tagline', 'notEndorsed'].every((k) => (T.EN[k].match(/\{[a-z]+\}/g) || []).every((p) => T.TEXTS[l][k].indexOf(p) >= 0))));
expect('language mapping', T.langKey('ko-KR') === 'ko' && T.langKey('KO') === 'ko' && T.langKey('en-US') === 'en' && T.langKey('ja-JP') === 'ja' && T.langKey('zh-CN') === 'zh'
  && T.langKey('zh-TW') === 'en' && T.langKey('pt-BR') === 'en' && T.langKey('') === 'en' && T.langKey(undefined) === 'en' && T.langKey('__proto__') === 'en' && T.langKey('co') === 'en');
expect('every language offered in the settings has an About translation', Object.keys(start.LANGS).every((c) => T.langKey(c) !== 'en' || /^en/.test(c)), Object.keys(start.LANGS).map((c) => c + '=' + T.langKey(c)).join(' '));
expect('a language without a translation shows English', JSON.stringify(T.textsFor('pt-BR')) === JSON.stringify(T.EN));

// ---- per language and tree ----
for (const up of trees) {
  if (!fs.existsSync(up)) { console.log('SKIP tree not found: ' + up); continue; }
  console.log('-- tree: ' + up);
  const ctx = Object.assign({}, ctx0, { upstream: up });
  // the macOS tree of the upstream app has no 3DPARTYLICENSE.txt (only license/LICENSE.html): there the button is simply not offered
  const hasThird = fs.existsSync(path.join(up, '3DPARTYLICENSE.txt'));
  const needButtons = hasThird ? ['license', 'thirdparty', 'notice'] : ['license', 'notice'];
  if (!hasThird) console.log('NOTE no 3DPARTYLICENSE.txt in this tree: the third-party button is not required');
  for (const code of ['ko-KR', 'en-US', 'ja-JP', 'zh-CN', 'de-DE', 'fr-FR', 'es-ES', 'ru-RU', 'pt-BR']) {
    const info = about.getInfo(Object.assign({}, ctx, { lang: code }));
    const all = Object.values(info.texts).join('\n') + '\n' + info.buttons.map((x) => x.label).join('\n') + '\n' + info.components.map((c) => c.join(' ')).join('\n');
    const ok = /Ascensio System SIA/.test(info.texts.developer) && /ONLYOFFICE/.test(info.texts.developer)       // (i) original developer
      && info.texts.modified.indexOf(b.modified) >= 0                                                                // (ii) modified + date
      && /AGPL/.test(info.texts.licenseText) && needButtons.every((k) => info.buttons.some((x) => x.id === k))                   // (iii) licence access
      && info.trademark === b.trademark                                                                                // trademark line, untranslated
      && info.texts.notEndorsed.indexOf('Ascensio System SIA') >= 0 && !/\{[a-z]+\}/.test(all)
      && info.buttons.every((x) => x.label && x.label.trim()) && info.texts.close.trim() && info.texts.warranty.trim();
    expect('[' + code + '] required statements present, nothing unresolved', !!ok, info.texts.modified);
  }
  const info = about.getInfo(ctx);
  expect('interface font: none chosen = default (empty), chosen = quoted stack, unsafe name = default', info.uiFont === '' && about.getInfo(Object.assign({}, ctx, { uiFont: '맑은 고딕' })).uiFont.indexOf('"맑은 고딕", ') === 0 && about.getInfo(Object.assign({}, ctx, { uiFont: 'x";}' })).uiFont === '');
  expect('theme type follows the application (dark / light)', info.themeType === 'dark' && about.getInfo(Object.assign({}, ctx, { themeType: 'light' })).themeType === 'light' && about.getInfo(Object.assign({}, ctx, { themeType: 'x' })).themeType === 'dark');
  for (const k of needButtons.concat(['electron', 'chromium', 'logs'])) {
    const r = about.resolveTarget(k, ctx);
    expect('target ' + k + ' resolves to an existing file', !!r && r.type === 'file' && fs.existsSync(r.path), r && r.path ? path.basename(r.path) : String(r));
  }
  for (const k of ['upstream', 'agpl', 'patches']) {
    const r = about.resolveTarget(k, ctx);
    expect('target ' + k + ' is an https URL', !!r && r.type === 'url' && /^https:\/\//.test(r.url), r && r.url);
  }
  expect('component list names the shell and the editor version', /Electron/.test(JSON.stringify(info.components)) && JSON.stringify(info.components).indexOf(b.baseVersion) >= 0);
  const lic = about.resolveTarget('license', ctx);
  const licText = fs.readFileSync(lic.path, 'utf8');
  expect('LICENSE.txt of the tree is the AGPL text with the upstream additional terms', /GNU AFFERO GENERAL PUBLIC LICENSE/i.test(licText) && /ONLYOFFICE|Ascensio/i.test(licText), (licText.length / 1024).toFixed(0) + ' KB');
  for (const bad of ['../../../Windows/win.ini', 'C:\\Windows\\win.ini', 'file:///C:/Windows/win.ini', 'https://evil.example/', '', 'constructor', '__proto__', null, undefined]) {
    expect('refuses unknown target ' + JSON.stringify(bad), about.resolveTarget(bad, ctx) === null);
  }
}
console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
