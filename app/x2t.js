'use strict';
// Helpers to call x2t (x2t.exe on Windows) as a child process (shared by main.js and tools/x2t-save-check.js).
// Params XML layout copied from the native app (desktop-sdk fileconverter.h, save path ~line 1000-1160).
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const X2T_NAME = process.platform === 'win32' ? 'x2t.exe' : 'x2t'; // macOS: Mach-O binary without extension

// Installed layout (tools/package.ps1): <install>/resources/office = the editor tree (editors, converter, dictionaries, fonts),
// <install>/resources/app = this folder. Everything the app writes then goes to the user's data folder (DAYLIGHT_DATA, set by main.js),
// never into the install folder. From a checkout the tree is external/upstream-* and data goes to <repo>/build.
const OFFICE = process.resourcesPath ? path.join(process.resourcesPath, 'office') : '';
const PACKAGED = !!OFFICE && fs.existsSync(path.join(OFFICE, 'editors', 'web-apps'));
// checkout: this repo's external/ tree (npm run bootstrap)
const TREE_CANDIDATES = [path.join(ROOT, 'external', 'upstream-10.0.0.169')];
const UPSTREAM_DEFAULT = PACKAGED ? OFFICE : (TREE_CANDIDATES.find((d) => fs.existsSync(path.join(d, 'editors', 'web-apps'))) || TREE_CANDIDATES[0]);
const dataDir = () => process.env.DAYLIGHT_DATA || path.join(ROOT, 'build');

// Fonts folder (AllFonts.js + preview sheets): our own generated one when present, else the copy of an installed editor's cache.
// Installed: always the own folder (main.js generates it on the first start).
function fontsDefault() {
  const own = path.join(dataDir(), 'fonts-own');
  if (PACKAGED) return own;
  return fs.existsSync(path.join(own, 'AllFonts.js')) ? own : path.join(dataDir(), 'fonts-cache');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Spreadsheet -> PDF (export and print): the editor sends each sheet's page options (spreadsheetLayout.sheetsProps[i], from
// asc_CPageOptions.getJson), and the print area in there is a JSON copy of the defined name {name, ref, sheetId, ...}. x2t's engine
// (asc_nativePrint -> setJson -> calcPagesPrint) cannot use that plain object: any sheet with a print area ends in
// "TypeError: Cannot read property '0' of undefined", x2t exit 80, and the editor shows "cannot save or create this file".
// Measured with v10.0.0.169 (stock and rebuilt engine alike). Without the key, calcPagesPrint takes the sheet's own Print_Area
// from the document (Editor.bin + changes, so an area set in this session counts too): a test sheet with print area A1:C20 and
// 200 rows gives 1 page, as it should (4 pages when the area is ignored). printArea === false ("this sheet has none") is kept.
function fixJsonParams(json) {
  let j;
  try { j = JSON.parse(json); } catch (e) { return json; }
  const sheets = j && j.spreadsheetLayout && j.spreadsheetLayout.sheetsProps;
  if (!Array.isArray(sheets)) return json;
  let changed = false;
  for (const p of sheets) {
    const ps = p && p.pageSetup;
    if (ps && ps.printArea && typeof ps.printArea === 'object') { delete ps.printArea; changed = true; }
  }
  return changed ? JSON.stringify(j) : json;
}

// o: {from, to, format, upstream, fontsDir, tempDir, fromChanges, jsonParams, password, savePassword, timeoutMs (kills x2t, code 'TIMEOUT')}
function buildParams(o) {
  const up = o.upstream || UPSTREAM_DEFAULT;
  const themes = path.join(up, 'editors', 'sdkjs', 'slide', 'themes');
  const fonts = o.fontsDir || fontsDefault();
  let x = '<?xml version="1.0" encoding="utf-8"?><TaskQueueDataConvert>';
  x += '<m_sFileFrom>' + esc(o.from) + '</m_sFileFrom>';
  x += '<m_sFileTo>' + esc(o.to) + '</m_sFileTo>';
  x += '<m_nFormatTo>' + o.format + '</m_nFormatTo>';
  x += '<m_sFontDir>' + esc(fonts) + '</m_sFontDir>';
  x += '<m_sThemeDir>' + esc(themes) + '</m_sThemeDir>';
  x += '<m_sAllFontsPath>' + esc(path.join(fonts, 'AllFonts.js')) + '</m_sAllFontsPath>';
  x += '<m_sTempDir>' + esc(o.tempDir) + '</m_sTempDir>';
  x += '<m_bDontSaveAdditional>true</m_bDontSaveAdditional>';
  x += '<m_bFromChanges>' + (o.fromChanges ? 'true' : 'false') + '</m_bFromChanges>';
  if (o.password) x += '<m_sPassword>' + esc(o.password) + '</m_sPassword>';
  if (o.savePassword) x += '<m_sSavePassword>' + esc(o.savePassword) + '</m_sSavePassword>';
  x += '<m_sJsonParams>' + esc(fixJsonParams(o.jsonParams || '{}')) + '</m_sJsonParams>';
  x += '<m_nDoctParams>1</m_nDoctParams>'; // disable cache, as the native app does
  x += '</TaskQueueDataConvert>';
  return x;
}

// Runs x2t; resolves {code, stdout, stderr}. Writes params.xml into tempDir.
function runX2t(o) {
  const up = o.upstream || UPSTREAM_DEFAULT;
  const exe = path.join(up, 'converter', X2T_NAME);
  fs.mkdirSync(o.tempDir, { recursive: true });
  const xmlPath = path.join(o.tempDir, 'params.xml');
  fs.writeFileSync(xmlPath, buildParams(o), 'utf8');
  return new Promise((resolve) => {
    let out = '', err = '';
    const p = spawn(exe, [xmlPath], { windowsHide: true });
    let timer = null, timedOut = false;
    if (o.timeoutMs) timer = setTimeout(() => { timedOut = true; try { p.kill(); } catch (e) { /* ignore */ } }, o.timeoutMs);
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, stdout: out, stderr: String(e) }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code: timedOut ? 'TIMEOUT' : code, stdout: out, stderr: err, timedOut }); });
  });
}

module.exports = { X2T_NAME, buildParams, fixJsonParams, runX2t, fontsDefault, dataDir, PACKAGED, UPSTREAM_DEFAULT, ROOT };
