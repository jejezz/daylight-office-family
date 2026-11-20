'use strict';
// HWP/HWPX -> DOCX with x2t (headless, no window). Records exit code, time, size, stdout per sample.
// Usage: node tests/hwp-convert.js [--samples <dir>] [--out build/hwp-test] [--upstream <tree>] [--jobs 4] [--timeout 120] [--filter <substr>]
// Samples are NOT in this repo (copyright per source repository); point --samples at the folder that holds them.
const path = require('path');
const fs = require('fs');
const x2t = require('../app/x2t.js');
const a = process.argv.slice(2);
const arg = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
const samples = path.resolve(arg('samples', path.join(x2t.ROOT, 'external', 'hwp-samples')));
const out = path.resolve(arg('out', path.join(x2t.ROOT, 'build', 'hwp-test')));
const upstream = path.resolve(arg('upstream', x2t.UPSTREAM_DEFAULT));
const jobs = +arg('jobs', 4), timeoutS = +arg('timeout', 120), filter = arg('filter', '');
const files = [];
for (const d of fs.readdirSync(samples, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  for (const f of fs.readdirSync(path.join(samples, d.name))) if (/\.(hwp|hwpx)$/i.test(f) && f.includes(filter)) files.push([d.name, f]);
}
fs.mkdirSync(path.join(out, 'docx'), { recursive: true });
const results = [];
let next = 0;
async function worker() {
  while (next < files.length) {
    const [repo, f] = files[next++];
    const from = path.join(samples, repo, f);
    const to = path.join(out, 'docx', repo + '__' + f + '.docx');
    const tmp = path.join(out, 'tmp', repo + '__' + f);
    fs.rmSync(to, { force: true });
    const t0 = Date.now();
    const p = x2t.runX2t({ from, to, format: 65, tempDir: tmp, upstream });
    let timer; const to2 = new Promise((r) => { timer = setTimeout(() => r({ code: 'TIMEOUT', stdout: '', stderr: '' }), timeoutS * 1000); });
    const r = await Promise.race([p, to2]); clearTimeout(timer);
    const row = { repo, file: f, ext: path.extname(f).slice(1).toLowerCase(), srcBytes: fs.statSync(from).size, code: r.code, ms: Date.now() - t0,
      docxBytes: fs.existsSync(to) ? fs.statSync(to).size : 0, msg: (r.stdout + r.stderr).trim().slice(0, 200) };
    results.push(row);
    console.log(`${results.length}/${files.length} ${repo}/${f} exit=${row.code} ${row.ms}ms docx=${row.docxBytes}`);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
Promise.all(Array.from({ length: jobs }, worker)).then(() => {
  results.sort((x, y) => (x.repo + x.file).localeCompare(y.repo + y.file));
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 1));
  const ok = results.filter((r) => r.code === 0 && r.docxBytes > 0).length;
  console.log(`done: ${ok}/${results.length} produced a docx`);
});
