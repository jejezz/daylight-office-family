'use strict';
// Start screen page logic. Talks to the shell only through window.startAPI (app/start-preload.js).
// Everything shown is set with textContent / attributes, never parsed as HTML. Pure helpers are exported for tools/start-page-check.js.
(function () {
  const STR = {
    ko: {
      settings: '설정', about: '정보', subtitle: '문서 · 스프레드시트 · 프레젠테이션을 한곳에서',
      zoneIdle: '시작하려면 파일을 끌어다 놓으세요', zoneSub: 'Word · Excel · PowerPoint 문서를 새 창으로 엽니다',
      zoneArmed: '이 상자 안에 놓으세요', zoneHot: '놓으면 열립니다', zoneNone: '열 수 있는 문서가 없습니다',
      openFile: '파일 열기', recent: '최근 문서', clearAll: '모두 지우기', empty: '최근 문서가 없습니다. 파일을 열거나 새로 만들어 보세요.',
      newWord: '새 문서', newWordSub: '글 · 보고서 (docx)', newCell: '새 스프레드시트', newCellSub: '표 · 계산 (xlsx)',
      newSlide: '새 프레젠테이션', newSlideSub: '발표 자료 (pptx)', newPdf: '새 PDF', newPdfSub: 'PDF 양식 (준비 중)',
      pin: '고정', unpin: '고정 해제', folder: '폴더에서 보기', remove: '목록에서 제거', missing: '파일을 찾을 수 없습니다',
      clearAsk: '최근 문서 목록을 모두 지울까요?', clearNote: '목록만 지워지고 파일은 삭제되지 않습니다.', clearYes: '지우기', cancel: '취소',
      settingsTitle: '설정', lang: '인터페이스 언어', theme: '테마', username: '사용자 이름', apply: '적용',
      settingsHint: '언어는 이 화면에 바로 적용되고, 문서 창은 새로 여는 문서부터 적용됩니다.',
      uiFont: '인터페이스 글꼴', fontDefault: '기본 (OS 시스템 서체)', fontNamsan: '서울남산체 (Daylight 기본)', fontSample: '가나다라 ABC abc 123',
      uiFontHint: '이 앱의 모든 화면(시작 화면, 정보, 편집기의 리본과 메뉴)에 적용됩니다. 문서 본문의 글꼴은 문서에서 정합니다.',
    },
    en: {
      settings: 'Settings', about: 'About', subtitle: 'Documents, spreadsheets and presentations in one place',
      zoneIdle: 'Drag a file here to start', zoneSub: 'Opens Word, Excel and PowerPoint documents in a new window',
      zoneArmed: 'Drop inside this box', zoneHot: 'Release to open', zoneNone: 'No document to open',
      openFile: 'Open file', recent: 'Recent documents', clearAll: 'Clear all', empty: 'No recent documents. Open a file or create a new one.',
      newWord: 'New document', newWordSub: 'Text, reports (docx)', newCell: 'New spreadsheet', newCellSub: 'Tables, calculations (xlsx)',
      newSlide: 'New presentation', newSlideSub: 'Slides (pptx)', newPdf: 'New PDF', newPdfSub: 'PDF form (coming soon)',
      pin: 'Pin', unpin: 'Unpin', folder: 'Show in folder', remove: 'Remove from list', missing: 'File not found',
      clearAsk: 'Clear the whole recent list?', clearNote: 'Only the list is cleared, no file is deleted.', clearYes: 'Clear', cancel: 'Cancel',
      settingsTitle: 'Settings', lang: 'Interface language', theme: 'Theme', username: 'User name', apply: 'Apply',
      settingsHint: 'The language applies to this screen at once; document windows use it from the next document you open.',
      uiFont: 'Interface font', fontDefault: 'Default (OS system font)', fontNamsan: 'Seoul Namsan (Daylight font)', fontSample: 'The quick brown fox 123',
      uiFontHint: 'Applies to every screen of this app (start screen, About, the ribbon and menus of the editors). The fonts inside a document are chosen in the document.',
    },
  };
  // one dictionary for the UI language, English for anything that is not translated
  const strings = (langCode) => Object.assign({}, STR.en, /^ko/i.test(String(langCode || '')) ? STR.ko : {});

  // 'DD.MM.YYYY HH:MM' (the date format of the recent list) -> 'YYYY-MM-DD'; unknown text is returned as it is
  function fmtDate(s) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(String(s || ''));
    return m ? m[3] + '-' + m[2] + '-' + m[1] : String(s || '');
  }
  // file format code (loginpage/src/sdk/format.js) -> 'word' | 'slide' | 'cell' | 'pdf' | 'other'
  function kindOf(type) {
    const t = Number(type) || 0;
    if (t >= 0x200 && t < 0x300) return 'pdf';
    if (t >= 0x100 && t < 0x200) return 'cell';
    if (t >= 0x80 && t < 0x100) return 'slide';
    if (t >= 0x40 && t < 0x80) return 'word';
    return 'other';
  }
  const ICON_OF = { word: 'i-word', cell: 'i-sheet', slide: 'i-slide', pdf: 'i-pdf', other: 'i-file' };
  function baseName(p) { const m = /([^\\/]+)$/.exec(String(p || '')); return m ? m[1] : String(p || ''); }
  function dirName(p) { const s = String(p || ''); const i = Math.max(s.lastIndexOf('\\'), s.lastIndexOf('/')); return i > 0 ? s.slice(0, i) : ''; }
  // pinned entries first, the rest keeps the order (newest first); the index in the shell's list stays the id
  function sortRecents(list) {
    const arr = (list || []).map((r, i) => Object.assign({ pos: i }, r));
    return arr.filter((r) => r.pin).concat(arr.filter((r) => !r.pin));
  }
  // interface font: same rule as app/start.js (the shell checks again): letters (also Korean), digits, spaces and . _ ( ) + -
  const FONT_NAME = /^[\p{L}\p{N} ._()+\-]{1,80}$/u;
  const FONT_FALLBACK = 'system-ui, "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  function sanitizeFont(name) { const n = String(name == null ? '' : name).trim(); return FONT_NAME.test(n) ? n : ''; }
  function fontStack(name) { const n = sanitizeFont(name); return n ? '"' + n + '", ' + FONT_FALLBACK : ''; }
  // theme id -> 'dark' | 'light' (the table comes from the shell: init.themes); 'theme-system' follows the OS
  function themeTypeOf(id, themes, systemDark) {
    const t = (themes || []).find((x) => x.id === id);
    if (!t) return /dark|night/i.test(String(id)) ? 'dark' : 'light';
    return t.type === 'system' ? (systemDark ? 'dark' : 'light') : t.type;
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { STR, strings, fmtDate, kindOf, baseName, dirName, sortRecents, themeTypeOf, ICON_OF, sanitizeFont, fontStack }; return; }

  // ---------------------------------------------------------------- page
  const $ = (id) => document.getElementById(id);
  const api = window.startAPI || demoApi(); // without the shell (a plain browser preview) the page shows sample data
  let S = strings('ko');
  let init = null;
  let recents = [];
  const systemDark = () => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

  function demoApi() {
    const sample = [
      { id: 0, path: 'C:\\Users\\demo\\Documents\\2026 사업 계획서.docx', type: 65, modifyed: '19.11.2026 15:58', pin: true, exist: true },
      { id: 1, path: 'D:\\Work\\월간 매출 집계.xlsx', type: 257, modifyed: '18.11.2026 09:12', pin: false, exist: true },
      { id: 2, path: 'C:\\Users\\demo\\Desktop\\분기 발표.pptx', type: 129, modifyed: '16.11.2026 17:40', pin: false, exist: true },
      { id: 3, path: 'C:\\Users\\demo\\Downloads\\계약서 초안.pdf', type: 513, modifyed: '10.11.2026 11:03', pin: false, exist: false },
    ];
    const noop = () => {};
    return {
      init: () => Promise.resolve({ product: 'Daylight Office', version: '0.0.1', settings: { lang: 'ko-KR', theme: 'theme-night', username: 'demo' },
        langs: [{ code: 'ko-KR', name: '한국어' }, { code: 'en-US', name: 'English' }], fonts: [{ v: 'Seoul Namsan', ko: '서울남산체' }, { v: 'Arial', ko: '' }, { v: 'Malgun Gothic', ko: '맑은 고딕' }, { v: 'Segoe UI', ko: '' }],
        themes: [{ id: 'theme-system', ko: '시스템 설정 따르기', en: 'Follow the system', type: 'system' }, { id: 'theme-night', ko: '어둡게', en: 'Dark', type: 'dark' }, { id: 'theme-white', ko: '밝게', en: 'Light', type: 'light' }],
        effectiveTheme: new URLSearchParams(location.search).get('theme') === 'light' ? 'theme-white' : 'theme-night', themeType: new URLSearchParams(location.search).get('theme') === 'light' ? 'light' : 'dark', recents: new URLSearchParams(location.search).get('empty') ? [] : sample }),
      recents: () => Promise.resolve(sample), onRecents: noop, onMessage: noop, create: noop, openDialog: noop, openRecent: noop, explore: noop, pin: noop, remove: noop, removeAll: noop,
      applySettings: noop, about: noop, log: noop, pathOf: () => '', openPaths: () => Promise.resolve(0), openUriList: () => Promise.resolve(0),
    };
  }

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(id, cls) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg'); if (cls) s.setAttribute('class', cls);
    const u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#' + id); s.appendChild(u);
    return s;
  }

  function applyStrings() {
    for (const n of document.querySelectorAll('[data-i18n]')) n.textContent = S[n.getAttribute('data-i18n')] || '';
    for (const n of document.querySelectorAll('[data-i18n-label]')) { const t = S[n.getAttribute('data-i18n-label')] || ''; n.setAttribute('aria-label', t); n.title = t; }
    setZoneText(zoneState);
  }
  let zoneState = 'idle';
  function setZoneText(state) {
    zoneState = state;
    $('zoneTitle').textContent = state === 'hot' ? S.zoneHot : state === 'armed' ? S.zoneArmed : state === 'none' ? S.zoneNone : S.zoneIdle;
    $('zoneSub').textContent = S.zoneSub;
  }
  // the interface font of this page: one CSS variable on the root (the shell applies the same font to the other windows)
  function applyFont(name) { const st = fontStack(name); if (st) document.documentElement.style.setProperty('--ui-font', st); else document.documentElement.style.removeProperty('--ui-font'); }
  function applyTheme(type) { document.documentElement.setAttribute('data-theme', type === 'light' ? 'light' : 'dark'); }

  // ---------------------------------------------------------------- recent list
  function renderRecents() {
    const ul = $('list');
    ul.textContent = '';
    const rows = sortRecents(recents);
    $('empty').style.display = rows.length ? 'none' : 'block';
    $('btnClear').style.display = rows.length ? '' : 'none';
    for (const r of rows) {
      const li = el('li', 'row' + (r.exist === false ? ' missing' : ''));
      const main = el('button', 'row-main');
      main.type = 'button';
      main.title = r.path + (r.exist === false ? '\n' + S.missing : '');
      const k = kindOf(r.type);
      main.appendChild(icon(ICON_OF[k], 'kind ' + k));
      const info = el('span', 'info');
      info.appendChild(el('b', null, baseName(r.path)));
      info.appendChild(el('small', null, r.exist === false ? S.missing + ' · ' + dirName(r.path) : dirName(r.path)));
      main.appendChild(info);
      main.appendChild(el('span', 'date', fmtDate(r.modifyed)));
      main.addEventListener('click', () => api.openRecent(r.pos, r.path));
      li.appendChild(main);

      const pin = el('button', 'row-btn' + (r.pin ? ' on' : '')); pin.type = 'button'; pin.title = r.pin ? S.unpin : S.pin;
      pin.appendChild(icon('i-star')); pin.addEventListener('click', () => api.pin(r.pos, !r.pin));
      const fold = el('button', 'row-btn'); fold.type = 'button'; fold.title = S.folder;
      fold.appendChild(icon('i-folder')); fold.addEventListener('click', () => api.explore(r.path));
      const del = el('button', 'row-btn'); del.type = 'button'; del.title = S.remove;
      del.appendChild(icon('i-x')); del.addEventListener('click', () => api.remove(r.pos));
      li.appendChild(pin); li.appendChild(fold); li.appendChild(del);
      ul.appendChild(li);
    }
  }

  // ---------------------------------------------------------------- settings dialog
  function fillSettings() {
    const lang = $('selLang'), theme = $('selTheme');
    lang.textContent = ''; theme.textContent = '';
    for (const l of init.langs) { const o = el('option', null, l.name); o.value = l.code; lang.appendChild(o); }
    const ko = /^ko/i.test(init.settings.lang);
    for (const t of init.themes) { const o = el('option', null, ko ? t.ko : t.en); o.value = t.id; theme.appendChild(o); }
    lang.value = init.settings.lang; theme.value = init.settings.theme; $('inpUser').value = init.settings.username || '';
    // a select (not an input with a datalist: that one filters its list by the text already in the box, so after a font was
    // chosen only that one font was left in the list). First entry = default; every font is drawn in its own font.
    const isKo = /^ko/i.test(init.settings.lang);
    const sel = $('selFont'); sel.textContent = '';
    const addFont = (value, text) => {
      const o = document.createElement('option'); o.value = value; o.textContent = text;
      if (value) { const st = fontStack(value); if (st) o.style.fontFamily = st; }
      sel.appendChild(o);
    };
    addFont('', S.fontDefault);
    // entries {v, ko}: the value is the family name (what is stored), the text is the Korean name when the UI is Korean
    const entries = (init.fonts || []).map((f) => (typeof f === 'string' ? { v: f, ko: '' } : f));
    const cur = init.settings.uiFont || '';
    const label = (f) => (f.v === 'Seoul Namsan' ? S.fontNamsan : (isKo && f.ko ? f.ko : f.v));
    const pinned = entries.filter((f) => f.v === 'Seoul Namsan');
    const rest = entries.filter((f) => f.v !== 'Seoul Namsan').sort((a, b) => label(a).localeCompare(label(b), isKo ? 'ko' : 'en'));
    const all = pinned.concat(rest);
    if (cur && !all.some((f) => f.v === cur)) all.unshift({ v: cur, ko: '' }); // a stored font that is not in the list (not installed here any more)
    for (const f of all) addFont(f.v, label(f));
    sel.value = cur;
    previewFont();
  }
  // the sample line shows the typed / chosen font at once
  function previewFont() {
    const st = fontStack($('selFont').value);
    if (st) $('fontPreview').style.fontFamily = st; else $('fontPreview').style.removeProperty('font-family');
  }
  function openSettings() { fillSettings(); $('dlgSettings').showModal(); }
  function applySettings() {
    const s = { lang: $('selLang').value, theme: $('selTheme').value, username: $('inpUser').value.trim() || init.settings.username, font: sanitizeFont($('selFont').value) };
    api.applySettings(s);
    init.settings = Object.assign({}, s, { uiFont: s.font });
    applyFont(s.font);
    S = strings(s.lang); document.documentElement.lang = /^ko/i.test(s.lang) ? 'ko' : 'en';
    applyStrings(); renderRecents();
    applyTheme(themeTypeOf(s.theme, init.themes, systemDark())); // the shell also announces it (uitheme:changed) to every window
    $('dlgSettings').close();
  }

  // ---------------------------------------------------------------- drop zone
  // While a file is dragged over the window the zone lights up (dashed -> accent); with the pointer inside it the border turns
  // solid and the text says "release". Only the zone accepts a drop; elsewhere the cursor says "not allowed".
  const dragHas = (e, t) => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf(t) >= 0);
  const isDrag = (e) => dragHas(e, 'Files') || dragHas(e, 'text/uri-list');
  let armTimer = null;
  function arm() { document.body.classList.add('armed'); if (zoneState === 'idle' || zoneState === 'none') setZoneText('armed'); if (armTimer) clearTimeout(armTimer); armTimer = setTimeout(disarm, 1200); }
  function disarm() { document.body.classList.remove('armed'); $('zone').classList.remove('hot'); setZoneText('idle'); if (armTimer) { clearTimeout(armTimer); armTimer = null; } }
  function wireDrop() {
    const zone = $('zone');
    window.addEventListener('dragenter', (e) => { if (isDrag(e)) { e.preventDefault(); arm(); } });
    window.addEventListener('dragover', (e) => {
      if (!isDrag(e)) return;
      e.preventDefault(); arm();
      const inside = zone.contains(e.target);
      zone.classList.toggle('hot', inside);
      setZoneText(inside ? 'hot' : 'armed');
      e.dataTransfer.dropEffect = inside ? 'copy' : 'none';
    });
    window.addEventListener('dragleave', (e) => { if (e.relatedTarget === null) disarm(); });
    window.addEventListener('dragend', disarm);
    window.addEventListener('drop', (e) => {
      e.preventDefault(); // never let Chromium navigate to what was dropped
      const inside = zone.contains(e.target);
      disarm();
      if (!isDrag(e) || !inside) { api.log('drop ignored: ' + (isDrag(e) ? 'outside the zone' : 'not a file drag')); return; }
      // read the data now (it is only valid during the event); each File goes to the bridge on its own
      const files = Array.from(e.dataTransfer.files || []);
      const paths = files.map((f) => api.pathOf(f)).filter(Boolean);
      const uris = dragHas(e, 'text/uri-list') ? e.dataTransfer.getData('text/uri-list') : '';
      api.log('drop: ' + files.length + ' file(s), ' + paths.length + ' path(s), uri-list ' + (uris ? 'yes' : 'no'));
      const work = paths.length ? api.openPaths(paths) : (uris ? api.openUriList(uris) : Promise.resolve(0));
      Promise.resolve(work).then((n) => {
        api.log('drop: opened ' + n);
        if (!n) { setZoneText('none'); setTimeout(() => { if (zoneState === 'none') setZoneText('idle'); }, 2200); }
      });
    });
  }

  // ---------------------------------------------------------------- start
  function wire() {
    $('btnSettings').addEventListener('click', openSettings);
    $('btnAbout').addEventListener('click', () => api.about());
    $('btnOpen').addEventListener('click', () => api.openDialog());
    for (const b of document.querySelectorAll('.newcard')) b.addEventListener('click', () => api.create(b.getAttribute('data-kind')));
    $('btnClear').addEventListener('click', () => $('dlgClear').showModal());
    $('btnClearNo').addEventListener('click', () => $('dlgClear').close());
    $('btnClearYes').addEventListener('click', () => { api.removeAll(); $('dlgClear').close(); });
    $('btnSettingsCancel').addEventListener('click', () => $('dlgSettings').close());
    $('selFont').addEventListener('change', previewFont);
    $('formSettings').addEventListener('submit', (e) => { e.preventDefault(); applySettings(); });
    wireDrop();
    api.onRecents((list) => { recents = Array.isArray(list) ? list : []; renderRecents(); });
    api.onMessage((cmd, param) => {
      if (cmd === 'font:changed') { init.settings.uiFont = String(param || ''); applyFont(init.settings.uiFont); }
      else if (cmd === 'uitheme:changed') { init.settings.theme = String(param); applyTheme(themeTypeOf(String(param), init.themes, systemDark())); }
      else if (cmd === 'renderervars:changed' && init.settings.theme === 'theme-system') applyTheme(themeTypeOf('theme-system', init.themes, systemDark()));
    });
  }

  api.init().then((d) => {
    init = d;
    S = strings(d.settings.lang);
    document.documentElement.lang = /^ko/i.test(d.settings.lang) ? 'ko' : 'en';
    $('brand').textContent = d.product; $('product').textContent = d.product; document.title = d.product;
    applyTheme(d.themeType);
    if (d.fontCss) { const st = document.createElement('style'); st.textContent = d.fontCss; document.head.appendChild(st); } // bundled Seoul Namsan (font-src file:)
    applyFont(d.settings.uiFont);
    recents = d.recents || [];
    wire(); applyStrings(); renderRecents();
  });
})();
