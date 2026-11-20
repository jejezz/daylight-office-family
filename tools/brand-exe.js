'use strict';
// Gives the staged DaylightOffice.exe (a renamed copy of electron.exe) its own identity: file description, product name, company, version
// and icon. Windows reads the program name from these (Open with / Default apps, Task Manager, the taskbar, SmartScreen), so without
// this step they all say "Electron".
//   node tools/brand-exe.js <exe> <version>        (called by tools/package.ps1 on the COPY in dist\stage; Windows only)
// Uses rcedit (app/node_modules, a build-time tool that is not shipped). After the edit the result is read back and the exe is started
// once (Node mode, no window), so a failed or damaging edit stops the build.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const brand = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'brand.json'), 'utf8'));

// '0.1.0' -> '0.1.0.0' (the version resource has four numbers)
function fourPartVersion(v) {
  const n = String(v).split(/[.+-]/).slice(0, 4).map((x) => (/^\d+$/.test(x) ? x : '0'));
  while (n.length < 4) n.push('0');
  return n.join('.');
}

// the strings of the version resource for this program
function versionStrings(exeName) {
  return {
    CompanyName: 'Daylight family edition',
    FileDescription: brand.product,
    InternalName: path.basename(exeName, '.exe'),
    LegalCopyright: 'AGPL-3.0. Based on ' + brand.baseProduct + ' by ' + brand.originalDeveloper + ' (see NOTICE.txt)',
    OriginalFilename: path.basename(exeName),
    ProductName: brand.product,
  };
}

// reads the resource back with PowerShell (the Windows file properties dialog shows the same)
function readBack(exe) {
  const ps = "$v=(Get-Item -LiteralPath $env:DL_EXE).VersionInfo; [Console]::OutputEncoding=[Text.Encoding]::UTF8; "
    + "@{FileDescription=$v.FileDescription;ProductName=$v.ProductName;CompanyName=$v.CompanyName;FileVersion=$v.FileVersion;ProductVersion=$v.ProductVersion;OriginalFilename=$v.OriginalFilename} | ConvertTo-Json -Compress";
  const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { encoding: 'utf8', env: Object.assign({}, process.env, { DL_EXE: exe }) });
  if (r.status !== 0) throw new Error('cannot read the version resource back: ' + (r.stderr || '').trim());
  return JSON.parse(r.stdout.trim());
}

async function brandExe(exe, version) {
  if (process.platform !== 'win32') throw new Error('Windows only');
  const rcedit = require(path.join(ROOT, 'app', 'node_modules', 'rcedit'));
  const v4 = fourPartVersion(version);
  await rcedit(exe, { 'version-string': versionStrings(exe), 'file-version': v4, 'product-version': v4, icon: path.join(ROOT, 'app', 'assets', 'app.ico') });
  const got = readBack(exe);
  const want = versionStrings(exe);
  const bad = ['FileDescription', 'ProductName', 'CompanyName', 'OriginalFilename'].filter((k) => got[k] !== want[k]);
  if (bad.length) throw new Error('version resource not as expected: ' + bad.map((k) => k + '=' + JSON.stringify(got[k])).join(', '));
  if (!String(got.FileVersion).startsWith(String(version).split(/[+-]/)[0])) throw new Error('file version is ' + got.FileVersion + ', expected ' + v4);
  // Node mode: no window, no app needed (`--version` is answered by Electron's default app, which the staged folder does not have)
  const run = spawnSync(exe, ['-e', 'console.log(process.versions.electron)'], { encoding: 'utf8', timeout: 30000, env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }) });
  if (run.status !== 0 || !/^\d+\.\d+/.test(String(run.stdout).trim())) throw new Error('the edited exe does not start (gave: ' + String(run.stdout || run.stderr).trim().slice(0, 100) + ')');
  return { got, electron: String(run.stdout).trim() };
}

module.exports = { fourPartVersion, versionStrings, brandExe, readBack };

if (require.main === module) {
  const [exe, version] = process.argv.slice(2);
  if (!exe || !version) { console.error('usage: node tools/brand-exe.js <exe> <version>'); process.exit(2); }
  brandExe(path.resolve(exe), version).then((r) => {
    console.log('branded ' + path.basename(exe) + ': "' + r.got.FileDescription + '" ' + r.got.FileVersion + ' (runs as Electron ' + r.electron + ')');
  }).catch((e) => { console.error('FAIL: ' + e.message); process.exit(1); });
}
