'use strict';
// Prototype shell: one BrowserWindow per document (session = work dir with Editor.bin + changes/).
// file:// page origin (old upstream install tree), AllFonts.js and font thumbnails served from build/fonts-cache.
// Open: Ctrl+O / File menu (or command-line file args) -> x2t converts to Editor.bin -> new window.
const { app, BrowserWindow, protocol, net, ipcMain, dialog, Menu } = require('electron');
const x2t = require('./x2t.js');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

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
function mainLog(s) { fs.appendFileSync(LOGFILE, 'main: ' + s + '\n'); }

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
  const r = await x2t.runX2t({ from: file, to: bin, format: kind.canvas, tempDir: path.join(work, 'tmp'), fontsDir: FONTS });
  const ok = r.code === 0 && fs.existsSync(bin);
  mainLog('convert ' + file + ' -> exit=' + r.code + ' bin=' + ok + (ok ? '' : ' ' + (r.stdout + r.stderr).slice(0, 300)));
  return { ok, work, bin, kind, ext, msg: ok ? '' : 'x2t exit ' + r.code };
}

function createDocWindow(s) {
  const win = new BrowserWindow({
    width: 1280, height: 860, show: true, title: s.title,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // sdkjs reads window["AscDesktopEditor"] directly and uses return values synchronously,
      // so the bridge must live in the page's main world: contextIsolation off.
      // Acceptable only because the page content is our own local tree.
      contextIsolation: false,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: true, // the editor runs in an iframe created by api.js
      sandbox: false,                   // preload needs fs
      additionalArguments: ['--proto-bin=' + s.bin, '--proto-log=' + LOGFILE, '--proto-title=' + s.title, '--proto-docx=' + s.source],
    },
  });
  const id = win.webContents.id;
  sessions.set(id, s);
  win.on('closed', () => sessions.delete(id));
  // The editor sets a beforeunload guard while the document is modified. Electron silently cancels
  // the close in that case unless this event is handled -> the window "cannot be closed".
  // Ask the user; preventDefault() here means "ignore the guard and close".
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
    lang: 'ko', title: s.title, filetype: s.ext, doctype: s.kind.doctype, mode: 'edit', username: 'proto', userid: 'proto',
  });
  win.loadURL(pathToFileURL(path.join(UPSTREAM, 'editors', 'web-apps', 'apps', 'api', 'documents', 'index.html')).toString() + '?' + q.toString());
  return win;
}

async function openFile(file) {
  const c = await convertToBin(file);
  if (!c.ok) {
    dialog.showErrorBox('Open failed', file + '\n' + c.msg);
    return null;
  }
  // stale changes must never be applied to a new Editor.bin (fresh work dir, so normally none)
  try { fs.rmSync(path.join(c.work, 'changes'), { recursive: true, force: true }); } catch (e) { /* ignore */ }
  return createDocWindow({
    work: c.work, bin: c.bin, kind: c.kind, ext: c.ext, source: file, title: path.basename(file), saving: false,
  });
}

// ---- save: Editor.bin (+ changes/changes0.json written by the preload) -> x2t ----
// Safe target for now: <work>/saved.<ext> (the user's original file is never overwritten).
ipcMain.handle('proto:save', async (e, o) => {
  const s = sessions.get(e.sender.id);
  if (!s) return { error: 2, msg: 'no session' };
  if (s.saving) return { error: 1, msg: 'save already running' };
  s.saving = true;
  try {
    const fmt = (o && o.fileType) ? o.fileType : s.kind.fmt; // 0 = keep current format
    const chFile = path.join(s.work, 'changes', 'changes0.json');
    const fromChanges = fs.existsSync(chFile);
    const tmp = path.join(s.work, 'tmp-save-' + Date.now());
    const target = path.join(s.work, 'saved.' + s.ext);
    if (fs.existsSync(target)) fs.unlinkSync(target);
    mainLog('save: x2t start format=' + fmt + ' fromChanges=' + fromChanges + ' json=' + String((o && o.jsonOptions) || '').slice(0, 200));
    const r = await x2t.runX2t({
      from: s.bin, to: target, format: fmt, tempDir: tmp, fromChanges,
      jsonParams: (o && o.jsonOptions) || '{}', savePassword: (o && o.password) || '', fontsDir: FONTS,
    });
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e2) { /* ignore */ }
    const ok = r.code === 0 && fs.existsSync(target);
    mainLog('save: x2t exit=' + r.code + ' target exists=' + fs.existsSync(target) + ' ' + (ok ? '' : (r.stdout + r.stderr).slice(0, 300)));
    return { error: ok ? 0 : 2, target, code: r.code };
  } finally { s.saving = false; }
});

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

async function openViaDialog() {
  const r = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Office files', extensions: Object.keys(KINDS) }],
  });
  if (!r.canceled) for (const f of r.filePaths) await openFile(f);
}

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

app.whenReady().then(async () => {
  loadFontAllowList();
  // ascdesktop://fonts/<absolute path>  (font files and wasm modules requested by sdkjs)
  protocol.handle('ascdesktop', (req) => {
    const prefix = 'ascdesktop://fonts/';
    if (!req.url.startsWith(prefix)) { mainLog('ascdesktop 404 ' + req.url); return new Response('no', { status: 404 }); }
    const p = decodeURIComponent(req.url.slice(prefix.length).split('?')[0]);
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
  ]));

  let win = null;
  if (LEGACY_BIN) {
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

app.on('window-all-closed', () => app.quit());
