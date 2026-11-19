'use strict';
// Headless check of app/spell.js (hunspell-wasm engine in a worker thread + user dictionary). No window.
// Usage: node tools\spell-check.js
const path = require('path');
const fs = require('fs');
const os = require('os');
const spell = require('../app/spell.js');
const { UPSTREAM_DEFAULT } = require('../app/x2t.js');

const userDictFile = path.join(os.tmpdir(), 'daylight-spell-test-' + process.pid + '.txt');
const svc = spell.create({ upstream: UPSTREAM_DEFAULT, userDictFile, log: (s) => console.log('  [log] ' + s) });
let fail = 0;
function expect(name, cond, extra) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) fail++; }

(async () => {
  console.log('languages with a dictionary: ' + Object.keys(svc.languages).length + ' (ko=' + svc.languages['1042'] + ', en=' + svc.languages['1033'] + ')');
  let t = Date.now();
  let r = await svc.handle({ type: 'spell', usrWords: ['hello', 'helo', 'world', 'wrold'], usrLang: [1033, 1033, 1033, 1033], id: 7 });
  expect('english spell', r && JSON.stringify(r.usrCorrect) === '[true,false,true,false]', JSON.stringify(r && r.usrCorrect) + ' first call ' + (Date.now() - t) + ' ms');
  expect('extra request fields kept, no internal id', r && r.id === 7 && r.__id === undefined);
  r = await svc.handle({ type: 'spell', usrWords: ['대한민국', '맞춤법', '대한미국', '안녕하세요', '안뇽하세요'], usrLang: [1042, 1042, 1042, 1042, 1042] });
  expect('korean spell', r && JSON.stringify(r.usrCorrect) === '[true,true,false,true,false]', JSON.stringify(r && r.usrCorrect));
  r = await svc.handle({ type: 'suggest', usrWords: ['helo', '안뇽하세요'], usrLang: [1033, 1042] });
  expect('suggestions', r && r.usrSuggest[0].includes('hello') && r.usrSuggest[1].includes('안녕하세요'), JSON.stringify(r && r.usrSuggest.map((s) => s.slice(0, 3))));
  r = await svc.handle({ type: 'spell', usrWords: ['hello', 'zzqx'], usrLang: [1033, 99999] });
  expect('unknown language -> treated as correct', r && JSON.stringify(r.usrCorrect) === '[true,true]', JSON.stringify(r && r.usrCorrect));
  r = await svc.handle({ type: 'spell', usrWords: ['데이라이트'], usrLang: [1042] });
  expect('custom word is wrong before adding', r && r.usrCorrect[0] === false);
  const a = await svc.handle({ type: 'add', usrWords: ['데이라이트'] });
  expect('add returns no answer', a === null);
  r = await svc.handle({ type: 'spell', usrWords: ['데이라이트'], usrLang: [1042] });
  expect('custom word correct after adding', r && r.usrCorrect[0] === true);
  expect('user dictionary file written', fs.existsSync(userDictFile) && /데이라이트/.test(fs.readFileSync(userDictFile, 'utf8')));
  // persistence: a new service instance reads the file
  const svc2 = spell.create({ upstream: UPSTREAM_DEFAULT, userDictFile, log: () => {} });
  expect('user dictionary persists', svc2.userWords.has('데이라이트'));
  try { fs.unlinkSync(userDictFile); } catch (e) { /* ignore */ }
  svc.stop(); svc2.stop();
  console.log(fail ? ('FAILED: ' + fail) : 'ALL PASS');
  process.exit(fail ? 1 : 0);
})();
