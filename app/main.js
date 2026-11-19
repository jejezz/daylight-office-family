'use strict';
// Minimal prototype: one window, custom protocol app://upstream/ -> old upstream install tree,
// AllFonts.js and font thumbnails served from build/fonts-cache.
const { app, BrowserWindow, protocol, net, ipcMain } = require('electron');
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
const BIN = path.resolve(arg('bin', path.join(ROOT, 'build', 'x2t-out', 'Editor.bin')));
const LOGDIR = path.resolve(arg('logdir', path.join(ROOT, 'build', 'bridge-log')));
const TITLE = arg('title', 'hello.docx');
const DOCX = path.resolve(arg('docx', path.join(ROOT, '..', 'daylight-office-family', 'tests', 'data', 'hello.docx')));

fs.mkdirSync(LOGDIR, { recursive: true });
const LOGFILE = path.join(LOGDIR, 'bridge-' + new Date().toISOString().replace(/[:.]/g, '-') + '.log');
fs.writeFileSync(LOGFILE, 'main: upstream=' + UPSTREAM + '\nmain: fonts=' + FONTS + '\nmain: bin=' + BIN + '\n');
const WORK = path.dirname(BIN);
try { fs.rmSync(path.join(WORK, 'changes'), { recursive: true, force: true }); } catch (e) { /* ignore */ }
function mainLog(s) { fs.appendFileSync(LOGFILE, 'main: ' + s + '\n'); }


// ---- save: Editor.bin (+ changes/changes0.json written by the preload) -> docx via x2t ----
// Safe target for now: build/x2t-out/saved.docx (the original test docx is never touched).
const SAVE_TARGET = path.join(WORK, 'saved.docx');
let saving = false;
ipcMain.handle('proto:save', async (e, o) => {
  if (saving) return { error: 1, msg: 'save already running' };
  saving = true;
  try {
    const fmt = (o && o.fileType) ? o.fileType : 65; // 0 = keep current format; the test doc is docx (65)
    const chFile = path.join(WORK, 'changes', 'changes0.json');
    const fromChanges = fs.existsSync(chFile);
    const tmp = path.join(WORK, 'tmp-save-' + Date.now());
    if (fs.existsSync(SAVE_TARGET)) fs.unlinkSync(SAVE_TARGET);
    mainLog('save: x2t start format=' + fmt + ' fromChanges=' + fromChanges + ' json=' + String((o && o.jsonOptions) || '').slice(0, 200));
    const r = await x2t.runX2t({
      from: BIN, to: SAVE_TARGET, format: fmt, tempDir: tmp, fromChanges,
      jsonParams: (o && o.jsonOptions) || '{}', savePassword: (o && o.password) || '',
      fontsDir: FONTS,
    });
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e2) { /* ignore */ }
    const ok = r.code === 0 && fs.existsSync(SAVE_TARGET);
    mainLog('save: x2t exit=' + r.code + ' target exists=' + fs.existsSync(SAVE_TARGET) + ' ' + (ok ? '' : (r.stdout + r.stderr).slice(0, 300)));
    return { error: ok ? 0 : 2, target: SAVE_TARGET, code: r.code };
  } finally { saving = false; }
});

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

app.whenReady().then(() => {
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

  const win = new BrowserWindow({
    width: 1280, height: 860, show: true, title: 'daylight proto',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      // sdkjs reads window["AscDesktopEditor"] directly and uses return values synchronously,
      // so the bridge must live in the page's main world: contextIsolation off.
      // Acceptable only because the page content is our own local app:// tree.
      contextIsolation: false,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: true, // the editor runs in an iframe created by api.js
      sandbox: false,                   // preload needs fs
      additionalArguments: ['--proto-bin=' + BIN, '--proto-log=' + LOGFILE, '--proto-title=' + TITLE, '--proto-docx=' + DOCX],
    },
  });
  // Electron >= 35 passes one event object; older versions pass positional args.
  win.webContents.on('console-message', (e, level, message, line, sourceId) => {
    const d = (e && e.message !== undefined) ? e : { level, message, lineNumber: line, sourceId };
    mainLog('console[' + d.level + '] ' + String(d.message).slice(0, 300) + ' @' + (d.sourceId || '') + ':' + (d.lineNumber || ''));
  });
  const q = new URLSearchParams({
    lang: 'ko', title: TITLE, filetype: 'docx', doctype: 'word', mode: 'edit', username: 'proto', userid: 'proto',
  });
  win.loadURL(pathToFileURL(path.join(UPSTREAM, 'editors', 'web-apps', 'apps', 'api', 'documents', 'index.html')).toString() + '?' + q.toString());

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
