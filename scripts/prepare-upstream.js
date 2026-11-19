'use strict';
// Make the editor tree  <old repo>/external/upstream-10.0.0.169  (x2t, editors, dictionaries) for this OS.
//   Windows : hands over to the old repo's tools/bootstrap.ps1 (installer download, signature check, silent install).
//   macOS   : official ONLYOFFICE-arm.dmg (pinned in upstream-macos-arm64.txt) -> size + SHA-256 check -> hdiutil attach ->
//             Contents/Resources/{converter,editors,dictionaries} copied with ditto (keeps symlinks and code signatures).
// Usage: node scripts/prepare-upstream.js [--download] [--dmg <file>] [--manifest <file>] [--old-repo <dir>] [--check-only]
//   --download   allow downloading the dmg (about 324 MB). Without it, and without --dmg, nothing is fetched.
//   --dmg <file> use an already downloaded dmg (still size/SHA-256 checked against the manifest)
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const C = require('./lib/common.js');

const a = C.parseArgs(process.argv.slice(2), ['dmg', 'manifest', 'old-repo']);
const old = C.oldRepo(a.opts['old-repo']);
const dst = C.stockTree(old);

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

function fail(m) { console.error('FAIL: ' + m); process.exit(1); }

async function mac() {
  const manifest = path.resolve(a.opts.manifest || path.join(C.ROOT, 'upstream-macos-arm64.txt'));
  const m = C.readKV(manifest);
  for (const k of ['version', 'dmg_file', 'dmg_size', 'dmg_sha256', 'dmg_url', 'resources']) if (!m[k]) fail('manifest has no ' + k + ': ' + manifest);
  if (C.hasTree(dst)) { C.ok('editor tree already present: ' + dst); return; }
  if (a.flags.has('check-only')) { console.log('  missing: editor tree ' + dst + ' (run: node scripts/prepare-upstream.js --download)'); process.exit(1); }
  if (!fs.existsSync(path.dirname(dst))) fs.mkdirSync(path.dirname(dst), { recursive: true }); // old repo's git-ignored external/

  // every run works in a fresh empty folder inside our git-ignored build/
  const work = path.join(C.ROOT, 'build', 'prepare-upstream');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  let dmg = a.opts.dmg ? path.resolve(a.opts.dmg) : path.join(work, m.dmg_file);
  if (!a.opts.dmg) {
    if (!a.flags.has('download')) { console.log('No dmg given. Re-run with --download to fetch ' + m.dmg_file + ' (' + Math.round(m.dmg_size / 1e6) + ' MB) from\n  ' + m.dmg_url + '\nor pass --dmg <file>.'); process.exit(2); }
    C.step('download ' + m.dmg_file);
    await download(m.dmg_url, dmg, +m.dmg_size);
  }

  C.step('verify');
  const size = fs.statSync(dmg).size;
  if (size !== +m.dmg_size) fail('size ' + size + ' != ' + m.dmg_size);
  const h = await sha256(dmg);
  if (h !== m.dmg_sha256.toLowerCase()) fail('SHA-256 mismatch: ' + h);
  C.ok('size and SHA-256 match the manifest');

  C.step('extract');
  const mnt = path.join(work, 'mnt'); fs.mkdirSync(mnt);
  const at = C.capture('hdiutil', ['attach', '-nobrowse', '-readonly', '-noautoopen', '-mountpoint', mnt, dmg]);
  if (at.code !== 0) fail('hdiutil attach: ' + at.out);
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
      const d = C.capture('ditto', [path.join(res, r), path.join(part, r)]);
      if (d.code !== 0) fail('ditto ' + r + ': ' + d.out);
    }
  } finally {
    const dt = C.capture('hdiutil', ['detach', mnt]);
    if (dt.code !== 0) C.capture('hdiutil', ['detach', '-force', mnt]);
  }
  C.capture('xattr', ['-dr', 'com.apple.quarantine', part]); // harmless when nothing is set
  fs.renameSync(part, dst);
  if (!C.hasTree(dst)) fail('the extracted tree is incomplete: ' + dst);
  fs.writeFileSync(path.join(dst, 'prepared-from.txt'), 'platform=' + m.platform + '\nversion=' + m.version + '\ndmg_sha256=' + m.dmg_sha256 + '\n');
  fs.rmSync(work, { recursive: true, force: true });
  C.ok('editor tree: ' + dst);
}

(async () => {
  if (C.WIN) {
    const ps1 = path.join(old, 'tools', 'bootstrap.ps1');
    if (!fs.existsSync(ps1)) fail('old repo not found at ' + old + ' (clone https://github.com/jejezz/daylight-office-family next to this repo)');
    if (C.hasTree(dst)) { C.ok('editor tree already present: ' + dst); return; }
    if (a.flags.has('check-only')) { console.log('  missing: editor tree ' + dst); process.exit(1); }
    if (!a.flags.has('download')) { console.log('Re-run with --download: the old repo bootstrap downloads the pinned installer (about 300 MB).'); process.exit(2); }
    process.exit(C.run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1]));
  } else if (C.MAC) {
    if (process.arch !== 'arm64') fail('only Apple Silicon (arm64) is prepared so far');
    await mac();
  } else fail('unsupported OS: ' + process.platform);
})().catch((e) => fail(e.message));
