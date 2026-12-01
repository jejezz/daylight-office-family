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
      uiFont: '인터페이스 글꼴', fontDefault: 'OS 시스템 서체', fontBundled: '고운돋움 (Daylight 기본)', fontSample: '가나다라 ABC abc 123',
      uiFontHint: '이 앱의 모든 화면(시작 화면, 정보, 편집기의 리본과 메뉴)에 적용됩니다. 문서 본문의 글꼴은 문서에서 정합니다.',
      openPdf: '내보낸 PDF 를 바로 열기 (기본 PDF 앱)',
      moreRecent: '최근 문서 더 보기', recoverBtn: '복구할 문서', dockClose: '닫기',
      recoverTitle: '복구할 수 있는 문서',
      recoverNote: '프로그램이 예기치 않게 종료되어 저장하지 못한 작업입니다. 복구하면 내 문서의 "Daylight Recovered" 폴더에 새 파일로 저장하고 엽니다. 원본 파일은 바뀌지 않습니다.',
      recoverRestore: '복구',
      recoverRestoreAll: '모두 복구',
      recoverDiscard: '삭제',
      recoverDiscardAll: '모두 삭제',
      recoverNone: '복구할 문서가 없습니다.',
      editsCount: '편집 {n}건',
      defaultsLabel: '기본 앱',
      defaultsOpen: '기본 앱 설정 안내…',
      defaultsTitle: '기본 앱',
      defaultsIntro: 'Windows는 프로그램이 기본 앱을 직접 바꾸지 못하게 막아 둡니다. Windows 설정에서 아래 순서대로 {app}을(를) 고르세요.',
      defaultsGo: 'Windows 설정 열기',
      defaultsStep1: '“Windows 설정 열기”를 누르세요. 설정 앱에 {app} 페이지가 열립니다.',
      defaultsStep2: '그 페이지 맨 위의 “기본값 설정” 단추를 누르면 설치할 때 고른 형식이 한 번에 {app}(으)로 바뀝니다.',
      defaultsStep3: '형식을 하나씩 바꾸려면 목록에서 형식(예: .docx)을 눌러 {app}을(를) 고르세요.',
      defaultsStep4: '목록에 형식이 안 보이면 아래 형식을 눌러 복사한 뒤, 설정 앱의 검색 칸(“파일 형식 또는 링크 유형 입력”)에 붙여 넣어 찾으세요.',
      defaultsTypes: '파일 형식 (눌러서 복사)',
      defaultsCopied: '복사했습니다',
      defaultsMissing: '설정 앱에 {app} 페이지가 열리지 않거나 원하는 형식이 없다면, 설치 프로그램을 다시 실행해 “파일 형식 연결”에서 형식을 고르세요. 설정과 문서는 그대로 남습니다.',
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
      uiFont: 'Interface font', fontDefault: 'OS system font', fontBundled: 'Gowun Dodum (Daylight default)', fontSample: 'The quick brown fox 123',
      uiFontHint: 'Applies to every screen of this app (start screen, About, the ribbon and menus of the editors). The fonts inside a document are chosen in the document.',
      openPdf: 'Open the PDF after exporting (default PDF app)',
      moreRecent: 'More recent documents', recoverBtn: 'Recover documents', dockClose: 'Close',
      recoverTitle: 'Documents that can be recovered',
      recoverNote: 'The program closed unexpectedly before this work was saved. Recovering saves each one as a new file in the "Daylight Recovered" folder of Documents and opens it. The original files are not changed.',
      recoverRestore: 'Recover',
      recoverRestoreAll: 'Recover all',
      recoverDiscard: 'Delete',
      recoverDiscardAll: 'Delete all',
      recoverNone: 'Nothing to recover.',
      editsCount: '{n} edit(s)',
      defaultsLabel: 'Default apps',
      defaultsOpen: 'How to set the default app…',
      defaultsTitle: 'Default apps',
      defaultsIntro: 'Windows does not let a program change the default apps by itself. Choose {app} in Windows Settings, in this order.',
      defaultsGo: 'Open Windows Settings',
      defaultsStep1: 'Press "Open Windows Settings". The page of {app} opens in the Settings app.',
      defaultsStep2: 'The "Set default" button at the top of that page switches all the file types you chose at the installation to {app} at once.',
      defaultsStep3: 'To change types one by one, click a type in the list (for example .docx) and choose {app}.',
      defaultsStep4: 'If a type is not in the list, click it below to copy it, then paste it into the search box of the Settings app ("Enter a file type or link type").',
      defaultsTypes: 'File types (click to copy)',
      defaultsCopied: 'Copied',
      defaultsMissing: 'If the page of {app} does not open, or a type you want is missing, run the installer again and pick the types under "File type associations". Your settings and documents are kept.',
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
      fontBundled: 'Gowun Dodum (Daylight 標準)',
      fontSample: 'あいうえお ABC abc 123',
      uiFontHint: 'このアプリのすべての画面 (スタート画面、情報、エディターのリボンとメニュー) に適用されます。文書本文のフォントは文書内で選びます。',
      openPdf: 'エクスポート後に PDF を開く (既定の PDF アプリ)',
      moreRecent: '最近のドキュメントをもっと見る', recoverBtn: '復元できる文書', dockClose: '閉じる',
      recoverTitle: '復元できる文書',
      recoverNote: 'プログラムが予期せず終了し、保存されていない作業です。復元すると、ドキュメントの「Daylight Recovered」フォルダーに新しいファイルとして保存して開きます。元のファイルは変更されません。',
      recoverRestore: '復元',
      recoverRestoreAll: 'すべて復元',
      recoverDiscard: '削除',
      recoverDiscardAll: 'すべて削除',
      recoverNone: '復元できる文書はありません。',
      editsCount: '編集 {n} 件',
      defaultsLabel: '既定のアプリ',
      defaultsOpen: '既定のアプリの設定方法…',
      defaultsTitle: '既定のアプリ',
      defaultsIntro: 'Windows では、プログラムが既定のアプリを自分で変更することはできません。Windows の設定で、次の順に {app} を選んでください。',
      defaultsGo: 'Windows の設定を開く',
      defaultsStep1: '「Windows の設定を開く」を押します。設定アプリに {app} のページが開きます。',
      defaultsStep2: 'そのページの一番上にある「既定値に設定」ボタンを押すと、インストール時に選んだ形式がまとめて {app} に切り替わります。',
      defaultsStep3: '形式を 1 つずつ変えるには、一覧から形式 (例: .docx) を押して {app} を選びます。',
      defaultsStep4: '一覧に形式が見つからない場合は、下の形式を押してコピーし、設定アプリの検索欄 (「ファイルの種類またはリンクの種類を入力」) に貼り付けて探します。',
      defaultsTypes: 'ファイルの種類 (押すとコピー)',
      defaultsCopied: 'コピーしました',
      defaultsMissing: '設定アプリに {app} のページが開かない、または目的の形式がない場合は、インストーラーをもう一度実行し、「ファイル形式の関連付け」で形式を選んでください。設定と文書はそのまま残ります。',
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
      fontBundled: 'Gowun Dodum (Daylight 默认)',
      fontSample: '你好世界 ABC abc 123',
      uiFontHint: '应用于本应用的所有界面 (开始界面、关于、编辑器的功能区和菜单)。文档正文的字体在文档中选择。',
      openPdf: '导出后打开 PDF (默认 PDF 应用)',
      moreRecent: '查看更多最近文档', recoverBtn: '可恢复的文档', dockClose: '关闭',
      recoverTitle: '可恢复的文档',
      recoverNote: '程序意外关闭，这些工作尚未保存。恢复时会在“文档”的 Daylight Recovered 文件夹中另存为新文件并打开。原文件不会被更改。',
      recoverRestore: '恢复',
      recoverRestoreAll: '全部恢复',
      recoverDiscard: '删除',
      recoverDiscardAll: '全部删除',
      recoverNone: '没有可恢复的文档。',
      editsCount: '{n} 处编辑',
      defaultsLabel: '默认应用',
      defaultsOpen: '默认应用设置说明…',
      defaultsTitle: '默认应用',
      defaultsIntro: 'Windows 不允许程序自行更改默认应用。请在 Windows 设置中按以下顺序选择 {app}。',
      defaultsGo: '打开 Windows 设置',
      defaultsStep1: '点击“打开 Windows 设置”。设置应用中会打开 {app} 的页面。',
      defaultsStep2: '点击该页面顶部的“设置默认值”按钮，安装时选择的文件类型会一次性全部改为 {app}。',
      defaultsStep3: '若要逐个更改，请在列表中点击文件类型（如 .docx）并选择 {app}。',
      defaultsStep4: '如果列表中没有找到某个类型，请点击下面的类型进行复制，然后粘贴到设置应用的搜索框（“输入文件类型或链接类型”）中查找。',
      defaultsTypes: '文件类型 (点击复制)',
      defaultsCopied: '已复制',
      defaultsMissing: '如果设置应用中没有打开 {app} 的页面，或缺少需要的类型，请重新运行安装程序，在“文件类型关联”中选择类型。设置和文档会保留。',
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
      fontBundled: 'Gowun Dodum (Daylight-Standard)',
      fontSample: 'Franz jagt im Auto ABC abc 123',
      uiFontHint: 'Gilt für alle Ansichten dieser App (Startseite, Info, Menüband und Menüs der Editoren). Die Schriften im Dokument werden im Dokument gewählt.',
      openPdf: 'PDF nach dem Export öffnen (Standard-PDF-App)',
      moreRecent: 'Weitere zuletzt verwendete Dokumente', recoverBtn: 'Wiederherstellbare Dokumente', dockClose: 'Schließen',
      recoverTitle: 'Wiederherstellbare Dokumente',
      recoverNote: 'Das Programm wurde unerwartet beendet, bevor diese Arbeit gespeichert war. Beim Wiederherstellen wird jedes Dokument als neue Datei im Ordner „Daylight Recovered“ unter „Dokumente“ gespeichert und geöffnet. Die Originaldateien bleiben unverändert.',
      recoverRestore: 'Wiederherstellen',
      recoverRestoreAll: 'Alle wiederherstellen',
      recoverDiscard: 'Löschen',
      recoverDiscardAll: 'Alle löschen',
      recoverNone: 'Nichts wiederherzustellen.',
      editsCount: '{n} Änderung(en)',
      defaultsLabel: 'Standard-Apps',
      defaultsOpen: 'Standard-App einrichten…',
      defaultsTitle: 'Standard-Apps',
      defaultsIntro: 'Windows erlaubt es Programmen nicht, die Standard-Apps selbst zu ändern. Wählen Sie {app} in den Windows-Einstellungen in dieser Reihenfolge aus.',
      defaultsGo: 'Windows-Einstellungen öffnen',
      defaultsStep1: 'Klicken Sie auf „Windows-Einstellungen öffnen“. In der Einstellungen-App öffnet sich die Seite von {app}.',
      defaultsStep2: 'Mit der Schaltfläche „Standard festlegen“ oben auf dieser Seite werden alle bei der Installation gewählten Dateitypen auf einmal auf {app} umgestellt.',
      defaultsStep3: 'Um Typen einzeln zu ändern, klicken Sie in der Liste auf einen Typ (z. B. .docx) und wählen Sie {app}.',
      defaultsStep4: 'Fehlt ein Typ in der Liste, klicken Sie ihn unten zum Kopieren an und fügen Sie ihn in das Suchfeld der Einstellungen-App („Dateityp oder Linktyp eingeben“) ein.',
      defaultsTypes: 'Dateitypen (zum Kopieren anklicken)',
      defaultsCopied: 'Kopiert',
      defaultsMissing: 'Öffnet sich die Seite von {app} nicht oder fehlt ein gewünschter Typ, führen Sie das Installationsprogramm erneut aus und wählen Sie die Typen unter „Dateitypzuordnungen“. Einstellungen und Dokumente bleiben erhalten.',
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
      fontBundled: 'Gowun Dodum (police Daylight)',
      fontSample: 'Portez ce vieux whisky ABC abc 123',
      uiFontHint: 'S’applique à tous les écrans de cette application (accueil, À propos, ruban et menus des éditeurs). Les polices du document se choisissent dans le document.',
      openPdf: 'Ouvrir le PDF après l’exportation (application PDF par défaut)',
      moreRecent: 'Plus de documents récents', recoverBtn: 'Documents à récupérer', dockClose: 'Fermer',
      recoverTitle: 'Documents récupérables',
      recoverNote: 'Le programme s’est fermé de façon inattendue avant l’enregistrement de ce travail. La récupération enregistre chaque document comme nouveau fichier dans le dossier « Daylight Recovered » de Documents, puis l’ouvre. Les fichiers d’origine ne sont pas modifiés.',
      recoverRestore: 'Récupérer',
      recoverRestoreAll: 'Tout récupérer',
      recoverDiscard: 'Supprimer',
      recoverDiscardAll: 'Tout supprimer',
      recoverNone: 'Rien à récupérer.',
      editsCount: '{n} modification(s)',
      defaultsLabel: 'Applications par défaut',
      defaultsOpen: 'Comment définir l’application par défaut…',
      defaultsTitle: 'Applications par défaut',
      defaultsIntro: 'Windows ne permet pas à un programme de modifier lui-même les applications par défaut. Choisissez {app} dans les Paramètres de Windows, dans cet ordre.',
      defaultsGo: 'Ouvrir les Paramètres de Windows',
      defaultsStep1: 'Cliquez sur « Ouvrir les Paramètres de Windows ». La page de {app} s’ouvre dans l’application Paramètres.',
      defaultsStep2: 'Le bouton « Définir par défaut » en haut de cette page remplace d’un coup tous les types de fichiers choisis à l’installation par {app}.',
      defaultsStep3: 'Pour changer les types un par un, cliquez sur un type dans la liste (par exemple .docx) et choisissez {app}.',
      defaultsStep4: 'Si un type n’apparaît pas dans la liste, cliquez dessus ci-dessous pour le copier, puis collez-le dans la zone de recherche de l’application Paramètres (« Saisir un type de fichier ou de lien »).',
      defaultsTypes: 'Types de fichiers (cliquer pour copier)',
      defaultsCopied: 'Copié',
      defaultsMissing: 'Si la page de {app} ne s’ouvre pas ou si un type souhaité manque, relancez le programme d’installation et choisissez les types dans « Associations de fichiers ». Vos réglages et documents sont conservés.',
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
      fontBundled: 'Gowun Dodum (fuente de Daylight)',
      fontSample: 'El veloz murciélago ABC abc 123',
      uiFontHint: 'Se aplica a todas las pantallas de esta aplicación (inicio, Acerca de, la cinta y los menús de los editores). Las fuentes dentro de un documento se eligen en el documento.',
      openPdf: 'Abrir el PDF después de exportar (aplicación PDF predeterminada)',
      moreRecent: 'Más documentos recientes', recoverBtn: 'Documentos por recuperar', dockClose: 'Cerrar',
      recoverTitle: 'Documentos recuperables',
      recoverNote: 'El programa se cerró de forma inesperada antes de guardar este trabajo. Al recuperar, cada documento se guarda como un archivo nuevo en la carpeta «Daylight Recovered» de Documentos y se abre. Los archivos originales no se modifican.',
      recoverRestore: 'Recuperar',
      recoverRestoreAll: 'Recuperar todo',
      recoverDiscard: 'Eliminar',
      recoverDiscardAll: 'Eliminar todo',
      recoverNone: 'Nada que recuperar.',
      editsCount: '{n} edición(es)',
      defaultsLabel: 'Aplicaciones predeterminadas',
      defaultsOpen: 'Cómo definir la aplicación predeterminada…',
      defaultsTitle: 'Aplicaciones predeterminadas',
      defaultsIntro: 'Windows no permite que un programa cambie por sí mismo las aplicaciones predeterminadas. Elija {app} en la Configuración de Windows siguiendo este orden.',
      defaultsGo: 'Abrir la Configuración de Windows',
      defaultsStep1: 'Pulse «Abrir la Configuración de Windows». En la aplicación Configuración se abrirá la página de {app}.',
      defaultsStep2: 'El botón «Establecer como predeterminada» de la parte superior de esa página cambia a {app} todos los tipos de archivo elegidos durante la instalación de una sola vez.',
      defaultsStep3: 'Para cambiar los tipos uno por uno, pulse un tipo de la lista (por ejemplo .docx) y elija {app}.',
      defaultsStep4: 'Si un tipo no aparece en la lista, púlselo abajo para copiarlo y péguelo en el cuadro de búsqueda de la aplicación Configuración («Escriba un tipo de archivo o de vínculo»).',
      defaultsTypes: 'Tipos de archivo (pulse para copiar)',
      defaultsCopied: 'Copiado',
      defaultsMissing: 'Si la página de {app} no se abre o falta un tipo que necesita, ejecute de nuevo el instalador y elija los tipos en «Asociaciones de archivos». Se conservan sus ajustes y documentos.',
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
      fontBundled: 'Gowun Dodum (шрифт Daylight)',
      fontSample: 'Съешь же ещё этих булок ABC abc 123',
      uiFontHint: 'Применяется ко всем экранам приложения (стартовый экран, О программе, лента и меню редакторов). Шрифты внутри документа выбираются в документе.',
      openPdf: 'Открывать PDF после экспорта (приложение PDF по умолчанию)',
      moreRecent: 'Больше недавних документов', recoverBtn: 'Документы для восстановления', dockClose: 'Закрыть',
      recoverTitle: 'Документы, доступные для восстановления',
      recoverNote: 'Программа неожиданно завершилась до сохранения этой работы. При восстановлении каждый документ сохраняется как новый файл в папке «Daylight Recovered» в «Документах» и открывается. Исходные файлы не изменяются.',
      recoverRestore: 'Восстановить',
      recoverRestoreAll: 'Восстановить все',
      recoverDiscard: 'Удалить',
      recoverDiscardAll: 'Удалить все',
      recoverNone: 'Восстанавливать нечего.',
      editsCount: 'Изменений: {n}',
      defaultsLabel: 'Приложения по умолчанию',
      defaultsOpen: 'Как выбрать приложение по умолчанию…',
      defaultsTitle: 'Приложения по умолчанию',
      defaultsIntro: 'Windows не позволяет программе самой менять приложения по умолчанию. Выберите {app} в Параметрах Windows в таком порядке.',
      defaultsGo: 'Открыть параметры Windows',
      defaultsStep1: 'Нажмите «Открыть параметры Windows». В приложении «Параметры» откроется страница {app}.',
      defaultsStep2: 'Кнопка «Установить по умолчанию» в верхней части этой страницы сразу переключает на {app} все типы файлов, выбранные при установке.',
      defaultsStep3: 'Чтобы менять типы по одному, нажмите тип в списке (например, .docx) и выберите {app}.',
      defaultsStep4: 'Если типа нет в списке, нажмите на него ниже, чтобы скопировать, и вставьте в поле поиска приложения «Параметры» («Введите тип файла или ссылки»).',
      defaultsTypes: 'Типы файлов (нажмите, чтобы скопировать)',
      defaultsCopied: 'Скопировано',
      defaultsMissing: 'Если страница {app} не открывается или нужного типа нет, запустите установщик ещё раз и выберите типы в разделе «Сопоставление файлов». Настройки и документы сохраняются.',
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
  const RECENT_LIMIT = 5; // the start screen shows this many recent documents; the whole list is behind "more" (the dock)
  // pinned first (sortRecents), then the first `limit` rows for the start screen; more = how many are left for the dock
  function recentView(list, limit) {
    const rows = sortRecents(list);
    return { rows, shown: rows.slice(0, limit), more: Math.max(0, rows.length - limit) };
  }
  // epoch ms -> 'YYYY-MM-DD HH:MM' in local time ('' for anything that is not a time)
  function fmtDateTime(ms) {
    const d = new Date(Number(ms));
    if (!isFinite(d.getTime())) return '';
    const p2 = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  // file extension -> kind of icon (recoverable documents have no format code, only the extension)
  function kindOfExt(ext) {
    const e = String(ext || '').toLowerCase();
    if (/^(docx?|odt|rtf|hwpx?)$/.test(e)) return 'word';
    if (/^(xlsx?|xlsm|ods|csv)$/.test(e)) return 'cell';
    if (/^(pptx?|odp)$/.test(e)) return 'slide';
    if (e === 'pdf') return 'pdf';
    return 'other';
  }
  // '{n} edit(s)' + {n: 3}; unknown names stay as they are
  function fillText(str, vars) { return String(str).replace(/\{(\w+)\}/g, (m, k) => (vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m)); }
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

  if (typeof module !== 'undefined' && module.exports) { module.exports = { STR, strings, fmtDate, kindOf, baseName, dirName, sortRecents, RECENT_LIMIT, recentView, fmtDateTime, kindOfExt, fillText, themeTypeOf, ICON_OF, sanitizeFont, fontStack, langOf }; return; }

  // ---------------------------------------------------------------- page
  const $ = (id) => document.getElementById(id);
  const api = window.startAPI || demoApi(); // without the shell (a plain browser preview) the page shows sample data
  let S = strings('ko');
  let init = null;
  let recents = [];
  let recovers = [];      // documents that can be recovered: [{id, title, ext, doctype, count, mtime}]
  let dockMode = '';      // '' (closed) | 'recent' | 'recover'
  let dockOpener = null;  // the button that opened the dock (gets the focus back)
  const systemDark = () => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

  function demoApi() {
    const sample = [
      { id: 0, path: 'C:\\Users\\demo\\Documents\\2026 사업 계획서.docx', type: 65, modifyed: '19.11.2026 15:58', pin: true, exist: true },
      { id: 1, path: 'D:\\Work\\월간 매출 집계.xlsx', type: 257, modifyed: '18.11.2026 09:12', pin: false, exist: true },
      { id: 2, path: 'C:\\Users\\demo\\Desktop\\분기 발표.pptx', type: 129, modifyed: '16.11.2026 17:40', pin: false, exist: true },
      { id: 3, path: 'C:\\Users\\demo\\Downloads\\계약서 초안.pdf', type: 513, modifyed: '10.11.2026 11:03', pin: false, exist: false },
      { id: 4, path: 'C:\\Users\\demo\\Documents\\회의록 11월.docx', type: 65, modifyed: '09.11.2026 10:21', pin: false, exist: true },
      { id: 5, path: 'D:\\Work\\예산안.xlsx', type: 257, modifyed: '08.11.2026 14:05', pin: false, exist: true },
      { id: 6, path: 'C:\\Users\\demo\\Desktop\\제품 소개.pptx', type: 129, modifyed: '05.11.2026 16:48', pin: false, exist: true },
    ];
    if (location.search.indexOf('few') >= 0) sample.length = 3;
    const noop = () => {};
    return {
      init: () => Promise.resolve({ product: 'Daylight Office', version: '0.2.0', platform: 'win32', assocTypes: ['.docx', '.doc', '.odt', '.rtf', '.xlsx', '.xls', '.ods', '.pptx', '.ppt', '.odp', '.pdf', '.hwp', '.hwpx'], settings: { lang: 'ko-KR', theme: 'theme-night', username: 'demo' },
        langs: [{ code: 'ko-KR', name: '한국어' }, { code: 'en-US', name: 'English' }], fonts: [{ v: 'Gowun Dodum', ko: '고운돋움' }, { v: 'Arial', ko: '' }, { v: 'Malgun Gothic', ko: '맑은 고딕' }, { v: 'Segoe UI', ko: '' }],
        themes: [{ id: 'theme-system', ko: '시스템 설정 따르기', en: 'Follow the system', type: 'system' }, { id: 'theme-night', ko: '어둡게', en: 'Dark', type: 'dark' }, { id: 'theme-white', ko: '밝게', en: 'Light', type: 'light' }],
        effectiveTheme: new URLSearchParams(location.search).get('theme') === 'light' ? 'theme-white' : 'theme-night', themeType: new URLSearchParams(location.search).get('theme') === 'light' ? 'light' : 'dark', recents: new URLSearchParams(location.search).get('empty') ? [] : sample }),
      recents: () => Promise.resolve(sample), onRecents: noop, onMessage: noop, create: noop, openDialog: noop, openRecent: noop, explore: noop, pin: noop, remove: noop, removeAll: noop,
      recovers: () => Promise.resolve(location.search.indexOf('norecover') >= 0 ? [] : [
        { id: 'a-1', title: '분기 보고서.docx', ext: 'docx', doctype: 'word', count: 124, mtime: Date.now() - 3600e3 },
        { id: 'a-2', title: '월간 매출 집계.xlsx', ext: 'xlsx', doctype: 'cell', count: 12, mtime: Date.now() - 26 * 3600e3 },
        { id: 'a-3', title: 'form.pdf', ext: 'pdf', doctype: 'pdf', count: 4, mtime: Date.now() - 50 * 3600e3 }]),
      onRecovers: noop, restore: noop, discard: noop, openDefaultApps: noop, copyText: noop,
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
    if ($('moreLabel')) { $('moreLabel').textContent = S.moreRecent + ' (' + recentView(recents, RECENT_LIMIT).rows.length + ')'; $('recoverLabel').textContent = S.recoverBtn; }
  }
  let zoneState = 'idle';
  function setZoneText(state) {
    zoneState = state;
    $('zoneTitle').textContent = state === 'hot' ? S.zoneHot : state === 'armed' ? S.zoneArmed : state === 'none' ? S.zoneNone : S.zoneIdle;
    $('zoneSub').textContent = S.zoneSub;
  }
  // the interface font of this page: one CSS variable on the root (the shell applies the same font to the other windows)
  // '' (default) means the bundled font whenever the shell offers it (init.fonts), so the default looks the same on every OS
  function effectiveFont(name) { return name || ((init && init.fonts || []).some((f) => (typeof f === 'string' ? f : f.v) === 'Gowun Dodum') ? 'Gowun Dodum' : ''); }
  function applyFont(name) { name = effectiveFont(name); const st = fontStack(name); if (st) document.documentElement.style.setProperty('--ui-font', st); else document.documentElement.style.removeProperty('--ui-font'); }
  function applyTheme(type) { document.documentElement.setAttribute('data-theme', type === 'light' ? 'light' : 'dark'); }

  // ---------------------------------------------------------------- recent list
  // one row of a recent document (start screen and dock use the same)
  function recentRow(r, fromDock) {
    const li = el('li', 'row' + (r.exist === false ? ' missing' : ''));
    const main = el('button', 'row-main');
    main.type = 'button';
    main.title = r.path + (r.exist === false ? '\n' + S.missing : '');
    const k = kindOf(r.type);
    main.appendChild(icon(ICON_OF[k], 'kind ' + k));
    const info = el('span', 'info');
    info.appendChild(el('b', null, baseName(r.path)));
    info.appendChild(el('small', null, r.exist === false ? S.missing + ' \u00b7 ' + dirName(r.path) : dirName(r.path)));
    main.appendChild(info);
    main.appendChild(el('span', 'date', fmtDate(r.modifyed)));
    main.addEventListener('click', () => { api.openRecent(r.pos, r.path); if (fromDock) closeDock(); });
    li.appendChild(main);

    const pin = el('button', 'row-btn' + (r.pin ? ' on' : '')); pin.type = 'button'; pin.title = r.pin ? S.unpin : S.pin;
    pin.appendChild(icon('i-star')); pin.addEventListener('click', () => api.pin(r.pos, !r.pin));
    const fold = el('button', 'row-btn'); fold.type = 'button'; fold.title = S.folder;
    fold.appendChild(icon('i-folder')); fold.addEventListener('click', () => api.explore(r.path));
    const del = el('button', 'row-btn'); del.type = 'button'; del.title = S.remove;
    del.appendChild(icon('i-x')); del.addEventListener('click', () => api.remove(r.pos));
    li.appendChild(pin); li.appendChild(fold); li.appendChild(del);
    return li;
  }
  // start screen: at most RECENT_LIMIT rows, "more" (with the count) opens the dock when there are more
  function renderRecents() {
    const ul = $('list');
    ul.textContent = '';
    const v = recentView(recents, RECENT_LIMIT);
    $('empty').style.display = v.rows.length ? 'none' : 'block';
    for (const r of v.shown) ul.appendChild(recentRow(r, false));
    $('btnMore').hidden = v.more <= 0;
    $('moreLabel').textContent = S.moreRecent + ' (' + v.rows.length + ')';
    if (dockMode === 'recent') renderDock();
  }
  // the recovery button: only when there is something to recover
  function renderRecoverButton() {
    $('btnRecover').hidden = !recovers.length;
    $('recoverLabel').textContent = S.recoverBtn;
    $('recoverCount').textContent = String(recovers.length);
  }

  // ---------------------------------------------------------------- dock (right side)
  function recoverRow(it) {
    const li = el('li', 'row recover');
    const body = el('div', 'row-main');
    const k = kindOfExt(it.ext);
    body.appendChild(icon(ICON_OF[k], 'kind ' + k));
    const info = el('span', 'info');
    info.appendChild(el('b', null, it.title));
    info.appendChild(el('small', null, fmtDateTime(it.mtime) + ' \u00b7 ' + fillText(S.editsCount, { n: it.count })));
    body.appendChild(info);
    li.appendChild(body);
    const ok = el('button', 'btn small primary', S.recoverRestore); ok.type = 'button';
    ok.addEventListener('click', () => api.restore(it.id));
    const del = el('button', 'row-btn'); del.type = 'button'; del.title = S.recoverDiscard;
    del.appendChild(icon('i-x')); del.addEventListener('click', () => api.discard(it.id));
    li.appendChild(ok); li.appendChild(del);
    return li;
  }
  function renderDock() {
    const list = $('dockList');
    list.textContent = '';
    if (dockMode === 'recover') {
      $('dockTitle').textContent = S.recoverTitle;
      $('dockNote').textContent = S.recoverNote; $('dockNote').hidden = false;
      for (const it of recovers) list.appendChild(recoverRow(it));
      $('dockEmpty').textContent = S.recoverNone; $('dockEmpty').style.display = recovers.length ? 'none' : 'block';
      $('btnClear').hidden = true;
      $('btnRestoreAll').hidden = !recovers.length; $('btnDiscardAll').hidden = !recovers.length;
    } else if (dockMode === 'recent') {
      const rows = recentView(recents, RECENT_LIMIT).rows;
      $('dockTitle').textContent = S.recent;
      $('dockNote').hidden = true;
      for (const r of rows) list.appendChild(recentRow(r, true));
      $('dockEmpty').textContent = S.empty; $('dockEmpty').style.display = rows.length ? 'none' : 'block';
      $('btnClear').hidden = !rows.length;
      $('btnRestoreAll').hidden = true; $('btnDiscardAll').hidden = true;
    }
  }
  function openDock(mode, opener) {
    dockMode = mode; dockOpener = opener || null;
    renderDock();
    $('dock').classList.add('open'); $('scrim').classList.add('open'); $('dock').setAttribute('aria-hidden', 'false');
    $('dock').focus(); // the panel itself (Esc works from here; no focus ring on a button)
  }
  function closeDock() {
    if (!dockMode) return;
    dockMode = '';
    $('dock').classList.remove('open'); $('scrim').classList.remove('open'); $('dock').setAttribute('aria-hidden', 'true');
    if (dockOpener && !dockOpener.hidden) dockOpener.focus();
    dockOpener = null;
  }
  function setRecovers(list) {
    recovers = Array.isArray(list) ? list : [];
    renderRecoverButton();
    if (dockMode === 'recover') { if (recovers.length) renderDock(); else closeDock(); }
  }

  // ---------------------------------------------------------------- default apps help
  // Windows does not let a program become the default program by itself; the user does it in Windows Settings. This dialog says how,
  // opens the page of this program there (the installer registers it) and offers the file types as chips that copy their text.
  function renderDefaults() {
    const app = (init && init.product) || 'Daylight Office';
    $('defaultsIntro').textContent = fillText(S.defaultsIntro, { app });
    $('defStep1').textContent = fillText(S.defaultsStep1, { app });
    $('defStep2').textContent = fillText(S.defaultsStep2, { app });
    $('defStep3').textContent = fillText(S.defaultsStep3, { app });
    $('defStep4').textContent = fillText(S.defaultsStep4, { app });
    $('defaultsMissing').textContent = fillText(S.defaultsMissing, { app });
    const box = $('chips');
    box.textContent = '';
    for (const ext of ((init && init.assocTypes) || [])) {
      const b = el('button', 'chip', ext); b.type = 'button'; b.title = ext;
      b.addEventListener('click', () => {
        api.copyText(ext);
        b.classList.add('copied'); b.textContent = S.defaultsCopied;
        setTimeout(() => { b.classList.remove('copied'); b.textContent = ext; }, 1200);
      });
      box.appendChild(b);
    }
  }
  function openDefaults() { renderDefaults(); $('dlgDefaults').showModal(); }

  // ---------------------------------------------------------------- settings dialog
  function fillSettings() {
    const lang = $('selLang'), theme = $('selTheme');
    lang.textContent = ''; theme.textContent = '';
    for (const l of init.langs) { const o = el('option', null, l.name); o.value = l.code; lang.appendChild(o); }
    const ko = /^ko/i.test(init.settings.lang);
    for (const t of init.themes) { const o = el('option', null, ko ? t.ko : t.en); o.value = t.id; theme.appendChild(o); }
    lang.value = init.settings.lang; theme.value = init.settings.theme; $('inpUser').value = init.settings.username || '';
    $('chkOpenPdf').checked = init.settings.openPdf !== false; // on unless turned off (like "Open file after publishing" in Office)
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
    const BUNDLED = 'Gowun Dodum'; // shipped font: the default whenever it is in the list (same look on every OS); 'system-ui' = the OS font
    const hasBundled = (init.fonts || []).some((f) => (typeof f === 'string' ? f : f.v) === BUNDLED);
    addFont(hasBundled ? 'system-ui' : '', S.fontDefault);
    // entries {v, ko}: the value is the family name (what is stored), the text is the Korean name when the UI is Korean
    const entries = (init.fonts || []).map((f) => (typeof f === 'string' ? { v: f, ko: '' } : f));
    const label = (f) => (f.v === 'Gowun Dodum' ? S.fontBundled : (isKo && f.ko ? f.ko : f.v));
    const pinned = entries.filter((f) => f.v === 'Gowun Dodum');
    const rest = entries.filter((f) => f.v !== 'Gowun Dodum').sort((a, b) => label(a).localeCompare(label(b), langOf(init.settings.lang)));
    const all = pinned.concat(rest);
    if (cur && !all.some((f) => f.v === cur)) all.unshift({ v: cur, ko: '' }); // a stored font that is not in the list (not installed here any more)
    for (const f of all) addFont(f.v, label(f));
    sel.value = cur || (hasBundled ? BUNDLED : '');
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
    const s = { lang: $('selLang').value, theme: $('selTheme').value, username: $('inpUser').value.trim() || init.settings.username, font: sanitizeFont($('selFont').value), openPdf: $('chkOpenPdf').checked };
    api.applySettings(s);
    init.settings = Object.assign({}, s, { uiFont: s.font });
    applyFont(s.font);
    S = strings(s.lang); document.documentElement.lang = langOf(s.lang);
    applyStrings(); renderRecents(); renderRecoverButton(); if (dockMode) renderDock();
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
    $('btnMore').addEventListener('click', () => openDock('recent', $('btnMore')));
    $('btnRecover').addEventListener('click', () => openDock('recover', $('btnRecover')));
    $('dockClose').addEventListener('click', closeDock);
    $('scrim').addEventListener('click', closeDock);
    // Esc closes the dock (a dialog that is open has its own Esc)
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dockMode && !document.querySelector('dialog[open]')) { e.preventDefault(); closeDock(); } });
    $('btnRestoreAll').addEventListener('click', () => api.restore('all'));
    $('btnDiscardAll').addEventListener('click', () => api.discard('all'));
    $('btnDefaults').addEventListener('click', () => { $('dlgSettings').close(); openDefaults(); });
    $('btnDefaultsGo').addEventListener('click', () => api.openDefaultApps());
    $('btnDefaultsClose').addEventListener('click', () => $('dlgDefaults').close());
    $('btnClear').addEventListener('click', () => $('dlgClear').showModal());
    $('btnClearNo').addEventListener('click', () => $('dlgClear').close());
    $('btnClearYes').addEventListener('click', () => { api.removeAll(); $('dlgClear').close(); });
    $('btnSettingsCancel').addEventListener('click', () => $('dlgSettings').close());
    $('selFont').addEventListener('change', previewFont);
    $('formSettings').addEventListener('submit', (e) => { e.preventDefault(); applySettings(); });
    wireDrop();
    api.onRecents((list) => { recents = Array.isArray(list) ? list : []; renderRecents(); });
    api.onRecovers(setRecovers);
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
    if (d.fontCss) { const st = document.createElement('style'); st.textContent = d.fontCss; document.head.appendChild(st); } // bundled Gowun Dodum (font-src file:)
    applyFont(d.settings.uiFont);
    recents = d.recents || [];
    wire(); applyStrings(); renderRecents();
    $('rowDefaults').hidden = d.platform !== 'win32'; // the help is for Windows (ms-settings links)
    api.recovers().then(setRecovers).catch(() => {});
    // plain browser preview (no shell): ?dock=recent / ?dock=recover / ?dialog=defaults / ?dialog=settings opens it at once
    if (!window.startAPI) { const m = /[?&]dock=(recent|recover)/.exec(location.search); if (m) setTimeout(() => openDock(m[1], null), 250); }
    if (!window.startAPI) { const m = /[?&]dialog=(defaults|settings)/.exec(location.search); if (m) setTimeout(() => (m[1] === 'defaults' ? openDefaults() : openSettings()), 250); }
  });
})();
