'use strict';
// Developer ID signing and notarization of the macOS package (used by scripts/distro.js).
// Without them Gatekeeper refuses a downloaded app ("Apple could not verify ... is free of malware").
// Identity : DAYLIGHT_SIGN_IDENTITY, else the first "Developer ID Application" of the keychain, else ad hoc ('-').
// Notary   : APPLE_ID + APPLE_ID_PASSWORD (app-specific password) + APPLE_TEAM_ID (CI), else the keychain profile
//            DAYLIGHT_NOTARY_PROFILE (default 'daylight-notary', made once with: xcrun notarytool store-credentials).
const fs = require('fs');
const path = require('path');
const C = require('./common.js');

const ENTITLEMENTS = path.join(__dirname, 'mac-entitlements.plist');

function identity() {
  if (process.env.DAYLIGHT_SIGN_IDENTITY) return process.env.DAYLIGHT_SIGN_IDENTITY;
  const m = /"(Developer ID Application: [^"]+)"/.exec(C.capture('security', ['find-identity', '-v', '-p', 'codesigning']).out);
  return m ? m[1] : '-';
}

// 'exe' (a program, gets the entitlements), 'lib' (any other Mach-O) or '' (not code), from the file header
function machKind(file) {
  const b = Buffer.alloc(16);
  const fd = fs.openSync(file, 'r');
  const n = fs.readSync(fd, b, 0, 16, 0);
  fs.closeSync(fd);
  if (n < 16) return '';
  if (b.readUInt32LE(0) === 0xfeedfacf) return b.readUInt32LE(12) === 2 ? 'exe' : 'lib'; // thin 64-bit; filetype 2 = MH_EXECUTE
  // universal file; Java .class files share the magic, their next number (the version) is far above any architecture count
  return b.readUInt32BE(0) === 0xcafebabe && b.readUInt32BE(4) < 20 ? 'lib' : '';
}

// Signing order is inside out: a bundle's signature seals what is in it. codesign --deep is not enough here, it does not
// look for code under Contents/Resources (x2t and its frameworks), and the notary service rejects any unsigned program.
function signApp(appDir, id) {
  const files = [], bundles = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { walk(p); if (/\.(app|framework)$/.test(e.name)) bundles.push(p); }
      else if (e.isFile()) { const kind = machKind(p); if (kind) files.push({ p, kind }); } // symlinks are skipped
    }
  })(appDir);
  bundles.push(appDir);
  // the main program of a bundle is signed together with its bundle
  const mains = new Set();
  for (const b of bundles) {
    const name = path.basename(b).replace(/\.(app|framework)$/, '');
    mains.add(b.endsWith('.app') ? path.join(b, 'Contents', 'MacOS', name) : path.join(b, 'Versions', 'A', name));
  }
  const sign = (target, entitled) => {
    const args = ['--force', '--sign', id];
    if (id !== '-') { // hardened runtime + secure timestamp: both required for notarization
      args.push('--options', 'runtime', '--timestamp');
      if (entitled) args.push('--entitlements', ENTITLEMENTS);
    }
    const r = C.capture('codesign', args.concat(target));
    if (r.code !== 0) throw new Error('codesign ' + path.relative(appDir, target) + ': ' + r.out.trim().slice(0, 300));
  };
  const depth = (p) => p.split(path.sep).length;
  const loose = files.filter((f) => !mains.has(f.p)).sort((x, y) => depth(y.p) - depth(x.p));
  for (const f of loose) sign(f.p, f.kind === 'exe');
  for (const b of bundles.slice().sort((x, y) => depth(y) - depth(x))) sign(b, b.endsWith('.app'));
  const v = C.capture('codesign', ['--verify', '--deep', '--strict', appDir]);
  if (v.code !== 0) throw new Error('codesign verify: ' + v.out.trim().slice(0, 300));
  return loose.length + bundles.length;
}

// arguments that give notarytool its credentials, or null when there are none
function notaryAuth() {
  const e = process.env;
  if (e.APPLE_ID && e.APPLE_ID_PASSWORD && e.APPLE_TEAM_ID) return ['--apple-id', e.APPLE_ID, '--password', e.APPLE_ID_PASSWORD, '--team-id', e.APPLE_TEAM_ID];
  const auth = ['--keychain-profile', e.DAYLIGHT_NOTARY_PROFILE || 'daylight-notary'];
  return C.capture('xcrun', ['notarytool', 'history'].concat(auth)).code === 0 ? auth : null;
}

// sign the dmg, send it to Apple, wait for the answer and attach the ticket to the file (so it also opens offline)
function notarize(dmg, id, auth) {
  const must = (r, what) => { if (r.code !== 0) throw new Error(what + ': ' + r.out.trim().slice(0, 500)); return r; };
  must(C.capture('codesign', ['--force', '--sign', id, '--timestamp', dmg]), 'codesign dmg');
  const r = C.capture('xcrun', ['notarytool', 'submit', dmg, '--wait', '--output-format', 'json'].concat(auth));
  let res = {};
  try { res = JSON.parse(r.out.slice(r.out.indexOf('{'), r.out.lastIndexOf('}') + 1)); } catch (e) { /* reported below */ }
  if (res.status !== 'Accepted') {
    const log = res.id ? C.capture('xcrun', ['notarytool', 'log', res.id].concat(auth)).out : r.out;
    throw new Error('notarization ' + (res.status || 'failed') + ': ' + log.trim().slice(0, 3000));
  }
  must(C.capture('xcrun', ['stapler', 'staple', dmg]), 'stapler staple');
  must(C.capture('spctl', ['-a', '-t', 'open', '--context', 'context:primary-signature', '-v', dmg]), 'Gatekeeper check');
}

module.exports = { identity, machKind, signApp, notaryAuth, notarize };
