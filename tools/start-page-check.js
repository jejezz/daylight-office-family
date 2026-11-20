'use strict';
// Headless check of the start page (app/start.html + start-page.js + start-preload.js). No window.
// Usage: node tools\start-page-check.js
const fs = require('fs');
const path = require('path');
const lib = require('../app/start-page.js');
const startData = require('../app/start.js');

const APP = path.join(__dirname, '..', 'app');
const html = fs.readFileSync(path.join(APP, 'start.html'), 'utf8');
const css = fs.readFileSync(path.join(APP, 'start-page.css'), 'utf8');
const js = fs.readFileSync(path.join(APP, 'start-page.js'), 'utf8');
const pre = fs.readFileSync(path.join(APP, 'start-preload.js'), 'utf8');
let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }
const uniq = (a) => Array.from(new Set(a));
const all = (re, s, g = 1) => uniq(Array.from(s.matchAll(re)).map((m) => m[g]));

// ---- texts ----
const ko = Object.keys(lib.STR.ko), en = Object.keys(lib.STR.en);
expect('Korean and English dictionaries have the same keys', ko.length === en.length && ko.every((k) => en.indexOf(k) >= 0), ko.length + ' keys');
expect('no empty text', ko.every((k) => lib.STR.ko[k].trim()) && en.every((k) => lib.STR.en[k].trim()));
const usedKeys = all(/data-i18n(?:-label)?="([A-Za-z]+)"/g, html);
expect('every data-i18n key of the HTML exists in both languages', usedKeys.every((k) => en.indexOf(k) >= 0 && ko.indexOf(k) >= 0), usedKeys.length + ' keys: ' + usedKeys.filter((k) => en.indexOf(k) < 0).join(','));
const jsKeys = all(/\bS\.([A-Za-z]+)\b/g, js);
expect('every S.<key> used by the script exists', jsKeys.every((k) => en.indexOf(k) >= 0), jsKeys.filter((k) => en.indexOf(k) < 0).join(','));
const langs = Object.keys(lib.STR);
expect('languages of the page: ko en ja zh de fr es ru', ['ko', 'en', 'ja', 'zh', 'de', 'fr', 'es', 'ru'].every((l) => langs.indexOf(l) >= 0), langs.join(' '));
for (const l of langs) {
  const d = lib.STR[l];
  const miss = en.filter((k) => d[k] === undefined || !String(d[k]).trim()), extra = Object.keys(d).filter((k) => en.indexOf(k) < 0);
  expect('texts "' + l + '": complete (no missing / empty / unknown key)', !miss.length && !extra.length, miss.concat(extra).join(','));
}
expect('every language of the settings list that has a translation uses it, the others fall back to English',
  lib.strings('de-DE').openFile === lib.STR.de.openFile && lib.strings('ja-JP').openFile === lib.STR.ja.openFile && lib.strings('zh-CN').openFile === lib.STR.zh.openFile
  && lib.strings('ko-KR').openFile === lib.STR.ko.openFile && lib.strings('pt-BR').openFile === lib.STR.en.openFile && lib.strings('').openFile === lib.STR.en.openFile
  && lib.langOf('__proto__') === 'en' && lib.langOf('constructor') === 'en' && lib.langOf(undefined) === 'en');
expect('every language offered in the settings has a start page translation (or is English)', Object.keys(startData.LANGS).every((c) => lib.langOf(c) !== 'en' || /^en/.test(c)), Object.keys(startData.LANGS).map((c) => c + '=' + lib.langOf(c)).join(' '));

// ---- DOM wiring ----
const ids = all(/id="([A-Za-z0-9_-]+)"/g, html);
const usedIds = all(/\$\('([A-Za-z0-9_-]+)'\)/g, js);
expect('every element id the script uses exists in the HTML', usedIds.every((i) => ids.indexOf(i) >= 0), usedIds.filter((i) => ids.indexOf(i) < 0).join(','));
const symbols = all(/<symbol id="([a-z-]+)"/g, html);
const usedIcons = uniq(all(/href="#([a-z-]+)"/g, html).concat(all(/icon\('([a-z-]+)'/g, js), Object.values(lib.ICON_OF)));
expect('every icon used has a symbol', usedIcons.every((i) => symbols.indexOf(i) >= 0), usedIcons.filter((i) => symbols.indexOf(i) < 0).join(','));
const apiUsed = all(/\bapi\.([A-Za-z]+)\b/g, js);
const apiProvided = all(/^  ([A-Za-z]+):/gm, pre.slice(pre.indexOf('exposeInMainWorld')));
expect('every startAPI function the page calls is provided by the preload', apiUsed.every((f) => apiProvided.indexOf(f) >= 0), apiUsed.filter((f) => apiProvided.indexOf(f) < 0).join(','));
const kinds = all(/data-kind="([a-z]+)"/g, html);
expect('the four cards: new word, cell, slide + open PDF (data-kind form)', ['word', 'cell', 'slide', 'form'].every((k) => kinds.indexOf(k) >= 0) && kinds.length === 4, kinds.join(','));
expect('palette defined for dark and light', /:root\s*\{/.test(css) && /\[data-theme="light"\]/.test(css));
// ---- dropped files (the bug: a whole FileList does not cross the isolated worlds, it arrives empty) ----
expect('drop: the page asks for the path of each File (pathOf) and never hands a FileList / dataTransfer.files to the bridge',
  /api\.pathOf\(/.test(js) && !/api\.\w+\(\s*e\.dataTransfer\.files/.test(js) && !/openDropped/.test(js) && !/openDropped/.test(pre));
expect('drop: the page logs what it received (the start window has no other log)', /api\.log\('drop:/.test(js) && /log:\s*\(msg\)/.test(pre));
expect('drop: opening goes through one invoke that returns the number of opened documents', /openPaths:[^\n]*invoke\('start:open-paths'/.test(pre) && /openUriList:[^\n]*invoke\('start:open-paths'/.test(pre));
// ---- interface font ----
expect('font: settings box is a select (always the whole list, not a filtered datalist) with a preview line', ['selFont', 'fontPreview'].every((i) => html.indexOf('id="' + i + '"') >= 0) && /<select id="selFont"/.test(html) && !/datalist/.test(html) && !/\blist=/.test(html));
expect('font: the page uses one variable, --ui-font, for the whole page', /font-family:\s*var\(--ui-font/.test(css) && /setProperty\('--ui-font'/.test(js));
const samples = ['Malgun Gothic', '맑은 고딕', 'Segoe UI (Variable)', 'a";}x', '', '  Arial ', 'x;y', "a'b"];
expect('font: the page and the shell build the same font stack and refuse the same names', samples.every((n) => lib.fontStack(n) === startData.fontStack(n) && lib.sanitizeFont(n) === startData.sanitizeFont(n)), samples.map((n) => JSON.stringify(lib.fontStack(n)).slice(0, 24)).join(' '));
// the editors' preload (app/preload.js) has its own copy of the name rule: it must accept / refuse exactly the same names
const edPre = fs.readFileSync(path.join(APP, 'preload.js'), 'utf8');
const rx = /const FONT_OK = \/(.+)\/u;/.exec(edPre);
const edRule = rx ? new RegExp(rx[1], 'u') : null;
expect('font: the editors\' preload uses the same name rule and the variable of the web-apps UI font', !!edRule && samples.concat(['Noto Sans KR', 'Nanum Gothic Coding', 'a\nb', 'x'.repeat(81)]).every((n) => edRule.test(n.trim()) === (startData.sanitizeFont(n) !== '')) && /--font-family-base-custom/.test(edPre) && /'important'/.test(edPre));
expect('font: texts for the font box exist in both languages', ['uiFont', 'fontDefault', 'fontSample', 'uiFontHint'].every((k) => lib.STR.ko[k] && lib.STR.en[k]));
const sysJson = JSON.stringify([{ en: 'Malgun Gothic', ko: '맑은 고딕' }, { en: 'Arial', ko: null }, { en: 'Segoe MDL2 Assets' }, { en: '@Batang' }, { en: 'bad";x', ko: '' }, { en: 'arial' }, { en: 'Batang', ko: '바탕' }]);
const sysList = startData.parseSystemFonts(String.fromCharCode(0xFEFF) + sysJson);
expect('font list: system families only, Korean name kept, symbol / @ / unsafe / duplicate names dropped', sysList.map((f) => f.v + '=' + f.ko).join('|') === 'Arial=|Batang=바탕|Malgun Gothic=맑은 고딕', sysList.map((f) => f.v).join('|'));
expect('font list: one family as a single JSON object, garbage and empty give an empty list', startData.parseSystemFonts('{"en":"Arial"}').length === 1 && startData.parseSystemFonts('x').length === 0 && startData.parseSystemFonts('').length === 0);
const built = startData.buildFontList(sysList, ['Zzz Editor Only'], true);
expect('font list: Seoul Namsan first (Korean name), then the system families; editor-only names are not offered when the system list exists', built[0].v === 'Seoul Namsan' && built[0].ko === '서울남산체' && built.length === 4 && !built.some((f) => f.v === 'Zzz Editor Only'));
expect('font list: without a system list the editor names are the fallback; without font files no Seoul Namsan', startData.buildFontList([], ['A', 'B'], false).map((f) => f.v).join() === 'A,B');
const nCss = startData.namsanCss([path.join(__dirname, '..', 'assets', 'fonts', 'seoul-namsan')]);
expect('Seoul Namsan: @font-face for 400 / 700 / 800 from file: addresses, nothing when the folder has no fonts', (nCss === '' && !fs.existsSync(path.join(__dirname, '..', 'assets', 'fonts', 'seoul-namsan', 'seoul_namsan_regular.ttf'))) || (/font-weight:400/.test(nCss) && /font-weight:700/.test(nCss) && /font-weight:800/.test(nCss) && nCss.indexOf('url("file:///') >= 0) && startData.namsanCss(['C:/nowhere-x']) === '');
expect('Seoul Namsan: the CSP of the start page and the About window allow fonts from file: and nothing else', /font-src file:;/.test(html) && /font-src file:;/.test(fs.readFileSync(path.join(APP, 'about.html'), 'utf8')));
expect('default font is the OS system font (system-ui first) in the page and the About window', css.indexOf('var(--ui-font, system-ui') >= 0 && fs.readFileSync(path.join(APP, 'about.html'), 'utf8').indexOf('var(--ui-font, system-ui') >= 0 && /system-ui/.test(startData.fontStack('X')));
expect('font box texts: default (OS system font) and Seoul Namsan exist in both languages', lib.STR.ko.fontNamsan && lib.STR.en.fontNamsan && /OS/.test(lib.STR.ko.fontDefault));
// ---- look requested by the user ----
const gen = require('./gen-start-icons.js');
expect('icons: the symbols of the HTML are exactly the Phosphor Duotone icons of the generator', symbols.length === Object.keys(gen.ICONS).length && symbols.every((i) => gen.ICONS[i]), symbols.join(' '));
const syncRes = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'gen-start-icons.js'), '--check'], { encoding: 'utf8' });
expect('icons: HTML block is in sync with the SVG files (run tools/gen-start-icons.js)', syncRes.status === 0, (syncRes.stdout || '').trim());
expect('icons: one colour (currentColor) so they follow the theme', /svg\s*\{[^}]*fill:\s*currentColor/.test(css) && !/<symbol[^>]*fill="#/.test(html));
expect('scrollbar: themed (scrollbar-color from the palette) and color-scheme dark / light', /scrollbar-color:\s*var\(--scroll\)/.test(css) && /color-scheme:\s*dark/.test(css) && /color-scheme:\s*light/.test(css) && /--scroll:/.test(css));
expect('bottom cards: 2 x 2 grid (one column only on a very narrow window)', /\.new-cards\s*\{[^}]*grid-template-columns:\s*repeat\(2,/.test(css) && /max-width:\s*480px\)\s*\{\s*\.new-cards/.test(css));
expect('app icon (cat): grows with an overshoot curve while a file is dragged, more over the zone, back to size otherwise; reduced motion respected',
  css.indexOf('body.armed .hero img { transform: scale(1.') >= 0 && css.indexOf('cubic-bezier(.34, 1.56') >= 0 && css.indexOf('body.armed:has(.zone.hot) .hero img { transform: scale(') >= 0
  && css.indexOf('.hero img { transform-origin') >= 0 && /prefers-reduced-motion: reduce/.test(css));
expect('drop zone states in the CSS (armed / hot)', /body\.armed \.zone/.test(css) && /\.zone\.hot/.test(css));

// ---- recent list limit, dock, recovery button (requested layout) ----
const mainJs = fs.readFileSync(path.join(APP, 'main.js'), 'utf8');
const seven = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ path: 'f' + i, pin: i === 6 }));
const view = lib.recentView(seven, lib.RECENT_LIMIT);
expect('recent list: the start screen shows 5 rows (pinned first), the rest is "more"', lib.RECENT_LIMIT === 5 && view.shown.length === 5 && view.more === 2 && view.rows.length === 7 && view.shown[0].path === 'f6' && view.shown[1].path === 'f0');
const four = lib.recentView(seven.slice(0, 4), 5);
expect('recent list: with 5 or fewer there is no "more"', four.shown.length === 4 && four.more === 0 && lib.recentView(undefined, 5).more === 0 && lib.recentView([], 5).shown.length === 0);
expect('dock: positions in the shell list are kept for the rows shown and for the dock', view.rows.map((r) => r.pos).join('') === '6012345');
expect('date and time of a recoverable document: local YYYY-MM-DD HH:MM, nothing for garbage', lib.fmtDateTime(new Date(2026, 10, 20, 9, 5).getTime()) === '2026-11-20 09:05' && lib.fmtDateTime('x') === '' && lib.fmtDateTime(undefined) === '');
expect('kind of icon by extension', lib.kindOfExt('docx') === 'word' && lib.kindOfExt('DOC') === 'word' && lib.kindOfExt('xlsx') === 'cell' && lib.kindOfExt('pptx') === 'slide' && lib.kindOfExt('pdf') === 'pdf' && lib.kindOfExt('zip') === 'other' && lib.kindOfExt() === 'other');
expect('text placeholders: {n} is filled, unknown names stay', lib.fillText('{n} edit(s)', { n: 3 }) === '3 edit(s)' && lib.fillText('a {x}', { n: 1 }) === 'a {x}' && lib.fillText('{n}', { n: '$&' }) === '$&');
expect('texts with {n} keep the placeholder in every language', Object.keys(lib.STR).every((l) => lib.STR[l].editsCount.includes('{n}')));
const iBtnClear = html.indexOf('id="btnClear"'), iDock = html.indexOf('id="dock"'), iHead = html.indexOf('class="recents-head"'), iList = html.indexOf('id="list"');
expect('"clear all" lives in the dock, not on the start screen', iBtnClear > iDock && iDock > iList);
expect('"more" and the recovery button sit in the header of the recent list, both hidden until needed', /id="btnMore"[^>]*\bhidden\b/.test(html) && /id="btnRecover"[^>]*\bhidden\b/.test(html) && html.indexOf('id="btnMore"') > iHead && html.indexOf('id="btnRecover"') > html.indexOf('id="btnMore"') && html.indexOf('id="btnRecover"') < iList);
expect('the recovery button is filled with the accent colour (primary) and has a counter; "more" is the plain button', /class="btn small primary attention" id="btnRecover"/.test(html) && /id="recoverCount"/.test(html) && /class="btn small" id="btnMore"/.test(html));
expect('dock: a panel with title, close button, list and its own empty text; scrim behind', ['dock', 'dockTitle', 'dockClose', 'dockList', 'dockEmpty', 'dockNote', 'scrim', 'btnRestoreAll', 'btnDiscardAll'].every((i) => html.indexOf('id="' + i + '"') >= 0) && /id="dock"[^>]*role="dialog"/.test(html));
expect('dock CSS: slides in from the right (transform), hidden when closed, reduced motion respected',
  /\.dock\s*\{[^}]*transform:\s*translateX\(/.test(css) && /\.dock\s*\{[^}]*visibility:\s*hidden/.test(css) && /\.dock\.open\s*\{[^}]*transform:\s*none/.test(css) && /prefers-reduced-motion: reduce\)\s*\{\s*\.dock/.test(css));
expect('start screen layout: title and drop zone never scroll away (content does not scroll, only the list), 5 rows at most',
  /\.content\s*\{[^}]*overflow:\s*hidden/.test(css) && /\.hero\s*\{[^}]*flex:\s*none/.test(css) && /\.zone\s*\{[^}]*flex:\s*none/.test(css) && /#list\s*\{[^}]*max-height:\s*calc\(var\(--row-h\)\s*\*\s*5\)/.test(css) && /\[hidden\]\s*\{\s*display:\s*none\s*!important/.test(css));
expect('Esc closes the dock; the scrim and the close button too', /key === 'Escape' && dockMode/.test(js) && /\$\('scrim'\)\.addEventListener\('click', closeDock\)/.test(js) && /\$\('dockClose'\)\.addEventListener\('click', closeDock\)/.test(js));
expect('the page lists recoverable documents with plain data and asks the shell to recover / delete by id', /api\.restore\(it\.id\)/.test(js) && /api\.discard\(it\.id\)/.test(js) && /api\.restore\('all'\)/.test(js) && /api\.discard\('all'\)/.test(js) && /recovers:\s*\(\)\s*=>\s*ipcRenderer\.invoke\('start:recovers'\)/.test(pre));
expect('the shell answers start:recovers / start:recover / start:discard, finds the item by id (never a path), asks before deleting',
  /ipcMain\.handle\('start:recovers'/.test(mainJs) && /ipcMain\.on\('start:recover'/.test(mainJs) && /ipcMain\.on\('start:discard'/.test(mainJs) && /recovery\.findById\(items, id\)/.test(mainJs) && /start:discard[\s\S]{0,900}themedDialog/.test(mainJs));
const mh = [...mainJs.matchAll(/minHeight:\s*(\d+)/g)].map((m) => Number(m[1]));
expect('the start window is tall enough for title + zone + cards + a row of the list (min height of both declarations >= 560)', /boundsFor\('start'[^)]*minHeight:\s*(\d+)/.test(mainJs) && Number(/boundsFor\('start'[^)]*minHeight:\s*(\d+)/.exec(mainJs)[1]) >= 560 && mh.filter((n) => n >= 560).length >= 2, mh.join(','));

// ---- "default apps" help (settings dialog > button): what the installer cannot do (set the default program) is explained and linked here
expect('default apps help: the dialog, its steps, the type chips, the button in the settings dialog and the row that is hidden outside Windows',
  ['dlgDefaults', 'defaultsIntro', 'defStep1', 'defStep2', 'defStep3', 'defStep4', 'chips', 'defaultsMissing', 'btnDefaults', 'btnDefaultsGo', 'btnDefaultsClose', 'rowDefaults'].every((i) => html.indexOf('id="' + i + '"') >= 0)
  && /id="rowDefaults"[^>]*\bhidden\b/.test(html) && /\$\('rowDefaults'\)\.hidden = d\.platform !== 'win32'/.test(js));
expect('default apps help: the steps take the program name from the shell ({app}), the chips come from the shell (init.assocTypes) and copy their text',
  /fillText\(S\.defaultsStep1, \{ app \}\)/.test(js) && /fillText\(S\.defaultsStep4, \{ app \}\)/.test(js) && /init && init\.assocTypes/.test(js) && /api\.copyText\(ext\)/.test(js) && /api\.openDefaultApps\(\)/.test(js));
expect('default apps help: texts with {app} keep the placeholder in every language',
  Object.keys(lib.STR).every((l) => ['defaultsIntro', 'defaultsStep1', 'defaultsStep2', 'defaultsStep3', 'defaultsMissing'].every((k) => lib.STR[l][k].includes('{app}'))));
expect('default apps help: the preload offers openDefaultApps / copyText and the shell answers them (Windows only, only a file type is copied)',
  /openDefaultApps: \(\) => ipcRenderer\.send\('start:default-apps'\)/.test(pre) && /copyText: \(text\) => ipcRenderer\.send\('start:copy'/.test(pre)
  && /ipcMain\.on\('start:default-apps'[\s\S]{0,200}process\.platform !== 'win32'/.test(mainJs) && /ipcMain\.on\('start:copy'[\s\S]{0,200}\^\\\.\[a-z0-9\]\{1,8\}\$/.test(mainJs) && /clipboard\.writeText\(text\)/.test(mainJs));
expect('default apps help: the settings link uses the name of the installer\'s RegisteredApplications and the install mode (user / machine)',
  /registeredAppMachine=' : 'registeredAppUser='\) \+ encodeURIComponent\(about\.brand\.product\)/.test(mainJs) && /program files/i.test(mainJs));

// ---- security ----
expect('no innerHTML / outerHTML / insertAdjacentHTML / eval / new Function in the script', !/innerHTML|outerHTML|insertAdjacentHTML|\beval\s*\(|new Function/.test(js));
expect('CSP present, no inline script, no remote content', /Content-Security-Policy/.test(html) && !/<script(?![^>]*\bsrc=)[^>]*>/i.test(html) && !/https?:\/\//i.test(html.replace(/xmlns="[^"]*"/g, '')) && !/https?:\/\//i.test(css));
expect('the preload exposes only functions (contextBridge) and uses no Node modules', /exposeInMainWorld/.test(pre) && !/require\('(fs|path|child_process)'\)/.test(pre));
expect('app icon exists', fs.existsSync(path.join(APP, 'assets', 'app.ico')));

// ---- helpers ----
expect('date: DD.MM.YYYY HH:MM -> YYYY-MM-DD', lib.fmtDate('19.11.2026 15:58') === '2026-11-19' && lib.fmtDate('') === '' && lib.fmtDate('x') === 'x');
expect('kind of a format code', lib.kindOf(0x41) === 'word' && lib.kindOf(0x43) === 'word' && lib.kindOf(0x81) === 'slide' && lib.kindOf(0x101) === 'cell' && lib.kindOf(0x201) === 'pdf' && lib.kindOf(0) === 'other' && lib.kindOf(undefined) === 'other');
expect('base name / folder of Windows and POSIX paths', lib.baseName('C:\\a\\b\\c.docx') === 'c.docx' && lib.dirName('C:\\a\\b\\c.docx') === 'C:\\a\\b' && lib.baseName('/x/y.xlsx') === 'y.xlsx' && lib.dirName('/x/y.xlsx') === '/x' && lib.dirName('c.docx') === '');
const sorted = lib.sortRecents([{ path: 'a', pin: false }, { path: 'b', pin: true }, { path: 'c', pin: false }, { path: 'd', pin: true }]);
expect('pinned first, order kept, position in the shell list preserved', sorted.map((r) => r.path).join('') === 'bdac' && sorted.map((r) => r.pos).join('') === '1302');
expect('empty / missing recent list is fine', lib.sortRecents(undefined).length === 0 && lib.sortRecents([]).length === 0);
const themes = startData.THEMES;
expect('theme type: known ids from the shell table, system follows the OS, unknown by name',
  lib.themeTypeOf('theme-night', themes, false) === 'dark' && lib.themeTypeOf('theme-white', themes, true) === 'light' && lib.themeTypeOf('theme-gray', themes, true) === 'light'
  && lib.themeTypeOf('theme-system', themes, true) === 'dark' && lib.themeTypeOf('theme-system', themes, false) === 'light' && lib.themeTypeOf('theme-x-dark', themes, false) === 'dark' && lib.themeTypeOf('theme-pink', themes, false) === 'light');
expect('every theme of the settings has a Korean and an English label', themes.every((t) => t.ko && t.en && t.id));
console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
