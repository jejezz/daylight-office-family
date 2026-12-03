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

// where this repo makes the stock editor tree (git-ignored)
const stockTree = () => path.join(ROOT, 'external', 'upstream-' + UP_VER);
// the branded editor tree (stock tree + our patches, theme, icons), made by scripts/make-branded.js
const brandedTree = () => path.join(ROOT, 'build', 'app');
// Python 3 for the branded-tree steps: '' when none is found
function pythonCmd() {
  for (const c of (WIN ? ['python', 'python3'] : ['python3', 'python'])) {
    const r = capture(c, ['--version']);
    if (r.code === 0 && /^Python 3/.test(r.out.trim())) return c;
  }
  return '';
}
const x2tName = () => (WIN ? 'x2t.exe' : 'x2t');
const hasTree = (d) => fs.existsSync(path.join(d, 'editors', 'web-apps')) && fs.existsSync(path.join(d, 'converter', x2tName()));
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

// GitHub's Windows runners start us from PowerShell 7 and leave its PSModulePath in the environment; Windows PowerShell 5.1 (every
// powershell.exe we spawn) then cannot load its own modules (Get-AuthenticodeSignature ...). Without the variable it uses its default.
if (WIN) delete process.env.PSModulePath;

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

module.exports = { ROOT, APP, UP_VER, WIN, MAC, step, ok, say, stockTree, brandedTree, pythonCmd, x2tName, hasTree, parseArgs, readKV, electronPath, npmCmd, run, capture, nodeMajor, stopStale };
