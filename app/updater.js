'use strict';
// Update logic (no Electron dependency, so tools/update-check.js can test it headless).
// The server only ANNOUNCES a new version; downloading, verifying and installing is done here. This is a remote-code-execution path,
// so the rules are strict: https only, the file must come from the same host as the configured server, and size AND sha256 must match.
// Flow: check() -> (user agrees) -> download() -> (user starts the installer) -> main.js opens the file.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const APP_ID = 'daylight-office';
const CHECK_INTERVAL_MS = 24 * 3600 * 1000; // automatic check at most once a day
const CHECK_TIMEOUT_MS = 10000;
const OS_NAME = { darwin: 'macos', win32: 'windows', linux: 'linux' };

class UpdateError extends Error { constructor(code, msg) { super(msg || code); this.code = code; } }

// ---- version ----
// "1.2.3", "v1.2.3", "1.2.3-beta.1", "1.2.3+4" (build number ignored) -> {n:[1,2,3], pre:['beta',1]} or null
function parseVersion(s) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(String(s || '').trim());
  if (!m) return null;
  return { n: [+m[1], +m[2], +m[3]], pre: m[4] ? m[4].split('.').map((x) => (/^\d+$/.test(x) ? +x : x)) : [] };
}
// semver order: -1 / 0 / 1; a release is higher than its own pre-release; null when either is not a version
function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) return null;
  for (let i = 0; i < 3; i++) if (x.n[i] !== y.n[i]) return x.n[i] < y.n[i] ? -1 : 1;
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : (x.pre.length ? -1 : 1);
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i], q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    if (typeof p === 'number' && typeof q === 'number') return p < q ? -1 : 1;
    if (typeof p === 'number') return -1; // numbers sort before words
    if (typeof q === 'number') return 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

// ---- server address ----
// https only; anything else (http, file, javascript, garbage) is refused. Returns the URL without a trailing slash.
function normalizeServer(s) {
  let u;
  try { u = new URL(String(s || '').trim()); } catch (e) { throw new UpdateError('bad-server', 'update server is not a URL'); }
  if (u.protocol !== 'https:' || u.username || u.password) throw new UpdateError('bad-server', 'update server must be https');
  return u.origin + u.pathname.replace(/\/+$/, '');
}
function serverFrom(brand, env) {
  const e = env && env.DAYLIGHT_UPDATE_SERVER;
  return normalizeServer(e || (brand && brand.update && brand.update.server) || '');
}

function checkUrl(server, o) {
  const q = new URLSearchParams({ app: APP_ID, version: o.version, os: OS_NAME[o.platform] || o.platform, arch: o.arch });
  if (o.channel === 'beta') q.set('channel', 'beta');
  return normalizeServer(server) + '/api/update?' + q.toString();
}

// ---- check ----
// Result: {status:'update', info} | {status:'latest'|'none'|'prerelease-only', latest} | {status:'no-asset', releaseUrl, latest}
// Throws UpdateError for network / server problems (the caller decides whether to show them).
async function check(o, fetchFn) {
  const f = fetchFn || fetch;
  const url = checkUrl(o.server, o); // throws bad-server for anything but https
  let r;
  try { r = await f(url, { signal: AbortSignal.timeout(CHECK_TIMEOUT_MS), headers: { accept: 'application/json' } }); }
  catch (e) { throw new UpdateError('network', e && e.message); }
  if (r.status === 400 || r.status === 404) throw new UpdateError('client', 'update check ' + r.status);
  if (!r.ok) throw new UpdateError('server', 'update check ' + r.status);
  let j;
  try { j = await r.json(); } catch (e) { throw new UpdateError('server', 'update check: not JSON'); }
  if (!j || typeof j !== 'object') throw new UpdateError('server', 'update check: bad answer');
  if (j.updateAvailable !== true) {
    return { status: j.reason === 'no-release' ? 'none' : (j.reason === 'prerelease-only' ? 'prerelease-only' : 'latest'), latest: j.latest || null };
  }
  // the app compares once more itself: never offer the same or an older version
  const cmp = compareVersions(o.version, j.latest);
  if (cmp === null) throw new UpdateError('server', 'update check: bad version ' + j.latest);
  if (cmp >= 0) return { status: 'latest', latest: j.latest };
  const releaseUrl = /^https:\/\//.test(String(j.releaseUrl || '')) ? j.releaseUrl : '';
  const a = j.asset;
  if (j.reason === 'no-asset-for-platform' || !a) return { status: 'no-asset', releaseUrl, latest: j.latest };
  // no checksum -> no automatic install, only the release page
  if (!/^[0-9a-f]{64}$/.test(String(a.sha256 || '')) || !Number.isSafeInteger(a.size) || a.size <= 0) return { status: 'no-asset', releaseUrl, latest: j.latest };
  let au;
  try { au = new URL(String(a.url)); } catch (e) { throw new UpdateError('server', 'update check: bad asset url'); }
  if (au.protocol !== 'https:' || au.host !== new URL(normalizeServer(o.server)).host) throw new UpdateError('host', 'asset is not on the update server');
  if (!/^[A-Za-z0-9._-]+$/.test(String(a.name || ''))) throw new UpdateError('server', 'update check: bad file name');
  return {
    status: 'update',
    info: { latest: j.latest, tag: j.tag || '', publishedAt: j.publishedAt || '', notes: typeof j.notes === 'string' ? j.notes : '', releaseUrl,
      asset: { name: a.name, url: au.toString(), size: a.size, sha256: a.sha256 } },
  };
}

// ---- download (resumable) + verification ----
function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file).on('data', (c) => h.update(c)).on('error', reject).on('end', () => resolve(h.digest('hex')));
  });
}
// Saves into dir/<name>.part (resumed with Range + If-Range when it is there), verifies size and sha256, renames to dir/<name>.
// A file that fails verification is deleted. onProgress(got, total). opts.signal cancels (the .part is kept for the next try).
async function download(info, server, dir, onProgress, fetchFn, opts) {
  const f = fetchFn || fetch;
  const a = info.asset;
  const host = new URL(normalizeServer(server)).host;
  if (new URL(a.url).protocol !== 'https:' || new URL(a.url).host !== host) throw new UpdateError('host', 'asset is not on the update server');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, path.basename(a.name));
  const part = file + '.part';
  const etagFile = part + '.etag';
  let have = 0;
  try { have = fs.statSync(part).size; } catch (e) { have = 0; }
  if (have > a.size) { fs.rmSync(part, { force: true }); have = 0; }
  const headers = {};
  if (have > 0) {
    headers.range = 'bytes=' + have + '-';
    try { headers['if-range'] = fs.readFileSync(etagFile, 'utf8'); } catch (e) { fs.rmSync(part, { force: true }); have = 0; delete headers.range; }
  }
  let r;
  try { r = await f(a.url, { headers, signal: opts && opts.signal }); } catch (e) { throw new UpdateError('network', e && e.message); }
  if (r.status === 503) throw new UpdateError('busy', 'server is busy (Retry-After ' + (r.headers.get('retry-after') || '?') + ')');
  if (r.status === 416) { fs.rmSync(part, { force: true }); fs.rmSync(etagFile, { force: true }); throw new UpdateError('network', 'range not satisfiable, try again'); }
  if (!r.ok) throw new UpdateError('network', 'download ' + r.status);
  if (new URL(r.url || a.url).host !== host) throw new UpdateError('host', 'redirected away from the update server');
  const resumed = r.status === 206 && have > 0;
  if (!resumed) have = 0; // 200: the server sent everything (file changed, or no Range support)
  const etag = r.headers.get('etag');
  if (etag) fs.writeFileSync(etagFile, etag);
  const out = fs.createWriteStream(part, { flags: resumed ? 'a' : 'w', mode: 0o600 });
  let got = have;
  try {
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!out.write(value)) await new Promise((res) => out.once('drain', res));
      got += value.length;
      if (onProgress) onProgress(got, a.size);
    }
    await new Promise((res, rej) => { out.on('error', rej); out.end(res); });
  } catch (e) {
    await new Promise((res) => out.end(res)); // flush what arrived
    throw new UpdateError(e && e.name === 'AbortError' ? 'aborted' : 'network', e && e.message); // keep the .part: the next try resumes
  }
  const size = fs.statSync(part).size;
  if (size !== a.size || (await sha256File(part)) !== a.sha256) {
    fs.rmSync(part, { force: true }); fs.rmSync(etagFile, { force: true });
    throw new UpdateError('verify', 'size or SHA-256 does not match');
  }
  fs.rmSync(etagFile, { force: true });
  fs.rmSync(file, { force: true });
  fs.renameSync(part, file);
  return file;
}

// ---- small state file (last check, skipped version, channel, automatic check on/off) ----
const DEFAULT_STATE = { lastCheck: 0, skip: '', channel: 'stable', auto: true };
function loadState(file) {
  let j = {};
  try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { j = {}; }
  const s = Object.assign({}, DEFAULT_STATE);
  if (Number.isFinite(j.lastCheck)) s.lastCheck = j.lastCheck;
  if (typeof j.skip === 'string' && parseVersion(j.skip)) s.skip = j.skip;
  if (j.channel === 'beta') s.channel = 'beta';
  if (j.auto === false) s.auto = false;
  return s;
}
function saveState(file, s) { try { fs.writeFileSync(file, JSON.stringify(s)); } catch (e) { /* not fatal */ } }
// automatic check: on, not within 24 h of the last one
function autoDue(s, now) { return s.auto && now - s.lastCheck >= CHECK_INTERVAL_MS; }
// automatic check stays quiet about a version the user skipped (a manual check ignores this)
function isSkipped(s, latest) { return !!s.skip && compareVersions(latest, s.skip) === 0; }

// old installers of earlier updates (the temp folder of the app only)
function cleanOld(dir, keepPrefix) { // keeps <name>, <name>.part and <name>.part.etag of the file being fetched
  try { for (const n of fs.readdirSync(dir)) if (!n.startsWith(keepPrefix)) fs.rmSync(path.join(dir, n), { force: true }); } catch (e) { /* none */ }
}

module.exports = { APP_ID, CHECK_INTERVAL_MS, UpdateError, parseVersion, compareVersions, normalizeServer, serverFrom, checkUrl, check, download,
  sha256File, loadState, saveState, autoDue, isSkipped, cleanOld, OS_NAME };
