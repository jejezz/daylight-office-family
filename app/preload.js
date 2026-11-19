'use strict';
// Stub of window.AscDesktopEditor. Logs every property read / call to build/bridge-log/*.log.
// Unknown names are logged and return undefined (NOT a fake function), so that sdkjs feature checks
// like  AscDesktopEditor["X"] && ...  keep their meaning; a following call will throw visibly.
const fs = require('fs');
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
  try { fs.appendFileSync(LOGFILE, (++seq) + ' [' + FRAME + '] ' + s + '\n'); } catch (e) { /* ignore */ }
}

const OPENED = 'binary_content://proto-1';
const impl = {
  // ---- needed to reach open ----
  LocalStartOpen() {
    // Real app: x2t converts the file, then native calls DesktopOfflineAppDocumentEndLoad(url, data, len).
    // Here x2t was already run by tools\run-proto.ps1; we only announce the result asynchronously.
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
  LocalFileGetSourcePath() { return DOCX; },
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
  SetDocumentName() {},
  onDocumentModifiedChanged() {},
  onDocumentContentReady() {},
  SetFullscreen() {},
  execCommand() {},
  LocalFileGetOpenChangesCount() { return 0; }, // changes restored from a recovery file; none here
  LocalFileGetSaved() { return true; },          // doc has a path on disk (assumption, not verified)
  LocalFileRecents() {}, // real app answers asynchronously with the recent-files list; no-op for now
  attachEvent() {},
  SetLocalRestrictions() {},
  features: {},
};

const proxy = new Proxy(impl, {
  get(t, k) {
    if (typeof k === 'symbol') return t[k];
    const v = t[k];
    if (typeof v === 'function') {
      return function () {
        const args = Array.prototype.slice.call(arguments).map(short).join(', ');
        const r = v.apply(t, arguments);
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
  theme: { id: 'theme-dark', type: 'dark', system: 'dark' },
  localthemes: {},
  defaultPrinterName: '',
};
window.AscDesktopEditor = proxy;
log('preload installed, href=' + location.href + ', title=' + TITLE);
window.addEventListener('error', (e) => log('window error: ' + e.message + ' @' + e.filename + ':' + e.lineno +
  (e.error && e.error.stack ? '\n' + String(e.error.stack).split('\n').slice(0, 6).join('\n') : '')));
window.addEventListener('unhandledrejection', (e) => log('unhandled rejection: ' +
  (e.reason && e.reason.stack ? String(e.reason.stack).split('\n').slice(0, 6).join('\n') : String(e.reason))));
