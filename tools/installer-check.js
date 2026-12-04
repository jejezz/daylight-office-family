'use strict';
// Static check of the Inno Setup script (tools/installer/daylight2.iss): every file type the program opens has its own task and its
// own registry entry, texts exist in both installer languages, the ProgID is written when any type is selected. No installation is run.
// Usage: node tools/installer-check.js
const fs = require('fs');
const path = require('path');

const iss = fs.readFileSync(path.join(__dirname, 'installer', 'daylight2.iss'), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const main = fs.readFileSync(path.join(__dirname, '..', 'app', 'main.js'), 'utf8');
let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const section = (name) => { const m = new RegExp('^\\[' + name + '\\]\\n([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))', 'm').exec(iss); return m ? m[1] : ''; };
const lines = (t) => t.split('\n').filter((l) => l.trim() && !l.trim().startsWith(';'));

// extensions the shell opens (KINDS in app/main.js)
const kinds = /const KINDS = \{([\s\S]*?)\n\};/.exec(main)[1];
const exts = [...new Set([...kinds.matchAll(/\b([a-z]{2,4}): \{ doctype/g)].map((m) => m[1]))];
expect('the shell opens 13 formats (docx doc odt rtf xlsx xls ods pptx ppt odp pdf hwp hwpx)', exts.length === 13 && ['docx', 'xlsx', 'pptx', 'pdf'].every((e) => exts.includes(e)), exts.join(' '));

const tasks = lines(section('Tasks'));
const taskNames = tasks.map((l) => /Name: "([^"]+)"/.exec(l)[1]);
expect('a parent task "assoc" and one child task per format, each can be switched by itself', taskNames.includes('assoc') && exts.every((e) => taskNames.includes('assoc\\' + e)), taskNames.join(','));
expect('the child tasks follow their parent directly (Inno nests them by order)', (() => { const i = taskNames.indexOf('assoc'); return exts.every((e, k) => taskNames[i + 1 + k] && taskNames[i + 1 + k].startsWith('assoc\\')); })());
expect('no association is selected by default (unchecked) and the desktop icon task is untouched', tasks.filter((l) => /Name: "assoc/.test(l)).every((l) => /Flags: unchecked/.test(l)) && taskNames.includes('desktopicon'));

const reg = lines(section('Registry'));
for (const e of exts) {
  const l = reg.filter((r) => r.includes('Software\\Classes\\.' + e + '\\OpenWithProgids'));
  expect('.' + e + ': one "Open with" entry (its own ProgID Daylight2.' + e + '), written only when its own task is selected, removed again on uninstall', l.length === 1 && l[0].includes('ValueName: "Daylight2.' + e + '"') && /Tasks: assoc\\\w+(\s|$)/.test(l[0]) && l[0].trim().endsWith('Tasks: assoc\\' + e) && /uninsdeletevalue/.test(l[0]), l.join(' | '));
  // one ProgID per type: Explorer draws a file with the DefaultIcon of the ProgID that opens it, so a shared ProgID = one icon for all
  const prog = reg.filter((r) => r.includes('Software\\Classes\\Daylight2.' + e + '"') || r.includes('Software\\Classes\\Daylight2.' + e + '\\'));
  const icon = prog.find((r) => r.includes('\\DefaultIcon"'));
  expect('.' + e + ': its own ProgID (type name, own icon, open command, app name), only with its own task, removed on uninstall',
    prog.length === 4 && prog.every((r) => r.trim().endsWith('Tasks: assoc\\' + e)) && prog.some((r) => /uninsdeletekey/.test(r) && r.includes('{cm:Type' + e[0].toUpperCase() + e.slice(1) + '}')) &&
    !!icon && icon.includes('ValueData: "{app}\\resources\\app\\assets\\filetypes\\' + e + '.ico"') && prog.some((r) => /shell\\open\\command"/.test(r)) && prog.some((r) => /FriendlyAppName/.test(r)), prog.length + ' lines');
  expect('.' + e + ': the icon file exists (app/assets/filetypes, tools/gen-file-icons.py) and holds 16 to 256 px',
    (() => { try { const b = fs.readFileSync(path.join(__dirname, '..', 'app', 'assets', 'filetypes', e + '.ico')); const n = b.readUInt16LE(4); const sz = []; for (let i = 0; i < n; i++) sz.push(b[6 + i * 16] || 256); return b.readUInt16LE(2) === 1 && [16, 32, 48, 256].every((s) => sz.includes(s)); } catch (err) { return false; } })());
}
expect('no ProgID is shared by all types any more (Daylight2.Document of 0.3.x); its old "Open with" values are removed after an upgrade',
  !reg.some((r) => /Daylight2\.Document/.test(r)) && /ssPostInstall[\s\S]{0,40}RemoveOldOpenWith/.test(section('Code')) && exts.every((e) => section('Code').includes("RemoveOldOpenWithOf('" + e + "')")) && /RegDeleteValue\(HKA, 'Software\\Classes\\\.' \+ Ext \+ '\\OpenWithProgids', 'Daylight2\.Document'\)/.test(section('Code')));
expect('Explorer is told that the associations changed (icons redrawn without a sign-out)', /^ChangesAssociations=yes$/m.test(iss));
expect('only the "Open with" list is filled in: no default program (UserChoice) and no HKCR-wide overwrite', !/UserChoice/i.test(iss) && !reg.some((r) => /ValueName: ""|\(Default\)/.test(r) && /\.(docx|pdf)\\"/.test(r)));

const msgs = lines(section('CustomMessages'));
const have = (lang, key) => msgs.some((l) => l.startsWith(lang + '.' + key + '='));
const keys = ['AssocGroup', 'AssocParent', 'OpenDefaultApps'].concat(exts.map((e) => 'Assoc' + e[0].toUpperCase() + e.slice(1)));
expect('every task text exists in Korean and in English', keys.every((k) => have('korean', k) && have('english', k)), keys.filter((k) => !have('korean', k) || !have('english', k)).join(','));
expect('every task uses its text through {cm:...}', exts.every((e) => tasks.some((l) => l.includes('Name: "assoc\\' + e + '"') && l.includes('{cm:Assoc' + e[0].toUpperCase() + e.slice(1) + '}'))) && /Name: "assoc"; Description: "\{cm:AssocParent\}"; GroupDescription: "\{cm:AssocGroup\}"/.test(iss));
// ---- Windows Settings > Default apps: capabilities, the explanation pages, the link on the finish page
const cap = reg.filter((r) => /Software\\\{#AppName\}\\Capabilities"/.test(r) && /Subkey: "Software\\\{#AppName\}\\Capabilities"/.test(r));
expect('capabilities are declared (name + description) when any type is selected, removed on uninstall', cap.length === 2 && cap.some((r) => /ApplicationName/.test(r) && /uninsdeletekey/.test(r)) && cap.some((r) => /ApplicationDescription/.test(r)) && cap.every((r) => exts.every((e) => r.includes('assoc\\' + e))), cap.length + ' lines: ' + cap.map((r) => r.slice(0, 120)).join(' | '));
for (const e of exts) {
  const l = reg.filter((r) => r.includes('Capabilities\\FileAssociations') && r.includes('ValueName: ".' + e + '"'));
  expect('.' + e + ': listed in the capabilities (with its own ProgID) only with its own task', l.length === 1 && l[0].includes('ValueData: "Daylight2.' + e + '"') && l[0].trim().endsWith('Tasks: assoc\\' + e) && /uninsdeletevalue/.test(l[0]));
}
const ra = reg.filter((r) => r.includes('Software\\RegisteredApplications'));
expect('RegisteredApplications points to the capabilities (any type selected; removed on uninstall)', ra.length === 1 && /ValueName: "\{#AppName\}"/.test(ra[0]) && /ValueData: "Software\\\{#AppName\}\\Capabilities"/.test(ra[0]) && /uninsdeletevalue/.test(ra[0]) && exts.every((e) => ra[0].includes('assoc\\' + e)));
const run = lines(section('Run')).filter((l) => /ms-settings:defaultapps/.test(l));
expect('finish page: Windows default apps settings, ON by default (an explanation page comes before), not in silent installs, user installs with registeredAppUser, all-users installs with registeredAppMachine',
  run.length === 2 && run.every((l) => /postinstall/.test(l) && /skipifsilent/.test(l) && /shellexec/.test(l) && !/unchecked/.test(l)) && run.some((l) => /registeredAppUser=\{#AppNameUrl\}/.test(l) && /Check: IsUserInstall/.test(l)) && run.some((l) => /registeredAppMachine=\{#AppNameUrl\}/.test(l) && /Check: IsMachineInstall/.test(l)));
expect('the name in the settings link is URL-encoded and is the name of RegisteredApplications', /#define AppNameUrl "Daylight%20Office"/.test(iss) && /#define AppName "Daylight Office"/.test(iss));
const code = section('Code');
expect('explanation page BEFORE the tick boxes (after the folder page) and a page after the installation that is skipped when no type was selected',
  /AssocInfoPage := CreateOutputMsgMemoPage\(wpSelectDir,/.test(code) && /DefaultsPage := CreateOutputMsgMemoPage\(wpInstalling,/.test(code) && /ShouldSkipPage[\s\S]{0,200}DefaultsPage\.ID\) and \(not AnyTypeSelected\)/.test(code) && exts.every((e) => code.includes("WizardIsTaskSelected('assoc\\" + e + "')")));
expect('install mode checks exist for the settings link', /function IsUserInstall: Boolean;[\s\S]*not IsAdminInstallMode/.test(code) && /function IsMachineInstall: Boolean;[\s\S]*Result := IsAdminInstallMode/.test(code));
const body = (lang, k) => { const l = msgs.find((m) => m.startsWith(lang + '.' + k + '=')); return l ? l.slice((lang + '.' + k + '=').length).replace(/%n/g, '') : ''; };
const more = ['AssocInfoTitle', 'AssocInfoSub', 'AssocInfoLead', 'AssocInfoBody', 'DefaultsTitle', 'DefaultsSub', 'DefaultsLead', 'DefaultsBody', 'CapDescription'];
expect('the explanation texts exist in Korean and in English', more.every((k) => body('korean', k) && body('english', k)), more.filter((k) => !body('korean', k) || !body('english', k)).join(','));
expect('the explanation stays short enough to be read: before-page <= 600 characters (Korean) / 800 (English), after-page <= 500 / 700', body('korean', 'AssocInfoBody').length <= 600 && body('english', 'AssocInfoBody').length <= 800 && body('korean', 'DefaultsBody').length <= 500 && body('english', 'DefaultsBody').length <= 700,
  ['AssocInfoBody', 'DefaultsBody'].map((k) => k + ' ko ' + body('korean', k).length + ' en ' + body('english', k).length).join(', '));
expect('the explanation says what is registered (both lists), that Windows does not let an installer set the default program, and how to undo it (key words present)', /연결 프로그램/.test(body('korean', 'AssocInfoBody')) && /기본 앱/.test(body('korean', 'AssocInfoBody')) && /직접 바꾸지 못하게/.test(body('korean', 'AssocInfoBody')) && /제거하면/.test(body('korean', 'AssocInfoBody')) && /Open with/.test(body('english', 'AssocInfoBody')) && /Default apps/.test(body('english', 'AssocInfoBody')) && /Windows does not let an installer/.test(body('english', 'AssocInfoBody')) && /Uninstalling/.test(body('english', 'AssocInfoBody')));
const startData = require('../app/start.js');
expect('the types of the start page help (start.js ASSOC_EXTS) are exactly the types of the installer', JSON.stringify(startData.ASSOC_EXTS.slice().sort()) === JSON.stringify(exts.map((e) => '.' + e).sort()), startData.ASSOC_EXTS.join(' '));
expect('both installer languages are listed', /Name: "korean"/.test(iss) && /Name: "english"/.test(iss));
// ---- macOS (scripts/distro.js): the same types as document types of the .app, each with its own .icns
const distro = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'distro.js'), 'utf8');
const dt = /const DOC_TYPES = \[([\s\S]*?)\r?\n\];/.exec(distro);
const macExts = dt ? [...dt[1].matchAll(/^\s*\['(\w+)'/gm)].map((m) => m[1]) : [];
expect('macOS: one document type per format the shell opens, each with its own icon file', JSON.stringify(macExts.slice().sort()) === JSON.stringify(exts.slice().sort()) && /CFBundleTypeIconFile: ext \+ '\.icns'/.test(distro), macExts.join(' '));
for (const e of exts) {
  expect('macOS .' + e + ': assets/brand/filetypes/' + e + '.icns exists with 16 to 1024 px (tools/gen-file-icons.py)', (() => {
    try {
      const b = fs.readFileSync(path.join(__dirname, '..', 'assets', 'brand', 'filetypes', e + '.icns'));
      if (b.toString('latin1', 0, 4) !== 'icns' || b.readUInt32BE(4) !== b.length) return false;
      const types = []; for (let o = 8; o < b.length; o += b.readUInt32BE(o + 4)) types.push(b.toString('latin1', o, o + 4));
      return ['icp4', 'icp5', 'ic07', 'ic08', 'ic09', 'ic10'].every((t) => types.includes(t));
    } catch (err) { return false; }
  })());
}
console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
process.exit(bad ? 1 : 0);
