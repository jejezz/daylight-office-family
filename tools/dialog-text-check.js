'use strict';
// Headless check of the dialog texts (app/dialog-text.js): every language of the settings has every text, language codes map as expected.
// Usage: node tools/dialog-text-check.js
const T = require('../app/dialog-text.js');
const { LANGS } = require('../app/start.js');
let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };

const keys = Object.keys(T.EN);
for (const code of Object.keys(LANGS)) {
  const k = T.langKey(code), t = T.textsFor(code);
  const missing = keys.filter((x) => typeof t[x] !== 'string' || !t[x].trim());
  expect('language ' + code + ' -> "' + k + '" has all ' + keys.length + ' texts', missing.length === 0, missing.join(','));
  expect('language ' + code + ' has its own table (no English fallback)', k !== 'en' || code === 'en-US');
}
expect('every table has exactly the keys of English', Object.keys(T.TEXTS).every((l) => keys.every((x) => x in T.TEXTS[l]) && Object.keys(T.TEXTS[l]).every((x) => keys.includes(x))));
expect('traditional Chinese and unknown languages fall back to English', T.langKey('zh-TW') === 'en' && T.langKey('xx-YY') === 'en' && T.langKey('') === 'en' && T.langKey(undefined) === 'en');
expect('every language keeps the {file} and {code} placeholders', Object.keys(T.TEXTS).every((l) => T.TEXTS[l].fileMissingDetail.includes('{file}') && T.TEXTS[l].printFailedDetail.includes('{code}')));
expect('every language keeps the {n} and {title} placeholders of the recovery texts', Object.keys(T.TEXTS).every((l) => T.TEXTS[l].recoverMessage.includes('{n}') && T.TEXTS[l].recoverFailedMessage.includes('{title}')));
expect('fill() replaces known names, keeps unknown ones', T.fill('a {file} b {code} c {x}', { file: 'F:\\x.docx', code: 88 }) === 'a F:\\x.docx b 88 c {x}');
expect('fill() does not treat the replacement as a pattern', T.fill('{file}', { file: '$& {code}' }) === '$& {code}');
expect('simplified Chinese is zh', T.langKey('zh-CN') === 'zh');
expect('Korean texts are the original ones', T.textsFor('ko-KR').save === '저장' && T.textsFor('ko-KR').discard === '저장 안 함');
expect('texts are copies (changing one does not touch the table)', (() => { const a = T.textsFor('en-US'); a.save = 'x'; return T.textsFor('en-US').save === 'Save'; })());
console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
process.exit(bad ? 1 : 0);
