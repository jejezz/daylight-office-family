'use strict';
// Make the installable package.
//   Windows : dist/DaylightOffice-Setup-<version>.exe   (tools/distro.ps1 -> tools/package.ps1 -> Inno Setup)
//   macOS   : dist/DaylightOffice-<version>-mac-arm64.dmg with "Daylight Office.app" (Developer ID signed + notarized, see lib/mac-sign.js)
// Usage: npm run distro -- [--version 0.2.0] [--check-only] [--skip-tests] [--stage-only] [--keep-stage] [--office-tree <dir>]
//        Windows only: --zip (portable zip)
// No application window is opened. Takes minutes (copies the 1 GB editor tree).
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const C = require('./lib/common.js');
const sign = require('./lib/mac-sign.js');

const a = C.parseArgs(process.argv.slice(2), ['version', 'office-tree']);
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };
const pkg = JSON.parse(fs.readFileSync(path.join(C.APP, 'package.json'), 'utf8'));
const version = a.opts.version || pkg.version;

// every successful package ends with dist/<version>/ (installer, release-note.txt, SHA256SUMS.txt): see scripts/release-dir.js
function finish(code) {
  if (code === 0 && !a.flags.has('stage-only') && !a.flags.has('check-only')) {
    try {
      const r = require('./release-dir.js').make(version);
      console.log('\nrelease folder: ' + r.dir + '  (' + r.files.join(', ') + ')');
    } catch (e) { console.log('WARNING: release folder was not made: ' + e.message); }
  }
  process.exit(code);
}

if (C.WIN) {
  // Windows keeps its PowerShell installer pipeline; this only maps the options (--check-only -> -CheckOnly, --office-tree -> -OfficeTree ...)
  const iscc = path.join(C.ROOT, 'external', 'innosetup', 'ISCC.exe');
  if (!a.flags.has('check-only') && !a.flags.has('stage-only') && !fs.existsSync(iscc)) {
    console.log('Inno Setup is missing: downloading it (10.6 MB, SHA-256 and signature are checked) into external/innosetup');
    if (C.run(process.execPath, [path.join(__dirname, 'prepare-upstream.js'), '--inno', '--download']) !== 0) fail('Inno Setup could not be installed');
  }
  const cap = (s) => s.split('-').map((p) => p[0].toUpperCase() + p.slice(1)).join('');
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(C.ROOT, 'tools', 'distro.ps1')];
  for (const f of a.flags) args.push('-' + cap(f));
  for (const [k, v] of Object.entries(a.opts)) args.push('-' + cap(k), v);
  finish(C.run('powershell.exe', args));
}
if (!C.MAC) fail('unsupported OS: ' + process.platform);
if (process.arch !== 'arm64') fail('only Apple Silicon (arm64) is packaged so far');
if (a.flags.has('zip')) fail('--zip is Windows only');

// ---- 1. prerequisites ----
C.step('1. prerequisites');
const problems = [];
const todo = (m) => { console.log('  TODO  ' + m); problems.push(m); };
C.ok('node ' + process.version);
const electron = C.electronPath();
const electronApp = electron ? electron.replace(/\/Contents\/MacOS\/[^/]+$/, '') : '';
if (electron && electronApp.endsWith('.app')) C.ok('electron ' + electronApp); else todo('Electron is not installed (npm run bootstrap)');
let tree = a.opts['office-tree'] ? path.resolve(a.opts['office-tree']) : C.stockTree();
if (C.hasTree(tree)) C.ok('editor tree: ' + tree + (a.opts['office-tree'] ? '' : ' (the package ships build/app, the branded tree, made by the build step)')); else todo('no editor tree at ' + tree + ' (npm run bootstrap)');
C.ok('version ' + version);
const brand = JSON.parse(fs.readFileSync(path.join(C.APP, 'brand.json'), 'utf8'));
C.say('note  About screen says "modified ' + brand.modified + '" (app/brand.json): update it for a release');
const dfk = C.capture('df', ['-k', C.ROOT]).out.split('\n')[1] || '';
const freeGB = (+dfk.trim().split(/\s+/)[3] || 0) / 1048576;
if (freeGB < 5) todo('free disk space ' + freeGB.toFixed(1) + ' GB; the stage needs about 1 GB twice (app + dmg)'); else C.ok('free disk space ' + freeGB.toFixed(1) + ' GB');
if (problems.length) { console.log('\nNOT READY: ' + problems.length + ' item(s) missing (listed above).'); process.exit(1); }
if (a.flags.has('check-only')) { console.log('\nREADY. Run npm run distro to build the dmg.'); process.exit(0); }

// ---- 2. checks ----
C.step('2. build (syntax + headless checks)');
const bargs = [path.join(__dirname, 'build.js')];
if (a.flags.has('skip-tests')) bargs.push('--skip-tests');
if (C.run(process.execPath, bargs) !== 0) fail('build failed: fix the checks before making a package');
if (!a.opts['office-tree'] && C.hasTree(C.brandedTree())) tree = C.brandedTree(); // the build step made it

// ---- 3. .app ----
const t0 = Date.now();
const dist = path.join(C.ROOT, 'dist');
const stage = path.join(dist, 'stage');
const APP_NAME = 'Daylight Office';
const appDir = path.join(stage, APP_NAME + '.app');
const res = path.join(appDir, 'Contents', 'Resources');
C.step('3. ' + APP_NAME + '.app');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
const must = (r, what) => { if (r.code !== 0) fail(what + ': ' + r.out.trim().slice(0, 300)); };
must(C.capture('ditto', [electronApp, appDir]), 'ditto electron'); // keeps symlinks of the frameworks
fs.renameSync(path.join(appDir, 'Contents', 'MacOS', 'Electron'), path.join(appDir, 'Contents', 'MacOS', APP_NAME));
const plist = path.join(appDir, 'Contents', 'Info.plist');
const setP = (k, v) => must(C.capture('plutil', ['-replace', k, '-string', v, plist]), 'plutil ' + k);
setP('CFBundleExecutable', APP_NAME); setP('CFBundleName', APP_NAME); setP('CFBundleDisplayName', APP_NAME);
setP('CFBundleIdentifier', 'com.daylight.office2'); setP('CFBundleShortVersionString', version); setP('CFBundleVersion', version);
setP('CFBundleIconFile', 'daylight.icns');
// Document types: Finder offers the program for these files (double click, "Open With") and sends them to it as an 'open-file' event
// (app/main.js). LSHandlerRank Alternate = offered, but never takes over the default application of a type. Same list as KINDS in main.js.
// One entry per extension, each with its own document icon (Contents/Resources/<ext>.icns from assets/brand/filetypes, made by
// tools/gen-file-icons.py): Finder draws a file with the icon of the entry of its default application, so with one entry per family
// and no icon every document looked alike. The icon shows once Daylight Office is the default application of the type.
const DOC_TYPES = [
  // [extension, name, role, system type (UTI) or '' for none]
  ['docx', 'Word document', 'Editor', 'org.openxmlformats.wordprocessingml.document'],
  ['doc', 'Word 97-2003 document', 'Editor', 'com.microsoft.word.doc'],
  ['odt', 'OpenDocument text', 'Editor', 'org.oasis-open.opendocument.text'],
  ['rtf', 'Rich Text Format', 'Editor', 'public.rtf'],
  ['xlsx', 'Excel workbook', 'Editor', 'org.openxmlformats.spreadsheetml.sheet'],
  ['xls', 'Excel 97-2003 workbook', 'Editor', 'com.microsoft.excel.xls'],
  ['ods', 'OpenDocument spreadsheet', 'Editor', 'org.oasis-open.opendocument.spreadsheet'],
  ['pptx', 'PowerPoint presentation', 'Editor', 'org.openxmlformats.presentationml.presentation'],
  ['ppt', 'PowerPoint 97-2003 presentation', 'Editor', 'com.microsoft.powerpoint.ppt'],
  ['odp', 'OpenDocument presentation', 'Editor', 'org.oasis-open.opendocument.presentation'],
  ['pdf', 'PDF document', 'Viewer', 'com.adobe.pdf'],
  ['hwp', 'Hangul document', 'Viewer', ''], // import only; no system type, so by extension
  ['hwpx', 'Hangul document (HWPX)', 'Viewer', ''],
];
{
  const docTypes = DOC_TYPES.map(([ext, name, role, uti]) => Object.assign(
    { CFBundleTypeName: name, CFBundleTypeRole: role, LSHandlerRank: 'Alternate', CFBundleTypeIconFile: ext + '.icns', CFBundleTypeExtensions: [ext] },
    uti ? { LSItemContentTypes: [uti] } : {}));
  must(C.capture('plutil', ['-replace', 'CFBundleDocumentTypes', '-json', JSON.stringify(docTypes), plist]), 'plutil CFBundleDocumentTypes');
}
C.say('resources/app (the shell)');
fs.cpSync(C.APP, path.join(res, 'app'), { recursive: true, filter: (s) => path.basename(s) !== 'node_modules' });
C.say('resources/office (editors, converter, dictionaries) - this takes a while');
for (const d of ['editors', 'converter', 'dictionaries', 'fonts', 'license']) {
  const src = path.join(tree, d);
  // license/ (LICENSE.html of the macOS tree) is the licence text the About window opens: without it a LICENSE.txt must be in the tree
  if (!fs.existsSync(src)) { if (d === 'fonts' || (d === 'license' && fs.existsSync(path.join(tree, 'LICENSE.txt')))) continue; fail('editor tree has no ' + d + ' folder'); }
  must(C.capture('ditto', [src, path.join(res, 'office', d)]), 'ditto ' + d);
}
// Electron's licence files sit next to Electron.app in node_modules/electron/dist, not inside it: the About window looks in Contents/Resources
for (const f of ['LICENSE', 'LICENSES.chromium.html']) {
  const src = path.join(path.dirname(electronApp), f);
  if (!fs.existsSync(src)) fail('Electron licence file not found: ' + src);
  fs.copyFileSync(src, path.join(res, f));
}
// bundled interface font (Gowun Dodum, SIL OFL) + its licence: the branded tree has them; a stock tree gets them here
{
  const gd = path.join(C.ROOT, 'assets', 'fonts', 'gowun-dodum'), fd = path.join(res, 'office', 'fonts');
  fs.mkdirSync(fd, { recursive: true });
  if (!fs.existsSync(path.join(fd, 'GowunDodum-Regular.ttf'))) fs.copyFileSync(path.join(gd, 'GowunDodum-Regular.ttf'), path.join(fd, 'GowunDodum-Regular.ttf'));
  fs.copyFileSync(path.join(gd, 'OFL.txt'), path.join(fd, 'GowunDodum-OFL.txt'));
}
for (const f of ['LICENSE.txt', '3DPARTYLICENSE.txt', 'daylight-user.css', 'BUILD-INFO.txt']) if (fs.existsSync(path.join(tree, f))) fs.copyFileSync(path.join(tree, f), path.join(res, 'office', f));
// icon: app.ico (256 px PNG inside) -> daylight.icns; without it the app simply keeps Electron's icon name missing, so fail loudly
{
  const tmp = path.join(stage, 'icon.iconset'); fs.mkdirSync(tmp);
  // assets/brand/app-mac-1024.png (tools/gen-mac-icon.py): the cat on the deep blue tile of the Saturn theme. The .ico has a transparent
  // background and macOS 26 puts such an icon on its own gray plate, so the tile is part of the picture.
  const tile = path.join(C.ROOT, 'assets', 'brand', 'app-mac-1024.png');
  const png = path.join(stage, 'icon-src.png');
  if (fs.existsSync(tile)) fs.copyFileSync(tile, png);
  else must(C.capture('sips', ['-s', 'format', 'png', path.join(C.APP, 'assets', 'app.ico'), '--out', png]), 'sips ico');
  for (const [n, px] of [['16x16', 16], ['16x16@2x', 32], ['32x32', 32], ['32x32@2x', 64], ['128x128', 128], ['128x128@2x', 256], ['256x256', 256], ['256x256@2x', 512], ['512x512', 512], ['512x512@2x', 1024]]) {
    if (px > 256 && !fs.existsSync(tile)) continue; // the .ico only holds 256 px
    must(C.capture('sips', ['-z', px, px, png, '--out', path.join(tmp, 'icon_' + n + '.png')]), 'sips ' + n);
  }
  must(C.capture('iconutil', ['-c', 'icns', tmp, '-o', path.join(res, 'daylight.icns')]), 'iconutil');
  fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(png);
}
// document icons named by CFBundleTypeIconFile above (committed .icns, no sips/iconutil needed)
for (const [ext] of DOC_TYPES) {
  const src = path.join(C.ROOT, 'assets', 'brand', 'filetypes', ext + '.icns');
  if (!fs.existsSync(src)) fail('document icon missing: ' + src + ' (python3 tools/gen-file-icons.py)');
  fs.copyFileSync(src, path.join(res, ext + '.icns'));
}
const commit = C.capture('git', ['-C', C.ROOT, 'rev-parse', '--short', 'HEAD']).out.trim();
fs.writeFileSync(path.join(res, 'BUILD-INFO.txt'), ['Daylight Office ' + version, 'built ' + new Date().toISOString(), 'shell commit ' + commit, 'editor tree ' + tree, ''].join('\n'));
// changing Info.plist broke Electron's signature; Apple Silicon refuses unsigned code, so everything is signed again
const signId = sign.identity();
C.say('codesign (' + (signId === '-' ? 'ad hoc: no Developer ID certificate, Gatekeeper will block a downloaded copy' : signId) + ')');
try { C.ok(sign.signApp(appDir, signId) + ' items signed'); } catch (e) { fail(e.message); }

// ---- 4. check ----
C.step('4. check');
const need = ['Contents/MacOS/' + APP_NAME, 'Contents/Resources/app/main.js', 'Contents/Resources/app/package.json', 'Contents/Resources/daylight.icns',
  'Contents/Resources/office/editors/web-apps', 'Contents/Resources/office/converter/x2t', 'Contents/Resources/office/dictionaries'];
for (const [ext] of DOC_TYPES) need.push('Contents/Resources/' + ext + '.icns');
const miss = need.filter((p) => !fs.existsSync(path.join(appDir, p)));
if (fs.existsSync(path.join(res, 'app', 'node_modules'))) miss.push('app/node_modules must not be shipped');
if (miss.length) fail('package check: ' + miss.join(', '));
C.ok('layout complete, signature valid');
if (a.flags.has('stage-only')) { console.log('\nstaged: ' + appDir); process.exit(0); }

// ---- 5. dmg ----
C.step('5. dmg');
const dmgDir = path.join(stage, 'dmg'); fs.mkdirSync(dmgDir);
fs.renameSync(appDir, path.join(dmgDir, APP_NAME + '.app'));
fs.symlinkSync('/Applications', path.join(dmgDir, 'Applications'));
const dmg = path.join(dist, 'DaylightOffice-' + version + '-mac-arm64.dmg');
fs.rmSync(dmg, { force: true });
// The window of the opened dmg: without a stored layout Finder shows a big window with small icons. So: make a writable image, let Finder
// lay it out (one app icon + the Applications link, big icons, no toolbar; Finder keeps this in the volume's .DS_Store), then compress.
// Finder is driven with osascript (macOS asks once to allow it); when that fails the dmg is still made, only with the default window.
const rw = path.join(stage, 'layout.dmg');
must(C.capture('hdiutil', ['create', '-quiet', '-volname', APP_NAME, '-srcfolder', dmgDir, '-format', 'UDRW', '-fs', 'HFS+', '-ov', rw]), 'hdiutil create');
const att = C.capture('hdiutil', ['attach', '-readwrite', '-noverify', '-noautoopen', rw]);
must(att, 'hdiutil attach');
const mline = att.out.split('\n').find((l) => l.includes('/Volumes/')) || '';
const mnt = mline ? mline.slice(mline.indexOf('/Volumes/')).trim() : '';
if (!mnt) fail('could not find the mount point of ' + rw);
try {
  const vol = path.basename(mnt); // "Daylight Office", or "Daylight Office 1" when another volume of that name is already mounted
  const L = { x: 200, y: 120, w: 540, h: 380, icon: 128, appX: 150, linkX: 390, iconY: 170 }; // window outer size 540 x 380 pt
  const script = [
    'tell application "Finder"',
    '  tell disk "' + vol.replace(/"/g, '\\"') + '"',
    '    open',
    '    set current view of container window to icon view',
    '    set toolbar visible of container window to false',
    '    set statusbar visible of container window to false',
    '    set the bounds of container window to {' + [L.x, L.y, L.x + L.w, L.y + L.h].join(', ') + '}',
    '    set opts to the icon view options of container window',
    '    set arrangement of opts to not arranged',
    '    set icon size of opts to ' + L.icon,
    '    set text size of opts to 13',
    '    set position of item "' + APP_NAME + '.app" of container window to {' + L.appX + ', ' + L.iconY + '}',
    '    set position of item "Applications" of container window to {' + L.linkX + ', ' + L.iconY + '}',
    '    update without registering applications',
    '    delay 2',
    '    close',
    '  end tell',
    'end tell',
  ];
  const r = C.capture('osascript', [].concat(...script.map((l) => ['-e', l])));
  if (r.code !== 0) C.say('WARNING: Finder could not lay out the dmg window (' + r.out.trim().slice(0, 200) + '); the dmg opens with the default window. Allow the controlling app to automate Finder (System Settings > Privacy & Security > Automation) and run again.');
  else C.ok('dmg window layout stored (' + L.w + ' x ' + L.h + ', icons ' + L.icon + ')');
  C.capture('sync', []);
} finally {
  for (let i = 0; i < 5; i++) { if (C.capture('hdiutil', ['detach', mnt]).code === 0) break; C.capture('sleep', ['2']); if (i === 3) C.capture('hdiutil', ['detach', '-force', mnt]); }
}
must(C.capture('hdiutil', ['convert', rw, '-quiet', '-format', 'UDZO', '-imagekey', 'zlib-level=9', '-ov', '-o', dmg]), 'hdiutil convert');
let notarized = false;
if (signId !== '-') {
  const auth = sign.notaryAuth();
  if (auth) {
    C.step('6. notarize (Apple answers in a few minutes)');
    try { sign.notarize(dmg, signId, auth); notarized = true; C.ok('accepted by Apple, ticket stapled'); } catch (e) { fail(e.message); }
  }
}
const h = crypto.createHash('sha256').update(fs.readFileSync(dmg)).digest('hex');
if (!a.flags.has('keep-stage')) { fs.rmSync(stage, { recursive: true, force: true }); C.say('(dist/stage deleted; --keep-stage keeps it)'); }
C.step('done in ' + ((Date.now() - t0) / 60000).toFixed(1) + ' min');
console.log('dmg:    ' + dmg + '  (' + (fs.statSync(dmg).size / 1048576).toFixed(1) + ' MB)');
console.log('sha256: ' + h);
if (!notarized) console.log('WARNING: NOT NOTARIZED, macOS blocks a downloaded copy. See "macOS 서명과 공증" in docs/RELEASE.md.');
console.log('Try it first: copy to Applications, start, open a document and a PDF.');
finish(0);
