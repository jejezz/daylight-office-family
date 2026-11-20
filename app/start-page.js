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
      newSlide: '새 프레젠테이션', newSlideSub: '발표 자료 (pptx)', newPdf: 'PDF 열기', newPdfSub: 'PDF 보기·양식 채우기',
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
      newSlide: 'New presentation', newSlideSub: 'Slides (pptx)', newPdf: 'Open PDF', newPdfSub: 'View PDF, fill forms',
      pin: 'Pin', unpin: 'Unpin', folder: 'Show in folder', remove: 'Remove from list', missing: 'File not found',
      clearAsk: 'Clear the whole recent list?', clearNote: 'Only the list is cleared, no file is deleted.', clearYes: 'Clear', cancel: 'Cancel',
      settingsTitle: 'Settings', lang: 'Interface language', theme: 'Theme', username: 'User name', apply: 'Apply',
      settingsHint: 'The language applies to this screen at once; document windows use it from the next document you open.',
      uiFont: 'Interface font', fontDefault: 'Default (OS system font)', fontNamsan: 'Seoul Namsan (Daylight font)', fontSample: 'The quick brown fox 123',
      uiFontHint: 'Applies to every screen of this app (start screen, About, the ribbon and menus of the editors). The fonts inside a document are chosen in the document.',
    },
    ja: {
      settings: '設定',
      about: '情報',
      subtitle: '文書・スプレッドシート・プレゼンテーションを一か所で',
      zoneIdle: 'ファイルをここにドラッグして開始',
      zoneSub: 'Word・Excel・PowerPoint 文書を新しいウィンドウで開きます',
      zoneArmed: 'このボックスの中に置いてください',
      zoneHot: '放すと開きます',
      zoneNone: '開ける文書がありません',
      openFile: 'ファイルを開く',
      recent: '最近使った文書',
      clearAll: 'すべて消去',
      empty: '最近使った文書はありません。ファイルを開くか、新規作成してください。',
      newWord: '新規文書',
      newWordSub: '文章・レポート (docx)',
      newCell: '新規スプレッドシート',
      newCellSub: '表・計算 (xlsx)',
      newSlide: '新規プレゼンテーション',
      newSlideSub: '発表資料 (pptx)',
      newPdf: 'PDF を開く',
      newPdfSub: 'PDF の閲覧・フォーム入力',
      pin: '固定',
      unpin: '固定を解除',
      folder: 'フォルダーで表示',
      remove: '一覧から削除',
      missing: 'ファイルが見つかりません',
      clearAsk: '最近使った文書の一覧をすべて消去しますか？',
      clearNote: '一覧だけが消去され、ファイルは削除されません。',
      clearYes: '消去',
      cancel: 'キャンセル',
      settingsTitle: '設定',
      lang: '表示言語',
      theme: 'テーマ',
      username: 'ユーザー名',
      apply: '適用',
      settingsHint: '言語はこの画面にすぐ反映され、文書ウィンドウは次に開く文書から反映されます。',
      uiFont: 'インターフェースのフォント',
      fontDefault: '既定 (OS のシステムフォント)',
      fontNamsan: 'Seoul Namsan (Daylight 標準)',
      fontSample: 'あいうえお ABC abc 123',
      uiFontHint: 'このアプリのすべての画面 (スタート画面、情報、エディターのリボンとメニュー) に適用されます。文書本文のフォントは文書内で選びます。',
    },
    zh: {
      settings: '设置',
      about: '关于',
      subtitle: '文档、电子表格和演示文稿，集于一处',
      zoneIdle: '将文件拖到此处开始',
      zoneSub: '在新窗口中打开 Word、Excel 和 PowerPoint 文档',
      zoneArmed: '请放在此框内',
      zoneHot: '松开即可打开',
      zoneNone: '没有可打开的文档',
      openFile: '打开文件',
      recent: '最近的文档',
      clearAll: '全部清除',
      empty: '没有最近的文档。请打开文件或新建一个。',
      newWord: '新建文档',
      newWordSub: '文字、报告 (docx)',
      newCell: '新建电子表格',
      newCellSub: '表格、计算 (xlsx)',
      newSlide: '新建演示文稿',
      newSlideSub: '幻灯片 (pptx)',
      newPdf: '打开 PDF',
      newPdfSub: '查看 PDF、填写表单',
      pin: '固定',
      unpin: '取消固定',
      folder: '在文件夹中显示',
      remove: '从列表中移除',
      missing: '找不到文件',
      clearAsk: '要清除整个最近文档列表吗？',
      clearNote: '只清除列表，不会删除文件。',
      clearYes: '清除',
      cancel: '取消',
      settingsTitle: '设置',
      lang: '界面语言',
      theme: '主题',
      username: '用户名',
      apply: '应用',
      settingsHint: '语言会立即应用到此界面，文档窗口从下一个打开的文档起生效。',
      uiFont: '界面字体',
      fontDefault: '默认 (操作系统系统字体)',
      fontNamsan: 'Seoul Namsan (Daylight 默认)',
      fontSample: '你好世界 ABC abc 123',
      uiFontHint: '应用于本应用的所有界面 (开始界面、关于、编辑器的功能区和菜单)。文档正文的字体在文档中选择。',
    },
    de: {
      settings: 'Einstellungen',
      about: 'Info',
      subtitle: 'Dokumente, Tabellen und Präsentationen an einem Ort',
      zoneIdle: 'Datei hierher ziehen, um zu beginnen',
      zoneSub: 'Öffnet Word-, Excel- und PowerPoint-Dokumente in einem neuen Fenster',
      zoneArmed: 'In diesem Feld ablegen',
      zoneHot: 'Loslassen zum Öffnen',
      zoneNone: 'Kein Dokument zum Öffnen',
      openFile: 'Datei öffnen',
      recent: 'Zuletzt verwendet',
      clearAll: 'Alle löschen',
      empty: 'Keine zuletzt verwendeten Dokumente. Öffnen Sie eine Datei oder erstellen Sie eine neue.',
      newWord: 'Neues Dokument',
      newWordSub: 'Text, Berichte (docx)',
      newCell: 'Neue Tabelle',
      newCellSub: 'Tabellen, Berechnungen (xlsx)',
      newSlide: 'Neue Präsentation',
      newSlideSub: 'Folien (pptx)',
      newPdf: 'PDF öffnen',
      newPdfSub: 'PDF ansehen, Formulare ausfüllen',
      pin: 'Anheften',
      unpin: 'Lösen',
      folder: 'Im Ordner anzeigen',
      remove: 'Aus Liste entfernen',
      missing: 'Datei nicht gefunden',
      clearAsk: 'Die gesamte Liste der zuletzt verwendeten Dokumente löschen?',
      clearNote: 'Es wird nur die Liste gelöscht, keine Datei.',
      clearYes: 'Löschen',
      cancel: 'Abbrechen',
      settingsTitle: 'Einstellungen',
      lang: 'Oberflächensprache',
      theme: 'Design',
      username: 'Benutzername',
      apply: 'Übernehmen',
      settingsHint: 'Die Sprache gilt sofort für diese Ansicht; Dokumentfenster verwenden sie ab dem nächsten geöffneten Dokument.',
      uiFont: 'Oberflächenschrift',
      fontDefault: 'Standard (Systemschrift des Betriebssystems)',
      fontNamsan: 'Seoul Namsan (Daylight-Standard)',
      fontSample: 'Franz jagt im Auto ABC abc 123',
      uiFontHint: 'Gilt für alle Ansichten dieser App (Startseite, Info, Menüband und Menüs der Editoren). Die Schriften im Dokument werden im Dokument gewählt.',
    },
    fr: {
      settings: 'Paramètres',
      about: 'À propos',
      subtitle: 'Documents, feuilles de calcul et présentations au même endroit',
      zoneIdle: 'Faites glisser un fichier ici pour commencer',
      zoneSub: 'Ouvre les documents Word, Excel et PowerPoint dans une nouvelle fenêtre',
      zoneArmed: 'Déposez dans cette zone',
      zoneHot: 'Relâchez pour ouvrir',
      zoneNone: 'Aucun document à ouvrir',
      openFile: 'Ouvrir un fichier',
      recent: 'Documents récents',
      clearAll: 'Tout effacer',
      empty: 'Aucun document récent. Ouvrez un fichier ou créez-en un.',
      newWord: 'Nouveau document',
      newWordSub: 'Texte, rapports (docx)',
      newCell: 'Nouvelle feuille de calcul',
      newCellSub: 'Tableaux, calculs (xlsx)',
      newSlide: 'Nouvelle présentation',
      newSlideSub: 'Diapositives (pptx)',
      newPdf: 'Ouvrir un PDF',
      newPdfSub: 'Lire un PDF, remplir des formulaires',
      pin: 'Épingler',
      unpin: 'Désépingler',
      folder: 'Afficher dans le dossier',
      remove: 'Retirer de la liste',
      missing: 'Fichier introuvable',
      clearAsk: 'Effacer toute la liste des documents récents ?',
      clearNote: 'Seule la liste est effacée, aucun fichier n’est supprimé.',
      clearYes: 'Effacer',
      cancel: 'Annuler',
      settingsTitle: 'Paramètres',
      lang: 'Langue de l’interface',
      theme: 'Thème',
      username: 'Nom d’utilisateur',
      apply: 'Appliquer',
      settingsHint: 'La langue s’applique tout de suite à cet écran ; les fenêtres de document l’utilisent à partir du prochain document ouvert.',
      uiFont: 'Police de l’interface',
      fontDefault: 'Par défaut (police système du système d’exploitation)',
      fontNamsan: 'Seoul Namsan (police Daylight)',
      fontSample: 'Portez ce vieux whisky ABC abc 123',
      uiFontHint: 'S’applique à tous les écrans de cette application (accueil, À propos, ruban et menus des éditeurs). Les polices du document se choisissent dans le document.',
    },
    es: {
      settings: 'Configuración',
      about: 'Acerca de',
      subtitle: 'Documentos, hojas de cálculo y presentaciones en un solo lugar',
      zoneIdle: 'Arrastre un archivo aquí para empezar',
      zoneSub: 'Abre documentos de Word, Excel y PowerPoint en una ventana nueva',
      zoneArmed: 'Suéltelo dentro de este cuadro',
      zoneHot: 'Suelte para abrir',
      zoneNone: 'No hay ningún documento que abrir',
      openFile: 'Abrir archivo',
      recent: 'Documentos recientes',
      clearAll: 'Borrar todo',
      empty: 'No hay documentos recientes. Abra un archivo o cree uno nuevo.',
      newWord: 'Documento nuevo',
      newWordSub: 'Texto, informes (docx)',
      newCell: 'Hoja de cálculo nueva',
      newCellSub: 'Tablas, cálculos (xlsx)',
      newSlide: 'Presentación nueva',
      newSlideSub: 'Diapositivas (pptx)',
      newPdf: 'Abrir PDF',
      newPdfSub: 'Ver PDF, rellenar formularios',
      pin: 'Fijar',
      unpin: 'Desfijar',
      folder: 'Mostrar en la carpeta',
      remove: 'Quitar de la lista',
      missing: 'Archivo no encontrado',
      clearAsk: '¿Borrar toda la lista de documentos recientes?',
      clearNote: 'Solo se borra la lista; ningún archivo se elimina.',
      clearYes: 'Borrar',
      cancel: 'Cancelar',
      settingsTitle: 'Configuración',
      lang: 'Idioma de la interfaz',
      theme: 'Tema',
      username: 'Nombre de usuario',
      apply: 'Aplicar',
      settingsHint: 'El idioma se aplica de inmediato a esta pantalla; las ventanas de documento lo usan desde el próximo documento que abra.',
      uiFont: 'Fuente de la interfaz',
      fontDefault: 'Predeterminada (fuente del sistema operativo)',
      fontNamsan: 'Seoul Namsan (fuente de Daylight)',
      fontSample: 'El veloz murciélago ABC abc 123',
      uiFontHint: 'Se aplica a todas las pantallas de esta aplicación (inicio, Acerca de, la cinta y los menús de los editores). Las fuentes dentro de un documento se eligen en el documento.',
    },
    ru: {
      settings: 'Настройки',
      about: 'О программе',
      subtitle: 'Документы, таблицы и презентации в одном месте',
      zoneIdle: 'Перетащите файл сюда, чтобы начать',
      zoneSub: 'Открывает документы Word, Excel и PowerPoint в новом окне',
      zoneArmed: 'Отпустите внутри этой области',
      zoneHot: 'Отпустите, чтобы открыть',
      zoneNone: 'Нет документов, которые можно открыть',
      openFile: 'Открыть файл',
      recent: 'Недавние документы',
      clearAll: 'Очистить всё',
      empty: 'Нет недавних документов. Откройте файл или создайте новый.',
      newWord: 'Новый документ',
      newWordSub: 'Текст, отчёты (docx)',
      newCell: 'Новая таблица',
      newCellSub: 'Таблицы, вычисления (xlsx)',
      newSlide: 'Новая презентация',
      newSlideSub: 'Слайды (pptx)',
      newPdf: 'Открыть PDF',
      newPdfSub: 'Просмотр PDF, заполнение форм',
      pin: 'Закрепить',
      unpin: 'Открепить',
      folder: 'Показать в папке',
      remove: 'Удалить из списка',
      missing: 'Файл не найден',
      clearAsk: 'Очистить весь список недавних документов?',
      clearNote: 'Очищается только список, файлы не удаляются.',
      clearYes: 'Очистить',
      cancel: 'Отмена',
      settingsTitle: 'Настройки',
      lang: 'Язык интерфейса',
      theme: 'Тема',
      username: 'Имя пользователя',
      apply: 'Применить',
      settingsHint: 'Язык сразу применяется к этому экрану; окна документов используют его, начиная со следующего открытого документа.',
      uiFont: 'Шрифт интерфейса',
      fontDefault: 'По умолчанию (системный шрифт ОС)',
      fontNamsan: 'Seoul Namsan (шрифт Daylight)',
      fontSample: 'Съешь же ещё этих булок ABC abc 123',
      uiFontHint: 'Применяется ко всем экранам приложения (стартовый экран, О программе, лента и меню редакторов). Шрифты внутри документа выбираются в документе.',
    },
  };
  // one dictionary for the UI language, English for anything that is not translated
  // languages of the page: ko en ja zh de fr es ru (same set as the About screen); the others show English
  const langOf = (code) => { const k = String(code || '').slice(0, 2).toLowerCase(); return Object.prototype.hasOwnProperty.call(STR, k) ? k : 'en'; };
  const strings = (langCode) => Object.assign({}, STR.en, STR[langOf(langCode)]);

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

  if (typeof module !== 'undefined' && module.exports) { module.exports = { STR, strings, fmtDate, kindOf, baseName, dirName, sortRecents, themeTypeOf, ICON_OF, sanitizeFont, fontStack, langOf }; return; }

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
      applySettings: noop, fonts: () => Promise.resolve(null), about: noop, log: noop, pathOf: () => '', openPaths: () => Promise.resolve(0), openUriList: () => Promise.resolve(0),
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
    fillFonts(init.settings.uiFont || '');
  }
  // a select (not an input with a datalist: that one filters its list by the text already in the box, so after a font was
  // chosen only that one font was left in the list). First entry = default; every font is drawn in its own font.
  function fillFonts(cur) {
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
    const label = (f) => (f.v === 'Seoul Namsan' ? S.fontNamsan : (isKo && f.ko ? f.ko : f.v));
    const pinned = entries.filter((f) => f.v === 'Seoul Namsan');
    const rest = entries.filter((f) => f.v !== 'Seoul Namsan').sort((a, b) => label(a).localeCompare(label(b), langOf(init.settings.lang)));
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
  function openSettings() {
    fillSettings(); $('dlgSettings').showModal();
    // the shell repeats the system font dump when the last one is old: refill the box when the list changed (keeps the choice made meanwhile)
    api.fonts().then((list) => {
      if (!Array.isArray(list) || JSON.stringify(list) === JSON.stringify(init.fonts)) return;
      init.fonts = list; fillFonts($('selFont').value);
    }).catch(() => {});
  }
  function applySettings() {
    const s = { lang: $('selLang').value, theme: $('selTheme').value, username: $('inpUser').value.trim() || init.settings.username, font: sanitizeFont($('selFont').value) };
    api.applySettings(s);
    init.settings = Object.assign({}, s, { uiFont: s.font });
    applyFont(s.font);
    S = strings(s.lang); document.documentElement.lang = langOf(s.lang);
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
    document.documentElement.lang = langOf(d.settings.lang);
    $('brand').textContent = d.product; $('product').textContent = d.product; document.title = d.product;
    applyTheme(d.themeType);
    if (d.fontCss) { const st = document.createElement('style'); st.textContent = d.fontCss; document.head.appendChild(st); } // bundled Seoul Namsan (font-src file:)
    applyFont(d.settings.uiFont);
    recents = d.recents || [];
    wire(); applyStrings(); renderRecents();
  });
})();
