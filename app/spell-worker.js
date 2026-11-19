'use strict';
// Spell checker thread: runs the sdkjs hunspell/wasm engine (editors/sdkjs/common/spell/spell/spell.js, the same one
// the web editor starts as a Web Worker) inside a worker_thread, with the few worker globals it needs shimmed.
// Protocol (same as the web worker): {type:'spell'|'suggest', usrWords:[], usrLang:[lcid,...]} -> same object back with
// usrCorrect:[bool] / usrSuggest:[[str]]. Messages from the parent: {cmd:'req', req}; answers: {data}.
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const engineDir = workerData.engineDir;
const code = fs.readFileSync(path.join(engineDir, 'spell.js'), 'utf8');

const sandbox = {
  require, process, console, Buffer, setTimeout, clearTimeout, setInterval, WebAssembly, TextDecoder, TextEncoder, URL,
  __dirname: engineDir, __filename: path.join(engineDir, 'spell.js'), module: { exports: {} },
};
sandbox.self = sandbox; sandbox.global = sandbox; sandbox.window = undefined;
// answers go to the parent (sendAnswer calls self.postMessage when no ports are used)
sandbox.postMessage = (d) => parentPort.postMessage({ data: d });
// dictionary files are loaded with XMLHttpRequest by the engine: serve them from disk
sandbox.XMLHttpRequest = function () {
  this.open = (m, url) => { this.url = url; };
  this.setRequestHeader = () => {};
  this.overrideMimeType = () => {};
  this.send = () => {
    setTimeout(() => {
      try {
        const b = fs.readFileSync(this.url);
        this.status = 200;
        this.response = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
        if (this.onload) this.onload();
      } catch (e) { if (this.onerror) this.onerror(e); }
    }, 0);
  };
};
sandbox.Module = { wasmBinary: fs.readFileSync(path.join(engineDir, 'spell.wasm')) };
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { filename: 'spell.js' });

sandbox.onmessage({ data: { type: 'init', dictionaries_path: workerData.dictionariesPath, languages: workerData.languages } });
parentPort.on('message', (m) => { if (m && m.cmd === 'req') sandbox.onmessage({ data: m.req }); });
parentPort.postMessage({ ready: true });
