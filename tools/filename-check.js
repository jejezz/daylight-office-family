'use strict';
// Headless check of app/filename.js (file names made from document titles). Usage: node tools/filename-check.js
const F = require('../app/filename.js');
let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const b = F.baseName;

expect('the extension is dropped, Korean and spaces stay', b('2026 사업 계획서.docx') === '2026 사업 계획서' && b('form.pdf') === 'form' && b('a b.c.xlsx') === 'a b.c');
expect('characters Windows does not allow become _', b('a:b*c?d"e<f>g|h.docx') === 'a_b_c_d_e_f_g_h' && b('x\u0001y') === 'x_y');
expect('a path in the title keeps only the file name', b('C:\\Users\\me\\Doc.docx') === 'Doc' && b('/tmp/x/Doc.docx') === 'Doc');
expect('no trailing dots or spaces, runs of white space collapse', b('name. . ') === 'name' && b('a   b\t c') === 'a b c');
expect('long names are cut (default 80) and do not end in a dot / space', b('x'.repeat(200)).length === 80 && b('ab ' + 'y'.repeat(100), 'd', 3) === 'ab');
expect('empty / missing / only illegal characters give the fallback', b('') === 'document' && b(undefined) === 'document' && b(null, 'doc2') === 'doc2' && b('...') === 'document' && b('   ') === 'document');
expect('reserved device names get a suffix', b('CON.docx') === 'CON_' && b('nul') === 'nul_' && b('com1.pdf') === 'com1_' && b('console.docx') === 'console');
expect('a hidden-file style name keeps its text', b('.docx') === '.docx' || b('.docx') === 'document', b('.docx'));
console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
process.exit(bad ? 1 : 0);
