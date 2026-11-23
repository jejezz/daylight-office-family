'use strict';
// "Build" of the Electron shell: nothing to compile, so this makes the checkout ready to run and proves it works.
// Usage: npm run build -- [--skip-tests] [--skip-brand] [--force-brand]
// Steps: 1 npm ci when needed  2 node --check of every app/*.js  3 headless checks (tools/*-check.js, no window)
//        4 branded editor tree (build/app)  5 editor checks on it (hidden window, e.g. tools/subtotal-check.js)
const path = require('path');
const fs = require('fs');
const C = require('./lib/common.js');

const a = C.parseArgs(process.argv.slice(2), []);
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

const tree = C.stockTree();
if (!a.flags.has('skip-tests')) {
  C.step('3. headless checks (no window)');
  const needTree = new Set(['spell-check.js', 'frozen-check.js', 'pdf-password-check.js']); // these load x2t / the spell engine of an editor tree
  const py = C.capture(C.WIN ? 'python' : 'python3', ['--version']).code === 0; // frozen-check makes its test workbook with Python
  const checks = ['start-check.js', 'start-page-check.js', 'about-check.js', 'update-check.js', 'spell-check.js', 'frozen-check.js', 'fonts-gen-check.js', 'dialog-text-check.js', 'backup-check.js', 'recovery-check.js', 'pdf-password-check.js', 'filename-check.js', 'splash-check.js', 'installer-check.js', 'brand-exe-check.js'];
  const failed = [];
  for (const c of checks) {
    process.stdout.write('  ' + c);
    if (needTree.has(c) && !C.hasTree(tree)) { console.log('  SKIPPED (no editor tree; run npm run bootstrap)'); continue; }
    if (c === 'brand-exe-check.js' && !C.WIN) { console.log('  SKIPPED (Windows only: it checks the branding of the installer exe)'); continue; }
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

if (!a.flags.has('skip-brand')) {
  C.step('4. branded editor tree (patches, theme, icons, engine -> build/app)');
  if (!C.hasTree(tree)) fail('no editor tree to brand (run: npm run bootstrap)');
  const margs = [path.join(__dirname, 'make-branded.js')];
  if (!a.flags.has('force-brand')) margs.push('--if-stale');
  if (C.run(process.execPath, margs) !== 0) fail('branded tree failed');
}

// checks that drive the editor of the branded tree (a window that is never shown; the app quits by itself)
if (!a.flags.has('skip-tests') && !a.flags.has('skip-brand')) {
  C.step('5. editor checks on the branded tree (hidden window)');
  const failed = [];
  for (const c of ['subtotal-check.js']) {
    process.stdout.write('  ' + c);
    const r = C.capture(process.execPath, [path.join(C.ROOT, 'tools', c)], { maxBuffer: 64 << 20 });
    const lines = r.out.split(/\r?\n/).filter(Boolean);
    const skip = lines.find((l) => /^SKIP/.test(l));
    if (r.code === 0 && /ALL PASS/.test(lines[lines.length - 1] || '')) console.log(skip ? '  SKIPPED (' + skip.slice(6) + ')' : '  ALL PASS');
    else { console.log('  FAILED'); failed.push(c); lines.filter((l) => /FAIL/.test(l)).slice(0, 8).forEach((l) => console.log('      ' + l)); }
  }
  if (failed.length) fail('checks failed: ' + failed.join(', '));
}

C.step('environment');
const pkg = JSON.parse(fs.readFileSync(path.join(C.APP, 'package.json'), 'utf8'));
let commit = C.capture('git', ['-C', C.ROOT, 'rev-parse', '--short', 'HEAD']).out.trim();
if (C.capture('git', ['-C', C.ROOT, 'status', '--porcelain', '--untracked-files=no']).out.trim()) commit += ' (with uncommitted changes)';
console.log('  shell:  daylight-office-family2 ' + commit);
console.log('  node:   ' + process.version + '   electron: ' + pkg.devDependencies.electron + '   os: ' + process.platform + '/' + process.arch);
console.log('  editor: ' + (C.hasTree(C.brandedTree()) ? 'branded tree (build/app)' : C.hasTree(tree) ? 'stock tree only' : 'no editor tree yet'));
console.log('\nBUILD OK. Next: npm run execute');
