'use strict';
// State machine of the update feature (no Electron dependency: main.js passes shell / quit / paths in, tools/update-check.js passes fakes).
// phases: idle | checking | latest | none | prerelease | available | noasset | downloading | verifying | ready | error
// The About window shows this state (pushed through onState); the automatic check only returns the info so main.js can ask the user.
const path = require('path');
const U = require('./updater.js');

// d: {server, version, platform, arch, stateFile, dir, fetchFn?, openPath(file)->Promise<'' | error text>, openExternal(url), quit(), log(s), onState(state)}
function createService(d) {
  const log = d.log || (() => {});
  let st = U.loadState(d.stateFile);
  let state = { phase: 'idle', current: d.version };
  let busy = false;
  let abort = null;
  let file = '';

  const set = (patch) => { state = Object.assign({}, state, patch); if (d.onState) d.onState(snapshot()); return state; };
  const snapshot = () => Object.assign({}, state, { options: { auto: st.auto, channel: st.channel }, platform: d.platform });
  const fail = (e) => {
    log('update: error ' + (e && e.code) + ' ' + (e && e.message));
    return set({ phase: 'error', error: { code: (e && e.code) || 'other', message: String((e && e.message) || e) } });
  };
  const opts = () => ({ server: d.server, version: d.version, platform: d.platform, arch: d.arch, channel: st.channel });
  const remember = () => { st.lastCheck = Date.now(); U.saveState(d.stateFile, st); };

  // manual: always runs and always shows a result. Returns the check result (or null when it failed / was busy).
  async function check() {
    if (busy || state.phase === 'downloading' || state.phase === 'verifying') return null;
    busy = true;
    set({ phase: 'checking', error: null, info: null });
    try {
      const r = await U.check(opts(), d.fetchFn);
      remember();
      log('update: check -> ' + r.status + (r.info ? ' ' + r.info.latest : (r.latest ? ' (latest ' + r.latest + ')' : '')));
      if (r.status === 'update') set({ phase: 'available', info: r.info, latest: r.info.latest });
      else if (r.status === 'no-asset') set({ phase: 'noasset', latest: r.latest, releaseUrl: r.releaseUrl });
      else set({ phase: r.status === 'prerelease-only' ? 'prerelease' : r.status, latest: r.latest });
      return r;
    } catch (e) { fail(e); return null; } finally { busy = false; }
  }

  // automatic: only when due, never shows an error, stays quiet for a skipped version. Returns info when the user should be asked, else null.
  async function autoCheck(now) {
    if (!U.autoDue(st, now === undefined ? Date.now() : now) || busy) return null;
    busy = true;
    try {
      const r = await U.check(opts(), d.fetchFn);
      remember();
      log('update: auto check -> ' + r.status);
      if (r.status !== 'update' || U.isSkipped(st, r.info.latest)) return null;
      set({ phase: 'available', info: r.info, latest: r.info.latest, error: null });
      return r.info;
    } catch (e) { log('update: auto check failed quietly: ' + (e && e.code) + ' ' + (e && e.message)); return null; } finally { busy = false; }
  }

  async function startDownload() {
    if (state.phase !== 'available' || !state.info || busy) return false;
    busy = true;
    abort = new AbortController();
    set({ phase: 'downloading', got: 0, total: state.info.asset.size, error: null });
    try {
      U.cleanOld(d.dir, path.basename(state.info.asset.name));
      let last = 0;
      file = await U.download(state.info, d.server, d.dir, (got, total) => {
        const now = Date.now();
        if (got < total && now - last < 200) return; // the window is not repainted more than 5 times a second
        last = now;
        set({ phase: got >= total ? 'verifying' : 'downloading', got, total });
      }, d.fetchFn, { signal: abort.signal });
      log('update: downloaded and verified ' + file);
      set({ phase: 'ready', file });
      return true;
    } catch (e) {
      if (e && e.code === 'aborted') { set({ phase: 'available', error: null }); return false; }
      fail(e); return false;
    } finally { busy = false; abort = null; }
  }
  function cancel() { if (abort) abort.abort(); }

  // starts the installer (Windows: the shell opens it, so UAC works; the program ends) or opens the DMG (macOS: the program stays)
  async function install() {
    if (state.phase !== 'ready' || !file) return false;
    const err = await d.openPath(file);
    if (err) { log('update: cannot open ' + file + ': ' + err); set({ phase: 'error', error: { code: 'open', message: file } }); return false; }
    log('update: opened ' + file);
    if (d.platform === 'win32') d.quit();
    return true;
  }

  function releasePage() {
    const url = (state.info && state.info.releaseUrl) || state.releaseUrl || '';
    if (/^https:\/\//.test(url)) { d.openExternal(url); return true; }
    return false;
  }
  function skip() { if (state.info) { st.skip = state.info.latest; U.saveState(d.stateFile, st); } set({ phase: 'idle', info: null }); }
  function later() { set({ phase: 'idle', info: null }); }
  function setOption(name, value) {
    if (name === 'auto') st.auto = value === true;
    else if (name === 'channel') st.channel = value === 'beta' ? 'beta' : 'stable';
    else return;
    U.saveState(d.stateFile, st);
    set({});
  }

  return { check, autoCheck, startDownload, cancel, install, releasePage, skip, later, setOption, getState: snapshot };
}

module.exports = { createService };
