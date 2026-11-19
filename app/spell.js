'use strict';
// Main-side spell check service: owns the worker thread (spell-worker.js), the language table and the user dictionary.
// Usable without Electron (tools/spell-check.js tests it headless).
const { Worker } = require('worker_threads');
const fs = require('fs');
const path = require('path');

function create(opts) {
  // opts: {upstream, userDictFile, log}
  const log = opts.log || (() => {});
  const engineDir = path.join(opts.upstream, 'editors', 'sdkjs', 'common', 'spell', 'spell');
  const dictionariesPath = path.join(opts.upstream, 'dictionaries');

  // lcid -> dictionary folder name. The table is AscCommon.spellcheckGetLanguages() of sdkjs (common/spell/spell.js in
  // the sdkjs sources; the installed sdkjs only has it inside the minified bundle), copied to spell-languages.json.
  // Only languages whose dictionary exists in the install are kept.
  const languages = {};
  try {
    const all = JSON.parse(fs.readFileSync(path.join(__dirname, 'spell-languages.json'), 'utf8'));
    for (const k of Object.keys(all)) {
      const name = all[k];
      if (fs.existsSync(path.join(dictionariesPath, name, name + '.dic'))) languages[k] = name;
    }
  } catch (e) { log('spell: cannot read language table: ' + e.message); }

  const userWords = new Set();
  try {
    for (const w of fs.readFileSync(opts.userDictFile, 'utf8').split(/\r?\n/)) if (w) userWords.add(w);
  } catch (e) { /* no user dictionary yet */ }

  let worker = null;
  let ready = null;
  let seq = 0;
  const pending = new Map();

  function start() {
    if (worker) return ready;
    worker = new Worker(path.join(__dirname, 'spell-worker.js'), { workerData: { engineDir, dictionariesPath, languages } });
    ready = new Promise((resolve) => {
      worker.on('message', (m) => {
        if (m.ready) { resolve(); return; }
        const d = m.data;
        const p = d && pending.get(d.__id);
        if (p) { pending.delete(d.__id); clearTimeout(p.timer); p.resolve(d); }
      });
    });
    worker.on('error', (e) => { log('spell worker error: ' + e.message); worker = null; ready = null; failAll(); });
    worker.on('exit', () => { worker = null; ready = null; failAll(); });
    return ready;
  }
  function failAll() { for (const p of pending.values()) { clearTimeout(p.timer); p.resolve(null); } pending.clear(); }

  function ask(req) {
    return start().then(() => new Promise((resolve) => {
      const id = ++seq;
      req.__id = id;
      const timer = setTimeout(() => { pending.delete(id); log('spell: request timed out'); resolve(null); }, 15000);
      pending.set(id, { resolve, timer });
      worker.postMessage({ cmd: 'req', req });
    }));
  }

  // req: sdkjs request object. Returns the answer object (or null = no answer / nothing to send).
  async function handle(req) {
    if (!req || typeof req !== 'object') return null;
    if (req.type === 'add') {
      for (const w of (req.usrWords || [])) userWords.add(String(w));
      try { fs.mkdirSync(path.dirname(opts.userDictFile), { recursive: true }); fs.writeFileSync(opts.userDictFile, Array.from(userWords).join('\n') + '\n', 'utf8'); } catch (e) { log('spell: cannot save user dictionary: ' + e.message); }
      return null;
    }
    if (req.type !== 'spell' && req.type !== 'suggest') return null;
    const words = req.usrWords || [], langs = req.usrLang || [];
    const n = Math.min(words.length, langs.length);
    // words whose language has no dictionary are treated as correct (the engine would mark them all wrong)
    const idx = [];
    for (let i = 0; i < n; i++) if (languages['' + langs[i]]) idx.push(i);
    const t0 = Date.now();
    let ans = null;
    if (idx.length) {
      ans = await ask({ type: req.type, usrWords: idx.map((i) => words[i]), usrLang: idx.map((i) => langs[i]) });
      if (!ans) return null;
    }
    const out = Object.assign({}, req);
    delete out.__id;
    if (req.type === 'spell') {
      out.usrCorrect = new Array(n).fill(true);
      idx.forEach((i, j) => { out.usrCorrect[i] = !!ans.usrCorrect[j] || userWords.has(words[i]); });
    } else {
      out.usrSuggest = new Array(n).fill(null).map(() => []);
      idx.forEach((i, j) => { out.usrSuggest[i] = ans.usrSuggest[j] || []; });
    }
    log('spell: ' + req.type + ' ' + n + ' words (' + idx.length + ' checked) in ' + (Date.now() - t0) + ' ms');
    return out;
  }

  function stop() { if (worker) { worker.terminate(); worker = null; ready = null; } }
  return { handle, stop, languages, userWords };
}

module.exports = { create };
