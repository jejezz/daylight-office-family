'use strict';
// "Build" of the Electron shell: nothing to compile, so this makes the checkout ready to run and proves it works.
// Usage: npm run build -- [--overlay] [--skip-tests] [--old-repo <dir>]
// Steps: 1 npm ci when needed  2 node --check of every app/*.js  3 headless checks (tools/*-check.js, no window)
//        4 --overlay (Windows only): old repo tools/build.ps1 writes the branded editor tree into its git-ignored build/
const path = require('path');
const fs = require('fs');
const C = require('./lib/common.js');

const a = C.parseArgs(process.argv.slice(2), ['old-repo']);
const old = C.oldRepo(a.opts['old-repo']);
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };

C.step('1. npm packages');
const lock = path.join(C.APP, 'package-lock.json');
const stamp = path.join(C.APP, 'node_modules', '.package-lock.json');
const stale = !C.electronPath() || (fs.existsSync(stamp) && fs.existsSync(lock) && fs.statSync(lock).mtimeMs > fs.statSync(stamp).mtimeMs + 60000);
if (stale) { if (C.run(C.npmCmd(), ['ci', '--no-audit', '--no-fund'], { cwd: C.APP }) !== 0) fail('npm ci failed'); }
else C.say('up to date');

C.step('2. syntax check (node --check)');
let bad = 0;
for (const f of fs.readdirSync(C.APP).filter((n) => n.endsWith('.js'))) {
  if (C.capture(process.execPath, ['--check', path.join(C.APP, f)]).code !== 0) { console.log('  FAIL ' + f); bad++; }
}
for (const f of fs.readdirSync(__dirname).filter((n) => n.endsWith('.js'))) {
  if (C.capture(process.execPath, ['--check', path.join(__dirname, f)]).code !== 0) { console.log('  FAIL scripts/' + f); bad++; }
}
if (bad) fail(bad + ' file(s) with syntax errors');
C.say('ok');

const tree = C.findStockTree(old);
if (!a.flags.has('skip-tests')) {
  C.step('3. headless checks (no window)');
  const needTree = new Set(['spell-check.js', 'frozen-check.js']); // these load x2t / the spell engine of an editor tree
  const py = C.capture(C.WIN ? 'python' : 'python3', ['--version']).code === 0; // frozen-check makes its test workbook with Python
  const checks = ['start-check.js', 'start-page-check.js', 'about-check.js', 'spell-check.js', 'frozen-check.js', 'fonts-gen-check.js'];
  const failed = [];
  for (const c of checks) {
    process.stdout.write('  ' + c);
    if (needTree.has(c) && !C.hasTree(tree) && !C.hasTree(C.overlayTree(old))) { console.log('  SKIPPED (no editor tree; run npm run bootstrap -- --prepare-upstream)'); continue; }
    if (c === 'frozen-check.js' && !py) { console.log('  SKIPPED (Python not found; only this check needs it)'); continue; }
    const r = C.capture(process.execPath, [path.join(C.ROOT, 'tools', c)], { maxBuffer: 64 << 20 });
    const lines = r.out.split(/\r?\n/).filter(Boolean);
    if (r.code === 0 && /ALL PASS/.test(lines[lines.length - 1] || '')) console.log('  ALL PASS');
    else { console.log('  FAILED'); failed.push(c); lines.filter((l) => /FAIL/.test(l)).slice(0, 8).forEach((l) => console.log('      ' + l)); }
  }
  const ic = C.capture(process.execPath, [path.join(C.ROOT, 'tools', 'gen-start-icons.js'), '--check']);
  if (ic.code === 0) console.log('  gen-start-icons --check  in sync'); else { console.log('  gen-start-icons --check  FAILED (run node tools/gen-start-icons.js)'); failed.push('gen-start-icons'); }
  if (!fs.existsSync(path.join(C.ROOT, 'build', 'fonts-own', 'AllFonts.js'))) C.say('note: build/fonts-own is missing (npm run bootstrap / npm run execute generate it); some checks and the app need it');
  if (failed.length) fail('checks failed: ' + failed.join(', '));
}

if (a.flags.has('overlay')) {
  C.step('4. branded editor tree (old repo tools/build.ps1)');
  if (!C.WIN) fail('the overlay tree is built by Windows-only tools of the old repo');
  const ob = path.join(old, 'tools', 'build.ps1');
  if (!fs.existsSync(ob)) fail('old repo build script not found: ' + ob);
  if (C.run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ob]) !== 0) fail('old repo build failed');
}

C.step('environment');
const pkg = JSON.parse(fs.readFileSync(path.join(C.APP, 'package.json'), 'utf8'));
let commit = C.capture('git', ['-C', C.ROOT, 'rev-parse', '--short', 'HEAD']).out.trim();
if (C.capture('git', ['-C', C.ROOT, 'status', '--porcelain', '--untracked-files=no']).out.trim()) commit += ' (with uncommitted changes)';
let treeInfo = C.hasTree(tree) ? 'stock tree' : 'no editor tree yet';
const info = path.join(C.overlayTree(old), 'BUILD-INFO.txt');
if (fs.existsSync(info)) treeInfo = 'overlay tree (' + fs.readFileSync(info, 'utf8').split(/\r?\n/).filter((l) => /^(upstream_version|built_at|repo_commit)=/.test(l)).join(' ') + ')';
console.log('  shell:  daylight-office-family2 ' + commit);
console.log('  node:   ' + process.version + '   electron: ' + pkg.devDependencies.electron + '   os: ' + process.platform + '/' + process.arch);
console.log('  editor: ' + treeInfo);
console.log('\nBUILD OK. Next: npm run execute');
