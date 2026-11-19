'use strict';
// Make the stock editor tree  external/upstream-10.0.0.169  (x2t, editors, dictionaries) in THIS repo (git-ignored). No old repo needed.
//   Windows : official installer (pinned in upstream-windows-x64.txt) -> size + SHA-256 + signature check -> silent per-user install
//             into external/_upstream-install -> copy -> key files checked against the manifest -> uninstall.
//             An installed copy of the same version (Program Files / %LOCALAPPDATA%\Programs) is reused.
//   macOS   : official ONLYOFFICE-arm.dmg (upstream-macos-arm64.txt) -> size + SHA-256 -> hdiutil attach ->
//             Contents/Resources/{converter,editors,dictionaries} copied with ditto (keeps symlinks and code signatures).
// Usage: node scripts/prepare-upstream.js [--download] [--file <installer or dmg>] [--manifest <file>] [--check-only]
//        node scripts/prepare-upstream.js --inno [--download]     (Windows: Inno Setup into external/innosetup, only for the installer)
//   --download   allow downloading (about 300 MB). Without it, and without --file, nothing is fetched.
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const C = require('./lib/common.js');

const a = C.parseArgs(process.argv.slice(2), ['file', 'dmg', 'manifest', 'old-repo']);
const dst = C.stockTree();
const ext = path.join(C.ROOT, 'external');
const local = a.opts.file || a.opts.dmg || '';
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };
const must = (r, what) => { if (r.code !== 0) fail(what + ': ' + r.out.trim().slice(0, 400)); };

function sha256(file) {
  return new Promise((res, rej) => {
    const h = crypto.createHash('sha256'); const s = fs.createReadStream(file);
    s.on('data', (d) => h.update(d)); s.on('error', rej); s.on('end', () => res(h.digest('hex')));
  });
}
async function download(url, file, size) {
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error('download failed: HTTP ' + r.status);
  const out = fs.createWriteStream(file);
  let got = 0, last = 0;
  for await (const chunk of r.body) {
    if (!out.write(chunk)) await new Promise((x) => out.once('drain', x));
    got += chunk.length;
    if (got - last > 20e6) { last = got; process.stdout.write('\r  ' + Math.round(got / 1e6) + ' / ' + Math.round(size / 1e6) + ' MB'); }
  }
  await new Promise((x) => out.end(x));
  process.stdout.write('\n');
}
// delete only inside external/ (never outside this repo's git-ignored folder)
function rmUnderExternal(p) {
  const full = path.resolve(p);
  if (!full.startsWith(ext + path.sep)) fail('refusing to delete outside external/: ' + full);
  fs.rmSync(full, { recursive: true, force: true });
}
const ps = (cmd) => C.capture('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd]);
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";

// file must have the pinned size and SHA-256 (and, for Windows installers, a valid signature of the expected signer)
async function verifyFile(file, size, sha, signer) {
  const sz = fs.statSync(file).size;
  if (sz !== +size) fail('size ' + sz + ' != ' + size + ' (' + file + ')');
  const h = await sha256(file);
  if (h !== sha.toLowerCase()) fail('SHA-256 mismatch: ' + h + ' (' + file + ')');
  if (signer) {
    const r = ps('$s = Get-AuthenticodeSignature -LiteralPath ' + q(file) + '; $s.Status; $s.SignerCertificate.Subject');
    const [st, subj] = r.out.trim().split(/\r?\n/);
    if (st !== 'Valid') fail('signature is ' + st);
    if (!(subj || '').includes(signer)) fail('signed by ' + subj);
  }
  C.ok('size, SHA-256' + (signer ? ', signature' : '') + ' match the pinned values');
}

// ---------------------------------------------------------------- macOS
async function mac() {
  const manifest = path.resolve(a.opts.manifest || path.join(C.ROOT, 'upstream-macos-arm64.txt'));
  const m = C.readKV(manifest);
  for (const k of ['version', 'dmg_file', 'dmg_size', 'dmg_sha256', 'dmg_url', 'resources']) if (!m[k]) fail('manifest has no ' + k + ': ' + manifest);
  if (C.hasTree(dst)) { C.ok('editor tree already present: ' + dst); return; }
  if (a.flags.has('check-only')) { console.log('  missing: editor tree ' + dst + ' (run: npm run bootstrap -- --prepare-upstream)'); process.exit(1); }
  fs.mkdirSync(ext, { recursive: true });
  const work = path.join(ext, '_prepare'); // fresh empty folder for download, mount point and partial copy
  rmUnderExternal(work); fs.mkdirSync(work, { recursive: true });
  const dmg = local ? path.resolve(local) : path.join(work, m.dmg_file);
  if (!local) {
    if (!a.flags.has('download')) { console.log('No dmg given. Re-run with --download to fetch ' + m.dmg_file + ' (' + Math.round(m.dmg_size / 1e6) + ' MB) from\n  ' + m.dmg_url + '\nor pass --file <dmg>.'); process.exit(2); }
    C.step('download ' + m.dmg_file);
    await download(m.dmg_url, dmg, +m.dmg_size);
  }
  C.step('verify');
  await verifyFile(dmg, m.dmg_size, m.dmg_sha256);

  C.step('extract');
  const mnt = path.join(work, 'mnt'); fs.mkdirSync(mnt);
  must(C.capture('hdiutil', ['attach', '-nobrowse', '-readonly', '-noautoopen', '-mountpoint', mnt, dmg]), 'hdiutil attach');
  const part = dst + '.partial';
  try {
    const appDir = fs.readdirSync(mnt).find((n) => n.endsWith('.app'));
    if (!appDir) fail('no .app inside the dmg');
    const res = path.join(mnt, appDir, 'Contents', 'Resources');
    const plist = path.join(mnt, appDir, 'Contents', 'Info.plist');
    const ver = C.capture('plutil', ['-extract', 'CFBundleShortVersionString', 'raw', '-o', '-', plist]).out.trim();
    const bld = C.capture('plutil', ['-extract', 'CFBundleVersion', 'raw', '-o', '-', plist]).out.trim();
    C.say('app version: ' + ver + ' (build ' + bld + ')');
    if (!m.version.startsWith(ver)) fail('app version ' + ver + ' does not belong to ' + m.version);
    fs.rmSync(part, { recursive: true, force: true });
    fs.mkdirSync(part, { recursive: true });
    for (const r of m.resources.split(/\s+/)) {
      if (!fs.existsSync(path.join(res, r))) fail('missing in dmg: Resources/' + r);
      C.say('copying ' + r + ' ...');
      must(C.capture('ditto', [path.join(res, r), path.join(part, r)]), 'ditto ' + r);
    }
  } finally {
    if (C.capture('hdiutil', ['detach', mnt]).code !== 0) C.capture('hdiutil', ['detach', '-force', mnt]);
  }
  C.capture('xattr', ['-dr', 'com.apple.quarantine', part]); // harmless when nothing is set
  fs.renameSync(part, dst);
  if (!C.hasTree(dst)) fail('the extracted tree is incomplete: ' + dst);
  fs.writeFileSync(path.join(dst, 'prepared-from.txt'), 'platform=' + m.platform + '\nversion=' + m.version + '\ndmg_sha256=' + m.dmg_sha256 + '\n');
  rmUnderExternal(work);
  C.ok('editor tree: ' + dst);
}

// ---------------------------------------------------------------- Windows
function walkCount(dir) { let n = 0; for (const e of fs.readdirSync(dir, { withFileTypes: true })) n += e.isDirectory() ? walkCount(path.join(dir, e.name)) : 1; return n; }

// the copy must match the manifest: same file count and the key files byte for byte
async function verifyTree(tree, m) {
  const mf = path.resolve(C.ROOT, m.manifest || 'upstream/windows-x64-10.0.0.169.sha256');
  if (!fs.existsSync(mf)) fail('manifest not found: ' + mf);
  const entries = fs.readFileSync(mf, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { const i = l.indexOf('  '); return { h: l.slice(0, i).toLowerCase(), p: l.slice(i + 2) }; });
  const n = walkCount(tree);
  const bad = [];
  if (n !== entries.length) bad.push('file count ' + n + ' (manifest ' + entries.length + ')');
  const key = ['DesktopEditors.exe', 'editors.exe', 'ascdocumentscore.dll', 'libcef.dll', 'index.html', 'editors/web-apps/apps/documenteditor/main/app/controller/Toolbar.js', 'editors/web-apps/apps/common/main/lib/controller/LayoutManager.js'];
  for (const e of entries.filter((x) => key.includes(x.p))) {
    const f = path.join(tree, ...e.p.split('/'));
    if (!fs.existsSync(f)) { bad.push('missing: ' + e.p); continue; }
    if ((await sha256(f)) !== e.h) bad.push('hash differs: ' + e.p);
  }
  if (bad.length) fail('the editor tree does not match the manifest:\n  ' + bad.join('\n  '));
  C.ok('tree matches the manifest (' + n + ' files, key files verified)');
}

function copyTree(from, to) { // robocopy: long paths and speed (exit codes below 8 mean success)
  fs.mkdirSync(to, { recursive: true });
  const r = C.run('robocopy', [from, to, '/E', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/R:1', '/W:1']);
  if (r >= 8 || r < 0) fail('robocopy failed (' + r + '): ' + from);
}

function installedCopy(ver) {
  const dirs = ['C:\\Program Files\\ONLYOFFICE\\DesktopEditors', path.join(process.env.LOCALAPPDATA || '', 'Programs', 'ONLYOFFICE', 'DesktopEditors')];
  for (const d of dirs) {
    const exe = path.join(d, 'DesktopEditors.exe');
    if (!fs.existsSync(exe)) continue;
    const v = ps('(Get-Item -LiteralPath ' + q(exe) + ').VersionInfo.ProductVersion').out.trim();
    if (v === ver) return d;
  }
  return '';
}

function silentInstall(file, dir, extraArgs) {
  // Inno Setup parses /DIR="path" itself: hand the argument line over verbatim
  const args = ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/CURRENTUSER'].concat(extraArgs || [], ['/DIR="' + dir + '"']);
  const { spawnSync } = require('child_process');
  const r = spawnSync(file, args, { windowsVerbatimArguments: true, stdio: 'inherit' });
  return r.error ? -1 : r.status;
}

async function win() {
  const manifest = path.resolve(a.opts.manifest || path.join(C.ROOT, 'upstream-windows-x64.txt'));
  const m = C.readKV(manifest);
  for (const k of ['version', 'installer_file', 'installer_size', 'installer_sha256', 'installer_url', 'installer_signer']) if (!m[k]) fail('manifest has no ' + k + ': ' + manifest);
  if (C.hasTree(dst)) { C.ok('editor tree already present: ' + dst); return; }
  if (a.flags.has('check-only')) { console.log('  missing: editor tree ' + dst + ' (run: npm run bootstrap -- --prepare-upstream)'); process.exit(1); }
  if (process.arch !== 'x64' && !process.env.PROCESSOR_ARCHITEW6432) fail('Windows x64 is required (the pinned build is x64)');
  fs.mkdirSync(ext, { recursive: true });
  const part = dst + '.partial';
  rmUnderExternal(part);

  const inst = local ? '' : installedCopy(m.version);
  if (inst) {
    C.say('using the installed copy: ' + inst);
    copyTree(inst, part);
  } else {
    const dl = path.join(ext, '_download'); fs.mkdirSync(dl, { recursive: true });
    let file = local ? path.resolve(local) : path.join(dl, m.installer_file);
    if (!local) {
      if (fs.existsSync(file)) C.say('cached installer: ' + file);
      else {
        if (!a.flags.has('download')) { console.log('No installer given. Re-run with --download to fetch ' + m.installer_file + ' (' + Math.round(m.installer_size / 1e6) + ' MB) from\n  ' + m.installer_url + '\nor pass --file <saved ' + m.installer_file + '>.'); process.exit(2); }
        C.step('download ' + m.installer_file);
        await download(m.installer_url, file + '.part', +m.installer_size);
        fs.renameSync(file + '.part', file);
      }
    }
    C.step('verify');
    // that address always serves the newest release: an old pinned version must come from a saved copy (--file)
    await verifyFile(file, m.installer_size, m.installer_sha256, m.installer_signer);
    C.step('install silently (current user, no admin, about a minute)');
    const tmpInst = path.join(ext, '_upstream-install');
    rmUnderExternal(tmpInst);
    const code = silentInstall(file, tmpInst);
    if (code !== 0) fail('the installer exited with ' + code);
    // setup may start the app: stop what we started, or the copy and the uninstall meet locked files
    for (const n of ['DesktopEditors.exe', 'editors.exe', 'editors_helper.exe']) C.capture('taskkill', ['/F', '/IM', n]);
    await new Promise((r) => setTimeout(r, 2000));
    copyTree(tmpInst, part);
    const unins = path.join(tmpInst, 'unins000.exe');
    if (fs.existsSync(unins)) C.capture(unins, ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART']);
    rmUnderExternal(tmpInst);
    rmUnderExternal(dl);
  }
  C.step('verify the copy');
  await verifyTree(part, m);
  fs.renameSync(part, dst);
  if (!C.hasTree(dst)) fail('the copied tree is incomplete: ' + dst);
  C.ok('editor tree: ' + dst);
}

// Inno Setup (compiler for the Windows installer) -> external/innosetup
async function inno() {
  const m = C.readKV(path.join(C.ROOT, 'upstream-windows-x64.txt'));
  const dir = path.join(ext, 'innosetup');
  if (fs.existsSync(path.join(dir, 'ISCC.exe'))) { C.ok('Inno Setup present: ' + dir); return; }
  if (!a.flags.has('download')) { console.log('Inno Setup 6.7.4 (10.6 MB) is needed for the installer. Re-run with --download.'); process.exit(2); }
  fs.mkdirSync(ext, { recursive: true });
  const dl = path.join(ext, '_download'); fs.mkdirSync(dl, { recursive: true });
  const f = path.join(dl, 'innosetup.exe');
  C.say('downloading Inno Setup 6.7.4 ...');
  await download(m.innosetup_url, f, 10.6e6);
  if ((await sha256(f)) !== m.innosetup_sha256) fail('Inno Setup SHA-256 mismatch');
  const r = ps('(Get-AuthenticodeSignature -LiteralPath ' + q(f) + ').Status').out.trim();
  if (r !== 'Valid') fail('Inno Setup signature is ' + r);
  const code = silentInstall(f, dir, ['/NOICONS']);
  if (code !== 0 || !fs.existsSync(path.join(dir, 'ISCC.exe'))) fail('Inno Setup install failed (' + code + ')');
  rmUnderExternal(dl);
  C.ok('Inno Setup installed: ' + dir);
}

(async () => {
  if (a.flags.has('inno')) { if (!C.WIN) fail('Inno Setup is Windows only'); await inno(); return; }
  if (C.WIN) await win();
  else if (C.MAC) { if (process.arch !== 'arm64') fail('only Apple Silicon (arm64) is prepared so far'); await mac(); }
  else fail('unsupported OS: ' + process.platform);
})().catch((e) => fail(e.message));
