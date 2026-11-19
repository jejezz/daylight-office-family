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
expect('the four new-document cards: word, cell, slide, form (PDF)', ['word', 'cell', 'slide', 'form'].every((k) => kinds.indexOf(k) >= 0) && kinds.length === 4, kinds.join(','));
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
const nCss = startData.namsanCss([path.join(__dirname, '..', '..', 'daylight-office-family', 'assets', 'fonts', 'seoul-namsan')]);
expect('Seoul Namsan: @font-face for 400 / 700 / 800 from file: addresses, nothing when the folder has no fonts', (nCss === '' && !fs.existsSync(path.join(__dirname, '..', '..', 'daylight-office-family', 'assets', 'fonts', 'seoul-namsan', 'seoul_namsan_regular.ttf'))) || (/font-weight:400/.test(nCss) && /font-weight:700/.test(nCss) && /font-weight:800/.test(nCss) && nCss.indexOf('url("file:///') >= 0) && startData.namsanCss(['C:/nowhere-x']) === '');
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
