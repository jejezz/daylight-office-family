'use strict';
// Shared helpers of scripts/*.js. Plain Node (no dependencies), so the same scripts run on Windows and macOS.
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const APP = path.join(ROOT, 'app');
const UP_VER = '10.0.0.169';
const WIN = process.platform === 'win32';
const MAC = process.platform === 'darwin';

const step = (m) => console.log('\n== ' + m);
const ok = (m) => console.log('  ok:      ' + m);
const say = (m) => console.log('  ' + m);

// The old repo is OPTIONAL now: only the branded Windows "overlay" tree (build/app) and old trees made before this change come from it.
// It is looked up next to this one; override with --old-repo <dir> or DAYLIGHT_OLD_REPO.
function oldRepo(opt) {
  return path.resolve(opt || process.env.DAYLIGHT_OLD_REPO || path.join(ROOT, '..', 'daylight-office-family'));
}
// where this repo makes the stock editor tree (git-ignored)
const stockTree = () => path.join(ROOT, 'external', 'upstream-' + UP_VER);
const overlayTree = (old) => path.join(old, 'build', 'app');
const x2tName = () => (WIN ? 'x2t.exe' : 'x2t');
const hasTree = (d) => fs.existsSync(path.join(d, 'editors', 'web-apps')) && fs.existsSync(path.join(d, 'converter', x2tName()));
// the tree to use: ours; else one the old repo made earlier (so a PC that has it does not download 300 MB again); else ours (missing)
function findStockTree(old) {
  const legacy = path.join(old, 'external', 'upstream-' + UP_VER);
  return hasTree(stockTree()) ? stockTree() : hasTree(legacy) ? legacy : stockTree();
}

// --key value / --flag parser (no abbreviations). Returns { flags:Set, opts:{}, rest:[] }.
function parseArgs(argv, valueKeys) {
  const r = { flags: new Set(), opts: {}, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { r.rest.push(a); continue; }
    const k = a.slice(2);
    if (valueKeys.includes(k)) { if (i + 1 >= argv.length) throw new Error('--' + k + ' needs a value'); r.opts[k] = argv[++i]; } else r.flags.add(k);
  }
  return r;
}

// "key=value" file (upstream-*.txt); '#' lines are comments.
function readKV(file) {
  const o = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#')) o[m[1]] = m[2];
  }
  return o;
}

// Path of the Electron binary of app/node_modules: ask the npm package (Windows: electron.exe, macOS: Electron.app/.../Electron).
function electronPath() {
  try {
    const p = spawnSync(process.execPath, ['-e', "process.stdout.write(require('electron'))"], { cwd: APP, encoding: 'utf8' });
    const s = (p.stdout || '').trim();
    return p.status === 0 && s && fs.existsSync(s) ? s : '';
  } catch (e) { return ''; }
}

function npmCmd() { return WIN ? 'npm.cmd' : 'npm'; }
// run a command with inherited output; returns the exit code (-1 when it could not start)
function run(cmd, args, o) {
  const p = spawnSync(cmd, args, Object.assign({ stdio: 'inherit', shell: WIN && /\.(cmd|bat)$/i.test(cmd) }, o || {}));
  return p.error ? -1 : p.status === null ? -1 : p.status;
}
function capture(cmd, args, o) {
  const p = spawnSync(cmd, args, Object.assign({ encoding: 'utf8', shell: WIN && /\.(cmd|bat)$/i.test(cmd) }, o || {}));
  return { code: p.error ? -1 : p.status, out: (p.stdout || '') + (p.stderr || '') };
}
function nodeMajor() { return +process.versions.node.split('.')[0]; }

// Stop leftover instances of THIS checkout's Electron (window closed, process alive). Only processes started from exe are touched.
function stopStale(exe) {
  let pids = [];
  if (WIN) {
    const ps = "Get-CimInstance Win32_Process -Filter \"Name='electron.exe'\" | Where-Object { $_.ExecutablePath -eq '" + exe.replace(/'/g, "''") + "' } | ForEach-Object { $_.ProcessId }";
    const r = capture('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps]);
    pids = r.out.split(/\s+/).filter((x) => /^\d+$/.test(x)).map(Number);
  } else {
    const r = capture('pgrep', ['-f', exe]); // the full path of this checkout's binary appears in its command line
    pids = r.out.split(/\s+/).filter((x) => /^\d+$/.test(x)).map(Number);
  }
  pids = pids.filter((p) => p !== process.pid);
  if (pids.length) say('stopping ' + pids.length + ' leftover prototype process(es)');
  for (const p of pids) { try { process.kill(p, 'SIGKILL'); } catch (e) { /* already gone */ } }
}

module.exports = { ROOT, APP, UP_VER, WIN, MAC, step, ok, say, oldRepo, stockTree, findStockTree, overlayTree, x2tName, hasTree, parseArgs, readKV, electronPath, npmCmd, run, capture, nodeMajor, stopStale };
