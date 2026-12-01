'use strict';
// Checks a staged install folder (tools/package.ps1): the files the installed app needs are there, nothing of the dev checkout leaked in,
// and the app code finds its editor tree and data folder the way the installed layout says.
// Usage: node tools\package-check.js <stage folder>      (no argument: dist\stage\DaylightOffice)
const fs = require('fs');
const path = require('path');

const stage = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist', 'stage', 'DaylightOffice'));
let fail = 0;
const expect = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? '  ' + x : '')); if (!c) fail++; };
const has = (p) => fs.existsSync(path.join(stage, p));

expect('DaylightOffice.exe present, electron.exe renamed', has('DaylightOffice.exe') && !has('electron.exe'));
expect('Electron runtime files', ['icudtl.dat', 'resources.pak', 'v8_context_snapshot.bin', 'ffmpeg.dll', 'LICENSE', 'LICENSES.chromium.html'].every(has));
expect('locales: en-US and ko', has('locales/en-US.pak') && has('locales/ko.pak'));
expect('no default_app', !has('resources/default_app.asar'));
expect('app: main.js, preload.js, start page, icon, brand, notice', ['main.js', 'preload.js', 'start.html', 'start-page.js', 'brand.json', 'NOTICE.txt', 'assets/app.ico', 'package.json', 'font-thumbs.html', 'fonts-gen.js'].every((f) => has('resources/app/' + f)));
expect('app: no node_modules, no build folder', !has('resources/app/node_modules') && !has('resources/app/build'));
expect('office: web-apps api page and the three editors', ['editors/web-apps/apps/api/documents/index.html', 'editors/web-apps/apps/documenteditor/main/index.html',
  'editors/web-apps/apps/spreadsheeteditor/main/index.html', 'editors/web-apps/apps/presentationeditor/main/index.html', 'editors/web-apps/apps/pdfeditor/main/index.html'].every((f) => has('resources/office/' + f)));
expect('office: sdkjs of word, cell, slide', ['word', 'cell', 'slide'].every((e) => has('resources/office/editors/sdkjs/' + e)));
expect('office: x2t and DoctRenderer.config', has('resources/office/converter/x2t.exe') && has('resources/office/converter/DoctRenderer.config'));
expect('office: new-document templates', fs.readdirSync(path.join(stage, 'resources/office/converter/empty')).some((l) => has('resources/office/converter/empty/' + l + '/new.docx')));
expect('office: spell dictionaries (ko-KR or en-US)', has('resources/office/dictionaries/ko_KR/ko_KR.dic') || has('resources/office/dictionaries/en_US/en_US.dic'));
expect('office: bundled fonts (ASC.ttf); Seoul Namsan is NOT shipped (no redistribution)', has('resources/office/fonts/ASC.ttf') && !fs.readdirSync(path.join(stage, 'resources/office/fonts')).some((f) => /seoul.?namsan/i.test(f)));
expect('office: licence files', has('resources/office/LICENSE.txt') && has('resources/office/3DPARTYLICENSE.txt'));
expect('nothing that is generated per PC was shipped', !has('resources/office/fonts/AllFonts.js') && !has('build') && !has('resources/app/build'));
expect('BUILD-INFO.txt', has('BUILD-INFO.txt'));

// the installed layout detection of app/x2t.js: resourcesPath/office with editors/web-apps -> packaged
const office = path.join(stage, 'resources', 'office');
expect('layout is what x2t.js calls packaged', fs.existsSync(path.join(office, 'editors', 'web-apps')));
console.log(fail ? 'FAILED: ' + fail : 'ALL PASS');
process.exit(fail ? 1 : 0);
