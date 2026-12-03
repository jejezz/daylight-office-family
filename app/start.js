'use strict';
// Start screen data: recent files, user settings, new-document templates, and the messages the start page expects
// from "the native side" (page: <editor tree>/index.html; contract read from its script and from desktop-apps
// common/loginpage/src/sdk). No Electron dependency, so tools/start-check.js can test it headless.
//
// Page -> shell:  execCommand('create:new', 'word'|'cell'|'slide'|'form'), ('open:folder', ''), ('open:recent', json),
//                 ('files:explore', json), ('recent:pinned', json), ('app:onready', ''), ('settings:apply', json);
//                 LocalFileRecents(), LocalFileRemoveRecent(id), LocalFileRemoveAllRecents().
// Shell -> page:  window.onupdaterecents(list), window.on_native_message('app:ready' | 'settings:init' | 'app:version', param).
// The ids in the recent list are POSITIONS (renumbered after every change), exactly like the native app does.
const fs = require('fs');
const os = require('os');
const path = require('path');

// file format codes the page maps to icons (loginpage/src/sdk/format.js)
const FORMAT = {
  docx: 0x41, doc: 0x42, odt: 0x43, rtf: 0x44, txt: 0x45,
  pptx: 0x81, ppt: 0x82, odp: 0x83,
  xlsx: 0x101, xls: 0x102, ods: 0x103, csv: 0x104,
  pdf: 0x201,
};
// file types the installer can register (one task each in tools/installer/daylight2.iss); the "default apps" help of the start page lists them
const ASSOC_EXTS = ['.docx', '.doc', '.odt', '.rtf', '.xlsx', '.xls', '.ods', '.pptx', '.ppt', '.odp', '.pdf', '.hwp', '.hwpx'];
const KINDS = { // create:new kinds -> template file, extension, default name
  word: { tpl: 'new.docx', ext: 'docx', name: '문서' },
  cell: { tpl: 'new.xlsx', ext: 'xlsx', name: '스프레드시트' },
  slide: { tpl: 'new.pptx', ext: 'pptx', name: '프레젠테이션' },
};
const LANGS = { // offered in the settings page: code -> names (web-apps has locale files for all of these)
  'ko-KR': { name: '한국어', enname: 'Korean' }, 'en-US': { name: 'English (United States)', enname: 'English (United States)' },
  'ja-JP': { name: '日本語', enname: 'Japanese' }, 'zh-CN': { name: '中文 (简体)', enname: 'Chinese (Simplified)' },
  'de-DE': { name: 'Deutsch', enname: 'German' }, 'fr-FR': { name: 'Français', enname: 'French' },
  'es-ES': { name: 'Español', enname: 'Spanish' }, 'ru-RU': { name: 'Русский', enname: 'Russian' },
};
const MAX_RECENTS = 100;
// ---- interface font ----
// The name comes from the settings page (free text) and ends up inside a CSS value: only letters, digits, spaces and a few
// signs are accepted, never quotes, braces, semicolons or backslashes. '' = the default fonts of the application.
const FONT_NAME = /^[\p{L}\p{N} ._()+\-]{1,80}$/u;
function sanitizeFont(name) { const n = String(name == null ? '' : name).trim(); return FONT_NAME.test(n) ? n : ''; }
const FONT_FALLBACK = 'system-ui, "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
// CSS font-family value for a chosen font ('' when none is chosen: the pages keep their own default)
function fontStack(name) { const n = sanitizeFont(name); return n ? '"' + n + '", ' + FONT_FALLBACK : ''; }
// Names of the fonts of the editors (AllFonts.js, generated from the installed fonts), sorted and unique; symbol / icon fonts left out
function listFonts(allFontsFile) {
  try {
    const ctx = {};
    ctx.window = ctx;
    new Function('window', 'self', fs.readFileSync(allFontsFile, 'utf8'))(ctx, ctx);
    const infos = ctx.__fonts_infos || [];
    const names = new Set();
    for (const i of infos) {
      const n = Array.isArray(i) ? String(i[0] || '') : '';
      if (!n || n.charAt(0) === '@' || /symbol|wingdings|webdings|dingbats|marlett|mdl2|fluent|emoji|\bicons?\b|barcode|ocr/i.test(n)) continue;
      if (FONT_NAME.test(n)) names.add(n);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'en'));
  } catch (e) { return []; }
}
// ---- font list of the settings ----
// The list is made of the families Chromium can really apply: the installed system families (names from the OS, with the
// Korean name where the font has one) plus the bundled interface font (Gowun Dodum, SIL OFL: the same look on every OS). The names inside the editors' AllFonts.js are NOT used when
// the system list is available: many of them are style names the page cannot select (e.g. "NanumGothicExtraBold").
const BUNDLED = 'Gowun Dodum'; // shipped in assets/fonts/gowun-dodum (SIL OFL). One weight: bold is synthesized by the browser
const BUNDLED_FILES = [['GowunDodum-Regular.ttf', 400]];
const FONT_SKIP = /symbol|wingdings|webdings|dingbats|marlett|mdl2|fluent|emoji|\bicons?\b|barcode|ocr/i;
// @font-face rules for the bundled font from the first folder that has its files ('' when none has)
function bundledFontCss(dirs) {
  const { pathToFileURL } = require('url');
  for (const d of dirs || []) {
    if (!d || !BUNDLED_FILES.every((f) => fs.existsSync(path.join(d, f[0])))) continue;
    return BUNDLED_FILES.map((f) => '@font-face{font-family:"' + BUNDLED + '";font-weight:' + f[1] + ';src:url("' + pathToFileURL(path.join(d, f[0])).toString() + '")}').join('');
  }
  return '';
}
// text printed by the PowerShell dump: JSON array of {en, ko} (a single object when there is one family)
function parseSystemFonts(text) {
  let a;
  try { a = JSON.parse(String(text || '').replace(/^\uFEFF/, '')); } catch (e) { return []; }
  if (!Array.isArray(a)) a = a ? [a] : [];
  const seen = new Map();
  for (const f of a) {
    const en = String((f && f.en) || '').trim(), ko = String((f && f.ko) || '').trim();
    const v = FONT_NAME.test(en) ? en : (FONT_NAME.test(ko) ? ko : '');
    if (!v || v.charAt(0) === '@' || FONT_SKIP.test(v) || seen.has(v.toLowerCase())) continue;
    seen.set(v.toLowerCase(), { v, ko: ko && ko !== v && FONT_NAME.test(ko) ? ko : '' });
  }
  return Array.from(seen.values()).sort((x, y) => x.v.localeCompare(y.v, 'en'));
}
// entries {v: value (what is stored and put into CSS), ko: Korean name or ''}; the bundled font first when its files exist
function buildFontList(system, editorNames, hasBundled) {
  let list = (system || []).filter((f) => f.v.toLowerCase() !== BUNDLED.toLowerCase());
  if (!list.length) list = (editorNames || []).map((n) => ({ v: n, ko: '' })); // no system list (not Windows / dump failed)
  return (hasBundled ? [{ v: BUNDLED, ko: '고운돋움' }] : []).concat(list);
}
// ---- window size and position ----
// saved = {x, y, width, height, maximized} read from a file the user could have edited: every number is checked. areas = work areas
// of the displays [{x, y, width, height}]. The position is kept only when a good part of the window is on a display (a monitor that
// is gone must not leave the window out of reach); size is always kept (within min and the biggest display). Returns {width, height,
// [x, y], maximized}.
function fitBounds(saved, areas, dflt) {
  const num = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v) : null);
  const out = { width: dflt.width, height: dflt.height, maximized: false };
  if (!saved || typeof saved !== 'object') return out;
  const w = num(saved.width), h = num(saved.height);
  const maxW = Math.max.apply(null, [dflt.width].concat((areas || []).map((a) => a.width)));
  const maxH = Math.max.apply(null, [dflt.height].concat((areas || []).map((a) => a.height)));
  if (w !== null && h !== null) {
    out.width = Math.min(Math.max(w, dflt.minWidth || 400), maxW);
    out.height = Math.min(Math.max(h, dflt.minHeight || 300), maxH);
  }
  const x = num(saved.x), y = num(saved.y);
  if (x !== null && y !== null) {
    const seen = (areas || []).some((a) => Math.min(x + out.width, a.x + a.width) - Math.max(x, a.x) >= 120 && Math.min(y + out.height, a.y + a.height) - Math.max(y, a.y) >= 80);
    if (seen) { out.x = x; out.y = y; }
  }
  out.maximized = saved.maximized === true;
  return out;
}
// Themes offered in the settings: id, label (ko / en), type. 'theme-night' / 'theme-white' are the two of the Daylight palette
// (a branded tree overwrites them; the signature dark / light look); the rest are the editors' own themes.
const THEMES = [
  { id: 'theme-system', ko: '시스템 설정 따르기', en: 'Follow the system', type: 'system' },
  { id: 'theme-night', ko: '어둡게 (Daylight)', en: 'Dark (Daylight)', type: 'dark' },
  { id: 'theme-white', ko: '밝게 (Daylight)', en: 'Light (Daylight)', type: 'light' },
  { id: 'theme-light', ko: 'Light', en: 'Light', type: 'light' },
  { id: 'theme-classic-light', ko: 'Classic Light', en: 'Classic Light', type: 'light' },
  { id: 'theme-gray', ko: 'Gray', en: 'Gray', type: 'light' },
  { id: 'theme-dark', ko: 'Dark', en: 'Dark', type: 'dark' },
  { id: 'theme-contrast-dark', ko: 'Contrast Dark', en: 'Contrast Dark', type: 'dark' },
];
// Light / dark type of the editor themes. The editor starts with window.uitheme = {id, type} taken from
// RendererProcessVariable.theme (web-apps desktopinit.js) and sets the first body class theme-type-<type> from it, so a
// wrong type draws a light theme with the dark icon colours until the user switches themes (seen with theme-gray).
// Types as the editors report them in their own theme table (uitheme:changed events); unknown ids: dark only when
// the name says so.
const THEME_TYPES = {
  'theme-white': 'light', 'theme-light': 'light', 'theme-classic-light': 'light', 'theme-gray': 'light',
  'theme-night': 'dark', 'theme-dark': 'dark', 'theme-contrast-dark': 'dark',
};
function themeType(id) {
  const k = String(id || '');
  if (Object.prototype.hasOwnProperty.call(THEME_TYPES, k)) return THEME_TYPES[k];
  return /dark|night|black/i.test(k) ? 'dark' : 'light';
}
// only the exact kinds, never inherited names like '__proto__' or 'constructor'
const kindInfo = (kind) => (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(KINDS, kind) ? KINDS[kind] : null);

const pad = (n) => String(n).padStart(2, '0');
// 'DD.MM.YYYY HH:MM' is the date format of the native recents list (loginpage utils/formatDate.js)
function sdkDate(ms) {
  const d = new Date(ms);
  return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}
function hashCode(s) { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return h; }
const norm = (p) => path.resolve(p).toLowerCase();

// web-apps locale name for a settings language code ('ko-KR' -> 'ko', 'zh-TW' -> 'zh-tw')
function editorLang(code) {
  const c = String(code || 'ko-KR');
  if (/^zh-(tw|hk|mo)/i.test(c)) return 'zh-tw';
  return c.slice(0, 2).toLowerCase();
}

function create(opts) {
  // opts: {dir (user data folder), upstream, now? (for tests), log?}
  const log = opts.log || (() => {});
  const now = opts.now || (() => Date.now());
  const recentsFile = path.join(opts.dir, 'recents.json');
  const settingsFile = path.join(opts.dir, 'settings.json');

  function readJson(f, dflt) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return dflt; } }
  function writeJson(f, v) {
    try { fs.mkdirSync(opts.dir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 1)); } catch (e) { log('start: cannot write ' + path.basename(f) + ': ' + e.message); }
  }

  let recents = readJson(recentsFile, []);
  if (!Array.isArray(recents)) recents = [];
  const settings = Object.assign({ lang: 'ko-KR', theme: '', username: '', editorwindowmode: true, spellcheckdetect: 0, usegpu: false, uiFont: '', openPdfAfterExport: true }, readJson(settingsFile, {}));
  settings.uiFont = sanitizeFont(settings.uiFont); // a hand-edited settings file must not inject anything

  const saveRecents = () => writeJson(recentsFile, recents);
  // The page's Apply button silently does nothing while the user name is empty (it validates the name first), so the
  // shell must always supply one: the stored name, else the account name of the OS (what the native app does).
  const osUser = () => { try { return os.userInfo().username || ''; } catch (e) { return ''; } };
  const userName = () => settings.username || opts.userName || osUser() || 'user';

  return {
    // ---- recent files ----
    addRecent(file) {
      const p = path.resolve(file);
      const ext = path.extname(p).slice(1).toLowerCase();
      const old = recents.find((r) => norm(r.path) === norm(p)); // opening a pinned file again keeps it pinned
      recents = recents.filter((r) => norm(r.path) !== norm(p));
      recents.unshift({ path: p, type: FORMAT[ext] || 0, modified: now(), pin: !!(old && old.pin) });
      recents = recents.slice(0, MAX_RECENTS);
      saveRecents();
    },
    // the list as the page wants it (id = position)
    list() {
      return recents.map((r, i) => ({
        id: i, path: r.path, type: r.type, modifyed: sdkDate(r.modified), pin: !!r.pin,
        crypted: false, cloud: '', exist: fs.existsSync(r.path), hash: hashCode(r.path),
      }));
    },
    getPath(id) { const r = recents[parseInt(id, 10)]; return r ? r.path : null; },
    remove(id) { const i = parseInt(id, 10); if (i >= 0 && i < recents.length) { recents.splice(i, 1); saveRecents(); } },
    removeAll() { recents = []; saveRecents(); },
    removeByPath(file) { const n = recents.length; recents = recents.filter((r) => norm(r.path) !== norm(String(file))); if (recents.length !== n) saveRecents(); return n - recents.length; },
    pin(id, pinned) {
      const i = parseInt(id, 10);
      if (!(i >= 0 && i < recents.length)) return;
      // a pinned entry keeps its place in the list; only the flag changes (the page sorts pinned ones to the top)
      recents[i].pin = !!pinned;
      saveRecents();
    },
    // ---- settings ----
    settings,
    applySettings(json) {
      let s = {};
      try { s = typeof json === 'string' ? JSON.parse(json) : (json || {}); } catch (e) { return false; }
      if (typeof s.langid === 'string' && LANGS[s.langid]) settings.lang = s.langid;
      if (typeof s.uitheme === 'string') settings.theme = s.uitheme;
      if (typeof s.username === 'string') settings.username = s.username;
      if (s.editorwindowmode !== undefined) settings.editorwindowmode = !!s.editorwindowmode;
      if (s.spellcheckdetect !== undefined) settings.spellcheckdetect = s.spellcheckdetect;
      if (s.usegpu !== undefined) settings.usegpu = !!s.usegpu;
      if (s.uifont !== undefined) settings.uiFont = sanitizeFont(s.uifont); // '' = back to the default
      if (s.openpdf !== undefined) settings.openPdfAfterExport = !!s.openpdf; // open an exported PDF in the default PDF app
      writeJson(settingsFile, settings);
      return true;
    },
    editorLang() { return editorLang(settings.lang); },
    username: userName,
    // message 'settings:init' (what the settings page and the page language read)
    // over.theme: the theme actually in use (a theme forced at start, or the stored one); 'theme-system' when none
    settingsInitMessage(over) {
      return JSON.stringify({
        locale: { langs: LANGS, current: settings.lang },
        uitheme: (over && over.theme) || settings.theme || 'theme-system',
        username: userName(), editorwindowmode: settings.editorwindowmode,
        spellcheckdetect: settings.spellcheckdetect, usegpu: settings.usegpu,
        // false (not absent): with undefined the page compares undefined != false on Apply and flags a pending add-on restart.
        // The AI settings block only shows when an add-on is installed (addon:status says it is not).
        useai: false,
      });
    },
    // everything the start page needs to draw itself (our own page: app/start.html)
    initData(info) {
      return {
        product: info.product, version: info.version,
        settings: { lang: settings.lang, theme: settings.theme || 'theme-system', username: userName(), uiFont: settings.uiFont, openPdf: settings.openPdfAfterExport !== false },
        fonts: info.fonts || [],
        langs: Object.keys(LANGS).map((code) => ({ code, name: LANGS[code].name })),
        themes: THEMES,
        effectiveTheme: info.effectiveTheme, // the theme id in use (system resolved)
        themeType: themeType(info.effectiveTheme),
        recents: this.list(),
        assocTypes: ASSOC_EXTS,
        platform: process.platform, // the default apps help is for Windows (ms-settings links)
      };
    },
    // message 'addon:status': the AI add-on state. Without it the settings page has no add-on object and its Apply
    // handler dies with "Cannot set properties of null (setting 'restart')" before it sends settings:apply.
    // No add-on here: not installed, not integrated, no restart pending.
    addonMessage() { return JSON.stringify({ installed: false, integrated: false, restart: false }); },
    // message 'app:version' (the page shows its About item only after this arrives)
    versionMessage(info) {
      return JSON.stringify({ version: info.version, edition: info.edition, arch: info.arch || '', site: '', link: '' });
    },
    // ---- new documents ----
    templateFor(kind) {
      const k = kindInfo(kind);
      if (!k) return null;
      const empty = path.join(opts.upstream, 'converter', 'empty');
      const lang = settings.lang;
      for (const d of [lang, lang.slice(0, 2), 'en-US', 'default']) {
        const f = path.join(empty, d, k.tpl);
        if (fs.existsSync(f)) return f;
      }
      return null;
    },
    // copy the template to <tempRoot>/<ts>/<name N>.<ext>; returns the new path (null when the kind has no template)
    createNew(kind, tempRoot) {
      const k = kindInfo(kind);
      const tpl = this.templateFor(kind);
      if (!k || !tpl) return null;
      const dir = path.join(tempRoot, String(now()));
      fs.mkdirSync(dir, { recursive: true });
      const target = path.join(dir, k.name + '1.' + k.ext);
      fs.copyFileSync(tpl, target);
      return target;
    },
  };
}

module.exports = { create, FORMAT, KINDS, ASSOC_EXTS, LANGS, THEMES, sdkDate, editorLang, hashCode, themeType, THEME_TYPES, sanitizeFont, fontStack, listFonts, BUNDLED, bundledFontCss, parseSystemFonts, buildFontList, fitBounds };
