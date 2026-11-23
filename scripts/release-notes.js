'use strict';
// Release notes of a version, made from the git history. Plain text (the update server and the update dialog show plain text only).
// A file release-notes/<version>.txt, when present, is used as it is instead (hand-written, Korean).
// Range: after the newest commit whose app/package.json had a DIFFERENT version (= the previous release) up to HEAD, so the commit
// that raised the version to the one being released is included. --since <ref> sets the start by hand.
// Usage: node scripts/release-notes.js [--version 0.2.0] [--since <ref>] [--out <file>]   (npm run distro makes it through scripts/release-dir.js)
const path = require('path');
const fs = require('fs');
const C = require('./lib/common.js');

const git = (args) => C.capture('git', ['-C', C.ROOT].concat(args));

// commit that ended the previous release, or '' (no earlier version found: the whole history)
function previousRelease(version) {
  const list = git(['log', '--format=%H', '-G"version"', '--', 'app/package.json']).out.split(/\r?\n/).filter(Boolean); // newest first
  for (const h of list) {
    const r = git(['show', h + ':app/package.json']);
    let v = '';
    try { v = JSON.parse(r.out).version; } catch (e) { /* skip */ }
    if (v && v !== version) return h;
  }
  return '';
}

// subjects -> bullet lines; merges are noise, "Version x.y.z: text" keeps only the text
function bullets(subjects) {
  const seen = new Set();
  const out = [];
  for (let s of subjects) {
    s = s.trim().replace(/^Version\s+\d[\w.+-]*:\s*/i, '');
    if (!s || /^Merge\b/i.test(s) || seen.has(s)) continue;
    seen.add(s);
    out.push('- ' + s);
  }
  return out;
}

// A hand-written note (release-notes/<version>.txt, Korean) wins over the git history: commit messages are English and a script cannot translate
function curated(version) {
  try { return fs.readFileSync(path.join(C.ROOT, 'release-notes', version + '.txt'), 'utf8').split(/\r?\n/).join('\n').trim(); } catch (e) { return ''; }
}

function make(version, since) {
  const hand = curated(version);
  if (hand) {
    const day0 = new Date().toISOString().slice(0, 10);
    return { text: 'Daylight Office ' + version + ' (' + day0 + ')\n\n' + hand + '\n', count: hand.split('\n').filter((l) => l.trim()).length, from: '', curated: true };
  }
  const from = since || previousRelease(version);
  const range = from ? [from + '..HEAD'] : ['-n', '50'];
  const log = git(['log', '--no-merges', '--format=%s'].concat(range));
  if (log.code !== 0) throw new Error('git log failed: ' + log.out.trim().slice(0, 200));
  const lines = bullets(log.out.split(/\r?\n/));
  const day = new Date().toISOString().slice(0, 10);
  const head = 'Daylight Office ' + version + ' (' + day + ')';
  const base = from ? 'Changes since ' + git(['log', '-1', '--format=%h %s', from]).out.trim() : 'All changes';
  return { text: [head, base, '', lines.length ? lines.join('\n') : '- (no commits since the previous release)', ''].join('\n'), count: lines.length, from };
}

module.exports = { previousRelease, bullets, make };

if (require.main === module) {
  const a = C.parseArgs(process.argv.slice(2), ['version', 'since', 'out']);
  const version = a.opts.version || JSON.parse(fs.readFileSync(path.join(C.APP, 'package.json'), 'utf8')).version;
  const r = make(version, a.opts.since);
  const out = path.resolve(a.opts.out || path.join(C.ROOT, 'dist', version, 'release-note.txt'));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, r.text);
  console.log(r.text);
  console.log('release notes (' + r.count + ' items): ' + out);
}
