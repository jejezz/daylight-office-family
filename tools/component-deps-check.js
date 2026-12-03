'use strict';
// The editors load their UI source files one by one with RequireJS (app.js is the unbundled loader). A component that extends
// Common.UI.BaseView but declares no dependency (define([], ...)) only works when BaseView.js happened to run first; otherwise the
// page dies with "Cannot read properties of undefined (reading 'extend')" and the editor hangs on its loading screen (seen with
// TextareaField.js in the spreadsheet editor). Patch web-apps/0007 declares the dependency; this check finds any such file left.
// Usage: node tools\component-deps-check.js [tree]   (default build\app, made by npm run build)
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const tree = path.resolve(process.argv[2] || path.join(ROOT, 'build', 'app'));
const dir = path.join(tree, 'editors', 'web-apps', 'apps', 'common', 'main', 'lib', 'component');
if (!fs.existsSync(dir)) { console.log('FAIL no component folder: ' + dir); process.exit(1); }

const bad = [];
let checked = 0;
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  if (!/Common\.UI\.BaseView\.extend/.test(s)) continue;
  const m = s.match(/define\(\s*\[([^\]]*)\]/);
  if (!m) continue; // not a RequireJS module
  checked++;
  if (!/component\/BaseView['"]/.test(m[1]) && !/component\/[A-Za-z]+['"]/.test(m[1])) bad.push(f);
}
console.log('components extending BaseView: ' + checked);
if (bad.length) { console.log('FAIL no dependency declared: ' + bad.join(', ')); process.exit(1); }
console.log('ALL PASS');
