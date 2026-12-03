'use strict';
// Headless check of the font-preparation splash (app/splash.html, main.js ensureFonts, font-thumbs.html / .js progress). No window.
// Usage: node tools/splash-check.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const T = require('../app/dialog-text.js');

const APP = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const html = read('splash.html'), main = read('main.js'), thumbsHtml = read('font-thumbs.html'), thumbsJs = read('font-thumbs.js');
let bad = 0;
const expect = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !extra ? '' : ' -> ' + extra)); if (!ok) bad++; };

// ---- the page: run its script against a stub document
const script = /<script>([\s\S]*?)<\/script>/.exec(html)[1];
const els = {};
const stub = (id) => els[id] || (els[id] = { id, textContent: '', style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } });
const ctx = { document: { getElementById: stub, title: '', documentElement: { lang: '' } } };
vm.runInNewContext(script, ctx);
ctx.init({ product: 'Daylight Office', title: 'Titel', note: 'Hinweis', lang: 'de' });
expect('init: product name, title and note are shown (textContent only)', els.product.textContent === 'Daylight Office' && els.title.textContent === 'Titel' && els.note.textContent === 'Hinweis' && ctx.document.title === 'Daylight Office' && ctx.document.documentElement.lang === 'de');
ctx.setProgress(47.6, 'Stufe');
expect('setProgress: bar width, percent text, aria value and stage text', els.fill.style.width === '48%' && els.pct.textContent === '48%' && els.bar.attrs['aria-valuenow'] === '48' && els.stage.textContent === 'Stufe');
ctx.setProgress(250); ctx.setProgress(-5); ctx.setProgress('x');
expect('setProgress: clamps to 0..100, garbage is 0, the stage text stays when none is given', els.fill.style.width === '0%' && els.stage.textContent === 'Stufe');
ctx.setProgress(250);
expect('setProgress: more than 100 is 100', els.fill.style.width === '100%' && els.pct.textContent === '100%');
expect('no innerHTML / eval in the page', !/innerHTML|outerHTML|eval\(|new Function/.test(script));
expect('CSP present, no remote content, the icon is the app icon', /Content-Security-Policy/.test(html) && !/https?:\/\//i.test(html.replace(/xmlns="[^"]*"/g, '')) && /src="assets\/app\.ico"/.test(html) && fs.existsSync(path.join(APP, 'assets', 'app.ico')));
expect('role progressbar with min / max', /role="progressbar"[^>]*aria-valuemin="0"[^>]*aria-valuemax="100"/.test(html));

// ---- main.js uses it
const ens = /async function ensureFonts\(\) \{[\s\S]*?\r?\n\}\r?\n/.exec(main);
expect('ensureFonts shows splash.html with the product name and texts in the language of the settings', !!ens && /loadFile\(path\.join\(__dirname, 'splash\.html'\)\)/.test(ens[0]) && /about\.brand\.product/.test(ens[0]) && /dialogText\.textsFor\(settingsLang\(\)\)/.test(ens[0]));
expect('ensureFonts passes the progress of the previews to the splash', !!ens && /renderThumbs\(FONTS, undefined, \(pr\) => setP\(/.test(ens[0]) && /setProgress\(/.test(ens[0]));
expect('the splash is destroyed when the work is done or failed', !!ens && /finally \{ try \{ splash\.destroy\(\)/.test(ens[0]));
expect('settingsLang reads settings.json of the user data folder and falls back to Korean', /function settingsLang\(\)[\s\S]{0,260}settings\.json[\s\S]{0,200}'ko-KR'/.test(main));

// ---- progress from the preview page to main
expect('font-thumbs.html reports progress (throttled, last one always) for loading the fonts and for every sheet', /thumbs:progress:/.test(thumbsHtml) && /t - lastSent > 80/.test(thumbsHtml) && /progress\(LOAD \* /.test(thumbsHtml) && /sheetsDone \+= W\[si\]/.test(thumbsHtml));
expect('font-thumbs.js passes {f: 0..1} to onProgress and removes its listeners at the end', /function renderThumbs\(dir, timeoutMs, onProgress, only\)/.test(thumbsJs) && /Math\.max\(0, Math\.min\(1,/.test(thumbsJs) && /removeAllListeners\(progressChannel\)/.test(thumbsJs));
// the weights of the page: loading 40 %, sheets 60 % weighted by size; the sum of the shares ends at 1
const SCALES = ['', '@1.25x', '@1.5x', '@1.75x', '@2x'];
const W = SCALES.map((s) => { const k = s ? parseFloat(s.slice(1)) : 1; return k * k; }), WSUM = 2 * W.reduce((a, b) => a + b, 0);
let cum = 0, last = 0.4, mono = true;
for (let r = 0; r < 2; r++) for (const w of W) { cum += w; const f = 0.4 + 0.6 * cum / WSUM; if (f < last) mono = false; last = f; }
expect('progress weights: monotonic, ends exactly at 1', mono && Math.abs(last - 1) < 1e-9, String(last));

// ---- texts
const keys = ['fontsTitle', 'fontsScan', 'fontsDraw', 'fontsNote'];
expect('splash texts exist in every language of the program (8)', Object.keys(T.TEXTS).length === 8 && Object.keys(T.TEXTS).every((l) => keys.every((k) => typeof T.TEXTS[l][k] === 'string' && T.TEXTS[l][k].trim())));
console.log(bad ? 'FAILED: ' + bad : 'ALL PASS');
process.exit(bad ? 1 : 0);
