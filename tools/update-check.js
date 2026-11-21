'use strict';
// Headless check of the update logic (app/updater.js): version order, server address rules, the answers of the server API,
// the safety rules (https only, same host, size + sha256), resumable download, state file. A fake fetch is used, so no network
// is needed; the last block asks the real server for a short answer when it can be reached. Usage: node tools/update-check.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const U = require('../app/updater.js');
const brand = require('../app/brand.json');
const T = require('../app/update-text.js');

let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const SERVER = 'https://srv.example.org/repos';
const base = { server: SERVER, version: '0.1.0', platform: 'win32', arch: 'x64', channel: 'stable' };
const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'content-type': 'application/json' } });
const data = Buffer.alloc(300000, 7); data[5] = 9;
const sha = crypto.createHash('sha256').update(data).digest('hex');
const asset = { name: 'DaylightOffice-Setup-0.2.0.exe', url: SERVER + '/dl/daylight-office/0.2.0/DaylightOffice-Setup-0.2.0.exe', size: data.length, sha256: sha };
const avail = { app: 'daylight-office', current: '0.1.0', updateAvailable: true, latest: '0.2.0', tag: 'v0.2.0', notes: 'a\nb', releaseUrl: SERVER + '/#daylight-office', asset };
const rejects = async (p) => { try { await p; return null; } catch (e) { return e.code || 'error'; } };
const withAsset = (o) => Object.assign({}, avail, { asset: Object.assign({}, asset, o) });

(async () => {
  // ---- versions ----
  const c = U.compareVersions;
  expect('compare: numeric not textual (0.10.0 > 0.9.0)', c('0.9.0', '0.10.0') === -1 && c('1.2.3', '1.2.3') === 0 && c('2.0.0', '1.99.99') === 1);
  expect('compare: v prefix and +build ignored', c('v1.2.3', '1.2.3+4') === 0);
  expect('compare: a release is higher than its pre-release; beta.2 < beta.10', c('1.0.0-beta.1', '1.0.0') === -1 && c('1.0.0', '1.0.0-beta.1') === 1 && c('1.0.0-beta.2', '1.0.0-beta.10') === -1);
  expect('compare: garbage -> null', c('abc', '1.0.0') === null && c('1.0', '1.0.0') === null && c('', '') === null);
  // ---- server address ----
  expect('server: https accepted, trailing slash removed', U.normalizeServer(SERVER + '/') === SERVER);
  for (const badUrl of ['http://srv.example.org/repos', 'file:///c:/x', 'javascript:alert(1)', 'ftp://a/b', '', 'not a url', 'https://user:pw@srv.example.org/']) {
    expect('server refused: ' + JSON.stringify(badUrl), (await rejects(Promise.resolve().then(() => U.normalizeServer(badUrl)))) === 'bad-server');
  }
  expect('server: brand.json has an https update server', /^https:\/\//.test(U.serverFrom(brand, {})), brand.update && brand.update.server);
  expect('server: environment override (https only)', U.serverFrom(brand, { DAYLIGHT_UPDATE_SERVER: SERVER }) === SERVER
    && (await rejects(Promise.resolve().then(() => U.serverFrom(brand, { DAYLIGHT_UPDATE_SERVER: 'http://x' })))) === 'bad-server');
  const u = new URL(U.checkUrl(SERVER, base));
  expect('check url: app/version/os/arch, no channel for stable', u.pathname === '/repos/api/update' && u.searchParams.get('app') === 'daylight-office' && u.searchParams.get('version') === '0.1.0'
    && u.searchParams.get('os') === 'windows' && u.searchParams.get('arch') === 'x64' && !u.searchParams.has('channel'));
  const um = new URL(U.checkUrl(SERVER, Object.assign({}, base, { platform: 'darwin', arch: 'arm64', channel: 'beta' })));
  expect('check url: darwin -> macos, beta channel', um.searchParams.get('os') === 'macos' && um.searchParams.get('arch') === 'arm64' && um.searchParams.get('channel') === 'beta');

  // ---- check(): answers of the server ----
  const ck = (body, status, o) => U.check(Object.assign({}, base, o), async () => json(body, status));
  let r = await ck(avail);
  expect('check: update available -> info with asset', r.status === 'update' && r.info.latest === '0.2.0' && r.info.asset.sha256 === sha && r.info.notes === 'a\nb');
  expect('check: latest', (await ck({ app: 'daylight-office', current: '0.1.0', updateAvailable: false, latest: '0.1.0' })).status === 'latest');
  expect('check: no-release', (await ck({ updateAvailable: false, latest: null, reason: 'no-release' })).status === 'none');
  expect('check: prerelease-only', (await ck({ updateAvailable: false, latest: '0.3.0-beta.1', reason: 'prerelease-only' })).status === 'prerelease-only');
  r = await ck(Object.assign({}, avail, { asset: null, reason: 'no-asset-for-platform' }));
  expect('check: no asset for this platform -> release page', r.status === 'no-asset' && r.releaseUrl === avail.releaseUrl);
  r = await ck(withAsset({ sha256: undefined }));
  expect('check: no sha256 -> never automatic, release page only', r.status === 'no-asset' && r.releaseUrl === avail.releaseUrl);
  expect('check: server says update but it is not higher -> latest (second semver check)', (await ck(avail, 200, { version: '0.2.0' })).status === 'latest');
  expect('check: app higher than server -> no downgrade', (await ck(avail, 200, { version: '0.3.0' })).status === 'latest');
  expect('check: asset on another host refused', (await rejects(ck(withAsset({ url: 'https://evil.example.com/x.exe' })))) === 'host');
  expect('check: asset over http refused', (await rejects(ck(withAsset({ url: 'http://srv.example.org/repos/x.exe' })))) === 'host');
  expect('check: file name with a path refused', (await rejects(ck(withAsset({ name: '..\\evil.exe' })))) === 'server');
  expect('check: javascript: releaseUrl dropped', (await ck(Object.assign({}, avail, { releaseUrl: 'javascript:alert(1)', asset: null, reason: 'no-asset-for-platform' }))).releaseUrl === '');
  expect('check: 400 / 404 -> client error', (await rejects(ck({ error: 'x' }, 400))) === 'client' && (await rejects(ck({ error: 'x' }, 404))) === 'client');
  expect('check: 502 / 503 -> server error', (await rejects(ck({}, 502))) === 'server' && (await rejects(ck({}, 503))) === 'server');
  expect('check: network error -> network', (await rejects(U.check(base, async () => { throw new TypeError('fetch failed'); }))) === 'network');
  expect('check: not JSON -> server error', (await rejects(U.check(base, async () => new Response('<html>', { status: 200 })))) === 'server');
  expect('check: http server refused before any request', (await rejects(U.check(Object.assign({}, base, { server: 'http://srv.example.org' }), async () => { throw new Error('must not be called'); }))) === 'bad-server');

  // ---- download ----
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dlo-update-'));
  const info = (await ck(avail)).info;
  const serve = (buf, opt) => async (url, init) => {
    const h = (init && init.headers) || {};
    const o = opt || {};
    if (o.log) o.log.push(h);
    if (o.status) return new Response('', { status: o.status, headers: o.retry ? { 'retry-after': '30' } : {} });
    let from = 0, st = 200;
    const m = /^bytes=(\d+)-$/.exec(h.range || '');
    if (m && !o.ignoreRange && (!h['if-range'] || h['if-range'] === '"v1"')) { from = +m[1]; st = 206; }
    let sent = false;
    const body = o.cutAt ? buf.subarray(from, o.cutAt) : buf.subarray(from);
    const resp = new Response(new ReadableStream({ pull(ctl) { if (sent) { if (o.cutAt) ctl.error(new TypeError('terminated')); else ctl.close(); return; } sent = true; ctl.enqueue(new Uint8Array(body)); } }), { status: st, headers: { etag: '"v1"' } });
    Object.defineProperty(resp, 'url', { value: o.finalUrl || url });
    return resp;
  };
  let seen = 0;
  const file = await U.download(info, SERVER, dir, (g) => { seen = g; }, serve(data));
  expect('download: file verified and renamed, no .part left', fs.existsSync(file) && path.basename(file) === asset.name && !fs.existsSync(file + '.part') && fs.statSync(file).size === data.length && seen === data.length);
  fs.rmSync(file);
  // interrupted, then resumed with Range + If-Range
  expect('download: interrupted -> network error, .part kept', (await rejects(U.download(info, SERVER, dir, null, serve(data, { cutAt: 100000 })))) === 'network'
    && fs.statSync(path.join(dir, asset.name + '.part')).size === 100000);
  const log = [];
  const file2 = await U.download(info, SERVER, dir, null, serve(data, { log }));
  expect('download: resumed with Range and If-Range, result verified', log[0].range === 'bytes=100000-' && log[0]['if-range'] === '"v1"' && fs.statSync(file2).size === data.length);
  fs.rmSync(file2);
  // the file changed on the server (If-Range does not match -> 200): start again from zero, still correct
  fs.writeFileSync(path.join(dir, asset.name + '.part'), data.subarray(0, 5000)); fs.writeFileSync(path.join(dir, asset.name + '.part.etag'), '"old"');
  const file3 = await U.download(info, SERVER, dir, null, serve(data));
  expect('download: file changed on the server (200 instead of 206) -> restart, result verified', fs.statSync(file3).size === data.length);
  fs.rmSync(file3);
  // verification
  const wrong = Buffer.from(data); wrong[100] ^= 1;
  expect('download: same size, different content -> verify error, file deleted', (await rejects(U.download(info, SERVER, dir, null, serve(wrong)))) === 'verify' && fs.readdirSync(dir).length === 0);
  expect('download: wrong size -> verify error, nothing left', (await rejects(U.download(info, SERVER, dir, null, serve(data.subarray(0, 1000))))) === 'verify' && fs.readdirSync(dir).length === 0);
  expect('download: 503 busy -> busy', (await rejects(U.download(info, SERVER, dir, null, serve(data, { status: 503, retry: true })))) === 'busy');
  expect('download: 404 -> network error', (await rejects(U.download(info, SERVER, dir, null, serve(data, { status: 404 })))) === 'network');
  expect('download: redirect to another host refused', (await rejects(U.download(info, SERVER, dir, null, serve(data, { finalUrl: 'https://evil.example.com/a.exe' })))) === 'host' && !fs.existsSync(path.join(dir, asset.name)));
  const evil = { asset: Object.assign({}, asset, { url: 'https://evil.example.com/a.exe' }) };
  expect('download: asset on another host refused before any request', (await rejects(U.download(evil, SERVER, dir, null, async () => { throw new Error('must not be called'); }))) === 'host');
  U.cleanOld(dir, 'keep.exe');
  fs.rmSync(dir, { recursive: true, force: true });

  // ---- state ----
  const sf = path.join(os.tmpdir(), 'dlo-update-state-' + process.pid + '.json');
  const defaults = JSON.stringify({ lastCheck: 0, skip: '', channel: 'stable', auto: true });
  expect('state: defaults when the file is missing', JSON.stringify(U.loadState(sf)) === defaults);
  U.saveState(sf, { lastCheck: 1000, skip: '0.2.0', channel: 'beta', auto: false });
  const st = U.loadState(sf);
  expect('state: saved and read back', st.lastCheck === 1000 && st.skip === '0.2.0' && st.channel === 'beta' && st.auto === false);
  fs.writeFileSync(sf, '{"skip":"<script>","channel":"evil","lastCheck":"x"}');
  expect('state: damaged values fall back to defaults', JSON.stringify(U.loadState(sf)) === defaults);
  fs.writeFileSync(sf, 'not json'); expect('state: damaged file -> defaults', U.loadState(sf).channel === 'stable');
  fs.rmSync(sf, { force: true });
  const day = U.CHECK_INTERVAL_MS;
  expect('auto check: due after 24 h, not before, never when switched off', U.autoDue({ auto: true, lastCheck: 0 }, day) && !U.autoDue({ auto: true, lastCheck: 1 }, day) && !U.autoDue({ auto: false, lastCheck: 0 }, 9 * day));
  expect('skip: only the skipped version is quiet', U.isSkipped({ skip: '0.2.0' }, '0.2.0') && !U.isSkipped({ skip: '0.2.0' }, '0.3.0') && !U.isSkipped({ skip: '' }, '0.2.0'));

  // ---- service (state machine used by the About window and the automatic check) ----
  {
    const S = require('../app/update-service.js');
    const sdir = fs.mkdtempSync(path.join(os.tmpdir(), 'dlo-svc-'));
    const mk = (extra) => {
      const calls = { opened: [], ext: [], quit: 0, states: [] };
      const d = Object.assign({ server: SERVER, version: '0.1.0', platform: 'win32', arch: 'x64', stateFile: path.join(sdir, 'state.json'), dir: path.join(sdir, 'dl'),
        fetchFn: async (url) => (/\/api\/update/.test(url) ? json(avail) : serve(data)(url, {})), openPath: async (f) => { calls.opened.push(f); return ''; },
        openExternal: (u) => calls.ext.push(u), quit: () => { calls.quit++; }, log: () => {}, onState: (s) => calls.states.push(s.phase) }, extra);
      return { svc: S.createService(d), calls };
    };
    let { svc, calls } = mk();
    expect('service: manual check -> available, state pushed to the window', (await svc.check()) && svc.getState().phase === 'available' && calls.states.includes('checking'));
    expect('service: nothing is downloaded before the user agrees', !fs.existsSync(path.join(sdir, 'dl')) && !(await svc.install()));
    expect('service: download -> ready (verified)', (await svc.startDownload()) && svc.getState().phase === 'ready' && calls.states.includes('downloading'));
    expect('service: install opens the file through the shell and then quits (Windows)', (await svc.install()) && calls.opened.length === 1 && calls.opened[0].endsWith(asset.name) && calls.quit === 1);
    ({ svc, calls } = mk({ platform: 'darwin' }));
    await svc.check(); await svc.startDownload(); await svc.install();
    expect('service: macOS opens the DMG and does not quit', calls.opened.length === 1 && calls.quit === 0);
    ({ svc, calls } = mk({ openPath: async () => 'no association' }));
    await svc.check(); await svc.startDownload();
    expect('service: the shell cannot open the file -> error state with the file path, no quit', !(await svc.install()) && svc.getState().error.code === 'open' && calls.quit === 0);
    ({ svc, calls } = mk({ fetchFn: async (url) => (/\/api\/update/.test(url) ? json(avail) : serve(wrong)(url, {})) }));
    await svc.check();
    expect('service: wrong checksum -> error verify, installer never opened', !(await svc.startDownload()) && svc.getState().error.code === 'verify' && calls.opened.length === 0);
    // automatic check
    fs.rmSync(path.join(sdir, 'state.json'), { force: true });
    ({ svc, calls } = mk());
    const t0 = Date.now();
    expect('auto: first run asks (update available)', (await svc.autoCheck(t0)) !== null);
    expect('auto: second run within 24 h does not even ask the server', (await svc.autoCheck(t0 + 1000)) === null);
    svc.skip();
    expect('auto: skipped version stays quiet after 24 h, a manual check still shows it', (await svc.autoCheck(t0 + 2 * U.CHECK_INTERVAL_MS)) === null && (await svc.check()) && svc.getState().phase === 'available');
    ({ svc, calls } = mk({ fetchFn: async () => { throw new TypeError('fetch failed'); } }));
    expect('auto: network error is silent (no error state)', (await svc.autoCheck(Date.now() + 9 * U.CHECK_INTERVAL_MS)) === null && svc.getState().phase === 'idle');
    expect('manual: network error is shown', (await svc.check()) === null && svc.getState().phase === 'error' && svc.getState().error.code === 'network');
    svc.setOption('auto', false);
    expect('auto off: never checks', (await svc.autoCheck(Date.now() + 99 * U.CHECK_INTERVAL_MS)) === null && U.loadState(path.join(sdir, 'state.json')).auto === false);
    svc.setOption('channel', 'beta'); svc.setOption('channel', 'junk');
    expect('options: unknown channel value -> stable', U.loadState(path.join(sdir, 'state.json')).channel === 'stable');
    fs.rmSync(sdir, { recursive: true, force: true });
  }

  // ---- texts ----
  const keys = Object.keys(T.EN);
  expect('texts: ko complete, other languages fall back to English', keys.every((k) => T.textsFor('ko-KR')[k] && T.textsFor('pt-BR')[k] === T.EN[k]) && T.textsFor('ko-KR').uCheck !== T.EN.uCheck);
  expect('texts: ko keeps the placeholders of English', keys.every((k) => (T.EN[k].match(/\{[a-zA-Z]+\}/g) || []).every((p) => T.TEXTS.ko[k].includes(p))));

  // ---- the real server (skipped when it cannot be reached) ----
  try {
    const server = U.serverFrom(brand, {});
    const rr = await U.check(Object.assign({}, base, { server, version: '0.0.1' }));
    expect('real server: 0.0.1 gets an update with a verifiable asset on the same host', rr.status === 'update' && /^[0-9a-f]{64}$/.test(rr.info.asset.sha256) && rr.info.asset.size > 1e6, rr.status);
    expect('real server: 99.0.0 gets no update', (await U.check(Object.assign({}, base, { server, version: '99.0.0' }))).status === 'latest');
  } catch (e) { console.log('SKIP real server: ' + e.message); }

  console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
  process.exit(bad ? 1 : 0);
})();
