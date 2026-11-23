'use strict';
// Logic of the About screen (no Electron dependency, so tools/about-check.js can test it headless).
// The licence of the upstream project requires, for a modified version with a user interface, an easy to find
// screen that shows (i) ONLYOFFICE / Ascensio System SIA is the original developer, (ii) this is a modified version
// (and the date of the modification), (iii) access to the licence information. Never remove these.
// The texts follow the UI language of the settings (about-text.js, English for languages without a translation).
const fs = require('fs');
const path = require('path');
const T = require('./about-text.js');

const brand = JSON.parse(fs.readFileSync(path.join(__dirname, 'brand.json'), 'utf8'));

// first existing file of the list (the first one when none exists, so the target is reported as missing)
const firstExisting = (list) => list.find((f) => fs.existsSync(f)) || list[0];

// Folder with Electron's LICENSE and LICENSES.chromium.html.
// Windows: next to electron.exe. macOS: they are not inside Electron.app/Contents/MacOS; a checkout has them next to the .app
// (node_modules/electron/dist), a package has them in Contents/Resources (scripts/distro.js copies them there).
function electronLicenseDir(execPath) {
  const m = /^(.*\.app)\/Contents\/MacOS\//.exec(String(execPath));
  const dirs = m ? [path.join(m[1], 'Contents', 'Resources'), path.dirname(m[1]), path.dirname(execPath)] : [path.dirname(execPath)];
  return dirs.find((d) => fs.existsSync(path.join(d, 'LICENSE'))) || dirs[dirs.length - 1];
}

// ctx: {upstream, appVersion, versions:{electron, chrome, node}, electronDir, lang, themeType, logDir}
function targets(ctx) {
  const t = {
    // Windows tree: LICENSE.txt at the root. macOS tree: license/LICENSE.html (the AGPL text with the upstream additional terms)
    license: { file: firstExisting([path.join(ctx.upstream, 'LICENSE.txt'), path.join(ctx.upstream, 'license', 'LICENSE.html')]) },
    // only the Windows tree has it; without the file the button is not shown (getInfo lists existing files only)
    thirdparty: { file: path.join(ctx.upstream, '3DPARTYLICENSE.txt') },
    notice: { file: path.join(__dirname, 'NOTICE.txt') },
    electron: { file: ctx.electronDir ? path.join(ctx.electronDir, 'LICENSE') : '' },
    chromium: { file: ctx.electronDir ? path.join(ctx.electronDir, 'LICENSES.chromium.html') : '' },
    upstream: { url: brand.urls.upstream },
    agpl: { url: brand.urls.agpl },
    patches: { url: brand.urls.patches },
    logs: { file: ctx.logDir || '' }, // a folder: shell.openPath shows it in the file manager (support: send the newest log)
  };
  for (const k of Object.keys(t)) {
    if (t[k].file) t[k].exists = fs.existsSync(t[k].file);
  }
  return t;
}

// What the About window shows. Plain data only (the window renders it with textContent).
function getInfo(ctx) {
  let editorBuild = [];
  try {
    editorBuild = fs.readFileSync(path.join(ctx.upstream, 'BUILD-INFO.txt'), 'utf8').split(/\r?\n/)
      .filter((l) => /^(upstream_version|built_at|engine)=/.test(l));
  } catch (e) { /* the stock tree has no BUILD-INFO.txt */ }
  const t = targets(ctx);
  const tx = T.textsFor(ctx.lang);
  const vars = { base: brand.baseProduct, ver: brand.baseVersion, dev: brand.originalDeveloper, date: brand.modified };
  const f = (s) => T.fill(s, vars);
  return {
    product: brand.product,
    version: ctx.appVersion,
    lang: T.langKey(ctx.lang),
    uiFont: require('./start.js').fontStack(ctx.uiFont), // '' = default
    fontCss: ctx.fontCss || '',
    themeType: ctx.themeType === 'light' ? 'light' : 'dark',
    texts: {
      aboutTitle: tx.aboutTitle, tagline: f(tx.tagline), sOrigin: tx.sOrigin, developer: f(tx.developer), modified: f(tx.modified),
      notEndorsed: f(tx.notEndorsed), sLicense: tx.sLicense, licenseText: tx.licenseText, warranty: tx.warranty,
      sComponents: tx.sComponents, sSource: tx.sSource, sSupport: tx.sSupport, sCredits: tx.sCredits, legalNote: tx.legalNote, close: tx.close,
    },
    trademark: brand.trademark, // legal wording: not translated
    credits: brand.credits,
    components: [
      [tx.cEditors, brand.baseProduct + ' ' + brand.baseVersion],
      [tx.cShell, 'Electron ' + ctx.versions.electron + ' (Chromium ' + ctx.versions.chrome + ', Node ' + ctx.versions.node + ')'],
    ].concat(editorBuild.length ? [[tx.cTree, editorBuild.join('  ')]] : []),
    buttons: Object.keys(t).filter((k) => !t[k].file || t[k].exists).map((k) => ({ id: k, label: tx['b_' + k], external: !!t[k].url })),
  };
}

// kind comes from the window (untrusted): only known ids resolve, never an arbitrary path or URL
function resolveTarget(kind, ctx) {
  const all = targets(ctx);
  if (typeof kind !== 'string' || !Object.prototype.hasOwnProperty.call(all, kind)) return null;
  const t = all[kind];
  if (t.url) return /^https:\/\//.test(t.url) ? { type: 'url', url: t.url } : null;
  if (t.file && t.exists) return { type: 'file', path: t.file };
  return null;
}

module.exports = { brand, getInfo, resolveTarget, targets, electronLicenseDir };
