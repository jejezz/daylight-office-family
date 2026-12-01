'use strict';
// Headless check of app/start.js (recent files, settings, new-document templates, page messages). No window.
// Usage: node tools\start-check.js [editor-tree]
const fs = require('fs');
const os = require('os');
const path = require('path');
const start = require('../app/start.js');
const { UPSTREAM_DEFAULT } = require('../app/x2t.js');

let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'daylight-start-'));
const mk = (name) => { const f = path.join(tmp, name); fs.writeFileSync(f, 'x'); return f; };
let clock = Date.UTC(2026, 10, 19, 9, 5, 0);
const tick = () => (clock += 60000);
const trees = process.argv[2] ? [process.argv[2]] : [UPSTREAM_DEFAULT, path.join(UPSTREAM_DEFAULT, '..', '..', 'build', 'app')];

// ---- recents ----
const dir = path.join(tmp, 'data');
let s = start.create({ dir, upstream: UPSTREAM_DEFAULT, now: tick });
const a = mk('a.docx'), b = mk('b.xlsx'), c = mk('c.pptx'), d = mk('d.pdf');
s.addRecent(a); s.addRecent(b); s.addRecent(c);
let l = s.list();
expect('newest first, ids are positions', l.length === 3 && l[0].path === c && l[1].path === b && l[2].path === a && l.map((x) => x.id).join() === '0,1,2');
expect('format codes (pptx/xlsx/docx)', l[0].type === 0x81 && l[1].type === 0x101 && l[2].type === 0x41, l.map((x) => x.type).join());
expect('date format DD.MM.YYYY HH:MM', /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/.test(l[0].modifyed), l[0].modifyed);
expect('exist flag true for existing files', l.every((x) => x.exist === true));
s.addRecent(a);
l = s.list();
expect('opening an old file again moves it to the top without a duplicate', l.length === 3 && l[0].path === a);
s.pin(1, true);
l = s.list();
expect('pin sets the flag on that position only', l[1].pin === true && l[0].pin === false && l[2].pin === false);
const pinnedPath = l[1].path;
s.addRecent(pinnedPath);
expect('re-opening a pinned file keeps it pinned', s.list()[0].path === pinnedPath && s.list()[0].pin === true);
s.remove(0);
l = s.list();
expect('remove renumbers the ids', l.length === 2 && l.map((x) => x.id).join() === '0,1');
fs.unlinkSync(c);
expect('missing file is reported as not existing', s.list().some((x) => x.path === c && x.exist === false) || !s.list().some((x) => x.path === c));
s.addRecent(d);
expect('pdf recognised', s.list()[0].type === 0x201);
const gone = s.list()[0].path;
expect('removeByPath drops that entry only', s.removeByPath(gone) === 1 && !s.list().some((x) => x.path === gone) && s.removeByPath(gone) === 0);
s.addRecent(gone);
s.remove(99); s.remove(-1); s.remove('x');
expect('bad ids are ignored', s.list().length === 3);
// persistence
const s2 = start.create({ dir, upstream: UPSTREAM_DEFAULT, now: tick });
expect('recents persist across instances', JSON.stringify(s2.list().map((x) => x.path)) === JSON.stringify(s.list().map((x) => x.path)));
s2.removeAll();
expect('remove all', s2.list().length === 0 && start.create({ dir, upstream: UPSTREAM_DEFAULT }).list().length === 0);
fs.writeFileSync(path.join(dir, 'recents.json'), '{not json');
expect('broken recents file does not crash', start.create({ dir, upstream: UPSTREAM_DEFAULT }).list().length === 0);

// ---- settings ----
const st = start.create({ dir: path.join(tmp, 'set'), upstream: UPSTREAM_DEFAULT });
expect('default language Korean -> editor lang ko', st.settings.lang === 'ko-KR' && st.editorLang() === 'ko');
const init = JSON.parse(st.settingsInitMessage());
expect('settings:init has languages with current, theme and user name fields', init.locale.current === 'ko-KR' && Object.keys(init.locale.langs).length >= 5 && init.uitheme && 'username' in init);
expect('settings:apply stores language, theme, user name', st.applySettings(JSON.stringify({ langid: 'en-US', uitheme: 'theme-night', username: '민수', editorwindowmode: false })) === true
  && st.editorLang() === 'en' && st.settings.theme === 'theme-night' && st.settings.username === '민수' && st.settings.editorwindowmode === false);
expect('unknown language code is ignored', (st.applySettings({ langid: 'xx-XX' }), st.settings.lang === 'en-US'));
expect('bad json is rejected', st.applySettings('{oops') === false);
expect('settings persist', start.create({ dir: path.join(tmp, 'set'), upstream: UPSTREAM_DEFAULT }).settings.username === '민수');
// "open the PDF after exporting": on by default, can be turned off, the off state persists and reaches the page
expect('open exported PDF: on by default', st.settings.openPdfAfterExport === true);
expect('open exported PDF: can be turned off', (st.applySettings({ openpdf: false }), st.settings.openPdfAfterExport === false)
  && start.create({ dir: path.join(tmp, 'set'), upstream: UPSTREAM_DEFAULT }).settings.openPdfAfterExport === false);
expect('open exported PDF: an apply without the field keeps it', (st.applySettings({ username: '민수' }), st.settings.openPdfAfterExport === false));
expect('editor language mapping', start.editorLang('zh-TW') === 'zh-tw' && start.editorLang('zh-CN') === 'zh' && start.editorLang('ja-JP') === 'ja' && start.editorLang('') === 'ko');
// the settings page refuses to apply anything while the user name is empty: the shell must always supply one
const fresh = start.create({ dir: path.join(tmp, 'fresh'), upstream: UPSTREAM_DEFAULT });
expect('user name is never empty (OS account name when none is stored)', typeof fresh.username() === 'string' && fresh.username().length > 0, fresh.username());
expect('settings:init carries that user name', JSON.parse(fresh.settingsInitMessage()).username === fresh.username());
expect('settings:init carries the theme in use when one is given', JSON.parse(fresh.settingsInitMessage({ theme: 'theme-night' })).uitheme === 'theme-night');
expect('settings:init says useai false (not absent)', JSON.parse(fresh.settingsInitMessage()).useai === false);
expect('settings:init falls back to the system theme when nothing is chosen', JSON.parse(fresh.settingsInitMessage()).uitheme === 'theme-system');
expect('a stored theme wins over the default', (fresh.applySettings({ uitheme: 'theme-white' }), JSON.parse(fresh.settingsInitMessage()).uitheme === 'theme-white'));
expect('a user name chosen in the settings is used', (fresh.applySettings({ username: '가족' }), fresh.username() === '가족'));
expect('the name passes the page\'s own check (letters, marks, numbers and a few signs)', [fresh.username(), 'user1', 'Min Su', '민수1'].every((n) => /^[\p{L}\p{M}\p{N}'"«»()_+=&^%$#@!~*\/.\- ]+$/u.test(n)));
const types = { 'theme-gray': 'light', 'theme-white': 'light', 'theme-light': 'light', 'theme-classic-light': 'light', 'theme-night': 'dark', 'theme-dark': 'dark', 'theme-contrast-dark': 'dark' };
expect('theme types match the table of the editors (theme-gray is LIGHT)', Object.keys(types).every((id) => start.themeType(id) === types[id]), Object.keys(types).map((id) => id.slice(6) + '=' + start.themeType(id)).join(' '));
expect('unknown theme ids: by name, never inherited names', start.themeType('theme-my-dark') === 'dark' && start.themeType('theme-pink') === 'light' && start.themeType('__proto__') === 'light' && start.themeType('') === 'light' && start.themeType(undefined) === 'light');
// ---- interface font ----
expect('font name: letters (also Korean), digits, spaces and a few signs are accepted', ['Malgun Gothic', '맑은 고딕', 'Noto Sans KR', 'Nanum Gothic Coding', 'Segoe UI (Variable)', 'Arial-Black', 'D2Coding 1.0'].every((n) => start.sanitizeFont(n) === n));
expect('font name: nothing that could leave a CSS value is accepted', ['a";}body{x', "a'b", 'x;y', 'a{b}', 'a\\b', 'a/*b*/', '</style>', 'a\nb', 'a:b', 'a@b', 'x'.repeat(81)].every((n) => start.sanitizeFont(n) === ''));
// parentheses are allowed (real names such as "Segoe UI (Variable)"); the value is always inside double quotes and quotes,
// backslashes, braces and semicolons are refused, so "url(x)" is just a (non-existing) font name, never a URL function
expect('font stack: a name with parentheses stays one quoted string', start.fontStack('url(x)').indexOf('"url(x)", ') === 0 && !/[;{}\\]/.test(start.fontStack('url(x)')));
expect('font name: empty / missing / not a string = default', start.sanitizeFont('') === '' && start.sanitizeFont(undefined) === '' && start.sanitizeFont(null) === '' && start.sanitizeFont('  Arial  ') === 'Arial');
expect('font stack: chosen font first, then the fallbacks; none chosen = empty (page default)', start.fontStack('맑은 고딕').indexOf('"맑은 고딕", ') === 0 && /sans-serif$/.test(start.fontStack('Arial')) && start.fontStack('') === '' && start.fontStack('x;y') === '');
const sf = start.create({ dir: path.join(tmp, 'font'), upstream: UPSTREAM_DEFAULT });
expect('font: default is "none chosen"', sf.settings.uiFont === '' && JSON.parse(sf.settingsInitMessage()).uitheme !== undefined && sf.initData({ product: 'p', version: '1', effectiveTheme: 'theme-night' }).settings.uiFont === '');
expect('font: Apply stores it (sanitized) and it persists', (sf.applySettings({ uifont: '맑은 고딕' }), sf.settings.uiFont === '맑은 고딕' && start.create({ dir: path.join(tmp, 'font'), upstream: UPSTREAM_DEFAULT }).settings.uiFont === '맑은 고딕'));
expect('font: an unsafe name is dropped, an empty one resets to the default', (sf.applySettings({ uifont: 'a";}x' }), sf.settings.uiFont === '') && (sf.applySettings({ uifont: 'Arial' }), sf.applySettings({ uifont: '' }), sf.settings.uiFont === ''));
expect('font: a settings file edited by hand cannot inject CSS', (fs.writeFileSync(path.join(tmp, 'font', 'settings.json'), JSON.stringify({ uiFont: 'x";}body{display:none' })), start.create({ dir: path.join(tmp, 'font'), upstream: UPSTREAM_DEFAULT }).settings.uiFont === ''));
const fl = start.listFonts(path.join(__dirname, '..', 'build', 'fonts-cache', 'AllFonts.js'));
if (fl.length) expect('font list from AllFonts.js: sorted, unique, safe names, no symbol fonts', fl.length > 20 && fl.every((n) => start.sanitizeFont(n) === n) && new Set(fl).size === fl.length && !fl.some((n) => /wingdings|webdings|symbol/i.test(n)), fl.length + ' fonts');
else console.log('SKIP font list: no build\\fonts-cache\\AllFonts.js on this PC');
expect('font list: a missing file gives an empty list, not an error', start.listFonts(path.join(tmp, 'nope.js')).length === 0);
const addon = JSON.parse(st.addonMessage());
expect('addon:status: not installed, not integrated, no restart pending', addon.installed === false && addon.integrated === false && addon.restart === false);
const ver = JSON.parse(st.versionMessage({ version: '0.0.1', edition: 'Daylight Office', arch: 'x64' }));
expect('app:version message', ver.version === '0.0.1' && ver.edition === 'Daylight Office');

// ---- new documents (both trees) ----
for (const up of trees) {
  if (!fs.existsSync(up)) { console.log('SKIP tree not found: ' + up); continue; }
  console.log('-- tree: ' + up);
  const n = start.create({ dir: path.join(tmp, 'n'), upstream: up, now: tick });
  for (const kind of ['word', 'cell', 'slide']) {
    const f = n.createNew(kind, path.join(tmp, 'new'));
    const head = f ? fs.readFileSync(f).slice(0, 2).toString('latin1') : '';
    expect('new ' + kind + ' from the template', !!f && head === 'PK', f ? path.basename(f) : 'no template');
  }
  expect('PDF form has no template route (not supported yet)', n.createNew('form', path.join(tmp, 'new')) === null);
  expect('unknown kind refused', n.createNew('__proto__', path.join(tmp, 'new')) === null && n.createNew('', path.join(tmp, 'new')) === null);
}
// ---- remembered window size and position ----
{
  const D = { width: 1100, height: 760, minWidth: 550, minHeight: 420 };
  const one = [{ x: 0, y: 0, width: 1920, height: 1040 }];
  const two = one.concat([{ x: 1920, y: 0, width: 1280, height: 984 }]);
  const fb = start.fitBounds;
  const r1 = fb({ x: 100, y: 50, width: 900, height: 600, maximized: true }, one, D);
  expect('window bounds: a saved window comes back as it was (also maximized)', r1.x === 100 && r1.y === 50 && r1.width === 900 && r1.height === 600 && r1.maximized === true);
  const r2 = fb({ x: 2500, y: 100, width: 900, height: 600 }, one, D);
  expect('window bounds: a window saved on a monitor that is gone gets no position (the system places it), size kept', r2.x === undefined && r2.y === undefined && r2.width === 900 && r2.height === 600);
  expect('window bounds: the same position is fine while that monitor exists', fb({ x: 2500, y: 100, width: 900, height: 600 }, two, D).x === 2500);
  expect('window bounds: barely visible (a few pixels at the edge) counts as gone', fb({ x: 1900, y: 100, width: 900, height: 600 }, one, D).x === undefined);
  const r3 = fb({ x: 0, y: 0, width: 10, height: 10 }, one, D);
  expect('window bounds: too small is raised to the minimum, too big is cut to the biggest display', r3.width === 550 && r3.height === 420 && fb({ width: 9000, height: 9000 }, one, D).width === 1920);
  expect('window bounds: nothing saved / garbage gives the default size and no position', [undefined, null, 'x', 5, {}, { width: 'a', height: NaN, x: Infinity, y: '1' }].every((v) => { const r = fb(v, one, D); return r.width === 1100 && r.height === 760 && r.x === undefined && r.maximized === false; }));
  expect('window bounds: maximized only when it is exactly true', fb({ width: 800, height: 600, maximized: 'true' }, one, D).maximized === false);
}
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
