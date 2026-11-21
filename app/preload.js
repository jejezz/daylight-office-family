'use strict';
// Stub of window.AscDesktopEditor. Logs every property read / call to build/bridge-log/*.log.
// Unknown names are logged and return undefined (NOT a fake function), so that sdkjs feature checks
// like  AscDesktopEditor["X"] && ...  keep their meaning; a following call will throw visibly.
const fs = require('fs');
const { ipcRenderer, webUtils } = require('electron');
const path = require('path');
const argv = process.argv;
function arg(n) {
  const p = '--' + n + '=';
  const a = argv.find((x) => x.startsWith(p));
  return a ? a.slice(p.length) : '';
}
const BIN = arg('proto-bin');
const LOGFILE = arg('proto-log');
const TITLE = arg('proto-title');
const IS_START = arg('proto-start') === '1'; // this frame is the start screen, not an editor
// Interface font of the editors: web-apps draws its UI with font-family: var(--font-family-base-custom, var(--font-family-base)),
// a branded tree may fill that variable from --dl-font. An inline !important value on the root element beats both.
// Text rendering of the editors: the editor draws glyphs itself (FreeType). Its default, "like Windows" (value 0 = hinting + subpixel),
// breaks strokes of some Hangul syllables at small sizes in Malgun Gothic (the vertical stroke of the syllable for "jit" disappears).
// "like OS X" (value 1 = no hinting) draws them correctly. The setting is per editor (File > Advanced settings); a value the user
// has chosen is never touched, this only fills in the default when nothing is stored yet.
if (!IS_START) {
  try {
    for (const p of ['de', 'pe', 'sse', 'pdfe', 've']) {
      const key = p + '-settings-fontrender';
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, '1');
    }
  } catch (e) { /* no storage: the editor's own default stays */ }
}
const FONT_OK = /^[\p{L}\p{N} ._()+\-]{1,80}$/u;
function applyUiFont(name) {
  try {
    const root = document.documentElement;
    if (!root) return false;
    const n = String(name || '').trim();
    const css = arg('proto-fontcss'); // @font-face of the bundled Seoul Namsan (built by the shell from files it found itself)
    if (css && n === 'Seoul Namsan' && !root.querySelector('style[data-dl-font]')) {
      const st = document.createElement('style'); st.setAttribute('data-dl-font', '1'); st.textContent = css; root.appendChild(st);
    }
    if (n && FONT_OK.test(n)) root.style.setProperty('--font-family-base-custom', '"' + n + '", system-ui, "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif', 'important');
    else root.style.removeProperty('--font-family-base-custom'); // default: the tree's own rule applies again
    return true;
  } catch (e) { return false; }
}
if (!IS_START && arg('proto-font')) {
  if (!applyUiFont(arg('proto-font'))) { // the root element does not exist yet at document start
    new MutationObserver((m, o) => { if (applyUiFont(arg('proto-font'))) o.disconnect(); }).observe(document, { childList: true });
  }
}
// Look fix: the rounded ribbon panel reached below the header band (title + tabs row). This strip extends the band
// HEADER_EXTRA_PX further down (drawn over the first pixels of the gap above the ruler), so the whole ribbon sits inside the header.
// The band colour differs per editor (blue / green / orange / red) and per theme, and every editor stylesheet defines all of the
// --toolbar-header-* variables, so the colour is read from the tabs row itself and kept in sync. Raise / lower the number to taste.
const HEADER_EXTRA_PX = 0; // the branded tree already leaves a header-coloured strip (palette.json toolbar-bottom-gap); this one is for trees without it
if (!IS_START) {
  const css = '#toolbar{position:relative}#toolbar::after{content:"";position:absolute;left:0;right:0;top:100%;height:' + HEADER_EXTRA_PX +
    'px;background:var(--dl-header-bg,transparent);pointer-events:none;z-index:50}';
  const syncColor = () => {
    try {
      const t = document.querySelector('#toolbar .toolbar .tabs') || document.querySelector('#toolbar .tabs') || document.querySelector('#toolbar');
      if (!t) return;
      const c = getComputedStyle(t).backgroundColor;
      if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') document.documentElement.style.setProperty('--dl-header-bg', c);
    } catch (e) { /* cosmetic only */ }
  };
  let queued = false;
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; syncColor(); }); } };
  const put = () => {
    const root = document.documentElement;
    if (!root) return false;
    if (!root.querySelector('style[data-dl-header]')) {
      const st = document.createElement('style'); st.setAttribute('data-dl-header', '1'); st.textContent = css; root.appendChild(st);
      // theme switches change classes / styles on the root and body; the toolbar itself appears later while the editor loads
      new MutationObserver(later).observe(root, { attributes: true, attributeFilter: ['class', 'style'], subtree: false });
      document.addEventListener('DOMContentLoaded', () => { later(); if (document.body) new MutationObserver(later).observe(document.body, { attributes: true, attributeFilter: ['class'] }); });
      let n = 0; const iv = setInterval(() => { later(); if (++n > 40) clearInterval(iv); }, 500); // the first 20 s: toolbar and theme arrive asynchronously
    }
    return true;
  };
  if (!put()) new MutationObserver((m, o) => { if (put()) o.disconnect(); }).observe(document, { childList: true });
}
const DOCX = arg('proto-docx');
const FRAME = (function () {
  try { return location.pathname.split('/').slice(-3).join('/'); } catch (e) { return '?'; }
})();

function short(v) {
  let s;
  try {
    if (typeof v === 'string') s = JSON.stringify(v);
    else if (typeof v === 'function') s = '[function]';
    else if (v instanceof ArrayBuffer) s = '[ArrayBuffer ' + v.byteLength + ']';
    else s = JSON.stringify(v);
  } catch (e) { s = String(v); }
  if (s === undefined) s = 'undefined';
  return s.length > 160 ? s.slice(0, 160) + '...(' + s.length + ')' : s;
}
function callerLine() {
  const st = (new Error().stack || '').split('\n');
  const l = st[3] || st[2] || '';
  return l.trim().replace(/^at /, '').slice(-110);
}
let seq = 0;
function log(s) {
  try { fs.appendFileSync(LOGFILE, (++seq) + ' ' + new Date().toISOString().slice(11, 23) + ' [' + FRAME + '] ' + s + '\n'); } catch (e) { /* ignore */ }
}

// Diagnosis of broken IME input (Korean composition): when the file <data folder>/ime-log.flag exists, every key / composition / input
// event of the editor's input field is written to the bridge log (with the text of the field). Off by default: the log then holds
// what was typed. Turn on:  touch "<data folder>/ime-log.flag"   (installed: ~/Library/Application Support/Daylight Office/data)
if (!IS_START) {
  try {
    if (fs.existsSync(path.join(path.dirname(path.dirname(LOGFILE)), 'ime-log.flag'))) {
      for (const t of ['keydown', 'keyup', 'beforeinput', 'compositionstart', 'compositionupdate', 'compositionend', 'input']) {
        window.addEventListener(t, (e) => {
          const a = e.target;
          if (!a || a.id !== 'area_id') return;
          const v = a.value !== undefined ? a.value : a.textContent;
          log('IME ' + t + ' data=' + JSON.stringify(e.data === undefined ? null : e.data) + (e.key ? ' key=' + e.key + '/' + e.keyCode : '') +
            (e.inputType ? ' type=' + e.inputType : '') + ' composing=' + !!e.isComposing + ' field=' + JSON.stringify(v));
        }, true);
      }
    }
  } catch (e) { /* diagnosis only */ }
}


const CHANGES = path.join(path.dirname(BIN), 'changes', 'changes0.json');
const state = { openChanges: 0, curChanges: 0, saved: true, source: DOCX };
// drop every change from index deleteIndex on: truncate the file at the (2*(open+idx))-th quote
function removeChanges(deleteIndex) {
  let b;
  try { b = fs.readFileSync(CHANGES); } catch (e) { return; }
  const target = (state.openChanges + deleteIndex) * 2;
  let n = 0;
  for (let i = 0; i < b.length; i++) {
    if (b[i] === 0x22) {
      if (n === target) { fs.writeFileSync(CHANGES, b.slice(0, i)); return; }
      n++;
    }
  }
}

// ---- local images: LocalFileGetImageUrl(pathOrUrl) -> name inside <work>/media (contract: client_renderer_wrapper.cpp GetLocalImageUrl) ----
// The editor then builds documentUrl + "/media/" + name, which the file:// handler serves.
const crypto = require("crypto");
const MEDIA = path.join(path.dirname(BIN), "media");
const imgByHash = new Map(); // content hash -> media name (same picture inserted twice = one file)
const imgBySrc = new Map();  // source string -> media name
let imgNext = 0;
function nextImageIndex() {
  if (!imgNext) {
    imgNext = 1;
    try {
      for (const f of fs.readdirSync(MEDIA)) { const m = /^image(\d+)\./.exec(f); if (m) imgNext = Math.max(imgNext, +m[1] + 1); }
    } catch (e) { /* no media dir yet */ }
  }
  return imgNext++;
}
// png/jpg/gif/svg are copied as they are; everything else is converted to png by main (see localImageUrl).
function imageExt(b) {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 6 && b.toString("latin1", 0, 4) === "GIF8") return "gif";
  if (/<svg[\s>]/i.test(b.toString("utf8", 0, Math.min(b.length, 2048)))) return "svg";
  return "";
}
function localImageUrl(src) {
  src = String(src || "");
  if (src.indexOf("image") === 0 || src.indexOf("display") === 0) return src; // already a media name
  if (imgBySrc.has(src)) return imgBySrc.get(src);
  let data = null;
  try {
    if (src.indexOf("data:") === 0) {
      const i = src.indexOf("base64,");
      if (i >= 0) data = Buffer.from(src.slice(i + 7), "base64");
    } else if (/^https?:\/\//i.test(src)) {
      // image copied from a web page: the native app downloads it; main does the request (sync from our side)
      const r = ipcRenderer.sendSync("proto:img-download", src);
      if (r) data = Buffer.from(r);
      else { log("LocalFileGetImageUrl: download failed: " + short(src.slice(0, 80))); return "error"; }
    } else {
      let p = src;
      if (p.indexOf("file://") === 0) p = require("url").fileURLToPath(p);
      data = fs.readFileSync(p);
    }
  } catch (e) { log("LocalFileGetImageUrl read failed: " + e.message); return "error"; }
  if (!data) return "error";
  let ext = imageExt(data);
  if (!ext) {
    // bmp / webp / ico / avif ...: Chromium can decode them, main re-encodes to png (main may answer a sync
    // message late, so the async work is fine). tiff / emf / wmf cannot be decoded that way.
    const png = ipcRenderer.sendSync("proto:img-to-png", data);
    if (png) { data = Buffer.from(png); ext = "png"; }
    else { log("LocalFileGetImageUrl: unsupported image format: " + short(src.slice(0, 80))); return "error"; }
  }
  const h = crypto.createHash("md5").update(data).digest("hex");
  let name = imgByHash.get(h);
  if (!name) {
    name = "image" + nextImageIndex() + "." + ext;
    fs.mkdirSync(MEDIA, { recursive: true });
    fs.writeFileSync(path.join(MEDIA, name), data);
    imgByHash.set(h, name);
  }
  if (src.indexOf("data:") !== 0) imgBySrc.set(src, name);
  return name;
}

// Print panel: the Print button stays disabled until a printer is selected, and the printers come from the native
// side as  on_native_message('printer:config', {printers:[{name, paper_supported?, duplex_supported, color_supported}],
// current_printer})  (web-apps Desktop.js -> Print controller setPrintersInfo). paper_supported omitted = default list.
function sendPrinters() {
  ipcRenderer.invoke('proto:printers').then((list) => {
    const printers = list.map((p) => ({ name: p.name, duplex_supported: true, color_supported: true }));
    const cur = list.find((p) => p.isDefault) || list[0];
    const msg = JSON.stringify({ printers, current_printer: cur ? cur.name : null });
    log('NATIVE->JS on_native_message(printer:config) ' + printers.length + ' printers, current=' + (cur ? cur.name : 'none'));
    if (typeof window.on_native_message === 'function') window.on_native_message('printer:config', msg);
    else log('printer:config not delivered: window.on_native_message missing');
  }, (e) => log('proto:printers failed: ' + e));
}

let spellEpoch = 0;

// ---- drag & drop of files from the OS ----
let dropFiles = [];
const OFFICE_EXT = /\.(docx|doc|odt|rtf|xlsx|xls|ods|pptx|ppt|odp)$/i;
function isImageHeader(b) {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true;               // png
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true;                               // jpg
  if (b.toString('latin1', 0, 4) === 'GIF8') return true;                                          // gif
  if (b[0] === 0x42 && b[1] === 0x4d) return true;                                                 // bmp
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return true; // webp
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return true;                          // ico
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0) || (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && b[3] === 0x2a)) return true; // tiff
  return false;
}
const dragHasFiles = (e) => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0);
// Some programs (VS Code's explorer, browsers) drag only addresses: types hold 'text/uri-list', not 'Files'. Dropped on a
// page that does not handle it, Chromium NAVIGATES to the address (a new window / a download dialog for an .xlsx).
// Such drops are taken over here as well; editable fields keep their normal text drop.
const dragHasUri = (e) => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('text/uri-list') >= 0);
const inEditable = (t) => !!(t && t.closest && t.closest('input, textarea, [contenteditable=""], [contenteditable="true"]'));
const dragToHandle = (e) => dragHasFiles(e) || (dragHasUri(e) && !inEditable(e.target));
// local paths of the file: addresses of a uri-list (other schemes are ignored)
function uriListPaths(e) {
  let text = '';
  try { text = e.dataTransfer.getData('text/uri-list') || ''; } catch (err) { /* not readable */ }
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.charAt(0) === '#' || !/^file:/i.test(line)) continue;
    try { out.push(require('url').fileURLToPath(line)); } catch (err) { /* bad address */ }
  }
  return out;
}
// capture phase = before the editor's own ondragover / ondrop handlers
// While dragging, only the MIME types of the files are known (not the names). sdkjs' ondragover answers dropEffect
// 'none' for anything that is not a picture, and with 'none' Chromium never fires `drop`. Office documents (and files
// of unknown type) must be droppable, so for those this listener allows the drop and keeps sdkjs' handler out of it.
const OFFICE_MIME = /officedocument|msword|ms-excel|ms-powerpoint|opendocument|\/rtf/i;
function dragWantsOffice(e) {
  const items = Array.from((e.dataTransfer && e.dataTransfer.items) || []).filter((i) => i.kind === 'file');
  if (!items.length) return false;
  if (items.some((i) => /^image\//i.test(i.type))) return false; // pictures: the editor handles them (inline drop target)
  return items.some((i) => !i.type || OFFICE_MIME.test(i.type));
}
window.addEventListener('dragover', (e) => {
  if (!dragToHandle(e)) return;
  e.preventDefault();
  if (dragWantsOffice(e)) { e.dataTransfer.dropEffect = 'copy'; e.stopPropagation(); }
}, true);
window.addEventListener('drop', (e) => {
  if (!dragToHandle(e)) return;
  e.preventDefault(); // without this Chromium navigates the window to the dropped file / address
  let paths = [];
  try { paths = Array.from(e.dataTransfer.files).map((f) => webUtils.getPathForFile(f)).filter(Boolean); } catch (err) { log('drop: path lookup failed: ' + err.message); }
  if (!paths.length) paths = uriListPaths(e); // dragged from a program that gives addresses, not files
  const office = paths.filter((p) => OFFICE_EXT.test(p));
  log('drop: ' + paths.length + ' file(s), ' + office.length + ' office document(s)');
  if (office.length) { e.stopPropagation(); ipcRenderer.send('proto:open-files', office); return; }
  dropFiles = paths; // read by the editor's drop handler through GetDropFiles()
}, true);
const OPENED = 'binary_content://proto-1';
const impl = {
  // ---- needed to reach open ----
  LocalStartOpen() {
    // Real app: x2t converts the file, then native calls DesktopOfflineAppDocumentEndLoad(url, data, len).
    // Here x2t was already run by scripts/run.js (tools/x2t-docx-to-bin.js); we only announce the result asynchronously.
    const dir = 'file:///' + path.dirname(BIN).replace(/\\/g, '/');
    setTimeout(() => {
      log('NATIVE->JS DesktopOfflineAppDocumentEndLoad(' + dir + ', ' + OPENED + ')');
      window.DesktopOfflineAppDocumentEndLoad(dir, OPENED, 0);
    }, 0);
  },
  GetOpenedFile(key) {
    if (key !== OPENED) return null;
    const b = fs.readFileSync(BIN);
    const u8 = new Uint8Array(b.length);
    u8.set(b);
    return u8.buffer;
  },
  CreateEditorApi() {},
  LocalFileGetSourcePath() { return state.source; },
  CheckUserId() { return 'proto-user-0001'; },
  IsLocalFile() { return true; },
  LoadFontBase64(id) {
    // contract: after the call, window[id] = "<size>;<base64>" (read right away by sdkjs)
    try {
      const b = fs.readFileSync(id);
      window[id] = b.length + ';' + b.toString('base64');
    } catch (e) { log('LoadFontBase64 FAILED ' + id + ' ' + e.message); window[id] = '0;'; }
  },
  // ---- constants / feature switches ----
  // Font list preview sprites (ComboBoxFonts.js). Desktop.call('getFontsSprite', '@1.25x') -> URL of the sprite; the
  // editor loads url + '.bin' (alpha mask, rle) when isSupportBinaryFontsSprite is true. East-Asian UI languages use the
  // *_ea sprite (native: lang=zh/ja/ko in the frame URL). Served by main (ascdesktop://fonts/fonts_thumbnail*.png).
  getFontsSprite(suffix) {
    let p = typeof suffix === 'string' ? suffix : (suffix === true ? '@2x' : '');
    if (p.indexOf('_ea') < 0) {
      let lang = '';
      try { const m = /[?&]lang=([^&]*)/.exec(location.search) || /[?&]lang=([^&]*)/.exec(window.parent.location.search); lang = m ? m[1] : ''; } catch (e) { /* ignore */ }
      if (/^(zh|ja|ko)([-_]|$)/i.test(lang)) p = '_ea' + p;
    }
    return 'ascdesktop://fonts/fonts_thumbnail' + p + '.png';
  },
  isSupportBinaryFontsSprite: true,
  GetFontThumbnailHeight() { return 28; },
  GetSupportedScaleValues() { return [1, 1.25, 1.5, 1.75, 2]; },
  getEngineVersion() { return parseInt(process.versions.chrome, 10); },
  CheckNeedWheel() { return true; },
  isSupportNetworkFunctionality() { return true; },
  isSupportPlugins() { return false; },
  isSupportMacroses() { return false; },
  IsSignaturesSupport() { return false; },
  IsProtectionSupport() { return false; },
  isBlockchainSupport() { return false; },
  IsCloudCryptoSupport() { return false; },
  IsSupportMedia() { return false; },
  IsNativeViewer() { return false; },
  getDictionariesPath() { return ''; },
  // JSON string: [system plugins, user plugins]; each {url, pluginsData[]}. Empty for now.
  GetInstallPlugins() {
    return JSON.stringify([{ url: '', pluginsData: [] }, { url: '', pluginsData: [] }]);
  },
  // ---- no-op notifications ----
  SetDocumentName(n) { ipcRenderer.send('proto:title', String(n)); },
  // the shell needs to know whether the document has unsaved edits: a work folder with unsaved edits is never removed (recovery)
  onDocumentModifiedChanged(v) { if (!IS_START) { try { ipcRenderer.send('proto:modified', !!v); } catch (e) { /* ignore */ } } },
  onDocumentContentReady() {},
  SetFullscreen() {},
  execCommand(cmd, param) {
    if (cmd === 'doc:onready') sendPrinters();
    if (!IS_START && /^(editor:event|create:new|open:recent|recent:forget|go:folder)$/.test(String(cmd))) ipcRenderer.send('editor:cmd', String(cmd), param === undefined || param === null ? '' : String(param));
    if (!IS_START && cmd === 'title:button' && /"click"/.test(String(param))) ipcRenderer.send('editor:cmd', 'title:button', String(param));
    if (!IS_START && cmd === 'uitheme:changed') ipcRenderer.send('editor:uitheme', param === undefined || param === null ? '' : String(param));
    if (IS_START) ipcRenderer.send('start:cmd', String(cmd), param === undefined || param === null ? '' : String(param));
  },
  // ---- changes / save (contract: desktop-sdk client_renderer_wrapper.cpp ~2251-2330) ----
  LocalFileGetOpenChangesCount() { return state.openChanges; },
  LocalFileSetOpenChangesCount(n) { state.openChanges = n | 0; },
  LocalFileGetCurrentChangesIndex() { return state.curChanges; },
  // changes file = ["c1","c2",...,] i.e. each change wrapped in quotes followed by a comma, no brackets
  LocalFileSaveChanges(param, deleteIndex, count) {
    deleteIndex |= 0; count |= 0;
    if (deleteIndex < state.curChanges) removeChanges(deleteIndex);
    state.curChanges = deleteIndex + count;
    if (count === 0) return;
    fs.mkdirSync(path.dirname(CHANGES), { recursive: true });
    let s = '';
    if (Array.isArray(param)) { for (let i = 0; i < count; i++) s += '"' + param[i] + '",'; }
    else s = '"' + param + '",'; // sdkjs already joined several changes with `","`
    fs.appendFileSync(CHANGES, s);
  },
  // LocalFileSave(param, password, docinfo, fileType, jsonOptions, oldPassword); result via EndSave
  LocalFileSave(param, password, docinfo, fileType, jsonOptions /*, oldPassword */) {
    ipcRenderer.invoke('proto:save', { param, password, docinfo, fileType, jsonOptions }).then((r) => {
      log('NATIVE->JS DesktopOfflineAppDocumentEndSave(' + r.error + ') -> ' + (r.canceled ? 'canceled' : r.target));
      if (r.error === 0) state.saved = true;
      // native sets the new source path BEFORE EndSave (sdkjs reads it there to update the document name)
      if (r.error === 0 && r.setSource) state.source = r.setSource;
      window.DesktopOfflineAppDocumentEndSave(r.error, '', undefined);
    }, (e) => {
      log('save failed: ' + e);
      window.DesktopOfflineAppDocumentEndSave(2, '', undefined);
    });
  },
  // Print(json[, password, changes...]): native streams page drawing commands to a printer renderer (core, not
  // available here). Replacement: flush unsaved edits (like autosave, no user save), let x2t render the document to
  // PDF with the same print options sdkjs sends, then main shows the PDF in a viewer window (its toolbar prints).
  // 2nd argument = the password the PDF was opened with ('' when none); the PDF editor sends (json, password, changes, documentUrl)
  Print(json, password) {
    let o = {};
    try { o = JSON.parse(json || '{}') || {}; } catch (e) { log('Print: bad json ' + e.message); }
    const ed = window.editor || (window.Asc && window.Asc.editor);
    try { if (ed && ed.asc_Save) ed.asc_Save(true); } catch (e) { log('Print: change flush failed: ' + e.message); }
    let base = {};
    try { if (ed && ed['getAdditionalSaveParams']) base = ed['getAdditionalSaveParams']() || {}; } catch (e) { /* ignore */ }
    const params = Object.assign({}, base, o, { isPrint: true });
    params.documentLayout = Object.assign({}, base.documentLayout, o.documentLayout);
    // page range (same keys the Save-as-PDF path of sdkjs sets for print options)
    if (params.nativeOptions && typeof params.nativeOptions === 'object') {
      try { if (ed && ed.getCurrentPage) params.nativeOptions.currentPage = ed.getCurrentPage() + 1; } catch (e) { /* ignore */ }
      if (params.nativeOptions.pages && params.nativeOptions.pages !== 'all') params.printPages = params.nativeOptions.pages;
    }
    // x2t exits with 80 when these are present but empty (found headless); sdkjs normally omits them or fills them
    for (const k of ['nativeOptions', 'presentationPrintOptions', 'printOptions']) {
      if (params[k] && typeof params[k] === 'object' && !Object.keys(params[k]).length) delete params[k];
      else if (params[k] === null || params[k] === undefined) delete params[k];
    }
    ipcRenderer.invoke('proto:print', { params: JSON.stringify(params), password: typeof password === 'string' ? password : '' }).then(
      (r) => log('print: ' + JSON.stringify(r)), (e) => log('print failed: ' + e));
  },
  LocalFileSetSaved(v) { state.saved = !!v; },
  LocalFileGetSaved() { return state.saved; },
  LocalFileSetSourcePath(p) { state.source = String(p); },
  OnSave() {},
  // OpenFilenameDialog(filter, multi, cb): cb(array of paths) or nothing when canceled (sdkjs does Array.isArray(r)&&(r=r[0]))
  OpenFilenameDialog(filter, multi, cb) {
    ipcRenderer.invoke('proto:open-dialog', { filter, multi }).then((r) => {
      if (r && r.length) { log('NATIVE->JS OpenFilenameDialog cb(' + short(r) + ')'); cb(multi ? r : r[0]); }
    });
  },
  // SpellCheck(json): async; native answers via window.asc_nativeOnSpellCheck(<request + usrCorrect[] / usrSuggest[]>).
  // The engine (hunspell wasm + dictionaries of the install) runs in a worker thread of the main process (spell.js).
  // "clear" = restart: drop everything queued and answer "clear" (sdkjs ignores all answers until it gets it);
  // {"type":"add"} = add words to the user dictionary (no answer).
  SpellCheck(s) {
    if (s === 'clear') {
      spellEpoch++;
      setTimeout(() => { if (window.asc_nativeOnSpellCheck) window.asc_nativeOnSpellCheck('clear'); }, 0);
      return;
    }
    let req;
    try { req = JSON.parse(s); } catch (e) { return; }
    if (!req) return;
    const epoch = spellEpoch;
    ipcRenderer.invoke('proto:spell', req).then((res) => {
      if (!res || epoch !== spellEpoch) return; // no answer, or the request was cleared meanwhile
      if (window.asc_nativeOnSpellCheck) window.asc_nativeOnSpellCheck(res);
    }, (e) => log('spell failed: ' + e));
  },
  LocalFileGetImageUrl(src) { return localImageUrl(src); },
  // GetImageBase64(path or file:// url) -> data: URL (used when sdkjs needs the picture as an <img> source, e.g. paste
  // of file:/ images, watermark). Empty string when it cannot be read.
  GetImageBase64(src) {
    try {
      let p = String(src || '');
      if (p.indexOf('file://') === 0) p = require('url').fileURLToPath(p);
      const b = fs.readFileSync(p);
      const ext = imageExt(b);
      if (!ext) return '';
      return 'data:image/' + (ext === 'jpg' ? 'jpeg' : ext === 'svg' ? 'svg+xml' : ext) + ';base64,' + b.toString('base64');
    } catch (e) { log('GetImageBase64 failed: ' + e.message); return ''; }
  },
  // Ribbon / context-menu Copy, Cut, Paste (sdkjs asc_desktop_copypaste): native runs the editing command on the frame
  // that has the focus, which fires the normal clipboard events on the editor's hidden textarea.
  // ---- dropping files from the OS (contract: sdkjs Local/common.js InitDragAndDrop, native SetDropFiles etc.) ----
  // Native fills the list when the drag enters; sdkjs' ondrop then calls GetDropFiles() (returns and clears it) and
  // IsImageFile(path) and inserts a picture. Here the paths are read in a capture-phase drop listener (below) that runs
  // before sdkjs' handler. Office documents are not picture drops: they open as new documents (DropOfficeFiles).
  SetDropFiles(list) { dropFiles = Array.isArray(list) ? list.map(String) : []; },
  ClearDropFiles() { dropFiles = []; },
  GetDropFiles() { const l = dropFiles; dropFiles = []; return l; },
  DropOfficeFiles() { const l = dropFiles.filter((p) => OFFICE_EXT.test(p)); if (l.length) ipcRenderer.send('proto:open-files', l); },
  IsImageFile(p) {
    try {
      const fd = fs.openSync(String(p), 'r');
      const b = Buffer.alloc(16);
      fs.readSync(fd, b, 0, 16, 0);
      fs.closeSync(fd);
      return isImageHeader(b) || /\.svg$/i.test(String(p));
    } catch (e) { return false; }
  },
  Copy() { ipcRenderer.send('proto:edit', 'copy'); },
  Cut() { ipcRenderer.send('proto:edit', 'cut'); },
  Paste() { ipcRenderer.send('proto:edit', 'paste'); },
  endReporter() {}, // presenter-view window teardown (slide editor, fired right after open); presenter mode not implemented
  // ---- start screen (IS_START only; the editors call LocalFileRecents too and need no answer) ----
  LocalFileRecents() { ipcRenderer.invoke('start:recents').then((l) => { if (window.onupdaterecents) window.onupdaterecents(l); }); },
  LocalFileRecovers() { if (IS_START) setTimeout(() => { if (window.onupdaterecovers) window.onupdaterecovers([]); }, 0); }, // no recovery yet
  LocalFileRemoveRecent(id) { ipcRenderer.send('start:remove', id); },
  LocalFileRemoveAllRecents() { ipcRenderer.send('start:removeAll'); },
  LocalFileRemoveRecover() {},
  LocalFileRemoveAllRecovers() {},
  GetExternalClouds() { return []; },
  setCookie() {},
  checkAuth() {},

  attachEvent() {},
  SetLocalRestrictions() {},
  features: {},
};

// autosave timer polls these ~every second per editor; keep them out of the log
const QUIET = new Set(['LocalFileGetSaved', 'LocalFileGetOpenChangesCount']);
const proxy = new Proxy(impl, {
  get(t, k) {
    if (typeof k === 'symbol') return t[k];
    const v = t[k];
    if (typeof v === 'function') {
      return function () {
        const args = Array.prototype.slice.call(arguments).map(short).join(', ');
        const r = v.apply(t, arguments);
        if (QUIET.has(String(k))) return r;
        log('call ' + String(k) + '(' + args + ') -> ' + short(r) + '  <- ' + callerLine());
        return r;
      };
    }
    log((k in t ? 'get ' : 'get UNKNOWN ') + String(k) + ' -> ' + short(v) + '  <- ' + callerLine());
    return v;
  },
  set(t, k, v) { log('set ' + String(k) + ' = ' + short(v)); t[k] = v; return true; },
  has(t, k) { log('has ' + String(k) + ' -> ' + (k in t)); return k in t; },
});

// The native app injects this into every page before scripts run (read by web-apps desktopinit.js
// and Desktop.js). Minimal guess: dark theme, system theme "dark" (the log showed Desktop.js
// systemThemeSupported() crashing without it).
window.RendererProcessVariable = {
  // id from --theme (scripts/run.js --theme): 'theme-night' / 'theme-white' are the two themes of the Daylight palette
  // (a branded tree overwrites them); default stays the upstream dark theme
  theme: (function () { const id = arg('proto-theme') || 'theme-dark'; return { id, type: require('./start.js').themeType(id), system: arg('proto-system') || 'dark' }; })(),
  localthemes: {},
  defaultPrinterName: '',
};
window.AscDesktopEditor = proxy;
log('preload installed, href=' + location.href + ', title=' + TITLE);
window.addEventListener('error', (e) => log('window error: ' + e.message + ' @' + e.filename + ':' + e.lineno +
  (e.error && e.error.stack ? '\n' + String(e.error.stack).split('\n').slice(0, 6).join('\n') : '')));
window.addEventListener('unhandledrejection', (e) => log('unhandled rejection: ' +
  (e.reason && e.reason.stack ? String(e.reason.stack).split('\n').slice(0, 6).join('\n') : String(e.reason))));


// ---- start screen only ----
if (IS_START) {
  ipcRenderer.on('start:recents', (e, list) => { if (window.onupdaterecents) window.onupdaterecents(list); });
  ipcRenderer.on('start:message', (e, cmd, param) => { if (window.on_native_message) window.on_native_message(cmd, param); });
  // The page's About button (rail item) would open the bundle's own modal; the licence screen of this app is ours.
  document.addEventListener('click', (e) => {
    // the page's own About button is the first button of the rail (the start script clicks the same element)
    const b = e.target && e.target.closest ? e.target.closest('.tool-menu button.menu-btn') : null;
    if (b && b === document.querySelector('.tool-menu button.menu-btn')) { e.preventDefault(); e.stopPropagation(); ipcRenderer.send('about:show'); }
  }, true);
}

// ---- messages from the shell to any frame (theme changes etc.), like the native app's on_native_message calls ----
ipcRenderer.on('native:message', (e, cmd, param) => {
  if (cmd === 'font:changed') { applyUiFont(param); return; } // shell message, not for the page's own handler
  if (typeof window.on_native_message === 'function') window.on_native_message(cmd, param);
});
ipcRenderer.on('native:recents', (e, list) => { if (typeof window.onupdaterecents === 'function') window.onupdaterecents(list); });

// ---- start screen: drop zone ----
// A file dragged into the window covers it with a dark layer and a big box ("drop here"). The box border is highlighted
// when the pointer is inside it, and only the box accepts the drop (outside: "not allowed" cursor). The page's own lists
// and tables take the drag themselves (a file dropped on the recent list opened nothing), so nothing on the page is
// trusted to receive a drop: while a file is being dragged this layer is the topmost element and the only target.
if (IS_START) {
  const KO = /^ko/i.test((/[?&]lang=([^&]*)/.exec(location.search) || [])[1] || 'ko');
  const TXT = KO
    ? { idle: '여기에 파일을 놓으세요', hot: '놓으면 열립니다', sub: 'Word · Excel · PowerPoint 문서(docx, xlsx, pptx, odt, ods, odp, rtf …)를 새 창으로 엽니다', out: '상자 안에 놓아 주세요' }
    : { idle: 'Drop files here', hot: 'Release to open', sub: 'Word, Excel and PowerPoint documents (docx, xlsx, pptx, odt, ods, odp, rtf ...) open in a new window', out: 'Drop inside the box' };
  let zone = null, box = null, title = null, hideTimer = null;
  const styleOf = (el, css) => { el.style.cssText = css; return el; };
  function buildZone() {
    zone = styleOf(document.createElement('div'),
      'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;display:none;background:rgba(10,14,22,.62);' +
      'font:15px/1.5 "Malgun Gothic","Segoe UI",sans-serif;color:#fff;');
    zone.id = 'dl-dropzone';
    box = styleOf(document.createElement('div'),
      'position:absolute;left:7%;top:9%;right:7%;bottom:9%;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;gap:10px;text-align:center;border-radius:20px;border:3px dashed rgba(255,255,255,.8);' +
      'background:rgba(255,255,255,.07);transition:border-color .12s,background .12s,transform .12s;pointer-events:auto;');
    const icon = styleOf(document.createElement('div'), 'font-size:54px;line-height:1;');
    icon.textContent = '⬇'; // down arrow
    title = styleOf(document.createElement('div'), 'font-size:26px;font-weight:700;');
    const sub = styleOf(document.createElement('div'), 'font-size:14px;opacity:.85;max-width:80%;');
    sub.textContent = TXT.sub;
    box.appendChild(icon); box.appendChild(title); box.appendChild(sub);
    zone.appendChild(box);
    (document.body || document.documentElement).appendChild(zone);
  }
  function setHot(on) {
    if (!box) return;
    box.style.borderStyle = on ? 'solid' : 'dashed';
    box.style.borderColor = on ? '#6ea8ff' : 'rgba(255,255,255,.8)';
    box.style.background = on ? 'rgba(80,140,255,.34)' : 'rgba(255,255,255,.07)';
    box.style.transform = on ? 'scale(1.012)' : 'none';
    title.textContent = on ? TXT.hot : TXT.idle;
  }
  function showZone() {
    if (!zone || !zone.isConnected) buildZone();
    zone.style.display = 'block';
    if (title && !title.textContent) setHot(false);
  }
  function hideZone() { if (zone) { zone.style.display = 'none'; setHot(false); } if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; } }
  // dragenter shows the layer; dragover keeps it alive (fires every ~50-350 ms); silence = the drag left the window
  // (the spec lets dragover pause up to ~550 ms while the pointer rests, so wait clearly longer than that)
  const keepAlive = () => { if (hideTimer) clearTimeout(hideTimer); hideTimer = setTimeout(hideZone, 1200); };
  window.addEventListener('dragenter', (e) => { if (dragToHandle(e)) { showZone(); keepAlive(); } }, true);
  window.addEventListener('dragover', (e) => {
    if (!zone || zone.style.display === 'none' || !dragToHandle(e)) return;
    keepAlive();
    const inside = !!(box && box.contains(e.target));
    setHot(inside);
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = inside ? 'copy' : 'none'; // outside the box a drop is refused
  }, true);
  window.addEventListener('drop', () => { hideZone(); }, true);
  window.addEventListener('dragend', hideZone, true);
  window.addEventListener('dragleave', (e) => { if (e.relatedTarget === null && (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight)) hideZone(); }, true);
}
