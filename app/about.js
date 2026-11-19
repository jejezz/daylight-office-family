'use strict';
// Logic of the About screen (no Electron dependency, so tools/about-check.js can test it headless).
// The licence of the upstream project requires, for a modified version with a user interface, an easy to find
// screen that shows (i) ONLYOFFICE / Ascensio System SIA is the original developer, (ii) this is a modified version
// (and the date of the modification), (iii) access to the licence information. Never remove these.
const fs = require('fs');
const path = require('path');

const brand = JSON.parse(fs.readFileSync(path.join(__dirname, 'brand.json'), 'utf8'));

// ctx: {upstream, appVersion, versions:{electron, chrome, node}, electronDir}
function targets(ctx) {
  const t = {
    license: { label: '라이선스 (AGPLv3 + 추가 조건) / License', file: path.join(ctx.upstream, 'LICENSE.txt') },
    thirdparty: { label: '제3자 라이선스 / Third-party licences', file: path.join(ctx.upstream, '3DPARTYLICENSE.txt') },
    notice: { label: '고지 / Notice', file: path.join(__dirname, 'NOTICE.txt') },
    electron: { label: 'Electron 라이선스', file: ctx.electronDir ? path.join(ctx.electronDir, 'LICENSE') : '' },
    chromium: { label: 'Chromium 라이선스', file: ctx.electronDir ? path.join(ctx.electronDir, 'LICENSES.chromium.html') : '' },
    upstream: { label: 'ONLYOFFICE 원본 소스', url: brand.urls.upstream },
    agpl: { label: 'AGPLv3 전문 (웹)', url: brand.urls.agpl },
    patches: { label: '수정 내용(패치) 소스', url: brand.urls.patches },
  };
  for (const k of Object.keys(t)) {
    if (t[k].file) t[k].exists = fs.existsSync(t[k].file);
  }
  return t;
}

// What the About window shows. Plain data only (the window renders it with textContent).
function getInfo(ctx) {
  let editorBuild = [];
  try {
    editorBuild = fs.readFileSync(path.join(ctx.upstream, 'BUILD-INFO.txt'), 'utf8').split(/\r?\n/)
      .filter((l) => /^(upstream_version|built_at|engine)=/.test(l));
  } catch (e) { /* the stock tree has no BUILD-INFO.txt */ }
  const t = targets(ctx);
  return {
    product: brand.product,
    version: ctx.appVersion,
    tagline: brand.baseProduct + ' ' + brand.baseVersion + ' (' + brand.originalDeveloper + ') 기반 수정본',
    developerLine: '원 개발자 / Original developer: ' + brand.baseProduct + ', ' + brand.originalDeveloper,
    modifiedLine: '이 프로그램은 수정본입니다. 수정일 ' + brand.modified + ' / This is a modified version (modified ' + brand.modified + ').',
    notEndorsed: '이 수정본은 ' + brand.originalDeveloper + ' 와 무관하며 보증하지 않습니다. / Not endorsed by ' + brand.originalDeveloper + '.',
    trademark: brand.trademark,
    license: brand.license,
    warranty: '어떤 보증도 없이 "있는 그대로" 제공됩니다. / Provided WITHOUT ANY WARRANTY.',
    credits: brand.credits,
    components: [
      ['편집 엔진·화면 / Editors', brand.baseProduct + ' ' + brand.baseVersion],
      ['데스크톱 껍데기 / Shell', 'Electron ' + ctx.versions.electron + ' (Chromium ' + ctx.versions.chrome + ', Node ' + ctx.versions.node + ')'],
    ].concat(editorBuild.length ? [['편집기 트리 / Editor tree', editorBuild.join('  ')]] : []),
    buttons: Object.keys(t).filter((k) => !t[k].file || t[k].exists).map((k) => ({ id: k, label: t[k].label, external: !!t[k].url })),
  };
}

// kind comes from the window (untrusted): only known ids resolve, never an arbitrary path or URL
function resolveTarget(kind, ctx) {
  const all = targets(ctx);
  if (typeof kind !== 'string' || !Object.prototype.hasOwnProperty.call(all, kind)) return null;
  const t = all[kind];
  if (t.url) return /^https:\/\//.test(t.url) ? { type: 'url', url: t.url } : null;
  if (t.file && t.exists) return { type: 'file', path: t.file };
  return null;
}

module.exports = { brand, getInfo, resolveTarget, targets };
