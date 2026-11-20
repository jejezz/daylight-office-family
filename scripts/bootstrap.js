'use strict';
// Prepare a fresh clone so that scripts/build.js and scripts/run.js work. Safe to run again: every step checks first.
// Usage: npm run bootstrap -- [--check-only] [--skip-upstream]
//   --check-only        only report, change nothing
//   --skip-upstream     do not make the editor tree (by default it is made: downloads the pinned official installer/dmg, about 300 MB)
//   --prepare-upstream  accepted for old habits; it is the default now. (In Windows PowerShell npm may swallow the "--" and the
//                       flag never arrives, which is why no flag is needed any more.)
const path = require('path');
const fs = require('fs');
const C = require('./lib/common.js');

const a = C.parseArgs(process.argv.slice(2), []);
const check = a.flags.has('check-only') || process.env.npm_config_check_only === 'true';
const skipUpstream = a.flags.has('skip-upstream') || process.env.npm_config_skip_upstream === 'true';
const problems = [];
const todo = (m) => { console.log('  missing: ' + m); problems.push(m); };

console.log('Daylight Office (Electron shell) bootstrap' + (check ? '  [check only]' : '') + '   ' + process.platform + '/' + process.arch);

const WIN = process.platform === 'win32';
// Node, Python and Git are system programs: bootstrap only checks them and says how to install them (open a NEW terminal afterwards)
const HOWTO = WIN ? {
  node: 'install Node.js 20 or newer: winget install OpenJS.NodeJS.LTS  (or nodejs.org), then open a new terminal',
  python: 'install Python 3: winget install Python.Python.3.12  (or python.org, tick "Add python.exe to PATH"), then open a new terminal',
  git: 'winget install Git.Git  (or git-scm.com)',
} : {
  node: 'install Node.js 20 or newer: brew install node  (or nodejs.org), then open a new terminal',
  python: 'install Python 3: brew install python  (or python.org), then open a new terminal',
  git: 'brew install git  (or xcode-select --install)',
};

C.step('1. tools');
if (C.nodeMajor() >= 20) C.ok('node ' + process.version); else todo('node 20 or newer (found ' + process.version + ') - ' + HOWTO.node);
const npmv = C.capture(C.npmCmd(), ['--version']);
if (npmv.code === 0) C.ok('npm ' + npmv.out.trim()); else todo('npm (comes with Node.js) - ' + HOWTO.node);
const gitv = C.capture('git', ['--version']);
if (gitv.code === 0) C.ok(gitv.out.trim()); else C.say('git not found (only needed to clone / commit) - ' + HOWTO.git);

C.step('2. app/node_modules (Electron, and rcedit that brands the installer exe)');
const rceditExe = path.join(C.APP, 'node_modules', 'rcedit', 'bin', 'rcedit-x64.exe');
const needRcedit = () => process.platform === 'win32' && !fs.existsSync(rceditExe);
let electron = C.electronPath();
if (electron && !needRcedit()) C.ok('electron: ' + electron + (process.platform === 'win32' ? ', rcedit present' : ''));
else if (check) todo(electron ? 'rcedit (run without --check-only)' : 'app/node_modules (run without --check-only)');
else if (npmv.code === 0) {
  C.say('npm ci in app/ ...');
  if (C.run(C.npmCmd(), ['ci', '--no-audit', '--no-fund'], { cwd: C.APP }) !== 0) todo('npm ci failed');
  electron = C.electronPath();
  if (electron) C.ok('electron installed: ' + electron); else todo('electron binary missing after npm ci');
  if (needRcedit()) todo('rcedit missing after npm ci (app/package.json devDependencies)');
  else if (process.platform === 'win32') C.ok('rcedit installed');
} else todo('app/node_modules (needs npm)');

C.step('2b. Inno Setup (Windows installer compiler, external/innosetup)');
const iscc = path.join(C.ROOT, 'external', 'innosetup', 'ISCC.exe');
if (process.platform !== 'win32') C.ok('not needed on this platform');
else if (fs.existsSync(iscc)) C.ok('ISCC.exe present');
else if (check) todo('Inno Setup (run without --check-only; npm run distro would also fetch it)');
else {
  const code = C.run(process.execPath, [path.join(__dirname, 'prepare-upstream.js'), '--inno', '--download']);
  if (code === 0 && fs.existsSync(iscc)) C.ok('Inno Setup installed'); else todo('Inno Setup download failed');
}

C.step('2c. Python 3 + Pillow + numpy (branded tree steps)');
const py = C.pythonCmd();
if (!py) todo('Python 3 - ' + HOWTO.python);
else if (C.capture(py, ['-c', 'import PIL, numpy']).code === 0) C.ok(C.capture(py, ['--version']).out.trim() + ', Pillow, numpy');
else if (check) todo('Python packages Pillow and numpy (run without --check-only)');
else {
  C.say('pip install -r requirements.txt ...');
  if (C.run(py, ['-m', 'pip', 'install', '--user', '-r', path.join(C.ROOT, 'requirements.txt')]) !== 0 || C.capture(py, ['-c', 'import PIL, numpy']).code !== 0) todo('pip install of Pillow and numpy failed');
  else C.ok('Pillow, numpy installed');
}

C.step('3. editor tree (external/upstream-*, made in this repo)');
const tree = C.stockTree();
if (C.hasTree(tree)) C.ok('editor tree: ' + tree);
else if (!skipUpstream && !check) {
  const code = C.run(process.execPath, [path.join(__dirname, 'prepare-upstream.js'), '--download']);
  if (code === 0 && C.hasTree(C.stockTree())) C.ok('stock tree: ' + C.stockTree()); else todo('stock tree still missing: ' + C.stockTree());
} else todo('stock tree ' + C.stockTree() + ' (run: npm run bootstrap, without --check-only / --skip-upstream)');

C.step('4. fonts (build/fonts-own: AllFonts.js + preview sheets of THIS computer)');
const own = path.join(C.ROOT, 'build', 'fonts-own');
if (fs.existsSync(path.join(own, 'AllFonts.js')) && fs.existsSync(path.join(own, 'fonts_thumbnail.png.bin'))) C.ok('own font list present');
else if (check) todo('font list: run without --check-only (about 12 s)');
else if (!C.hasTree(C.stockTree()) || !electron) todo('font list needs the editor tree and Electron first');
else {
  const code = C.run(process.execPath, [path.join(C.ROOT, 'tools', 'gen-allfonts.js'), '--out', own, '--upstream', C.stockTree(), '--thumbs']);
  if (code === 0) C.ok('generated build/fonts-own'); else todo('font list: tools/gen-allfonts.js --thumbs failed');
}

console.log('');
if (!problems.length) console.log('READY. Next: npm run build (checks + branded tree), npm run execute (start screen).');
else { console.log('NOT READY: ' + problems.length + ' item(s) missing (listed above).'); process.exit(1); }
