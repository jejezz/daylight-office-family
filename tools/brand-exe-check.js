'use strict';
// Headless check of the exe branding (tools/brand-exe.js, called by tools/package.ps1): the texts, the version numbers and that the
// packaging script really calls it. The real edit of an exe is done and read back by brand-exe.js itself on every package build
// (it stops the build when the result is not as expected). Usage: node tools/brand-exe-check.js
const fs = require('fs');
const path = require('path');
const B = require('./brand-exe.js');

let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };
const brand = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app', 'brand.json'), 'utf8'));
const ps1 = fs.readFileSync(path.join(__dirname, 'package.ps1'), 'utf8');

expect('four-part file version from the program version', B.fourPartVersion('0.1.0') === '0.1.0.0' && B.fourPartVersion('1.2.3.4') === '1.2.3.4' && B.fourPartVersion('2') === '2.0.0.0' && B.fourPartVersion('1.2.3-beta.1') === '1.2.3.0' && B.fourPartVersion('1.2.3+build5') === '1.2.3.5' || B.fourPartVersion('1.2.3+build5') === '1.2.3.0', B.fourPartVersion('1.2.3+build5'));
const v = B.versionStrings('C:\\x\\DaylightOffice.exe');
expect('the name Windows shows is the product name of brand.json, not Electron', v.FileDescription === brand.product && v.ProductName === brand.product && !/electron/i.test(JSON.stringify(v)) && v.OriginalFilename === 'DaylightOffice.exe' && v.InternalName === 'DaylightOffice');
expect('no trademark in the names (ONLYOFFICE only in the legal line)', !/onlyoffice/i.test(v.FileDescription + v.ProductName + v.InternalName + v.CompanyName) && /ONLYOFFICE/.test(v.LegalCopyright) && /Ascensio/.test(v.LegalCopyright));
expect('the installer registers the same name (AppName) as the exe shows', /#define AppName "Daylight Office"/.test(fs.readFileSync(path.join(__dirname, 'installer', 'daylight2.iss'), 'utf8')) && brand.product === 'Daylight Office');
expect('package.ps1 renames the exe, then brands it, and stops when that fails', /Rename-Item[^\n]*'DaylightOffice\.exe'[\s\S]{0,700}brand-exe\.js[\s\S]{0,200}throw 'branding DaylightOffice\.exe failed/.test(ps1));
expect('package.ps1 stays ASCII only (Windows PowerShell 5.1)', !/[^\x00-\x7f]/.test(ps1));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app', 'package.json'), 'utf8'));
expect('rcedit is a pinned dev dependency (4.x: 5.x needs Node 22), not shipped (distro leaves app/node_modules out)', pkg.devDependencies && /^4\.\d+\.\d+$/.test(pkg.devDependencies.rcedit) && /XD', 'node_modules'/.test(ps1));
expect('the icon used is the one of the installer', fs.existsSync(path.join(__dirname, '..', 'app', 'assets', 'app.ico')) && /app\.ico/.test(fs.readFileSync(path.join(__dirname, 'brand-exe.js'), 'utf8')));
const boot = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'bootstrap.js'), 'utf8');
expect('bootstrap installs what the installer build needs (rcedit even when Electron is already there, Inno Setup, Python packages)', /rcedit-x64\.exe/.test(boot) && /--inno/.test(boot) && /requirements\.txt/.test(boot) && /needRcedit\(\)/.test(boot));
console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
process.exit(bad ? 1 : 0);
