'use strict';
// Prototype shell: one BrowserWindow per document (session = work dir with Editor.bin + changes/).
// file:// page origin (old upstream install tree), AllFonts.js and font thumbnails served from build/fonts-cache.
// Open: Ctrl+O / File menu (or command-line file args) -> x2t converts to Editor.bin -> new window.
const { app, BrowserWindow, protocol, net, ipcMain, dialog, Menu, shell, nativeTheme, session, screen } = require('electron');
const x2t = require('./x2t.js');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const about = require('./about.js');
const TITLE_SUFFIX = ' - ' + about.brand.product;      // window title: "<document> - Daylight Office"
const APP_ICON = path.join(__dirname, 'assets', 'app.ico');
const startMod = require('./start.js');
const START = process.argv.includes('--start'); // open the start screen instead of a document
// own start page (app/start.html) unless --start-page=tree asks for the one inside the editor tree (the old repo's overlay design)
const START_PAGE = arg('start-page', 'own');
let startSvc = null; // recents / settings / templates (created when the app is ready)
let startWin = null;

const ROOT = path.resolve(__dirname, '..');
function arg(name, dflt) {
  const p = '--' + name + '=';
  const a = process.argv.find((x) => x.startsWith(p));
  return a ? a.slice(p.length) : dflt;
}
const UPSTREAM = path.resolve(arg('upstream',
  path.join(ROOT, '..', 'daylight-office-family', 'external', 'upstream-10.0.0.169')));
const FONTS = path.resolve(arg('fonts', path.join(ROOT, 'build', 'fonts-cache')));
const LOGDIR = path.resolve(arg('logdir', path.join(ROOT, 'build', 'bridge-log')));
// legacy mode (tools\run-proto.ps1): Editor.bin already made by x2t-docx-to-bin.ps1
const LEGACY_BIN = arg('bin', '');
const LEGACY_TITLE = arg('title', 'hello.docx');
const LEGACY_DOCX = path.resolve(arg('docx', path.join(ROOT, '..', 'daylight-office-family', 'tests', 'data', 'hello.docx')));

fs.mkdirSync(LOGDIR, { recursive: true });
const LOGFILE = path.join(LOGDIR, 'bridge-' + new Date().toISOString().replace(/[:.]/g, '-') + '.log');
fs.writeFileSync(LOGFILE, 'main: upstream=' + UPSTREAM + '\nmain: fonts=' + FONTS + '\n');
function mainLog(s) { fs.appendFileSync(LOGFILE, 'main ' + new Date().toISOString().slice(11, 23) + ': ' + s + '\n'); }

// ---- documents ----
// canvas = x2t target format that makes Editor.bin; fmt = default save format (OfficeFileFormats.h).
// canvas 8194 -> XLSY, 8195 -> PPTY (verified headless with x2t). csv/txt need m_nCsvTxtEncoding/Delimiter params (x2t exit 89 without), so not listed yet.
const KINDS = {
  docx: { doctype: 'word', canvas: 8193, fmt: 65 }, doc: { doctype: 'word', canvas: 8193, fmt: 65 },
  odt: { doctype: 'word', canvas: 8193, fmt: 65 }, rtf: { doctype: 'word', canvas: 8193, fmt: 65 },
  xlsx: { doctype: 'cell', canvas: 8194, fmt: 257 }, xls: { doctype: 'cell', canvas: 8194, fmt: 257 },
  ods: { doctype: 'cell', canvas: 8194, fmt: 257 },
  pptx: { doctype: 'slide', canvas: 8195, fmt: 129 }, ppt: { doctype: 'slide', canvas: 8195, fmt: 129 },
  odp: { doctype: 'slide', canvas: 8195, fmt: 129 },
};
const sessions = new Map(); // webContents.id -> session
let docSeq = 0;

// file -> new work dir with Editor.bin; resolves {ok, work, bin, kind, ext, msg}
async function convertToBin(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  const kind = KINDS[ext];
  if (!kind) return { ok: false, msg: 'unsupported extension .' + ext };
  const work = path.join(ROOT, 'build', 'docs', Date.now() + '-' + (++docSeq));
  fs.mkdirSync(work, { recursive: true });
  const bin = path.join(work, 'Editor.bin');
  // x2t of the SAME tree as the editor pages: it applies changes with the sdkjs next to it (DoctRenderer.config), so a
  // patched / rebuilt engine only takes effect in saves and prints when its own x2t is used (frozen panes, see tools\frozen-check.js)
  const r = await x2t.runX2t({ from: file, to: bin, format: kind.canvas, tempDir: path.join(work, 'tmp'), fontsDir: FONTS, upstream: UPSTREAM });
  const ok = r.code === 0 && fs.existsSync(bin);
  mainLog('convert ' + file + ' -> exit=' + r.code + ' bin=' + ok + (ok ? '' : ' ' + (r.stdout + r.stderr).slice(0, 300)));
  return { ok, work, bin, kind, ext, msg: ok ? '' : 'x2t exit ' + r.code };
}

// Pages of this app never open windows, navigate away or download by themselves: documents are opened by the shell.
// A drop or a click that slips through must not produce a stray window or a download dialog (seen: a file dragged onto the
// recent list of the start screen opened a blank window and a "save as" box for the .xlsx).
const DOC_URL = /\.(docx?|xlsx?|xlsm|pptx?|odt|ods|odp|rtf|pdf|csv|txt|png|jpe?g|gif|bmp|webp|svg|zip)$/i;
function lockWindow(wc, label) {
  wc.setWindowOpenHandler((d) => {
    const url = String(d.url || '');
    // a link clicked in a document: web and mail links go to the default programs (like the native app), nothing else opens
    if (/^(https?:|mailto:)/i.test(url)) { mainLog('link from ' + label + ' -> default program: ' + url.slice(0, 90)); shell.openExternal(url); }
    else mainLog('blocked new window from ' + label + ': ' + url.slice(0, 90));
    return { action: 'deny' };
  });
  wc.on('will-frame-navigate', (e) => {
    const url = String((e && (e.url || (e.details && e.details.url))) || '');
    if (/^file:/i.test(url) && DOC_URL.test(url.split('?')[0].split('#')[0])) { e.preventDefault(); mainLog('blocked navigation of a frame of ' + label + ' to ' + url.slice(0, 90)); }
  });
}
// ---- window size and position: remembered per kind of window ('doc', 'start') in userData/window-state.json ----
const WINSTATE_FILE = () => path.join(app.getPath('userData'), 'window-state.json');
function readWinState() { try { return JSON.parse(fs.readFileSync(WINSTATE_FILE(), 'utf8')) || {}; } catch (e) { return {}; } }
// bounds for a new window; dflt = {width, height, minWidth, minHeight}
function boundsFor(kind, dflt) {
  return startMod.fitBounds(readWinState()[kind], screen.getAllDisplays().map((d) => d.workArea), dflt);
}
function trackBounds(win, kind) {
  win.on('close', () => { // the last window to close wins; the normal bounds are kept while it is maximized
    try {
      const b = win.getNormalBounds(), all = readWinState();
      all[kind] = { x: b.x, y: b.y, width: b.width, height: b.height, maximized: win.isMaximized() };
      fs.writeFileSync(WINSTATE_FILE(), JSON.stringify(all));
    } catch (e) { /* not worth an error */ }
  });
}
function createDocWindow(s) {
  const bd = boundsFor('doc', { width: 1280, height: 860, minWidth: 500, minHeight: 360 });
  // a second window must not hide the first one exactly: step down and right while another document window sits at the same place
  if (bd.x !== undefined) {
    const at = () => BrowserWindow.getAllWindows().some((w) => sessions.has(w.webContents.id) && w.getPosition()[0] === bd.x && w.getPosition()[1] === bd.y);
    for (let i = 0; i < 10 && at(); i++) { bd.x += 32; bd.y += 32; }
  }
  const win = new BrowserWindow({
    ...(bd.x !== undefined ? { x: bd.x, y: bd.y } : {}), width: bd.width, height: bd.height, show: true, title: s.title + TITLE_SUFFIX, icon: APP_ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // sdkjs reads window["AscDesktopEditor"] directly and uses return values synchronously,
      // so the bridge must live in the page's main world: contextIsolation off.
      // Acceptable only because the page content is our own local tree.
      contextIsolation: false,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: true, // the editor runs in an iframe created by api.js
      sandbox: false,                   // preload needs fs
      additionalArguments: ['--proto-bin=' + s.bin, '--proto-log=' + LOGFILE, '--proto-title=' + s.title, '--proto-docx=' + s.source, '--proto-theme=' + editorTheme(), '--proto-system=' + systemTheme(), '--proto-font=' + (startSvc ? startSvc.settings.uiFont : ''), '--proto-fontcss=' + namsanCss()],
    },
  });
  if (bd.maximized) win.maximize();
  trackBounds(win, 'doc');
  const id = win.webContents.id;
  lockWindow(win.webContents, 'document window');
  sessions.set(id, s);
  win.on('closed', () => { sessions.delete(id); maybeQuit(); });
  // The editor sets a beforeunload guard while the document is modified. Electron silently cancels
  // the close in that case unless this event is handled -> the window "cannot be closed".
  // Ask the user; preventDefault() here means "ignore the guard and close".
  // A file dropped on the page must never replace the editor (Chromium would navigate the window to it).
  // the editor page's own <title> is "ONLYOFFICE ...": never let it reach the title bar (the shell sets the title itself)
  win.on('page-title-updated', (e) => e.preventDefault());
  // no Electron menu bar in document windows (the shortcuts of the menu - Ctrl+O, Ctrl+R, Ctrl+Shift+I - keep working while it is hidden;
  // About is reached from the start screen)
  win.setMenuBarVisibility(false);
  win.webContents.on('will-navigate', (e, url) => { e.preventDefault(); mainLog('blocked navigation of the document window to ' + String(url).slice(0, 80)); });
  win.webContents.on('will-prevent-unload', (e) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'warning', buttons: ['닫기 (저장 안 함)', '취소'], defaultId: 1, cancelId: 1,
      title: s.title, message: '저장하지 않은 변경 사항이 있습니다.', detail: '저장하지 않고 닫으면 변경 사항이 사라집니다.',
    });
    mainLog('will-prevent-unload: choice=' + choice);
    if (choice === 0) e.preventDefault();
  });
  // Electron >= 35 passes one event object; older versions pass positional args.
  win.webContents.on('console-message', (e, level, message, line, sourceId) => {
    const d = (e && e.message !== undefined) ? e : { level, message, lineNumber: line, sourceId };
    mainLog('console[' + d.level + '] ' + String(d.message).slice(0, 300) + ' @' + (d.sourceId || '') + ':' + (d.lineNumber || ''));
  });
  const q = new URLSearchParams({
    lang: startSvc ? startSvc.editorLang() : 'ko', title: s.title, filetype: s.ext, doctype: s.kind.doctype, mode: 'edit', username: 'proto', userid: 'proto',
  });
  mainLog('timing: window created, loading ' + s.title);
  win.webContents.on('did-finish-load', () => mainLog('timing: did-finish-load (top frame) ' + s.title));
  win.loadURL(pathToFileURL(path.join(UPSTREAM, 'editors', 'web-apps', 'apps', 'api', 'documents', 'index.html')).toString() + '?' + q.toString());
  return win;
}

// helper windows (hidden print window, PDF viewer) also count for 'window-all-closed': once the last document window
// and the start window are gone, close them and quit so no stale process stays behind.
function maybeQuit() {
  const startOpen = startWin && !startWin.isDestroyed();
  if (sessions.size === 0 && !startOpen) {
    for (const w of BrowserWindow.getAllWindows()) { try { w.destroy(); } catch (e) { /* ignore */ } }
    app.quit();
  }
}

async function openFile(file, opts) {
  const c = await convertToBin(file);
  if (!c.ok) {
    dialog.showErrorBox('Open failed', file + '\n' + c.msg);
    return null;
  }
  // stale changes must never be applied to a new Editor.bin (fresh work dir, so normally none)
  try { fs.rmSync(path.join(c.work, 'changes'), { recursive: true, force: true }); } catch (e) { /* ignore */ }
  const isNew = !!(opts && opts.isNew);
  const w = createDocWindow({
    work: c.work, bin: c.bin, kind: c.kind, ext: c.ext, source: file, title: path.basename(file), saving: false, isNew,
  });
  if (!isNew) recentAdd(file); // a new document joins the list when it is saved for the first time
  return w;
}

// ---- save: Editor.bin (+ changes/changes0.json written by the preload) -> x2t ----
// Safe target for now: <work>/saved.<ext> (the user's original file is never overwritten).
// Save formats offered per editor type (codes: sdkjs common/commonDefines.js c_oAscFileType).
// txt/csv are left out: x2t needs extra encoding/delimiter params for them.
const SAVE_FORMATS = {
  word: [{ ext: 'docx', code: 65, name: 'Word (*.docx)' }, { ext: 'odt', code: 67, name: 'OpenDocument Text (*.odt)' },
    { ext: 'rtf', code: 68, name: 'Rich Text (*.rtf)' }, { ext: 'pdf', code: 513, name: 'PDF (*.pdf)' }],
  cell: [{ ext: 'xlsx', code: 257, name: 'Excel (*.xlsx)' }, { ext: 'ods', code: 259, name: 'OpenDocument Spreadsheet (*.ods)' },
    { ext: 'pdf', code: 513, name: 'PDF (*.pdf)' }],
  slide: [{ ext: 'pptx', code: 129, name: 'PowerPoint (*.pptx)' }, { ext: 'odp', code: 131, name: 'OpenDocument Presentation (*.odp)' },
    { ext: 'pdf', code: 513, name: 'PDF (*.pdf)' }],
};
const CANCEL_SAVE = 0x5678; // ASC_CONSTANT_CANCEL_SAVE: sdkjs just resets its saved index, no error shown
const SAVE_IN_PLACE = process.argv.includes('--save-in-place');

// Save / Save As. Native logic (cefview.cpp onlocaldocument_onsavestart): show the dialog when Save As was asked
// (param "saveas=true;"), when a format is forced (fileType != 0) or when the opened format cannot be saved.
// Plain Save writes to the source path ONLY after Save As (or with --save-in-place); until then it writes the
// safe copy <work>/saved.<ext>, so the user's original file is never touched by a test run.
ipcMain.handle('proto:save', async (e, o) => {
  const s = sessions.get(e.sender.id);
  if (!s) return { error: 2, msg: 'no session' };
  if (s.saving) return { error: 1, msg: 'save already running' };
  s.saving = true;
  try {
    const list = SAVE_FORMATS[s.kind.doctype] || [];
    const forced = (o && o.fileType) ? o.fileType : 0;
    const isSaveAs = /saveas=true/.test(String((o && o.param) || ''));
    const canSaveCurrent = list.some((f) => f.ext === s.ext && f.ext !== 'pdf');
    let fmt = forced || s.saveFmt || s.kind.fmt;
    let target;
    if (isSaveAs || forced || !canSaveCurrent || s.isNew) {
      const offered = forced ? list.filter((f) => f.code === forced) : list;
      const base = path.basename(s.source, path.extname(s.source));
      const startExt = (offered.find((f) => f.ext === s.ext) || offered[0] || { ext: s.ext }).ext;
      const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), {
        defaultPath: path.join(s.isNew ? app.getPath('documents') : path.dirname(s.source), base + '.' + startExt),
        filters: (offered.length ? offered : list).map((f) => ({ name: f.name, extensions: [f.ext] })),
      });
      mainLog('save-dialog -> ' + (r.canceled ? 'canceled' : r.filePath));
      if (r.canceled || !r.filePath) return { error: CANCEL_SAVE, canceled: true };
      target = r.filePath;
      const ext = path.extname(target).slice(1).toLowerCase();
      const pick = list.find((f) => f.ext === ext) || offered[0] || list[0];
      if (!pick) return { error: 2, msg: 'no save format' };
      if (pick.ext !== ext) target += '.' + pick.ext;
      fmt = pick.code;
    } else if (s.inPlace || SAVE_IN_PLACE) {
      target = s.source;
    } else {
      target = path.join(s.work, 'saved.' + s.ext);
    }
    const chFile = path.join(s.work, 'changes', 'changes0.json');
    const fromChanges = fs.existsSync(chFile);
    const tmp = path.join(s.work, 'tmp-save-' + Date.now());
    // write next to the target under a temp name, then rename: a failed run never damages an existing file
    const part = target + '.part-' + process.pid;
    mainLog('save: x2t start format=' + fmt + ' -> ' + target + ' fromChanges=' + fromChanges + ' json=' + String((o && o.jsonOptions) || '').slice(0, 120));
    const r = await x2t.runX2t({
      from: s.bin, to: part, format: fmt, tempDir: tmp, fromChanges, upstream: UPSTREAM,
      jsonParams: (o && o.jsonOptions) || '{}', savePassword: (o && o.password) || '', fontsDir: FONTS,
    });
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e2) { /* ignore */ }
    let ok = r.code === 0 && fs.existsSync(part);
    if (ok) {
      try { fs.renameSync(part, target); } catch (e3) {
        try { fs.copyFileSync(part, target); fs.unlinkSync(part); } catch (e4) { ok = false; mainLog('save: cannot write target: ' + e4.message); }
      }
    }
    if (!ok) { try { fs.unlinkSync(part); } catch (e5) { /* ignore */ } }
    mainLog('save: x2t exit=' + r.code + ' ok=' + ok + ' ' + (ok ? '' : (r.stdout + r.stderr).slice(0, 300)));
    let setSource = null;
    if (ok && (isSaveAs || forced || !canSaveCurrent || s.isNew)) {
      // the saved file becomes the document (a PDF is only an export: the editable document stays as it was)
      if (fmt !== 513) {
        s.isNew = false;
        recentAdd(target);
        s.source = target; s.ext = path.extname(target).slice(1).toLowerCase(); s.saveFmt = fmt; s.inPlace = true;
        s.title = path.basename(target);
        const w = BrowserWindow.fromWebContents(e.sender);
        if (w) w.setTitle(s.title + TITLE_SUFFIX);
        setSource = target;
      }
    }
    return { error: ok ? 0 : 2, target, code: r.code, setSource };
  } finally { s.saving = false; }
});

// Print: Editor.bin (+ flushed changes) -> PDF via x2t (format 513, jsonParams from sdkjs incl. isPrint) -> viewer window.
ipcMain.handle('proto:print', async (e, o) => {
  const s = sessions.get(e.sender.id);
  if (!s) return { error: 2, msg: 'no session' };
  const dir = path.join(s.work, 'print');
  fs.mkdirSync(dir, { recursive: true });
  const pdf = path.join(dir, 'print-' + Date.now() + '.pdf');
  const tmp = path.join(s.work, 'tmp-print-' + Date.now());
  const fromChanges = fs.existsSync(path.join(s.work, 'changes', 'changes0.json'));
  mainLog('print: x2t start fromChanges=' + fromChanges + ' json=' + String(o.params).slice(0, 200));
  const r = await x2t.runX2t({ from: s.bin, to: pdf, format: 513, tempDir: tmp, fromChanges, jsonParams: o.params, fontsDir: FONTS, upstream: UPSTREAM });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e2) { /* ignore */ }
  const ok = r.code === 0 && fs.existsSync(pdf);
  mainLog('print: x2t exit=' + r.code + ' ok=' + ok + (ok ? ' size=' + fs.statSync(pdf).size : ' ' + (r.stdout + r.stderr).slice(0, 300)));
  if (!ok) { dialog.showErrorBox('Print failed', 'PDF conversion failed (x2t exit ' + r.code + ')'); return { error: 2, code: r.code }; }
  // The editor's print panel already shows the page preview, so Print goes straight to the printer chosen there
  // (native app does the same); "use system dialog" shows the OS dialog instead. The PDF is loaded in a hidden
  // window with the Chromium PDF viewer and printed with webContents.print(). If that fails, show the viewer.
  let nopt = {};
  try { nopt = JSON.parse(o.params).nativeOptions || {}; } catch (e2) { /* none */ }
  const useDialog = !!nopt.usesystemdialog;
  const printOpts = { silent: !useDialog, printBackground: true, copies: Math.max(1, nopt.copies | 0 || 1), color: nopt.colorMode !== false };
  if (!useDialog && nopt.printer) printOpts.deviceName = nopt.printer;
  if (nopt.sides === 'both-long') printOpts.duplexMode = 'longEdge';
  else if (nopt.sides === 'both-short') printOpts.duplexMode = 'shortEdge';
  const showViewer = (why) => {
    mainLog('print: showing PDF viewer instead (' + why + ')');
    const pv = new BrowserWindow({ width: 1000, height: 900, title: s.title + ' - print preview', webPreferences: { plugins: true } });
    pv.setMenuBarVisibility(false);
    pv.webContents.on('did-fail-load', () => { shell.openPath(pdf); pv.close(); });
    pv.loadURL(pathToFileURL(pdf).toString());
  };
  const pw = new BrowserWindow({ show: false, width: 900, height: 1100, webPreferences: { plugins: true } });
  setTimeout(() => { if (!pw.isDestroyed()) { mainLog('print: hidden window still alive after 5 min, destroying'); pw.destroy(); } }, 5 * 60 * 1000);
  pw.webContents.on('did-fail-load', (ev, code, desc) => { mainLog('print: PDF load failed ' + code + ' ' + desc); pw.destroy(); showViewer('load failed'); });
  pw.webContents.once('did-finish-load', () => {
    // the PDF viewer plugin fills the page a moment after the load event
    setTimeout(() => {
      mainLog('print: webContents.print ' + JSON.stringify(printOpts));
      pw.webContents.print(printOpts, (success, reason) => {
        mainLog('print: result success=' + success + (success ? '' : ' reason=' + reason));
        pw.destroy();
        if (!success && reason !== 'cancelled' && reason !== 'Print job canceled') showViewer(reason);
      });
    }, 2000);
  });
  pw.loadURL(pathToFileURL(pdf).toString());
  return { error: 0, pdf, printer: useDialog ? '(system dialog)' : nopt.printer };
});

ipcMain.handle('proto:printers', async (e) => {
  try {
    const l = await e.sender.getPrintersAsync();
    mainLog('printers: ' + l.map((p) => p.name + (p.isDefault ? '*' : '')).join(' | '));
    return l.map((p) => ({ name: p.name, isDefault: !!p.isDefault }));
  } catch (err) { mainLog('printers failed: ' + err.message); return []; }
});

// Office documents dropped on a window (DropOfficeFiles): open each as a new document window
ipcMain.on('proto:open-files', async (e, files) => {
  for (const f of (Array.isArray(files) ? files : [])) {
    if (typeof f === 'string' && fs.existsSync(f)) { mainLog('drop: open ' + path.basename(f)); await openFile(f); }
  }
});

// ---- Start screen: the page is index.html of the editor tree (the old repo's overlay tree has its own design) ----
// Page <-> shell contract: see app/start.js. Messages to the page go through the preload ('start:*' events).
function editorTheme() {
  // order: the theme the user chose in the settings > the --theme given at start (a default) > follow the system
  const t = startSvc ? startSvc.settings.theme : '';
  if (t && t !== 'theme-system') return t;
  if (!t) { const forced = arg('theme', ''); if (forced) return forced; }
  // "follow the system": the overlay tree overwrites theme-night / theme-white, the stock tree has theme-dark / classic light
  const overlay = fs.existsSync(path.join(UPSTREAM, 'BUILD-INFO.txt'));
  const dark = nativeTheme.shouldUseDarkColors;
  return overlay ? (dark ? 'theme-night' : 'theme-white') : (dark ? 'theme-dark' : 'theme-classic-light');
}
const systemTheme = () => (nativeTheme.shouldUseDarkColors ? 'dark' : 'light');
// Tell every page that the theme changed (native behaviour): the start screen listens to 'uitheme:changed' (it applies
// the theme to its DOM only when told, the Apply button of its settings just sends settings:apply), the editors to
// 'theme:changed' (web-apps Desktop.js -> Themes.setTheme). Frames of editor windows are reached with frame.send.
function toEditors(cmd, param, exceptWebContentsId) {
  for (const w of BrowserWindow.getAllWindows()) {
    if (w.isDestroyed() || !sessions.has(w.webContents.id) || w.webContents.id === exceptWebContentsId) continue;
    for (const fr of w.webContents.mainFrame.framesInSubtree) { try { fr.send('native:message', cmd, param); } catch (e) { /* frame gone */ } }
  }
}
function broadcastTheme(id, exceptWebContentsId) {
  toStart('start:message', 'uitheme:changed', id);
  toEditors('theme:changed', id, exceptWebContentsId);
  mainLog('theme -> ' + id);
}
function toStart(channel, ...args) { if (startWin && !startWin.isDestroyed()) startWin.webContents.send(channel, ...args); }
function toEditorFrames(channel, ...args) {
  for (const w of BrowserWindow.getAllWindows()) {
    if (w.isDestroyed() || !sessions.has(w.webContents.id)) continue;
    for (const fr of w.webContents.mainFrame.framesInSubtree) { try { fr.send(channel, ...args); } catch (e) { /* frame gone */ } }
  }
}
function pushRecents() {
  if (!startSvc) return;
  const list = startSvc.list();
  toStart('start:recents', list);
  toEditorFrames('native:recents', list); // the editors' File menu shows the same recent list
}
function showStartWindow() {
  if (startWin && !startWin.isDestroyed()) { if (startWin.isMinimized()) startWin.restore(); startWin.show(); startWin.focus(); return; }
  createStartWindow();
}
// open dialog (File > Open of an editor, the start screen's Open button, Ctrl+O): every chosen file opens in a new window
async function openFilesDialog(parent, defaultPath) {
  const r = await dialog.showOpenDialog(parent || undefined, {
    properties: ['openFile', 'multiSelections'], defaultPath: defaultPath || undefined,
    filters: [{ name: 'Office files', extensions: Object.keys(KINDS) }],
  });
  if (!r.canceled) for (const f of r.filePaths) await openFile(f);
}
async function openRecentParam(p, parent) {
  const file = p && typeof p === 'object' ? (p.path || (startSvc.getPath(p.id) || '')) : '';
  if (file && fs.existsSync(file)) { await openFile(file); return; }
  // the file was moved or deleted: say so (silently doing nothing looks like a broken list) and offer to drop the entry
  mainLog('recent file is gone: ' + path.basename(String(file)));
  const r = await dialog.showMessageBox(parent || BrowserWindow.getFocusedWindow() || undefined, {
    type: 'warning', message: '파일을 찾을 수 없습니다.', detail: String(file) + '\n\n파일이 이동했거나 삭제되었을 수 있습니다.',
    buttons: ['목록에서 제거', '닫기'], defaultId: 1, cancelId: 1,
  });
  if (r.response === 0) startSvc.removeByPath(file);
  pushRecents();
}
function recentAdd(file) { if (startSvc) { startSvc.addRecent(file); pushRecents(); } }

async function openNew(kind) {
  const f = startSvc.createNew(kind, path.join(app.getPath('temp'), 'daylight-new'));
  if (!f) {
    const pdf = kind === 'form';
    dialog.showMessageBox(startWin || undefined, { type: 'info', message: pdf ? '새 PDF 만들기는 아직 지원하지 않습니다.' : '이 종류의 새 문서는 아직 지원하지 않습니다.', detail: pdf ? 'PDF 편집기 연결은 준비 중입니다. 문서·스프레드시트·프레젠테이션은 지금 만들 수 있습니다.' : String(kind) });
    return;
  }
  mainLog('start: new ' + kind + ' -> ' + path.basename(f));
  await openFile(f, { isNew: true });
}

function createStartWindow() {
  const theme = editorTheme();
  const own = START_PAGE !== 'tree';
  const sb = boundsFor('start', { width: 1100, height: 760, minWidth: 550, minHeight: 420 });
  startWin = new BrowserWindow({
    ...(sb.x !== undefined ? { x: sb.x, y: sb.y } : {}), width: sb.width, height: sb.height, minWidth: 550, minHeight: 420, show: true, title: about.brand.product, icon: APP_ICON, autoHideMenuBar: true,
    backgroundColor: own ? '#0b0f17' : undefined,
    webPreferences: own ? {
      // our own page: isolated, sandboxed, a handful of functions (start-preload.js)
      preload: path.join(__dirname, 'start-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true,
    } : {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false, nodeIntegration: false, nodeIntegrationInSubFrames: true, sandbox: false, // same bridge as the editors
      additionalArguments: ['--proto-bin=' + path.join(app.getPath('temp'), 'daylight-start', 'Editor.bin'), '--proto-log=' + LOGFILE,
        '--proto-title=start', '--proto-docx=', '--proto-theme=' + theme, '--proto-start=1', '--proto-system=' + systemTheme()],
    },
  });
  startWin.setMenuBarVisibility(false);
  if (sb.maximized) startWin.maximize();
  trackBounds(startWin, 'start');
  lockWindow(startWin.webContents, 'start window');
  startWin.on('closed', () => { startWin = null; maybeQuit(); });
  startWin.on('page-title-updated', (e) => e.preventDefault());
  startWin.webContents.on('will-navigate', (e, url) => { e.preventDefault(); mainLog('blocked navigation of the start window to ' + String(url).slice(0, 80)); });
  startWin.webContents.on('console-message', (e, level, message, line, sourceId) => {
    const d = (e && e.message !== undefined) ? e : { level, message, lineNumber: line, sourceId };
    mainLog('start console[' + d.level + '] ' + String(d.message).slice(0, 300));
  });
  if (own) startWin.loadFile(path.join(__dirname, 'start.html'));
  else {
    const q = new URLSearchParams({ lang: startSvc.editorLang(), uitheme: theme });
    startWin.loadURL(pathToFileURL(path.join(UPSTREAM, 'index.html')).toString() + '?' + q.toString());
  }
  mainLog('timing: start window created');
  return startWin;
}

// Font box of the settings: the families the system really has (Windows: PowerShell + PresentationCore, with the Korean names),
// cached in the user data folder and refreshed in the background; plus Seoul Namsan from the font files of the tree.
const SYSFONT_FILE = () => path.join(app.getPath('userData'), 'system-fonts.json');
const SYSFONT_PS = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName PresentationCore; $r=@(); "
  + "foreach($f in [Windows.Media.Fonts]::SystemFontFamilies){ $h=@{}; foreach($k in $f.FamilyNames.Keys){ $h[$k.IetfLanguageTag.ToLower()]=$f.FamilyNames[$k] }; "
  + "$en=$h['en-us']; if(-not $en){$en=$f.Source}; $r+=[pscustomobject]@{en=$en;ko=$h['ko-kr']} }; ConvertTo-Json -InputObject $r -Compress";
let sysFonts = null, sysFontsJob = null, sysFontsAt = 0; // sysFontsAt: when the last dump finished (fonts installed later show up in the next one)
function refreshSystemFonts() {
  if (sysFontsJob) return sysFontsJob;
  if (process.platform !== 'win32') return Promise.resolve([]);
  if (!sysFonts) { try { sysFonts = startMod.parseSystemFonts(fs.readFileSync(SYSFONT_FILE(), 'utf8')); } catch (e) { /* no cache yet */ } }
  const t0 = Date.now();
  sysFontsJob = new Promise((resolve) => {
    require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SYSFONT_PS],
      { encoding: 'utf8', timeout: 30000, windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, out) => {
        const list = err ? [] : startMod.parseSystemFonts(out);
        if (list.length) { sysFonts = list; try { fs.writeFileSync(SYSFONT_FILE(), out.replace(/^﻿/, '')); } catch (e) { /* cache is optional */ } }
        mainLog('system fonts: ' + (list.length || 'dump failed (' + (err ? err.message : 'empty') + ')') + ' in ' + (Date.now() - t0) + ' ms');
        sysFontsAt = Date.now(); sysFontsJob = null;
        resolve(sysFonts || []);
      });
  });
  return sysFontsJob;
}
// folders that may hold the Seoul Namsan files: the editor tree (overlay tree ships them), then the old repo's assets (read only)
const NAMSAN_DIRS = [path.join(UPSTREAM, 'fonts'), path.join(ROOT, '..', 'daylight-office-family', 'assets', 'fonts', 'seoul-namsan')];
const namsanCss = () => startMod.namsanCss(NAMSAN_DIRS);
let editorFontNames = null;
const fontList = () => startMod.buildFontList(sysFonts, editorFontNames = editorFontNames || startMod.listFonts(path.join(FONTS, 'AllFonts.js')), !!namsanCss());
function broadcastFont(name) {
  toStart('start:message', 'font:changed', name);
  toEditors('font:changed', name);
  mainLog('interface font -> ' + (name || '(default)'));
}
const seenStartCmds = new Set();
ipcMain.on('start:cmd', async (e, cmd, param) => {
  if (!startSvc) return;
  let p = param;
  try { if (typeof p === 'string' && /^[{[]/.test(p)) p = JSON.parse(p); } catch (err) { /* keep the string */ }
  switch (cmd) {
    case 'app:onready':
      toStart('start:message', 'app:ready', '');
      toStart('start:message', 'addon:status', startSvc.addonMessage());
      toStart('start:message', 'settings:init', startSvc.settingsInitMessage({ theme: editorTheme() }));
      toStart('start:message', 'app:version', startSvc.versionMessage({ version: app.getVersion(), edition: about.brand.product, arch: process.arch }));
      break;
    case 'create:new': await openNew(String(p)); break;
    case 'open:folder': {
      const r = await dialog.showOpenDialog(startWin || undefined, {
        properties: ['openFile', 'multiSelections'], defaultPath: (typeof p === 'string' && p) ? p : undefined,
        filters: [{ name: 'Office files', extensions: Object.keys(KINDS) }],
      });
      if (!r.canceled) for (const f of r.filePaths) await openFile(f);
      break;
    }
    case 'open:recent': await openRecentParam(p, startWin); break;
    case 'files:explore':
      if (p && typeof p === 'object' && typeof p.path === 'string' && fs.existsSync(p.path)) shell.showItemInFolder(p.path);
      break;
    case 'recent:pinned':
      if (p && typeof p === 'object') { startSvc.pin(p.id, p.pinned); pushRecents(); }
      break;
    case 'settings:get': // the page asks for the user name at start and refuses to apply settings while it is empty
      if (p === 'username') toStart('start:message', 'settings:username', startSvc.username());
      break;
    case 'settings:apply': {
      const before = startSvc.settings.theme;
      const fontBefore = startSvc.settings.uiFont;
      startSvc.applySettings(p);
      mainLog('start: settings applied');
      if (startSvc.settings.theme && startSvc.settings.theme !== before) broadcastTheme(startSvc.settings.theme);
      if (startSvc.settings.uiFont !== fontBefore) broadcastFont(startSvc.settings.uiFont);
      break;
    }
    default:
      if (!seenStartCmds.has(cmd)) { seenStartCmds.add(cmd); mainLog('start: ignored command ' + cmd); }
  }
});
// the user switched the theme in an editor (View > Interface theme): keep it as the setting and tell the others
ipcMain.on('editor:uitheme', (e, param) => {
  if (!startSvc) return;
  let name = '';
  try { const o = JSON.parse(param); name = typeof o === 'string' ? o : (o && o.name) || ''; } catch (err) { name = String(param || ''); }
  if (!/^theme-[a-z0-9-]+$/i.test(name) || name === startSvc.settings.theme) return;
  startSvc.applySettings({ uitheme: name });
  broadcastTheme(name, e.sender.id);
});
// Commands of the editors' own UI (web-apps Desktop.js -> native.execCommand): File > Open / Close / New / Recent,
// the home button of the title bar. Before this they were ignored (File > Open did nothing).
ipcMain.on('editor:cmd', async (e, cmd, param) => {
  if (!startSvc) return;
  const win = BrowserWindow.fromWebContents(e.sender);
  let p = param;
  try { if (typeof p === 'string' && /^[{[]/.test(p)) p = JSON.parse(p); } catch (err) { /* keep the string */ }
  mainLog('editor command ' + cmd + ' ' + (typeof p === 'string' ? p : JSON.stringify(p)).slice(0, 80));
  switch (cmd) {
    case 'editor:event':
      if (p && p.action === 'file:open') await openFilesDialog(win);
      else if (p && p.action === 'file:close') { if (win && !win.isDestroyed()) win.close(); } // the unload guard asks about unsaved changes
      break;
    case 'create:new': {
      const kind = String(p || '');
      if (kind === 'word' || kind === 'cell' || kind === 'slide') await openNew(kind);
      else dialog.showMessageBox(win || undefined, { type: 'info', message: '이 기능은 아직 지원하지 않습니다.', detail: '새로 만들기: ' + kind });
      break;
    }
    case 'open:recent': await openRecentParam(p, win); break;
    case 'recent:forget': startSvc.removeAll(); pushRecents(); break;
    case 'title:button': if (p && p.click === 'home') showStartWindow(); break;
    default: break; // go:folder and friends: nothing to do yet
  }
});
ipcMain.handle('start:init', async () => {
  if (!sysFonts) await Promise.race([refreshSystemFonts(), new Promise((r) => setTimeout(r, 6000))]); // first start: no cache yet
  return Object.assign(startSvc.initData({
    product: about.brand.product, version: app.getVersion(), effectiveTheme: editorTheme(), fonts: fontList(),
  }), { fontCss: namsanCss() });
});
// the settings dialog asks again when it opens: a dump older than 30 s is repeated first (about 1 s), so a font installed while the
// app runs shows up without a restart
ipcMain.handle('start:fonts', async () => {
  if (Date.now() - sysFontsAt > 30000) await Promise.race([refreshSystemFonts(), new Promise((r) => setTimeout(r, 6000))]);
  return fontList();
});
// what the start page does and sees (its own preload has no log file): written to the bridge log
ipcMain.on('start:log', (e, msg) => mainLog('start page: ' + String(msg).slice(0, 200)));
// documents dropped on the start page (paths of files, or file: addresses): open the ones the shell can open
ipcMain.handle('start:open-paths', async (e, files) => {
  const list = (Array.isArray(files) ? files : []).filter((f) => typeof f === 'string' && f);
  const ok = list.filter((f) => KINDS[path.extname(f).slice(1).toLowerCase()] && fs.existsSync(f));
  mainLog('start: dropped ' + list.length + ' path(s), ' + ok.length + ' can be opened');
  for (const f of ok) await openFile(path.resolve(f));
  return ok.length;
});
ipcMain.handle('start:recents', () => (startSvc ? startSvc.list() : []));
ipcMain.on('start:remove', (e, id) => { if (startSvc) { startSvc.remove(id); pushRecents(); } });
ipcMain.on('start:removeAll', () => { if (startSvc) { startSvc.removeAll(); pushRecents(); } });
ipcMain.on('about:show', () => showAbout());

// ---- About screen (licence: original developer, modified version + date, licence access) ----
let aboutWin = null;
function aboutCtx() {
  return {
    upstream: UPSTREAM, appVersion: app.getVersion(),
    versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
    logDir: LOGDIR, electronDir: path.dirname(process.execPath), // LICENSE and LICENSES.chromium.html sit next to electron.exe
    uiFont: startSvc ? startSvc.settings.uiFont : '', fontCss: namsanCss(),
    lang: startSvc ? startSvc.settings.lang : 'ko-KR',   // the UI language of the settings: the About texts follow it
    themeType: startMod.themeType(editorTheme()),         // dark / light like the rest of the application
  };
}
function showAbout() {
  if (aboutWin && !aboutWin.isDestroyed()) { aboutWin.show(); aboutWin.focus(); return; }
  const parent = BrowserWindow.getFocusedWindow() || undefined;
  aboutWin = new BrowserWindow({
    width: 660, height: 780, minWidth: 520, minHeight: 480, parent, modal: !!parent, show: false, icon: APP_ICON,
    title: '정보 / About - ' + about.brand.product, autoHideMenuBar: true, minimizable: false,
    webPreferences: { preload: path.join(__dirname, 'about-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  aboutWin.setMenuBarVisibility(false);
  aboutWin.once('ready-to-show', () => aboutWin.show());
  aboutWin.webContents.on('will-navigate', (e) => e.preventDefault());
  aboutWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  aboutWin.loadFile(path.join(__dirname, 'about.html'));
  mainLog('about: opened');
}
ipcMain.handle('about:info', () => about.getInfo(aboutCtx()));
ipcMain.handle('about:open', async (e, kind) => {
  const t = about.resolveTarget(kind, aboutCtx());
  mainLog('about: open ' + kind + ' -> ' + (t ? t.type : 'refused'));
  if (!t) return false;
  if (t.type === 'url') { await shell.openExternal(t.url); return true; }
  const err = await shell.openPath(t.path);
  return err === '';
});
ipcMain.on('about:close', () => { if (aboutWin && !aboutWin.isDestroyed()) aboutWin.close(); });

// ---- clipboard / pictures ----
// Ribbon Copy / Cut / Paste: run the editing command on the focused frame (fires the clipboard events sdkjs listens to)
ipcMain.on('proto:edit', (e, cmd) => {
  const wc = e.sender;
  if (cmd === 'copy') wc.copy(); else if (cmd === 'cut') wc.cut(); else if (cmd === 'paste') wc.paste();
});

// Picture from a web page (http/https) for LocalFileGetImageUrl. The renderer waits (sendSync), so keep it short and
// bounded: 15 s, 50 MB, no cookies, http(s) only.
ipcMain.on('proto:img-download', async (e, url) => {
  let result = null;
  try {
    if (!/^https?:\/\//i.test(String(url))) throw new Error('scheme');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const r = await net.fetch(String(url), { signal: ctrl.signal, credentials: 'omit' });
    const ab = r.ok ? await r.arrayBuffer() : null;
    clearTimeout(timer);
    if (ab && ab.byteLength <= 50 * 1024 * 1024) result = Buffer.from(ab);
    mainLog('img-download ' + String(url).slice(0, 60) + ' -> ' + (result ? result.length + ' bytes' : 'failed ' + r.status));
  } catch (err) { mainLog('img-download failed: ' + err.message); }
  e.returnValue = result;
});

// Picture formats that sdkjs/x2t do not take as they are (bmp, webp, ico, avif...) -> png. Chromium decodes them in a
// hidden window (createImageBitmap + OffscreenCanvas); tiff / emf / wmf are not decodable that way (returns null).
let decoderWin = null;
async function decodeToPng(buf) {
  if (!decoderWin || decoderWin.isDestroyed()) {
    decoderWin = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, sandbox: true } });
    await decoderWin.loadURL('about:blank');
  }
  const b64 = Buffer.from(buf).toString('base64');
  const js = '(async () => {' +
    'const blob = await (await fetch("data:application/octet-stream;base64," + ' + JSON.stringify(b64) + ')).blob();' +
    'const bmp = await createImageBitmap(blob);' +
    'const c = new OffscreenCanvas(bmp.width, bmp.height); c.getContext("2d").drawImage(bmp, 0, 0);' +
    'const out = new Uint8Array(await (await c.convertToBlob({ type: "image/png" })).arrayBuffer());' +
    'let s = ""; for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode.apply(null, out.subarray(i, i + 0x8000));' +
    'return btoa(s); })()';
  const r = await decoderWin.webContents.executeJavaScript(js);
  return Buffer.from(r, 'base64');
}
ipcMain.on('proto:img-to-png', async (e, bytes) => {
  let result = null;
  const t0 = Date.now();
  try {
    result = await Promise.race([decodeToPng(bytes), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
    mainLog('img-to-png ' + bytes.length + ' -> ' + result.length + ' bytes in ' + (Date.now() - t0) + ' ms');
  } catch (err) { mainLog('img-to-png failed: ' + err.message); }
  e.returnValue = result;
});

ipcMain.on('proto:title', (e, name) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && name) w.setTitle(name + TITLE_SUFFIX); });

// OpenFilenameDialog(filter, multi, cb): filter keys used by web-apps/sdkjs ('images','word','cell','csv/txt',...)
const FILTERS = {
  images: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tif', 'tiff', 'svg', 'emf', 'wmf', 'webp'] }],
  word: [{ name: 'Documents', extensions: ['docx', 'doc', 'odt', 'rtf', 'txt'] }],
  cell: [{ name: 'Spreadsheets', extensions: ['xlsx', 'xls', 'ods', 'csv'] }],
  slide: [{ name: 'Presentations', extensions: ['pptx', 'ppt', 'odp'] }],
  'csv/txt': [{ name: 'Text', extensions: ['csv', 'txt'] }],
  '(*.xml)': [{ name: 'XML', extensions: ['xml'] }],
};
ipcMain.handle('proto:open-dialog', async (e, o) => {
  const filter = String((o && o.filter) || '');
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, {
    properties: (o && o.multi) ? ['openFile', 'multiSelections'] : ['openFile'],
    filters: (FILTERS[filter] || []).concat([{ name: 'All files', extensions: ['*'] }]),
  });
  mainLog('open-dialog filter=' + filter + ' -> ' + (r.canceled ? 'canceled' : r.filePaths.join(';')));
  return r.canceled ? [] : r.filePaths;
});

async function openViaDialog() { await openFilesDialog(BrowserWindow.getFocusedWindow()); }

protocol.registerSchemesAsPrivileged([{
  scheme: 'ascdesktop', // same scheme name the native app uses for fonts / wasm / plugin content
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
}]);

const norm = (p) => p.split('\\').join('/').toLowerCase();
let FONT_ALLOW = new Set();
function loadFontAllowList() {
  try {
    const t = fs.readFileSync(path.join(FONTS, 'AllFonts.js'), 'utf8');
    for (const m of t.matchAll(/"([A-Za-z]:[^"]+)"/g)) FONT_ALLOW.add(norm(m[1]));
    mainLog('font allow-list entries: ' + FONT_ALLOW.size);
  } catch (e) { mainLog('no AllFonts.js allow-list: ' + e.message); }
}
function fontPathAllowed(p) {
  const n = norm(p);
  return FONT_ALLOW.has(n) || n.startsWith(norm(UPSTREAM) + '/') || n.startsWith(norm(FONTS) + '/');
}

let spellSvc = null;
ipcMain.handle('proto:spell', (e, req) => (spellSvc ? spellSvc.handle(req) : null));

app.whenReady().then(async () => {
  mainLog('timing: app ready');
  nativeTheme.on('updated', () => {
    const msg = JSON.stringify({ theme: { system: systemTheme() } });
    toStart('start:message', 'renderervars:changed', msg);
    toEditors('renderervars:changed', msg);
  });
  // nothing in this app downloads: a download that starts anyway (a document address opened by mistake) is cancelled
  session.defaultSession.on('will-download', (e, item) => { mainLog('cancelled a download: ' + String(item.getURL()).slice(0, 90)); item.cancel(); });
  refreshSystemFonts();
  startSvc = startMod.create({ dir: app.getPath('userData'), upstream: UPSTREAM, log: mainLog });
  // spell check: hunspell wasm engine + dictionaries of the install, user words in the app's user-data folder
  spellSvc = require('./spell.js').create({ upstream: UPSTREAM, userDictFile: path.join(app.getPath('userData'), 'user-dictionary.txt'), log: mainLog });
  mainLog('spell: ' + Object.keys(spellSvc.languages).length + ' dictionaries, user words ' + spellSvc.userWords.size);
  loadFontAllowList();
  // ascdesktop://fonts/<absolute path>  (font files and wasm modules requested by sdkjs)
  protocol.handle('ascdesktop', (req) => {
    const prefix = 'ascdesktop://fonts/';
    if (!req.url.startsWith(prefix)) { mainLog('ascdesktop 404 ' + req.url); return new Response('no', { status: 404 }); }
    let p = decodeURIComponent(req.url.slice(prefix.length).split('?')[0]);
    // font-list sprites: ascdesktop://fonts/fonts_thumbnail[_ea][@2x].png(.bin) -> file in the fonts cache folder
    // (the native app keeps them next to AllFonts.js; they are generated together with it)
    if (/^fonts_thumbnail[A-Za-z0-9_@.]*\.png(\.bin)?$/.test(p)) p = path.join(FONTS, p);
    if (!fontPathAllowed(p) || !fs.existsSync(p)) {
      mainLog('ascdesktop font refused/missing ' + p);
      return new Response('not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(p).toString(), { bypassCustomProtocolHandlers: true });
  });
  // file:// stays the page origin (as in the native app: wasm path and media URLs depend on it);
  // only the generated font files are redirected to the user-data cache.
  protocol.handle('file', (req) => {
    let f;
    try { f = require('url').fileURLToPath(req.url); } catch (e) { f = ''; }
    if (/[\\/]sdkjs[\\/]common[\\/]AllFonts\.js$/i.test(f)) f = path.join(FONTS, 'AllFonts.js');
    else if (/^fonts_thumbnail.*\.png$/i.test(path.basename(f)) && fs.existsSync(path.join(FONTS, path.basename(f)))) {
      f = path.join(FONTS, path.basename(f));
    }
    if (f && !fs.existsSync(f)) mainLog('404 ' + req.url);
    return net.fetch(pathToFileURL(f || req.url).toString(), { bypassCustomProtocolHandlers: true });
  });

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [
      { label: 'Open...', accelerator: 'CmdOrCtrl+O', click: () => { openViaDialog(); } },
      { type: 'separator' },
      { role: 'quit' },
    ] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }] },
    // the About screen must stay easy to find (licence condition of the upstream project): the menu bar is hidden in document windows,
    // so the shortcut (works while the bar is hidden; F1 itself belongs to the editor's help) and the start screen are the ways in
    { label: 'Help', submenu: [{ label: '정보 / About ' + about.brand.product + '...', accelerator: 'CmdOrCtrl+Shift+F1', click: () => showAbout() }] },
  ]));

  let win = null;
  if (START) {
    win = createStartWindow();
    // files given on the command line open next to the start screen
    for (const f of process.argv.slice(2).filter((a) => !a.startsWith('--') && fs.existsSync(a) && KINDS[path.extname(a).slice(1).toLowerCase()])) await openFile(path.resolve(f));
  } else if (LEGACY_BIN) {
    // legacy: bin prepared by tools\run-proto.ps1
    const ext = path.extname(LEGACY_DOCX).slice(1).toLowerCase() || 'docx';
    const work = path.dirname(LEGACY_BIN);
    try { fs.rmSync(path.join(work, 'changes'), { recursive: true, force: true }); } catch (e) { /* ignore */ }
    win = createDocWindow({ work, bin: LEGACY_BIN, kind: KINDS[ext] || KINDS.docx, ext, source: LEGACY_DOCX, title: LEGACY_TITLE, saving: false });
  } else {
    // files given on the command line (anything that is not a --switch), else the default test document
    const files = process.argv.slice(2).filter((a) => !a.startsWith('--') && fs.existsSync(a) && KINDS[path.extname(a).slice(1).toLowerCase()]);
    for (const f of (files.length ? files : [LEGACY_DOCX])) win = (await openFile(path.resolve(f))) || win;
  }
  if (!win) { app.quit(); return; }

  // Optional unattended check: --autoquit=<seconds> -> screenshot + frame/canvas info into the log, then quit.
  const aq = parseInt(arg('autoquit', '0'), 10);
  if (aq > 0) {
    setTimeout(async () => {
      try {
        const img = await win.webContents.capturePage();
        const shot = LOGFILE.replace(/\.log$/, '.png');
        fs.writeFileSync(shot, img.toPNG());
        mainLog('screenshot ' + shot);
        for (const fr of win.webContents.mainFrame.framesInSubtree) {
          let info;
          try {
            info = await fr.executeJavaScript(
              '({href:location.href,canvases:document.querySelectorAll("canvas").length,' +
              'title:document.title,editor:!!(window.Asc&&(Asc.editor||window.editor)),' +
              'text:(document.body&&document.body.innerText||"").slice(0,200)})');
          } catch (e) { info = 'ERR ' + e.message; }
          mainLog('frame ' + JSON.stringify(info));
        }
      } catch (e) { mainLog('autoquit check failed: ' + e.message); }
      app.quit();
    }, aq * 1000);
  }
});

app.on('before-quit', () => { if (spellSvc) spellSvc.stop(); });
app.on('window-all-closed', () => app.quit());
