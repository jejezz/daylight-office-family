'use strict';
// Helpers to call x2t.exe as a child process (shared by main.js and tools/x2t-save-check.js).
// Params XML layout copied from the native app (desktop-sdk fileconverter.h, save path ~line 1000-1160).
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const UPSTREAM_DEFAULT = path.join(ROOT, '..', 'daylight-office-family', 'external', 'upstream-10.0.0.169');

// Fonts folder (AllFonts.js + preview sheets): our own generated one when present, else the copy of an installed editor's cache.
function fontsDefault() {
  const own = path.join(ROOT, 'build', 'fonts-own');
  return fs.existsSync(path.join(own, 'AllFonts.js')) ? own : path.join(ROOT, 'build', 'fonts-cache');
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// o: {from, to, format, upstream, fontsDir, tempDir, fromChanges, jsonParams, password, savePassword}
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
  x += '<m_sJsonParams>' + esc(o.jsonParams || '{}') + '</m_sJsonParams>';
  x += '<m_nDoctParams>1</m_nDoctParams>'; // disable cache, as the native app does
  x += '</TaskQueueDataConvert>';
  return x;
}

// Runs x2t; resolves {code, stdout, stderr}. Writes params.xml into tempDir.
function runX2t(o) {
  const up = o.upstream || UPSTREAM_DEFAULT;
  const exe = path.join(up, 'converter', 'x2t.exe');
  fs.mkdirSync(o.tempDir, { recursive: true });
  const xmlPath = path.join(o.tempDir, 'params.xml');
  fs.writeFileSync(xmlPath, buildParams(o), 'utf8');
  return new Promise((resolve) => {
    let out = '', err = '';
    const p = spawn(exe, [xmlPath], { windowsHide: true });
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => resolve({ code: -1, stdout: out, stderr: String(e) }));
    p.on('close', (code) => resolve({ code, stdout: out, stderr: err }));
  });
}

module.exports = { buildParams, runX2t, fontsDefault, UPSTREAM_DEFAULT, ROOT };
