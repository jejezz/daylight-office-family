'use strict';
// Spreadsheet -> PDF with a print area (export / print). The editor puts the print area into the print options as a JSON copy of
// the defined name, and x2t's engine crashes on it (exit 80, "Cannot read property '0' of undefined"); x2t.fixJsonParams drops it so
// the engine reads the area from the document. Checks: the raw options still crash (the fix is still needed), the fixed run
// works and keeps the area (1 page), ignoring the area gives several pages. Usage: node tools\print-area-check.js
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const x2t = require('../app/x2t.js');

const ROOT = x2t.ROOT;
const PY = process.platform === 'win32' ? 'python' : 'python3';
const work = path.join(ROOT, 'build', 'print-area-check');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }
const pages = (f) => (fs.readFileSync(f).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

// shaped like the editor's export options (asc_CPageOptions.getJson): one sheet, no fit-to-page, print area as an object
function options(area, ignore) {
  return JSON.stringify({ spreadsheetLayout: { ignorePrintArea: ignore, sheetsProps: [{
    gridLines: false, headings: false, horizontalCentered: false, verticalCentered: false,
    pageMargins: { bottom: 19, footer: 8, header: 8, left: 18, right: 18, top: 19 },
    pageSetup: { fitToHeight: 0, fitToWidth: 0, width: 210, height: 297, orientation: 0, paperSize: 9, scale: 100, selection: [], printArea: area },
  }] } });
}
const AREA = { name: 'Print_Area', ref: "'시트1'!$A$1:$C$20", sheetId: '1', hidden: false, type: 0, isXLNM: true, isLock: null, parsedRef: null };

(async () => {
  const src = path.join(work, 'print-area.xlsx');
  const r0 = spawnSync(PY, ['-I', path.join(ROOT, 'tests', 'make-print-area-xlsx.py'), src], { encoding: 'utf8' });
  expect('test workbook made', r0.status === 0 && fs.existsSync(src), r0.status === 0 ? '' : (r0.stderr || r0.error || '').toString().trim());
  const bin = path.join(work, 'Editor.bin');
  const c = await x2t.runX2t({ from: src, to: bin, format: 8194, tempDir: path.join(work, 't0') });
  expect('xlsx -> Editor.bin', c.code === 0 && fs.existsSync(bin), 'exit ' + c.code);

  const fixed = JSON.parse(x2t.fixJsonParams(options(AREA, false)));
  expect('fixJsonParams drops the print area object', !('printArea' in fixed.spreadsheetLayout.sheetsProps[0].pageSetup));
  expect('fixJsonParams keeps printArea=false', JSON.parse(x2t.fixJsonParams(options(false, false))).spreadsheetLayout.sheetsProps[0].pageSetup.printArea === false);

  const run = async (name, json, raw) => {
    const out = path.join(work, name + '.pdf');
    const tmp = path.join(work, 't-' + name);
    let r;
    if (raw) { // the options exactly as the editor sends them, past fixJsonParams: write params.xml by hand
      fs.mkdirSync(tmp, { recursive: true });
      const xml = x2t.buildParams({ from: bin, to: out, format: 513, tempDir: tmp, jsonParams: '{}' })
        .replace('<m_sJsonParams>{}</m_sJsonParams>', '<m_sJsonParams>' + json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;') + '</m_sJsonParams>');
      fs.writeFileSync(path.join(tmp, 'params.xml'), xml, 'utf8');
      r = spawnSync(path.join(x2t.UPSTREAM_DEFAULT, 'converter', x2t.X2T_NAME), [path.join(tmp, 'params.xml')], { encoding: 'utf8', windowsHide: true });
      r = { code: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
    } else r = await x2t.runX2t({ from: bin, to: out, format: 513, tempDir: tmp, jsonParams: json });
    return { code: r.code, msg: (r.stdout + r.stderr).split('\n')[0], pages: fs.existsSync(out) ? pages(out) : 0 };
  };
  const raw = await run('raw', options(AREA, false), true);
  expect('raw editor options: x2t still fails (fix still needed)', raw.code !== 0, 'exit ' + raw.code + ' ' + raw.msg);
  const a = await run('area', options(AREA, false));
  expect('fixed options: PDF made, print area kept (1 page)', a.code === 0 && a.pages === 1, 'exit ' + a.code + ' pages ' + a.pages);
  const b = await run('ignore', options(AREA, true));
  expect('ignore print area: several pages', b.code === 0 && b.pages > 1, 'exit ' + b.code + ' pages ' + b.pages);
  console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})();
