# PROGRESS

## 현재 상태 요약 (2026-11-19 기준, 아래는 시간순 기록)

- **결론:** 편집 껍데기를 Electron 으로 대체하는 것은 가능하다. 단계 1(브리지 목록)·2(최소 프로토타입)·3(브리지 확장)의 편집 코어가 docx/xlsx/pptx 에서 확인됐다. 단계 4(병행·넘김)는 `docs/COMPARISON.md` 에 판정과 순서를 정리했다.
- **확인(창)된 것:** 열기, 저장, 다른 이름으로 저장·PDF, 한글 입력·한자, 클립보드(키보드·리본), 이미지 삽입·붙여넣기(bmp/webp 변환·웹 이미지 포함)·끌어다 놓기, Office 문서 끌어다 놓기(새 창), 인쇄(docx), 맞춤법(영어·한국어), 글꼴 목록 미리보기.
- **옛 오버레이 트리 재사용(2026-11-19, 창 확인):** 옛 저장소의 패치·테마·아이콘·한국어 용어·재빌드 엔진 트리(`build\app`)를 `-Upstream` 으로 읽기 전용 사용해 화면·용어·보기 탭 항목·탐색 "페이지" 탭이 옛 앱처럼 나옴. 열기 3.1 s(원본 트리 2.6 s). **저장·인쇄(PDF)·그림·틀 고정 저장도 확인**(틀 고정은 `x2t` 를 같은 트리에서 불러야 통과, EXPERIMENTS 48). 편집기 파일 메뉴(열기·닫기·새로 만들기·최근 열기·홈)도 연결.
- **정보(About) 화면(2026-11-19, 구현·헤드리스 통과, 창 확인 대기):** 도움말 > 정보 / About. 원 개발자(ONLYOFFICE, Ascensio System SIA), 수정본·수정일, 상표 문구, 라이선스 열기(LICENSE / 3DPARTYLICENSE / NOTICE / Electron / Chromium), 원본 소스 링크. 창 제목은 "문서 - Daylight Office", 앱 아이콘 적용. 수정일은 `app/brand.json`.
- **시작 화면(2026-11-19, 구현·헤드리스 통과, 창 확인 대기):** `-Start` 로 실행. 옛 트리의 시작 화면(`index.html`)을 그대로 쓰고 최근 목록·새 문서(문서/스프레드시트/프레젠테이션)·열기·설정 저장·정보(우리 정보 창)를 구현. 새 문서는 첫 저장에서 이름을 묻고, 저장·열기한 파일은 최근 목록에 들어감. EXPERIMENTS 41.
- **아직:** 문서 탭, 패키징, 복구, 입력 지연·대용량 성능 시험, xlsx/pptx 인쇄·쪽 범위, 폰트 목록 생성기(지금은 공식 앱 캐시 복사).
- **다음 후보:** 오버레이 트리에서 저장·인쇄·그림·틀 고정 저장 시험, 성능 시험 이식, 문서 탭·시작 화면, 정보(About) 화면(`docs/COMPARISON.md` 7·8절).
- 문서 안내: 함수 목록 `BRIDGE-INVENTORY.md`(8절에 예측 대 결과), 실험 기록 `EXPERIMENTS.md`(1~38절), 비교·판정 `COMPARISON.md`, 이어하기 `HANDOVER.md`.
- 실행: `powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1` (옛 실행이 남아 있으면 스크립트가 정리한다). 로그 `build\bridge-log\bridge-*.log`(시각 포함).

## 2026-11-19 — 1단계: 브리지 목록 (읽기 전용)
- `docs/BRIDGE-INVENTORY.md` 작성. 옛 저장소 `external\` 의 기존 복제본(web-apps v10.0.0.166, sdkjs v10.0.0.167, desktop-sdk v10.0.0.156, desktop-apps v10.0.0.169)을 읽기 전용으로 사용했다. 새로 복제하지 않았다(정확한 169 태그 아님 — 문서 0절 참고).
- 결론: 프로토타입 가능성 높음(조건부). x2t 는 이미 자식 프로세스+XML 방식. 최대 위험은 AllFonts.js/font_selection.bin 생성(core 라이브러리)과 인쇄 스트림→PDF.
- 클래스별 개수는 대략치(함수 이름 단위, 약 100개 호출 중 A≈70, B≈15, C≈4, D≈8, drop≈45).
- `.gitignore` 추가(external/ build/ dist/ node_modules/). 커밋 안 함. 앱·빌드 실행 안 함.

## 2026-11-19 - prerequisite experiments (details: docs/EXPERIMENTS.md)
- Fonts: reused the stock app's user-data cache (25 files) copied to `build\fonts-cache\` (untracked). AllFonts.js holds absolute font paths, PC specific. No standalone allfontsgen exists in the tree.
- x2t: `tools\x2t-docx-to-bin.ps1` converts hello.docx -> Editor.bin (exit 0, 220,370 bytes, DOCY;v10). Reverse (bin -> docx) also exit 0, not inspected.
- Next: minimal Electron shell; first question is how/when sdkjs calls LocalStartOpen and whether to hand Editor.bin as binary_content:// or base64.

## 2026-11-19 - step 2: Electron shell prototype written (not run)
- `app/` (Electron 39.8.10, pinned; 45.x needs Node >= 22.12, PC has 20.15), `tools/run-proto.ps1`. Entry page is `api/documents/index.html` (offline wrapper), editor in an iframe. Bridge stub logs to `build\bridge-log\`. Details and unknowns: docs/EXPERIMENTS.md section 4.
- Not launched. Start: `powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1`
- 2026-11-19 first run (by user): editor UI renders in Electron; open fails on missing GetInstallPlugins (before LocalStartOpen). Stub added; needs re-run. See docs/EXPERIMENTS.md section 5.
- 2026-11-19 second run: open reaches EndLoad/GetOpenedFile (binary_content:// works); blocked by missing LocalFileGetSourcePath and ascdesktop://fonts/ scheme. Fixed both, switched origin to file://; needs re-run (EXPERIMENTS section 6).
- 2026-11-19 fourth run: fonts/AllFonts interception OK, editor UI fully loads and open sequence completes; remaining errors LocalFileRecents (fixed), a 'theme' TypeError (unknown), HeaderFooterTab menu error. Details EXPERIMENTS section 8.
- 2026-11-19 fifth run: hello.docx content (incl. Korean) renders in Electron. Remaining: LocalFileGetOpenChangesCount (fixed, stub), a 'theme' TypeError (stack logging added). EXPERIMENTS section 9.
- 2026-11-19 sixth run: warning dialog traced to missing window.RendererProcessVariable (theme); added. EXPERIMENTS section 10.
- 2026-11-19 seventh run: clean. hello.docx renders with no errors; open chain uses ~17 bridge functions. Step 2 (minimal prototype) DONE. Next: typing/IME check, save via x2t, open dialog/tabs, xlsx/pptx, images. See EXPERIMENTS section 11.
- 2026-11-19 save: LocalFileSaveChanges/LocalFileSave -> x2t (Editor.bin + changes -> build/x2t-out/saved.docx) implemented; change-file format recorded; headless tools/x2t-save-check.js passes for no/empty changes; real-edit run still needed (EXPERIMENTS section 12).
- 2026-11-19 verified save with real edits (user run: typed text is in build/x2t-out/saved.docx). Added multi-document open (File > Open / Ctrl+O, one window per doc, work dir per doc) and OpenFilenameDialog; x2t canvas formats for xlsx/pptx verified headless. Not run in a window. Next: user tries Ctrl+O with docx/xlsx/pptx; then missing sync calls (LocalFileGetImageUrl), images, fonts list, spell check, print. EXPERIMENTS section 13.
- 2026-11-19 pptx first open: slide text renders; warning dialog caused by missing SpellCheck -> stub added (all words correct). Needs re-run. EXPERIMENTS section 14.
- 2026-11-19 xlsx opens clean (EXPERIMENTS 15). Added endReporter no-op, quiet polling log. pptx needs re-run after SpellCheck/endReporter fixes.
- 2026-11-19 pptx re-run (log 05-02-02): no errors; text + embedded image render, thumbnail panel OK. SpellCheck/endReporter fixes confirmed. Still unchecked: edit+save pptx/xlsx, Korean IME.
- 2026-11-19 xlsx and pptx save with real edits verified (EXPERIMENTS 17). Save is now OK for docx/xlsx/pptx (to <work>/saved.<ext>). Next: Korean IME/hanja, image insert dialog, Save As to a real path, print, spell check dictionaries.
- 2026-11-19 Korean IME + Hanja conversion verified working (EXPERIMENTS 19-20). Key diagnostics removed. Risk 'Hangul IME / Hanja' from CLAUDE.md is cleared for the editing surface.
- 2026-11-19 committed 43cbb9d. Image insert: LocalFileGetImageUrl implemented (png/jpg/gif/svg, data:/file: URLs), headless-tested; window test pending. bmp/tif/webp/emf conversion TODO. EXPERIMENTS 21.
- 2026-11-19 image insert verified end to end in docx (inserted, saved, image1.png inside saved.docx). EXPERIMENTS 22. Uncommitted: LocalFileGetImageUrl.
- 2026-11-19 committed 4078301 (image insert). Save As implemented (dialog, formats per editor, atomic write, source path/title update, cancel); all 10 x2t target formats checked headless; window test pending. EXPERIMENTS 23.
- 2026-11-19 Save As verified in window (docx -> docx copy, in-place re-save, PDF export). EXPERIMENTS 24. Uncommitted.
- 2026-11-19 committed 947e966 (Save As). Print implemented via x2t->PDF->viewer window (EXPERIMENTS 25), headless-checked, window test pending.
- 2026-11-19 print panel had no printers -> printer:config delivery added (EXPERIMENTS 26). Needs window re-test of Print.
- 2026-11-19 Print works (panel lists printers, Print -> x2t PDF -> viewer window). Unsaved-edit and range/xlsx/pptx cases untested. EXPERIMENTS 27.
- 2026-11-19 print flow shortened: panel Print -> hidden PDF window -> webContents.print (silent to chosen printer / system dialog). Needs window test, use Microsoft Print to PDF. EXPERIMENTS 28.
- 2026-11-19 print goes straight to chosen printer (works, silent print success). User reports docx load ~3x slower; timestamps added to logs to find the slow step (EXPERIMENTS 29).
- 2026-11-19 load time measured: ~2.5 s start->document visible, not a regression (EXPERIMENTS 29).
- 2026-11-19 stale instances: quit when last document window closes, run-proto.ps1 stops leftover prototype electron processes (EXPERIMENTS 30).
- 2026-11-19 Print verified for docx incl. unsaved edits and cancel (EXPERIMENTS 31). Untested: xlsx/pptx print, page range, duplex/copies, system dialog link.
- 2026-11-19 committed f6bc5d6 (print). Spell check implemented with real dictionaries (hunspell wasm in worker thread, user dictionary), fixed 'clear' bug of the stub; headless tests all pass (tools/spell-check.js); window test pending. EXPERIMENTS 32.
- 2026-11-19 spell check confirmed working by the user in the window (EXPERIMENTS 32). Uncommitted.
- 2026-11-19 committed 3b1c482 (spell check). Font list sprites: getFontsSprite/isSupportBinaryFontsSprite/GetFontThumbnailHeight + ascdesktop sprite serving; headless-checked (370 rows = 370 fonts); window test pending. EXPERIMENTS 33.
- 2026-11-19 font list previews confirmed working in the window (EXPERIMENTS 33). Uncommitted.
- 2026-11-19 committed b571db6 (font sprites). Picture paste: ribbon Copy/Cut/Paste, http(s) download, bmp/webp->png via hidden decoder window, GetImageBase64. Syntax-checked only; window test pending. EXPERIMENTS 34.
- 2026-11-19 picture paste verified: clipboard PNG, web image download, ribbon Paste (EXPERIMENTS 35). Still untested: ribbon Copy/Cut, bmp/webp via img-to-png. Uncommitted.
- 2026-11-19 ribbon Cut/Paste verified; bmp/webp img-to-png still untested (test file build/testimg/test.bmp prepared); Copy button not seen.
- 2026-11-19 bmp->png via hidden decoder verified (166 ms, valid 240x120 PNG). Picture paste feature complete except tiff/emf/wmf, EXIF orientation, ribbon Copy not seen.
- 2026-11-19 committed f639bf1 (picture paste). Drag&drop of files (images insert, office docs open in new window, navigation guard) + clipboard notes written, syntax-checked only; window test pending. EXPERIMENTS 36.
- 2026-11-19 drag&drop: pictures OK, txt ignored OK, clipboard text OK; Office doc drop failed (dropEffect none) -> dragover fix written, untested; Word text box pastes as picture (clipboard html uses image) - compare with stock app. EXPERIMENTS 37.
- 2026-11-19 drag&drop verified: pictures insert, Office documents open in new windows, other files ignored; text box copy between app windows keeps text box. Uncommitted.
- 2026-11-19 committed 915342a (cleanup). Overlay tree test prepared: run-proto.ps1 -Upstream/-Theme, old build\app reused read-only, static engine comparison OK; window test pending. EXPERIMENTS 39.
- 2026-11-19 overlay tree runs on the Electron shell without errors (open+spell+theme switch); open 3.1 s vs 2.6 s stock. Visual check, save/print/picture on overlay still to confirm. EXPERIMENTS 39.
- 2026-11-19 overlay tree visually confirmed (look, Korean terms, View tab items, Navigation pages). COMPARISON/PROGRESS/HANDOVER updated; new gaps: About screen/window title/app icon, save-print-picture on overlay.
- 2026-11-19 committed e443ed2 (overlay support). About screen (Help > About), window title suffix, app icon implemented; headless check ALL PASS (tools/about-check.js); window check pending. EXPERIMENTS 40.
- 2026-11-19 start screen: items 1-3 verified; settings Apply blocked by empty user name (settings:get username unanswered) -> fixed, -Theme now only a default. EXPERIMENTS 42. Window re-test pending.
- 2026-11-19 settings Apply still failed: TypeError (addon state null) -> addon:status + useai:false added (EXPERIMENTS 43). Tab/window option stored only (no tabs yet). Window re-test pending.
- 2026-11-19 settings Apply works (theme applied to new document windows); first paint of theme-gray wrong because type was guessed from the name -> THEME_TYPES table (EXPERIMENTS 44). Window re-test pending.
- 2026-11-19 editors OK; start/settings screens did not take the theme: shell now sends uitheme:changed / theme:changed after Apply, stores theme chosen in editor View menu, forwards OS theme change (EXPERIMENTS 45). Window re-test pending.
- 2026-11-19 start screen + settings + theme sync confirmed in the window. Committed. Open: tab/window setting has no effect (no tabs), recovery list empty, PDF form not supported, Electron menu bar still on document windows.
- 2026-11-19 committed 2829e64 (start screen). Overlay save/print/picture test prepared: tools/overlay-check.js, build/overlay-test/frozen.xlsx; window part pending (EXPERIMENTS 46).
- 2026-11-19 overlay tree: save/print/picture OK (docx, xlsx new sheet, pptx; PDFs valid). Frozen-pane test not valid (File>Open ignored): editor File-menu commands (open/close/new/recent/home) now forwarded; frozen test to repeat (EXPERIMENTS 47).
- 2026-11-19 overlay: File>Open works; frozen-pane save was broken because x2t came from the stock tree -> x2t now from --upstream tree (headless repro tools/frozen-check.js); missing recent file now explained (EXPERIMENTS 48). Window re-test of frozen save pending.
- 2026-11-19 overlay-tree test complete: save/print/picture/frozen-pane all PASS (tools/overlay-check.js all). Uncommitted: editor File-menu commands, x2t from --upstream tree, missing-recent message, check tools.
- 2026-11-19 file dropped on the start screen's recent list opened a stray window/download dialog: uri-list drops handled, windows locked (no new windows, no downloads, no document navigation) (EXPERIMENTS 49). Window re-test pending.
- 2026-11-19 start screen drop zone (full-window layer + highlighted box) instead of dropping on the page's list (EXPERIMENTS 49). Window test pending.
- 2026-11-19 own start page (Daylight signature look): header, hero, drop-zone card, recent list, 4 new-document cards, settings dialog; tools/start-page-check.js ALL PASS; look not yet seen (EXPERIMENTS 50).
- 2026-11-19 start page review: themed scrollbar, 2x2 new cards, Phosphor Duotone icons (convention of application-release-templates), About window in 8 languages following the settings (EXPERIMENTS 51). Window check pending.
- 2026-11-19 start page drop fixed (FileList did not cross context isolation -> pathOf per File + start:open-paths + logging); interface font setting (settings dialog, applies to start page, About, editor windows live) (EXPERIMENTS 52). Window check pending.
- 2026-11-19 font box: input+datalist filtered the list -> select with every font in its own font (EXPERIMENTS 52).

## 2026-11-19 - interface font list fixed (user feedback)
- Font box: system families only (Korean names shown in the Korean UI), "서울남산체 (Daylight 기본)" added, default = OS system font. Why the old list failed and what to remember for AllFonts.js: docs/EXPERIMENTS.md section 53. Headless checks ALL PASS; window test pending.

## 2026-11-19 - scripts for a new PC
- `bootstrap.ps1` (Node/npm check, `npm ci`, old repo + editor tree check, `-PrepareUpstream` runs the old repo's bootstrap, copies the font cache of an installed editor app to `build\fonts-cache`; `-CheckOnly`), `build.ps1` (npm packages, `node --check`, all headless checks; `-Overlay` builds the branded tree via the old repo's build; `-SkipTests`), `run.ps1` (start screen with the overlay tree if present, `-Stock`, `-Docx`, `-Theme`, `-AutoQuit`, `-Upstream`; wraps `tools\run-proto.ps1`). bootstrap `-CheckOnly` and build.ps1 verified on this PC; run.ps1 only parse-checked (no window opened).

## 2026-11-19 - start screen in 8 languages
- `app/start-page.js`: ja, zh, de, fr, es, ru added to ko / en (same set as the About screen, 40 texts each; other languages show English). `start-page-check` checks every language for missing / empty / unknown keys and the language mapping. Translations are mine, not reviewed by a native speaker. Not tried in a window.

## 2026-11-19 - font list refresh
- The settings dialog asks the shell (`start:fonts`) when it opens; a system font dump older than 30 s is repeated first (about 1 s) and the box is refilled when the list changed (the choice made meanwhile is kept). A font installed while the app runs shows up without a restart. Headless checks pass; not tried in a window.

## 2026-11-19 - window size and position remembered
- Start window and document windows keep their last size, position and maximized state (`userData/window-state.json`, one entry per kind; written when a window closes). `start.fitBounds` checks every number, drops the position when it is not on any display any more (monitor removed), clamps the size; a second document window steps 32 px down / right when another one sits at the same spot. 7 headless checks in `start-check`. Not tried in a window.

## 2026-11-19 - About: open the log folder
- New About button "Open the log folder" (8 languages, `b_logs`, target `logs` = `build\bridge-log`, opened with `shell.openPath`; only the fixed id is accepted from the window). `about-check` covers the target. It sits in the source / links group. Not tried in a window.
- About: the log button has its own section "Support" (8 languages, `sSupport`). Not tried in a window.
- Start page: the app icon (cat) grows with a bounce while a file is dragged over the window (more over the drop zone) and returns when dropped / left (CSS only, reduced motion respected). Not tried in a window.

## 2026-11-19 - AllFonts.js generator (step A)
- `app/fonts-gen.js` + `tools/gen-allfonts.js` write AllFonts.js from the installed fonts with our own sfnt reader; matches the stock cache on 305/308 families (rest = stock files that no longer exist). `tools/fonts-gen-check.js` ALL PASS (in build.ps1), `tools/fonts-gen-compare.js` diffs against a stock cache. x2t accepts it headless. Missing: thumbnails (C), font_selection.bin (B, core only), switching main.js / bootstrap to `build\fonts-own`, window test. EXPERIMENTS 55.

## 2026-11-19 - font preview sheets (step C)
- `tools/gen-thumbs.js` + `app/font-thumbs-enc.js`: the 10 `fonts_thumbnail*` sheets (png + .bin) rendered by Electron from the generated AllFonts.js (`gen-allfonts.js --thumbs`, ~12 s), localized names for `_ea`; encoder round trip in fonts-gen-check (ALL PASS). 13 fonts that Chromium refuses show in a fallback font. Looked at the sheets only; not tried in the editor's drop-down. Next: switch main.js / x2t / run.ps1 / bootstrap to `buildonts-own`, window test. EXPERIMENTS 56.

## 2026-11-19 - own font list wired in
- main.js / x2t.js use `build\fonts-own` (fallback `build\fonts-cache`); run.ps1 generates it per editor tree (about 12 s, `-NoFontGen`), bootstrap.ps1 generates instead of copying. Headless checks pass; window test pending (first `run.ps1` will take ~12 s longer). EXPERIMENTS 57.

## 2026-11-19 - font selection data (found in the window test)
- Opening a document failed with the own font list: the engine needs `g_fonts_selection_bin` (CFontSelectList.Init). Step B done: `app/fonts-gen.js` writes it (+ `font_selection.bin`), fields identical to the stock records on 481 faces; run.ps1 regenerates build\fonts-own once. Window re-test pending. EXPERIMENTS 58.

## 2026-11-19 - own font list confirmed in the window
- Open document, drop-down previews, Korean names and Seoul Namsan all work with `build\fonts-own` (EXPERIMENTS 59). Font cache task closed; no dependency on an installed editor's cache any more.

## 2026-11-19 - ribbon inside the blue header (look)
- Ribbon panel reached below the blue header band: `app/preload.js` adds a strip under `#toolbar` (`HEADER_EXTRA_PX = 4` (tuned 8 -> 4 -> 2 -> back to 4 by window checks), same blue as `--toolbar-header-document`) in editor frames. Written without measuring the live DOM (no window opened); amount to be tuned from a window check.

## 2026-11-19 - PDF open experiment
- x2t cannot make a PDF-editor bin (only a reflowed Word doc via 8193), so `.pdf` is opened by giving the PDF bytes as Editor.bin to the PDF editor (`KINDS.pdf`, raw). Open only (no save). Not tried in a window: open `build\pdf-test\hello.pdf` from the start page. EXPERIMENTS 60.

## 2026-11-19 - PDF open confirmed (one file)
- A PDF opens and shows in the PDF editor (raw bytes as Editor.bin). Untested: multi-page / forms / password / annotations / print / save. EXPERIMENTS 61.
- Header strip colour: the editor stylesheets define ALL `--toolbar-header-*` variables, so choosing a variable by name gave the same colour everywhere (blue strip on the red PDF header; spreadsheet / presentation looked the same). The strip now takes the computed background of the tabs row (`--dl-header-bg`, synced on theme / class changes and for 20 s after load). Window check pending.

## 2026-11-19 - Inno Setup packaging
- `tools\package.ps1` + `tools\installer\daylight2.iss` + `tools\package-check.js`: `dist\DaylightOffice-Setup-0.0.1.exe` (287 MB; a copy is in the main checkout's dist). Installed layout = Electron + resources\app + resources\office; data in %APPDATA%\Daylight Office; the font list is generated on the first start (splash, ~15 s). Silent install / uninstall tested, shipped code run headless against the staged layout; the installed exe was NOT started (needs a window). EXPERIMENTS 62.

## 2026-11-19 - distro.ps1
- `distro.ps1` (repo root): one command for the installer = prerequisites check (`-CheckOnly` reports only) -> `build.ps1` (syntax + headless checks, `-SkipTests`, `-Overlay`) -> `tools\package.ps1` (`-Version`, `-StageOnly`, `-Zip`) -> prints installer path, size and SHA-256; deletes `dist\stage` unless `-KeepStage`. README table updated.

## 2026-11-19 - installed app confirmed
- Installer tried by the user: font list generated on the first start, new documents, drag and drop and File > Open all work. Clean-PC / VM test, file association, upgrade over an install still open. EXPERIMENTS 63.

## 2026-11-20 - Node scripts (Windows + macOS)
- Added `scripts/bootstrap.js`, `build.js`, `run.js`, `prepare-upstream.js` (+ `scripts/lib/common.js`), `tools/x2t-docx-to-bin.js`, `upstream-macos-arm64.txt`. Same commands on both OS; the `.ps1` files stay for Windows (distro/package unchanged).
- `app/x2t.js` exports `X2T_NAME` (x2t.exe / x2t); `tools/gen-allfonts.js` finds Electron through the npm package (macOS binary is inside Electron.app); `tools/frozen-check.js` uses `X2T_NAME`.
- Tested on macOS arm64 (Node 22): bootstrap --check-only, build (headless checks that need no editor tree: ALL PASS; spell-check/frozen-check skipped without a tree), run without tree fails cleanly, prepare-upstream extraction/SHA failure/idempotence with a synthetic dmg, gen-allfonts font scan (378 files). NOT tested: the real dmg (not downloaded yet), x2t execution, any window, and everything on Windows (no Windows machine here; paths use the same code as before, `.ps1` untouched).

## 2026-11-20 - four npm commands
- Root `package.json`: `npm run bootstrap | build | execute | distro` (options after `--`), same on Windows and macOS. Removed bootstrap.ps1, build.ps1, run.ps1, tools/run-proto.ps1, tools/x2t-docx-to-bin.ps1 (replaced by scripts/*.js and tools/x2t-docx-to-bin.js). `distro.ps1` / `tools/package.ps1` stay as the Windows installer pipeline called by `scripts/distro.js` (distro.ps1 now runs `node scripts/build.js` instead of build.ps1).
- New macOS `distro`: Electron.app copy renamed "Daylight Office.app" (plist edited, bundle id com.daylight.office2, icon from app.ico via sips/iconutil, resources/app + resources/office), ad hoc codesign, dmg via hdiutil. Tested with a FAKE editor tree only (layout, plist, signature verify, dmg contents); the app was never started, no real tree yet. Windows path of all four commands is untested here.

## 2026-11-20 - old repo is optional
- Cloning only this repo is enough for bootstrap / build / execute / distro. Editor tree now goes to `external/upstream-10.0.0.169` (git-ignored; a tree the old repo made earlier is still found as fallback). Copied from the old repo: `assets/fonts/seoul-namsan/` (+ licence), `tests/data/*.docx`, `tests/make-frozen-xlsx.py`, `upstream-windows-x64.txt` (same pins as the old upstream.txt) and `upstream/windows-x64-10.0.0.169.sha256`.
- `scripts/prepare-upstream.js` now does the Windows installer path itself (download, size/SHA-256/signature, silent install into external/_upstream-install, robocopy, manifest check of count + key files, uninstall) and `--inno` installs Inno Setup into `external/innosetup` (done automatically by `npm run distro` on Windows). Ported from the old repo's tools/bootstrap.ps1; NOT run on Windows here.
- Still needs the old repo: branded overlay tree (`build\app`, Windows, optional), `--overlay`. `frozen-check` used the removed `make-xlsm.py`; it now uses `tests/make-frozen-xlsx.py` and is skipped when Python is missing (never run against a real tree yet).
- Seoul Namsan is copied into `office/fonts` by `npm run distro` (mac) and tools/package.ps1 (Windows, when the tree has none).
- Tested on macOS with the old repo moved away: bootstrap --check-only, build, prepare-upstream (synthetic dmg), distro --check-only and a full distro (fake tree; fonts inside the dmg checked).

## 2026-11-20 - no old repo
- Removed every dependency on the first-generation repository: `oldRepo()`, `overlayTree()`, `findStockTree()` legacy lookup (scripts/lib/common.js), `--old-repo` and `--overlay` options (bootstrap / build / run / distro, `--stock` too), the OldRepo/Overlay parameters and the search loop of tools/distro.ps1 and tools/package.ps1, the old-repo tree candidate in app/x2t.js, the overlay case of tools/frozen-check.js (stock tree only), and tools/overlay-check.js (deleted). The editor tree is always external/upstream-10.0.0.169 (made by `npm run bootstrap -- --prepare-upstream`); Inno Setup always external/innosetup.
- brand.json `patches` URL and app/NOTICE.txt now point at this repo. README, CLAUDE.md, HANDOVER, BRIDGE-INVENTORY updated; EXPERIMENTS / COMPARISON / older PROGRESS entries stay as records with a note.
- Checked with the old repo folder renamed (bootstrap --prepare-upstream, build, distro all passed) and on a fresh clone in a short path (a long clone path made the official installer fail with exit 5).

## 2026-11-20 - branded tree moved into this repo
- Removing the old repo also removed the branded editor tree (theme, title bar colours, interface size, rulers / margin marks / grid lines, Phosphor icons, Korean terms, engine patches): they were made by the old repo's build. Restored here: patches/ (web-apps 5, sdkjs 4), tools/theme, tools/icons, tools/ko, assets (brand/rail, user, phosphor-duotone subset, 189 svg), requirements.txt, scripts/make-branded.js (Node orchestration, replaces tools/build.ps1), .gitattributes (`*.patch -text`).
- `npm run build` now ends with the branded tree step (`build/app`, skipped when the inputs hash in BUILD-INFO.txt is unchanged; `--skip-brand`, `--force-brand`). `npm run execute` uses build/app unless `--stock`; distro / package.ps1 ship build/app (plus daylight-user.css and BUILD-INFO.txt in resources/office).
- Left out on purpose (old Qt shell only): the brand step for editors.exe strings / PE icons, the index.html start screen and rail icons, native window themes in editors.exe (theme/apply.py `--qt-shell` keeps them off), the converter DLL copy.
- Checked: first build ok (engine word + cell built from sdkjs v10.0.0.169), frozen-check passes for stock (bug reproduced) and branded (fixed). Window look not checked yet.

## 2026-11-20 - start screen: "New PDF" card became "Open PDF"
- Why: a new PDF cannot be saved yet (PDF editor save is off) and a Word document exported to PDF already covers making one. The card (still `data-kind="form"`) now opens a PDF-only file dialog (`openFilesDialog(..., onlyPdf)`); labels changed in all 7 languages; the "not supported" box now only appears for unknown kinds.
- Headless start-page-check / start-check pass. Not checked in a window. Still open: whether form fields made in the document editor survive the PDF export as fillable fields (check headless with x2t), PDF open checks (multi-page, forms, password).

## 2026-11-20 - headless check: do document-editor form fields survive PDF export?
- Method: hand-made docx (python zipfile) with 6 controls -> `runX2t` docx -> PDF (format 513, no window), then looked for `/AcroForm`, `/Widget`, `/FT` in the PDF bytes. Throw-away script, not in the repo.
- Result: **yes, but only for real form controls** (content controls carrying `<w:formPr w:key=...>`, i.e. what the editor's Forms tab inserts). With `formPr`: text -> `/Tx`, checkbox -> `/Btn`, dropdown and combo box -> `/Ch`; 4 widgets, `/AcroForm` present, key becomes the field name `/T`, text becomes `/V`. Without `formPr` (plain content-control text, checkbox, dropdown, combo, legacy FORMTEXT): no fields, just static text. The PDF also carries a `/MetaOForm` object (form metadata).
- So "document -> export PDF" is enough to make a fillable PDF as long as the fields come from the Forms tab. Not checked: radio buttons, images/signature fields, required flag / tooltip, and how the PDF editor then fills and saves them (PDF save is still off).

## 2026-11-20 - PDF save path: reading + headless x2t (no code changed)
- sdkjs: the PDF editor saves through the same Local API as Word (`word/Local/api.js` `asc_Save`, `isSupportSaveInPDF = true` since 8.2.0): changes go out via `LocalFileSaveChanges` (-> `changes/changes0.json`), then `LocalFileSave(param, pwd, docinfo, fileType, jsonOptions)`. `PDFEditorApi.asc_Save` only blurs the active field first. The shell's `proto:save` is generic (Editor.bin + changes -> x2t), so it should already serve PDF once the format list allows it.
- What blocks it in the shell: `SAVE_FORMATS` has no `pdf` doctype, and `canSaveCurrent` explicitly excludes ext `pdf`.
- Headless x2t on a PDF input (made from the form docx): `-> 513` exit 0 and the output is the same size as the input (pass-through, no real edit tested); `-> docx` exit 0 (10 KB, reflowed copy, not an edit path); `-> Editor.bin 8193` exit 0; `-> 8192` exit 88.
- NOT known: whether x2t applies PDF-editor changes (annotations, filled form values) to the original PDF when `fromChanges=true`. That needs a real `changes0.json` produced by the PDF editor, i.e. one edit in a window. Not run (no window without the user's request).

## 2026-11-20 - PDF save works (window test, driven by a temporary script hook)
- Change kept: `SAVE_FORMATS.pdf = [pdf 513]` and `canSaveCurrent` allows ext pdf when the editor is the PDF editor (app/main.js). Plain Save still writes only the safe copy `<work>/saved.pdf` until Save As (or `--save-in-place`), like the other editors.
- Test: opened a 4-field form PDF in the window, filled the text field "Name" through the sdkjs API inside a `StartAction(FieldCommit)` + `SetValue` + `SetLogicValue` (a temporary `--test-script` hook in main.js ran the JS in the editor frame; removed again), then `asc_Save()`. Log: `LocalFileSaveChanges` (4 changes -> changes0.json), `LocalFileSave`, `proto:save` -> x2t format 513 fromChanges=true exit 0 -> `saved.pdf` 617194 -> 623832 bytes.
- Result: x2t appends an **incremental update** (original bytes kept byte for byte, 2x %%EOF); the Name field has `/V` = ZZTEST and a new appearance stream. So the PDF editor's Editor.bin = the PDF itself + changes0.json -> PDF is the right route; no extra work in x2t needed.
- Gotchas: setting only `SetValue` (no `SetLogicValue`) gave the new appearance but the old `/V`; real typing does both via `Commit`. The test did not use real keyboard input, so typing in the UI, checkbox/dropdown edits, annotations, and Save As / in-place for PDF are not yet tried.

## 2026-11-20 - PDF save with real input events
- Method: a temporary hook (removed again) sent real Chromium input events with `webContents.sendInputEvent` into the window: click the text field, Ctrl+A, type "KIM", Tab, click the checkbox, Ctrl+S. No sdkjs API calls for the edit.
- Result: the field read KIM and the checkbox Yes before saving; Ctrl+S gave LocalFileSaveChanges -> LocalFileSave -> proto:save -> x2t exit 0 -> `saved.pdf` (617194 -> 623817 bytes, original bytes kept, incremental update). In the file: text field `/V` = KIM, checkbox `/V /Yes` and `/AS /Yes`. The window showed KIM and the checked box after the save.
- Not tried: dropdown / combo edits, annotations, Save As and in-place save for PDF (the shell still writes only the safe copy `<work>/saved.pdf` on a plain Save), reopening the saved PDF, other viewers reading the values, password PDFs.

## 2026-11-20 - PDF: Ctrl+S saves onto the original file
- `inPlace: c.kind.doctype === 'pdf'` in the session (app/main.js `openFile`): a PDF opened in the PDF editor is saved to its own path (x2t writes `<file>.part-<pid>`, then rename), no Save As needed. Word / Excel / PowerPoint keep the safe-copy rule until Save As or `--save-in-place`, because their save rewrites the whole file from Editor.bin; a PDF save only appends an incremental update to the original bytes (Editor.bin is a copy of the original in the work dir).
- Save As with PDF in the PDF editor now makes the new file the document (`fmt !== 513 || doctype === 'pdf'`); from Word etc. PDF stays an export.
- Test (temporary input hook, removed again; test on a COPY of the form PDF): type "LEE" in the text field (with a short pause before Tab: without it the characters were not committed yet, a test timing issue), tick the checkbox, Ctrl+S. The file itself went 617194 -> 623818 bytes, original bytes kept as a prefix, 2x %%EOF, `/V (LEE)` and `/V /Yes`, no `.part` file left.
- Risks to remember: a PDF opened from a read-only place / locked by another program fails at the rename (the code then falls back to copy and logs); the changes accumulate in `changes0.json` and are re-applied to the original Editor.bin on each save (same as other editors). Not tried: Save As for PDF in a window, reopening the saved PDF, password PDFs, the "unsaved changes" prompt on close for PDF.

## 2026-11-20 - PDF: reopening the saved file
- Opened the in-place saved copy (text "LEE", checkbox Yes, 2x %%EOF) in the window with `--autoquit` (screenshot only, no input): the text field shows LEE, the checkbox is ticked, no errors in the log. So the incremental update is read back correctly by our own PDF editor.
- Not checked: other PDF readers (Acrobat / browsers), a second edit + save on top of a reopened file (the changes numbering restarts), password PDFs.

## 2026-11-20 - PDF: another reader (Chromium's pdfium)
- Opened the original and the in-place saved form PDF in Electron's built-in Chromium PDF viewer (same pdfium engine as Chrome and Edge; throw-away script outside the repo). Original: text "name", checkbox empty. Saved: text "LEE", checkbox ticked, dropdown / combo untouched. The viewer reads the appended incremental update and its new appearance streams correctly.
- Not available here, so not checked: Adobe Acrobat / Reader (not installed), poppler's renderer (pdftoppm missing; pdftotext does not show form values). The values are also stored in `/V` (and `/AS` for the checkbox) in the file, which is what readers fill from.

## 2026-11-20 - PDF: dropdown and combo box edits (real input events, temporary hook removed again)
- Dropdown (`/Ch`, not editable): click the arrow -> list "(blank), One, Two" appears -> click "Two" -> field value Two, document counts as modified; Ctrl+S: the file got `/V (Two)`. The first attempts missed the list item (click a few px lower, on the item text) and left the document unmodified.
- Combo (`/Ch`, `Ff` has the edit bit): in the first test form the combo was only 7 pt wide (arrow only, its single item "A" made it that narrow), so typing there was not possible by hand. A new test form with longer items ("Alpha item", "Bravo item") gave a usable width; after zooming to 160 %: click the text part, Ctrl+A, type "ZED", Tab -> value ZED, Ctrl+S: `/V (ZED)` in the file, original bytes kept as prefix.
- Notes: a narrow combo / dropdown field is a property of the document made in the document editor (field width follows the item text), not of the save path; real forms made with the Forms tab have sizes the author sets. Ctrl+wheel zoom is ignored by the page (zoom buttons work).
- Not tried: picking a combo item from its list, reopening these files, multi-select list boxes, radio buttons, signature / image fields.

## 2026-11-20 - themed dialogs (Tabler): "unsaved changes" on close, wired but NOT yet checked in a window
- Why: native message boxes cannot be themed. System open / save dialogs stay native on purpose. Tabler basic modal chosen by the user (preview in build/dialog-shots).
- Added: `app/dialog-window.js` (small modal BrowserWindow, `show(parent, opts) -> Promise<index>`), `dialog.html/.css`, `dialog-page.js`, `dialog-preload.js` (sandboxed, context isolated, CSP: self + data: images only), vendored `app/assets/vendor/tabler/tabler.min.css` (Tabler Core 1.7.5, MIT, unmodified; licence file next to it, line added to app/NOTICE.txt). Vendored, not an npm dependency, because distro ships `app/` without node_modules and a clone must build offline; the CSS is self-contained (no fonts / CDN).
- `main.js`: `will-prevent-unload` no longer uses `showMessageBoxSync`. It keeps the window open, asks Save / Don't save / Cancel (`askCloseUnsaved`), and closes again with `s.forceClose` so the second `will-prevent-unload` lets it through. Save = the editor's own `asc_Save` (`saveForClose`); a document that has no file of its own to write to (not `inPlace`, i.e. Word / Excel / PowerPoint under the safe-copy rule, or new) gets `asc_Save(false, true)` = Save As dialog. `proto:save` is wrapped so the close flow waits for its result (`saved` / `canceled` / `failed`; no save started within 6 s = failed). A failed save shows a themed error and keeps the window.
- Checked: `node --check` of all new / changed files, start-check and start-page-check pass. NOT checked: anything in a window. The test runs (temporary input hook, as for the PDF tests) were blocked by the permission classifier before they started, so the hook was removed again. Still to verify: dialog look inside the app, Save (in place PDF), Don't save, Cancel, Esc, X, Save As path for docx, a failed save, theme follow (light / dark), two close attempts while the dialog is open.

## 2026-11-20 - themed dialog: first look at the user's screenshot, three fixes
- The user ran the app and sent a screenshot: the dialog shows and looks right. Feedback: (1) ignores the interface font of the settings, (2) title bar too tall for its text, (3) the bold message has the same size as the other text.
- Fixes: (1) `themedDialog` passes `uiFont` (`startMod.fontStack(settings.uiFont)`) and `fontCss` (@font-face of Seoul Namsan); the page sets `--tblr-font-sans-serif` and adds the @font-face (CSP now `style-src 'self' 'unsafe-inline'; font-src file:`, same as the About page; the page only inserts text with textContent). (2) header padding 0.5rem 1rem (was 1.5rem), title 0.875rem. (3) three sizes: title 0.875rem, message 1.0625rem bold, detail 0.875rem. Not looked at in a window after the change.

## 2026-11-20 - themed dialog follows the UI language
- The texts were fixed Korean. New `app/dialog-text.js`: tables for ko / en / ja / zh / de / fr / es / ru (the languages of the settings), English for others (also traditional Chinese, as in the About window); `main.js` takes them from `startSvc.settings.lang` each time a dialog opens, so a language change applies to the next dialog. Translations other than ko / en are written by me and not reviewed by native speakers.
- Check: `node tools/dialog-text-check.js` (all 8 languages have all 8 texts, language-code mapping, fallback). Not looked at in a window.
- Other dialogs still on the native message boxes (open failed, print failed, file missing, not supported) have fixed texts too; they get the same table when they are switched to the themed dialog.

## 2026-11-20 - the other four native message boxes switched to the themed dialog
- Replaced: open failed (`openFile`, was `showErrorBox('Open failed')`), print failed (`proto:print`, was `showErrorBox`), file not found for a recent entry (`openRecentParam`, buttons Close / Remove from list), not supported (`openNew` for an unknown kind, and `create:new` from an editor window). No `showMessageBox` / `showErrorBox` left in `app/` (the system open / save dialogs stay native by decision).
- Helpers in `main.js`: `noticeDialog(parent, message, detail)` (one OK button, title = product name) next to `themedDialog` / `dialogTexts`. `dialog-text.js` grew to 17 keys x 8 languages plus `fill()` for `{file}` / `{code}`. The internal reason of an open failure (`c.msg`, English) is still shown under the path; the "not supported" box no longer shows the internal kind name (it goes to the log).
- Checked: `node --check`, `tools/dialog-text-check.js` (new placeholder / fill checks), start-check, start-page-check. NOT checked in a window: Electron launches (also a standalone preview script that only loads `dialog-window.js`) were blocked by the permission classifier, so none of the four has been seen on screen. To see them: open a broken .docx (open failed), remove / rename a recent file and click it (file missing), print with a failing converter (print failed, hard to trigger), `create:new` with an unknown kind from an editor window (not supported, hard to trigger).

## 2026-11-20 - themed dialog: double frame fixed
- The user saw an outer and an inner frame. Cause: the card (`.modal-content`) was drawn inside the window with Tabler's dialog margin (1.75rem), border radius and shadow, so the window border and the card border both showed. Fix: no `modal-dialog-centered`, `.modal-dialog` margin 0 / full width, `.modal-content` without border / radius / shadow, and the window height is now exactly the card height (was card + 56 px). The window border / shadow is the system's. Not looked at in a window after the change.

## 2026-11-20 - Word / Excel / PowerPoint save onto the original file
- Removed the safe-copy rule (`<work>/saved.<ext>`) and the `--save-in-place` flag: plain Save now writes onto the opened file (via `.part`, then rename) for every format that can be saved as it is (docx odt rtf, xlsx ods, pptx odp, pdf). doc / xls / ppt and new documents still get the Save As dialog (proto:save decides by itself). The close-with-Save flow now calls `asc_Save(false, false)` for all documents.
- Bug found while doing this and fixed: the default save format came from the open-kind table (`KINDS.fmt`: odt / rtf -> 65 docx, ods -> 257 xlsx, odp -> 129 pptx), so an in-place save of an .odt would have written docx bytes into the .odt file. It now takes the code of the format list that matches the file's own extension (`SAVE_FORMATS[...]`).
- Risk, not removed: unlike PDF (incremental update, original bytes kept), these saves re-create the whole file from Editor.bin through x2t, so anything x2t cannot carry is lost in the original. No backup copy is made. Checked before only on the test files (docx / xlsx / pptx text, pictures, frozen panes). Not looked at in a window after this change.

## 2026-11-20 - backup before a save overwrites a file
- New `app/backup.js` (`backupFile(file, dir, keep)`; pure fs, tested by `node tools/backup-check.js`: folder created, name `<yyyymmdd-hhmmss>_<name>` with Korean / spaces, same-second collisions, missing source throws, prune keeps the newest N and the new copy). Wired into `proto:save` (main.js): after x2t succeeded and just before the new file replaces an existing one, the existing file is copied to `<data>/backup/` (data folder = `build/` in a checkout, `%APPDATA%\Daylight Office\data` installed), once per session and path; 50 newest kept (`BACKUP_KEEP`). A PDF saved onto itself is skipped (incremental update, original bytes stay in the file); a Save As over another existing file is backed up. If the copy fails the save fails and the file is left as it was.
- Not done: no UI to open / restore a backup (the folder is plain copies), no age-based cleanup, no size limit (a very large file is copied in full). Not looked at in a window.

## 2026-11-20 - recovery of work that was not saved (crash, power loss)
- Idea: every document window has a work folder `<data>/docs/<id>/` (Editor.bin = the document as opened, `changes/changes0.json` = the edits since, written by the editor while the user types). It is now removed when the window closes normally (`removeWorkWhenIdle`, waits for a running save), so a folder that is still there at the next start belongs to a session that ended abnormally. `session.json` (written by `createDocWindow` via `recovery.writeMeta`: source, title, ext, doctype, isNew, pid) says what it was.
- `app/recovery.js` (pure fs): `scan(docsDir, {openWorks})` returns the recoverable folders (session.json + Editor.bin + at least one edit, not older than 30 days, owner process not running, not open here), newest first, and removes the rest (no edits / no session.json older than 3 days, anything older than 30 days). The old `pruneWorkDirs` (everything after 3 days) was replaced by it. Test: `node tools/recovery-check.js` (10 checks).
- `main.js`: `offerRecovery()` 1.2 s after start (not with --autoquit): themed dialog "N documents can be recovered" with Later / Delete (asks again before deleting) / Recover. Recover = `recoverOne`: x2t merges Editor.bin + changes0.json (the same call as a normal save, `fromChanges`) into a NEW file `Documents\Daylight Recovered\<name> [<yyyymmdd-hhmmss>].<ext>` (doc / xls / ppt come back as docx / xlsx / pptx), opens it like any other file, and only then removes the work folder. The original file is never touched. On failure a themed error is shown and the folder is kept. "Later" asks again at the next start, up to 30 days.
- Texts: 8 new keys in `dialog-text.js` for 8 languages (translations not reviewed by native speakers); placeholder checks added to `tools/dialog-text-check.js`.
- Checked headless on REAL leftover folders from the earlier edit tests (copied): a PDF with 8 edits -> scan finds it -> x2t result 617371 -> 624051 bytes, original bytes kept, the typed combo value ZED inside; a Word document with 124 edits -> recovered docx contains the typed text. NOT checked: the dialog and the whole flow in the app window (Electron launches are blocked for me), a real crash.
- Known limits: recovery is offered only at start (no entry on the start screen yet, "Later" waits for the next start); a recovered file is a new file (the link to the original path is lost; Save As is the user's choice); changes made while a Save As / print dialog was open are as recent as the last autosave of the editor (a few edits may be missing); a document that was never modified leaves nothing to recover.

## 2026-11-20 - recovery: the work folder was removed too eagerly (found from the user's first crash test)
- Report: after an abnormal end the user found no recovery. The logs: the run of 11:57 (new Word document) flushed ~600 edits (15 `LocalFileSaveChanges`, one every ~2 s: the editor's autosave works) and its log ends abruptly at 11:58:29 without any close question; its work folder was gone at the next start (11:59:25), so `offerRecovery` found nothing and logged nothing. A folder is only deleted by `removeWorkWhenIdle` (window 'closed') or by `scan` (old / no edits): the 'closed' path is the one that fits (windows closed by the system while the program was being ended), but this was not proven. A run of 11:59 that was killed with no edits correctly left a folder with `session.json` and no `changes` (nothing to recover, no dialog).
- Fix: the folder is now removed on 'closed' only when the user decided (`s.forceClose`: Save / Don't save) or the document had no unsaved edits (`s.modified` false, fed by `onDocumentModifiedChanged` through the new `proto:modified` message; a successful save with no edit since resets it). A window closed by the system with unsaved edits keeps the folder (logged as `KEPT for recovery`). The log now has one line per closed window: `window closed: <title> modified=.. decided=.. -> work folder removed|KEPT for recovery`.
- Not looked at in a window. Next test: type for several seconds in a new document, end the program the way you did before, start again; the log should say `window closed ... KEPT` (if the windows were closed) or nothing (hard kill), and `recovery: 1 session(s)` at the start.

## 2026-11-20 - text rendering: default "like OS X" (no hinting) for all editors
- Report (all editors): the syllable for "jit" (짖) lost its vertical stroke in Malgun Gothic at small sizes / zoomed out, fine when larger. Cause (from the source, confirmed by the user's test): the editor rasterises text itself with FreeType; its default rendering mode is "like Windows" (value 0 = `hintingAndSubpixeling`, TrueType interpreter v40) and the hinting of Malgun Gothic breaks that stroke at small ppem. With "like OS X" (value 1 = `noHinting`) it is drawn correctly (user's screenshot after switching).
- Change: `app/preload.js` fills `de- / pe- / sse- / pdfe- / ve-settings-fontrender` in localStorage with `'1'` when nothing is stored yet (a value the user chose is never touched). Done in the shell instead of a web-apps patch because the setting lives in the editors' own settings dialog (File > Advanced settings) and a stored value must win. Limit: a user who has pressed Apply in that dialog before has `0` stored and keeps it (it cannot be told apart from a choice); they can switch to "like OS X" there.
- Not checked in a window after the change (the user's check was by hand-switching the setting). Side effect to watch: no hinting makes small text slightly softer on some fonts.

## 2026-11-20 - new Word documents: default line spacing 1.0 (was 1.15)
- Where the 1.15 comes from: every language template `converter/empty/<lang>/new.docx` of the upstream tree has `<w:pPrDefault><w:spacing w:after="200" w:line="276" w:lineRule="auto"/>` (276 = 1.15 lines, after 200 = 10 pt). Our new documents are copies of that template (`start.js` `createNew`).
- New build step `tools/templates/apply.py` (`make-branded.js` step 5b, added to the fingerprint): changes only `w:line` 276 -> 240 in all 48 language templates (idempotent; raises when the template does not look as expected; the stock tree under `external/` is not modified). The paragraph spacing after (10 pt) is unchanged. Applied by hand to the existing `build/app` as well (a full `npm run build` redoes it, but re-brands the whole tree because the inputs changed, engine build included).
- Checked headless: 48 of 48 templates patched and still valid zips, second run changes 0, x2t converts the patched ko-KR template to Editor.bin (exit 0, DOCY). Not looked at in a window.
- What it does NOT change: documents that already exist keep their own spacing (changing it would reflow their pages); a docx saved by Word carries its own paragraph defaults. Spreadsheet / presentation templates have no line spacing default of this kind.
- Note: `scripts/make-branded.js` contains one literal NUL byte inside a string (`'\x00'` typed as a raw byte in the first commit); the edit tools refuse to edit it, so it was edited byte-wise. Harmless, could be replaced by an escape later.

## 2026-11-20 - start screen: 5 recent documents, dock ("more"), recovery button
- Layout (`start.html`, `start-page.css`): the content area no longer scrolls as a whole. Title (hero) and drop zone are fixed (`flex: none`); only the recent list may shrink (scrolls inside) when the window is small. The list shows at most 5 rows (`RECENT_LIMIT`, `max-height: 5 x --row-h`), pinned first. Spacing tightened a little (hero / zone / cards) so five rows fit the default window (height 800, was 760); the start window minimum height is 600 (was 420) so nothing is cut. "Clear all" moved out of the start screen into the dock; each row keeps its own remove button.
- Header of the recent list: **"More recent documents (N)"** (plain button, only with more than 5 documents) and **"Documents to recover [N]"** (filled accent button with a counter and a ring, only when something can be recovered), next to each other.
- Dock (`#dock`, right side, slides in over the page below the header, scrim behind, Esc / scrim / X close it, reduced motion respected): mode `recent` = the whole list with pin / folder / remove per row and "Clear all"; mode `recover` = note, "Recover all" / "Delete all", one row per document (title, last edit time, number of edits) with "Recover" and a delete button. Opening a recent document from the dock closes it. In the recovery mode the user can now choose per document (the startup dialog still treats them all together).
- Shell side: `start:recovers` (list as plain data via `recovery.describe`, the page never sees a path), `start:recover <id|all>` (x2t merge into Documents\Daylight Recovered, as `recoverOne`), `start:discard <id|all>` (themed confirmation first); items are found by id with `recovery.findById`; a busy flag ignores clicks while one runs; the list is pushed to the page after every action and after the startup dialog. New preload functions `recovers / onRecovers / restore / discard`.
- Texts: 11 new keys in all 8 languages of the page (not reviewed by native speakers). New icon `i-restore` (Phosphor clock-counter-clockwise) added to `tools/gen-start-icons.js` and the icon folder.
- Checks: `node tools/start-page-check.js` (71 checks, 21 new: limit, helpers, markup, CSS, handlers, min height), `tools/recovery-check.js` (describe / findById), icons in sync. Seen in the browser preview (headless Chrome renders `app/start.html` with its demo data; `?dock=recent`, `?dock=recover`, `?few`, `?norecover`, `?theme=light`): default, both docks, light theme, narrow window, few documents. Screenshots in `build/start-shots/`. NOT seen in the real app (Electron launches are blocked for me): the shell side (recover / delete from the dock, the busy flag, pushes) is untested.

## 2026-11-20 - PDF: password-protected files, radio buttons (investigation + fix, not yet seen in the app)
- How the PDF editor handles a password (sdkjs `pdf/api.js`, `pdf/src/viewer.js`): the wasm viewer reports `onNeedPassword` -> `asc_onAdvancedOptions(DRM)` -> the web-apps password box -> `asc_setAdvancedOptions` -> `DocumentRenderer.open(null, password)`, all inside the page (no native `SetAdvancedOptions` call, unlike Word). So opening should work with our raw-bytes route; the password ends up in `editor.currentPassword`, and `LocalFileSave(param, password, ...)` passes it to the shell as `o.password`.
- The problem was the SAVE. Measured with x2t (encrypted copy of a form PDF made with `m_sSavePassword abc123`, a real leftover edit applied, result read with pypdf in a scratch folder): (a) no password (what the shell did): exit 0, the file is saved WITHOUT the edits and no error; (b) `m_sPassword` only: the edit is kept but the result is NOT encrypted any more (protection silently removed); (c) `m_sPassword` + `m_sSavePassword` (same password): edit kept, still encrypted (user password and wrong-password check behave), original bytes kept as a prefix. Fix: `proto:save` passes `password` and `savePassword` for PDF sessions (c). The password is only in the params.xml of the save run, deleted right after.
- Recovery: a password-protected PDF cannot be merged without the password (and without it x2t drops the edits silently), and the password is never stored, so `recovery.scan` no longer offers such sessions (`isEncryptedPdf`: `/Encrypt` in the last 64 KB of Editor.bin; test in `recovery-check.js`, 13 checks). Their folders are removed by the normal 3-day cleanup. Known limit, not solved: a themed dialog with a password field would be needed.
- Radio buttons: nothing in the shell touches field types; the PDF editor has its own radio field class. Test files: `tests/make-radio-pdf.py` (hand-made PDF, groups Size S/M/L and Color Red/Blue + a text field; pypdf reads it as two `/Btn` radio groups with `Ff 49152`), `tests/make-forms-docx.py`, `tests/make-encrypted-pdf.js`; made into `build/pdf-test/` (radio-test.pdf, encrypted-abc123.pdf, form-fields.pdf, forms-test.docx).
- NOT checked in the app (Electron launches are blocked for me): the password box appearing and accepting the password, a wrong password, edit + save of the encrypted PDF and reopening it, radio selection / save / reopen, printing an encrypted PDF (the print path passes no password: likely fails), a PDF whose permissions forbid editing (owner password).

## 2026-11-20 - user feedback on the PDF test files and the password box
- Password box ("Protected file"): the input was only 24 px high and the eye button (a 32 px box laid out from the top edge of the input) sat 2 px below the centre of the input. New `tools/theme/dialogs.css` (appended to the theme block of every editor page by `make_css`, so a full `npm run build` includes it; applied by hand to the existing `build/app` too): password inputs 36 px high, the eye button covers the whole height and centres its icon (`:has(> input[type=password])`, so the "set password" boxes follow too). Measured on a static replica of the dialog (real app.css + the branded theme block + the DOM of OpenDialog / InputFieldBtnPassword) in headless Chrome: icon centre minus input centre = 2.0 px before, 0.0 px after; input 24 -> 36 px. Not seen in the real dialog.
- Radio test PDF: the labels were drawn at the same x as the buttons (my mistake), now 24 pt to the right of each 18 pt button. Checked by coordinates (Chrome headless does not render PDFs in screenshots).
- Form test document: x2t makes a PDF field as big as the content control's content (width = the text, height = the font size), so the first test form had tiny fields (checkbox 7 x 11 pt, dropdown 17 pt wide showing a cut-off "One", combo 7 pt wide). `tests/make-forms-docx.py` now pads the texts with no-break spaces and uses bigger fonts: checkbox 16 x 25, dropdown 72 x 16, combo 98 x 16, text 97 x 16 pt (read with pypdf). This is a property of the test document; fields made with the editor's Forms tab get sizes set by the author. Whether the dropdown shows its selected item correctly in the editor still has to be looked at with the new file.

## 2026-11-20 - user check of the PDF work, open items recorded
- The user checked the password-protected PDF, form fields and radio test files in the app: all fine. The three follow-ups mentioned (printing a password-protected PDF, recovery of password-protected PDFs with a password dialog, the 10 pt space after a paragraph of new Word documents) are only recorded in `docs/HANDOVER.md` "Next" for now, not started. The startup recovery dialog stays.

## 2026-11-20 - decision: no document tabs
- The user decided that document tabs (`WebContentsView` per tab) are not needed; documents stay one window each. Marked as dropped in `docs/HANDOVER.md` "Next". (CLAUDE.md still lists tabs in its structure hypothesis: left as it is, it is a hypothesis from the start of the project.)

## 2026-11-20 - printing a password-protected PDF
- Cause: the PDF editor calls `AscDesktopEditor.Print(json, password, changes, documentUrl)`; `preload.js` `Print(json)` ignored the password, and `proto:print` gave x2t none. The print path converts Editor.bin (the PDF) to a print copy that a HIDDEN Chromium PDF viewer prints; with no / a wrong password the copy stays encrypted, the viewer would want to ask for a password it cannot ask for, and the job would hang until the 5-minute timer.
- Measured with x2t and print parameters (encrypted copy of the form PDF, read with pypdf): password only -> UNPROTECTED copy with the form values intact; no password, wrong password, or password + save password -> still encrypted. (The opposite of what saving needs: saving must keep the protection, printing needs a readable copy.)
- Change: `preload.js` `Print(json, password)` sends the password; `proto:print` (main.js) passes `password` only to x2t for a protected PDF (`recovery.isEncryptedPdf`), shows a themed error (new text `printNeedPassword`, 8 languages) when the PDF is protected but no password is known, and deletes the unprotected copy as soon as printing is over (also after a failed x2t run, the 5-minute timeout, and when the fallback preview window is closed; not when the copy was handed to an external program).
- New `tools/pdf-password-check.js` (6 checks of the x2t facts above, skipped without an editor tree) and it, with `dialog-text-check`, `backup-check`, `recovery-check`, added to the headless checks that `npm run build` runs (`scripts/build.js`; they were missing).
- NOT checked in the app: the whole print flow with `build/pdf-test/encrypted-abc123.pdf` (password abc123): open, enter the password, print to a printer / "Microsoft Print to PDF"; the printed copy should show the page and the field values, no password prompt, and no `print-*.pdf` should stay in the work folder's `print/` folder afterwards.

## 2026-11-20 - print settings labels, and "printing a protected PDF does nothing" (old process)
- Print settings (File > Print): the label cells "Pages:" / "Copies:" sit in a small table next to a `width:100%` input cell; the label cell shrank to the width of one syllable (15.8 px) and Korean wrapped letter by letter (3 lines, 58 px). Rule added to `tools/theme/dialogs.css` (also applied to the existing `build/app`): `#panel-print table table td:first-child { white-space: nowrap; word-break: keep-all }` -> 41.8 px, one line (measured on a static replica with the real app.css and theme block in headless Chrome). Not seen in the real panel.
- Report "pressing Print does not open the OS printer page" for the protected PDF: the bridge log shows the user's print ran in the app process started at 13:53, the fix (main.js 14:03) was not loaded in it: `Print(json, "abc123", ...)` arrived, but x2t ran without a password and the copy had the size of the encrypted input (619149 bytes); the hidden viewer could not open it, `webContents.print` never reported, nothing printed. Preload changes apply to new editor windows, main.js changes only after the app is restarted. To be checked again after a restart.
- Note for the user: the Print button prints straight to the chosen printer (as the native app does); the OS print dialog is only opened by the link "print using the system dialog".

## 2026-11-20 - print queue shows the document name
- The print copy (the PDF that the hidden Chromium viewer prints) was `print/print-<time>.pdf`, and the Windows print queue shows that file name as the job name. It is now `print/<time>/<document title>.pdf` (one folder per job, so two jobs never share a file). New `app/filename.js` `baseName(title, fallback, max)` (extension dropped, characters Windows does not allow -> `_`, white space collapsed, no trailing dots / spaces, at most 80 characters, never empty, reserved device names like CON get a suffix; posix basename on purpose, Windows `path.basename` takes the "a:" of "a:b.docx" for a drive) and `tools/filename-check.js` (8 checks, added to the checks of `npm run build`).
- Not checked in the queue itself: the name Windows shows is taken by Chromium from the viewer's page (the file name, as the earlier screenshot showed `print-...pdf`); if a /Title is ever present in the PDF it could win. Needs a look at the queue after the next print (restart the app first).

## 2026-11-20 - new Word documents: no space after a paragraph
- `tools/templates/apply.py` now sets both numbers of the paragraph default of the 48 language templates: `LINE = 240` (1.0, as before) and `AFTER = 0` (was 200 = 10 pt in the upstream template and in the earlier build). The user gave no value, 0 was chosen to match the "No Spacing" look of Word with line 1.0; change the constant to taste (20 = 1 pt, 160 = 8 pt). The script accepts the upstream template and the result of its earlier version (line 240 / after 200), so an already built tree is brought up to date (done for `build/app`); idempotent; the stock tree under `external/` is not touched.
- Checked headless: 48 of 48 templates (upstream copy and the built tree) end up with `w:after="0" w:line="240"`, valid zips, second run changes 0; x2t converts the ko-KR template to Editor.bin (DOCY). Not looked at in the app. Headings and other styles that set their own spacing in the template are not touched.

## 2026-11-20 - version 0.1.0 and a new installer
- Version 0.0.1 -> **0.1.0** (`app/package.json`, `app/package-lock.json`, the Inno fallback in `daylight2.iss`); `app/brand.json` "modified" 2026-11-19 -> 2026-11-20 (About screen, licence note). Everything since the first installer: PDF open / save in place / forms / password-protected files / printing, own Tabler dialogs, backup before overwrite, recovery of unsaved work, start screen with a dock, text rendering default, new Word documents with line spacing 1.0 and no space after a paragraph.
- Installer (`tools/installer/daylight2.iss`): file types are now **one task per format** (docx doc odt rtf xlsx xls ods pptx ppt odp pdf) under a parent task "assoc" (the parent switches all of them), each unchecked by default, with Korean / English texts (`[CustomMessages]`). Each type writes only its own `OpenWithProgids` entry; the ProgID (name, icon, open command) is written when any type is selected and removed on uninstall. Windows does not let an installer set the default program (UserChoice): the finish page offers an unchecked "open Windows default apps settings" entry (`ms-settings:defaultapps`) when a type was selected. `tools/installer-check.js` (20 static checks, in `npm run build`) guards this; the script compiles with ISCC (also checked with a dummy source folder). No installation was run (it writes the registry of the user).
- Font preparation splash (first start after the install, or after fonts were installed): new `app/splash.html` with the program icon, the name "Daylight Office", the text "Preparing the font list" (8 languages of `dialog-text.js`, the language of the settings, Korean for a new profile), the stage, a progress bar with a percentage and the note "once, about 15 seconds". The scan of the font files (~0.5 s on the dev PC) is short; the long part is drawing the previews, which now reports its progress from `font-thumbs.html` (loading the fonts 40 %, the 10 sheets 60 % weighted by size, at most every 80 ms) through `font-thumbs.js` (`onProgress`) to the splash (`main.js` `ensureFonts`: 2 % scanning, 6 % -> 100 % previews). `tools/splash-check.js` (15 checks, in `npm run build`).
- Build: `npm run distro` took 4.5 min (the editor tree was re-made because the patches / tools changed): `dist/DaylightOffice-Setup-0.1.0.exe` 298,745,682 bytes (284.9 MB), SHA-256 `a9f04bd789806c033c06105b7a3d5ec117329bb6dd97ae88211a71b7244d3ec8` (also in `dist/SHA256SUMS.txt`; dist/ is not in git). The new tree has the 48 templates at line 240 / after 0, the password-box and print-label CSS in the editor pages.
- To check on a clean PC / VM (nothing of this was run as an install): the wizard shows the "File type associations" group with the parent and 11 children (try one single type, and the parent), the finish page entry; after the install only the chosen types list "Daylight Office" under Open with; the first start shows the splash with the name and a moving progress bar, then the start screen; uninstall removes the entries (and the ProgID when nothing is left).

## 2026-11-20 - default program: explanation in the installer, capabilities, and a help dialog in the program (installer not rebuilt yet)
- Why: Windows does not let an installer set the default program (UserChoice); the user has to choose it in Windows Settings > Default apps. A finish-page tick box alone would be missed, and without a registered "capabilities" entry the Settings app has no page for the program at all (the "Open with" entries are not enough).
- Installer (`tools/installer/daylight2.iss`): (1) a page BEFORE the file type tick boxes (`AssocInfoPage`, after the folder page) says what is registered for the picked types ("Open with" list + Windows "Default apps" list), where (HKCU; HKLM for an all-users install), what is NOT done (default program, unpicked types, documents), why (Windows rule), and how to undo (uninstall); (2) a page after the installation (`DefaultsPage`, skipped when no type was picked) with the 2 steps for the Settings app; (3) the finish page entry that opens Windows Settings is now ON by default and opens the page of this program (`ms-settings:defaultapps?registeredAppUser=Daylight%20Office`, `registeredAppMachine=` for an all-users install, chosen by `IsUserInstall` / `IsMachineInstall`); (4) the registry: `Software\Daylight Office\Capabilities` (name, description, `FileAssociations` with one value per picked type) and `Software\RegisteredApplications`, each tied to its own task and removed on uninstall. Texts were first 967 / 611 characters and were cut to 435 / 389 (Korean; English 749 / 627); `tools/installer-check.js` (41 checks) keeps them under a limit and checks the key facts are in them.
- Program: settings dialog of the start screen > "Default apps" row (Windows only) > dialog (`#dlgDefaults`): intro, a button that opens the page of the program in Windows Settings, 4 steps, the 11 file types as chips that copy their text (for the search box of the Settings app), a note that the installer can be run again to pick types. Texts in 8 languages; `main.js` `start:default-apps` (ms-settings link, user / machine by the install folder) and `start:copy` (clipboard, only a string like `.docx`); `start.js` `ASSOC_EXTS` (same list as the installer, checked); new icon `i-external`. Seen in the browser preview (`?dialog=defaults`, `?dialog=settings`); `tools/start-page-check.js` 76 checks.
- NOT checked: the installer pages themselves and the registry entries (nothing was installed), and whether `registeredAppUser=Daylight%20Office` opens the page of the program in Windows 10 / 11 Settings (the encoded name is a guess to verify on a real install; Settings opens the Default apps list at the least). The installer file in dist/ is still the one built before these changes: run `npm run distro` again.

## 2026-11-20 - the program name "Electron" in Windows (Open with, Default apps) and in the exe
- Report: in the "Choose a default app" list for .odp the program appeared as "Electron". Cause: `DaylightOffice.exe` is a renamed copy of `electron.exe` and Windows takes the program name (and icon) from the version resource of the exe: FileDescription "Electron", ProductName "Electron", company "GitHub, Inc.", the atom icon. The same would show in Task Manager and the taskbar.
- Fix 1 (the exe): new `tools/brand-exe.js`, called by `tools/package.ps1` right after the rename (on the COPY in dist\stage), uses `rcedit` to set FileDescription / ProductName "Daylight Office", CompanyName "Daylight family edition", InternalName / OriginalFilename, a legal line (AGPL-3.0, based on ONLYOFFICE Desktop Editors by Ascensio System SIA, see NOTICE.txt; the trademark only there), file / product version 0.1.0.0 and the icon `app/assets/app.ico`. It reads the result back with PowerShell and starts the exe once in Node mode (`ELECTRON_RUN_AS_NODE`, no window; `--version` does not work in the staged folder because Electron's default app, which answers it, is not shipped: the first build with this step stopped there, which is what the check is for); the build stops when anything is wrong. Checked on a full copy of the Electron folder: before "Electron / GitHub, Inc. / 39.8.10", after "Daylight Office / Daylight family edition / 0.1.0.0", still runs as Electron v39.8.10, the icon is the cat (extracted and looked at).
- `rcedit` 4.0.1 is a new pinned dev dependency (`app/package.json`, lock file; installed with the user's OK; 5.x needs Node 22, this project uses Node 20; npm marks 4.0.1 "no longer supported", it is only a build tool, not shipped, MIT). `tools/distro.ps1` checks for it in the prerequisites.
- Fix 2 (the registry, `daylight2.iss`): `FriendlyAppName` "Daylight Office" for the ProgID (`...\Daylight2.Document\shell\open`) and for `Applications\DaylightOffice.exe` (with its open command), per selected type, removed on uninstall (`installer-check.js` 41 checks, ProgID entries are 4 now).
- New `tools/brand-exe-check.js` (8 checks: version numbers, texts, no trademark in the names, package.ps1 calls it and stops on failure and stays ASCII, rcedit pinned) in `npm run build`.
- Installer in dist/ not rebuilt yet at the time of writing this entry (see the next entry).

## 2026-11-20 - installer rebuilt with the branded exe; bootstrap covers everything the installer build needs
- `npm run distro` OK (exit 0, 3.9 min compile): `dist/DaylightOffice-Setup-0.1.0.exe` 289 MB, SHA-256 bdd3af2d28e94ced8db34a6f765dfdd3693fc01d83cd4973bf083f475db884ab; the branding step (rcedit + read-back + start in Node mode) passed.
- Reproducibility on another PC: `scripts/bootstrap.js` now also (step 2) runs `npm ci` when **rcedit** is missing even if Electron is already installed (before, a PC with Electron but without rcedit passed bootstrap and failed in distro), and (step 2b, Windows) fetches **Inno Setup** into `external/innosetup` (`prepare-upstream.js --inno --download`, same pinned download as before). `--check-only` reports both. Python packages (Pillow, numpy, `requirements.txt`) and the editor tree / font list were already there. `tools/distro.ps1` still says "run npm run bootstrap" for each missing tool.
- `tools/brand-exe-check.js` got a 9th check: bootstrap contains the rcedit, Inno Setup and requirements.txt steps.
- Fresh clone: `npm run bootstrap -- --prepare-upstream` -> `npm run build` -> `npm run distro`. Not run from a truly empty clone in this session (this PC already had everything); only `bootstrap --check-only` here.
- bootstrap: when Node, Python or Git is missing it now says how to install it (winget commands on Windows, brew on macOS, plus the vendor site; "open a new terminal afterwards"). It still does not install system programs itself. Checked by running it with a PATH that has no Python/Git.
- Node cannot be checked by bootstrap when it is missing (npm itself would not start): README "시작하기" now lists the winget / brew install commands to run BEFORE the clone; bootstrap's Node message only matters for an old Node (below 20).

## 2026-11-20 — README 스크린샷

- `docs/images/` 에 `start.png`(시작 화면), `editor.png`(문서 편집), `settings.png`(설정), `about.png`(정보)를 넣고 README 의 자리표시 SVG 4개를 지웠다.
- 방법: 앱을 `--remote-debugging-port` 로 띄워 CDP `Page.captureScreenshot` 으로 찍었다(시작 화면에서 설정·정보 단추를 눌러 대화상자까지). 개인 경로·사용자 이름이 나오지 않게 `--user-data-dir` 로 빈 프로필을 쓰고(최근 문서는 시험 문서 3개, 사용자 이름 "Daylight"), 테마는 밝게(Daylight). 편집 화면은 `tests/data/hello.docx`.
- 주의: Electron 은 `APPDATA` 환경 변수를 바꿔도 사용자 폴더를 바꾸지 않는다. `--user-data-dir` 를 써야 한다.
- bootstrap now makes the editor tree by default (`--skip-upstream` to skip). Reason: in Windows PowerShell npm can swallow the `--`, so `--prepare-upstream` never reached the script and the tree was reported missing on a fresh clone. The old flag is still accepted. Checked: `--check-only` and syntax only; the full download was not re-run on a clean clone.

## 2026-11-21 - HWP/HWPX support test (x2t headless, DOCX output; no window)
- Method: `tests/hwp-convert.js` runs `converter/x2t.exe` of the editor tree (HWPFile.dll) on every sample -> DOCX (format 65), 4 jobs, 120 s timeout. `tests/hwp-analyze.py` opens each DOCX and counts tables/pictures/equations/footnotes/headers/columns/text boxes; for HWPX it also counts the same things in the source XML. Samples: 486 files re-downloaded (the earlier 563 were deleted with the sibling folder; rhwp gave 357 instead of 434) into `external/hwp-samples/` (git-ignored, copyright stays with each source repo). Results: `build/hwp-test/results.json`, `analysis.json`.
- NOT done: no window test. The current Electron app has no hwp/hwpx entry in its open-kind table (`app/main.js` KINDS), so it cannot open them yet; "display quality" and "edit" are therefore unverified. Counts below are structural (not a visual comparison); source counts for HWPX are rough (shapes are counted as pictures in the DOCX).
- Result 419 / 486 produced a DOCX. Median 0.12 s, almost all < 1.6 s.

| group | files | DOCX made | failed |
|---|---|---|---|
| hwplib (HWP 5) | 44 | 43 | 1 timeout (the 10 MB `big_file.hwp`, > 120 s) |
| hwpxlib (HWPX) | 49 | 49 | 0 |
| pyhwp (HWP 5) | 36 | 30 | 5 timeouts (small 8-30 KB files: aligns, multicolumns x2, shapecomponent-rect-fill, shapeline), 1 exit 80 (password) |
| rhwp HWP | 194 | 136 | 58 exit 80 = all HWP 3.0 files (magic "HWP Document File"); every one of the 58 fails, 0 succeed |
| rhwp HWPX | 163 | 161 | 1 exit 80 (hostile row/col fuzz), 1 crash 0xC0000005 (fuzz `zone_switch_ladder`) |

- Works: HWP 5.x (CFB) and HWPX, including a 7 MB real document (110 tables, 567 pictures, 38 text boxes, 72 media, 50k chars, 1.0 s). In the 210 HWPX with comparable counts, table counts equal the source in all 210; text volume equals the source in the median (ratio 1.0), 44 files < 0.5 (many are tiny or contain shapes/fields; e.g. `sample1.hwpx` 1034 -> 43 chars, `issue2439` 12111 -> 193 chars: suspects of lost text, to check visually).
- Totals in produced DOCX: 721 tables, 759 drawings, 25 equations, 6 footnote refs, 95 text boxes, 3 header files, 5 multi-column sections. 72 DOCX have ~no text (blank or tiny feature samples; `blank.hwp` is truly empty; the others could not be judged without a source reference).
- Fails: HWP 3.0 (old format) unsupported; password-protected HWP -> exit 80 (no password path); a few small HWP files hang x2t (timeout, risk: the app must kill it and say so); one HWPX crashes x2t; 10 MB HWP did not finish in 120 s (re-run with 500 s, see below).
- Save: x2t has no HWP/HWPX writer (no save symbols), so editing means "open -> converted to DOCX -> save as DOCX/PDF"; original HWP is never rewritten.
- Recommendation (choice 1 first): (1) wire `hwp`/`hwpx` into the open path as import-only (convert to DOCX in memory, title with .docx on save, tell the user once that HWP is not written back), with a timeout+kill and clear messages for password / HWP 3 / failure. Then do the window pass (tables, pictures, text boxes, equations, footnotes, headers, columns) on the suspect files above. (2) HWPX writing (hwpxlib/python-hwpx) and (3) rhwp as viewer: only decide after the window pass shows how much is lost; they cost much more and the user must choose the direction first.
- Re-run of the 10 MB `big_file.hwp` with a 500 s timeout: exit 0 after 331 s, DOCX 4.5 MB. So it is not a hang but very slow (5.5 min); the app needs progress display / cancel for big HWP. The 5 small pyhwp timeouts were not re-run with a longer limit (may be slow or real hangs).

## 2026-11-21 - HWP/HWPX wired into the app as import-only (headless checked, window NOT tried)
- `app/main.js`: `hwp`/`hwpx` added to KINDS (word editor, `hwp: true`). Open = x2t -> Editor.bin like doc/odt. No save format for hwp, so Ctrl+S falls into the Save As dialog with DOCX as default (PDF/ODT/RTF also offered); after saving, the document becomes the new file. The original HWP is never written. Open dialog filters, drag and drop, command-line files use KINDS, so they accept .hwp/.hwpx now. Start page: recent-list icon of hwp/hwpx = Word.
- `app/x2t.js`: `timeoutMs` kills x2t and returns code `'TIMEOUT'`. HWP timeout = 60 s + 40 s per MB (measured 331 s for 10 MB; small hanging files end after 60 s).
- HWP 3.0 (magic "HWP Document File") is refused before x2t with a clear message; other failures (password, damaged, timeout, crash) show one hint text plus the x2t code. Once per run an info dialog says the HWP is opened as a converted copy and saving writes DOCX/PDF. 3 new texts in all 8 languages (`dialog-text-check` ALL PASS; only Korean/English wording is mine, others unreviewed).
- `tools/hwp-open-check.js`: ALL PASS (hwpx/hwp5 -> Editor.bin, timeout kill, HWP 3 exit 80, wiring). Not done: window test (user to run), file association/installer entries for .hwp/.hwpx (not added: default-program choice is the user's), no progress/cancel UI for very large HWP, editor `filetype` is passed as `hwp` (check in the window that the editor accepts it; fall back to `docx` if not).
- Fix (build failed in installer-check): the check ties the installer's file types to KINDS in main.js, so adding hwp/hwpx there required them in the installer too. Added optional (unchecked) tasks `assoc\hwp`, `assoc\hwpx` with their "Open with" and Capabilities entries (`tools/installer/daylight2.iss`), `ASSOC_EXTS` in `app/start.js` and the demo list of `start-page.js`; installer-check expects 13 formats. Nothing is registered unless the user ticks it. `npm run build` BUILD OK; installer not rebuilt/installed.
- Version 0.2.0 (HWP/HWPX import, optional .hwp/.hwpx file types in the installer): app/package.json + lock, installer AppVersion, demo value of the start page. Installer not rebuilt here (user builds it).

## 2026-11-21 - 업데이트 확인·내려받기·설치 (자동/수동)
- 서버 API 안내서대로 구현: `app/updater.js`(규칙: semver 비교, https 만, 응답 검증, 이어받기 내려받기, size+sha256 검증, 상태 파일), `app/update-service.js`(상태 기계), `app/update-text.js`(ko/en, 나머지 언어는 영어), main.js(IPC, 시작 8초 뒤 자동 확인), 정보 창의 "업데이트" 구역(확인·지금 업데이트/나중에/건너뛰기·진행률·설치 시작).
- 서버 주소는 `app/brand.json` 의 `update.server`(환경변수 `DAYLIGHT_UPDATE_SERVER` 로 덮어쓸 수 있음, https 만). 버전은 `app.getVersion()`(= app/package.json).
- 자동 확인: 설치본(`x2t.PACKAGED`)에서만, 시작 8초 뒤, 마지막 확인 24시간 뒤, 건너뛴 버전·오류는 조용히 무시, 정보 창의 체크 상자로 끌 수 있다. `DAYLIGHT_UPDATE_AUTO=1` 이면 설치본이 아니어도 확인(시험용). 수동 확인(정보 창)은 간격·건너뛰기를 무시하고 결과를 항상 보여 준다. 시험판은 정보 창에서 beta 를 고른 사용자만(`channel=beta`).
- 사용자 동의 전에는 내려받지 않는다. 받은 파일은 `%TEMP%daylight-office-update`, 검증(size AND sha256)을 통과해야 "설치 프로그램 시작" 이 나타난다. Windows: `shell.openPath` 로 열고 종료(오류 740 회피), macOS: DMG 만 열고 앱은 닫지 않는다. sha256 이 없거나 이 OS 용 파일이 없으면 릴리스 페이지만 연다.
- 시험: `node tools/update-check.js`(가짜 fetch 로 규칙·이어받기·상태 기계 전부 + 실서버 확인 2건, 빌드의 헤드리스 시험에 포함). 실서버 확인: 0.0.1 은 0.2.0 안내(asset 303,145,308 바이트), 99.0.0 은 안내 없음. 300MB 설치 파일 실제 내려받기와 정보 창 화면은 아직 창에서 확인하지 않았다(창은 사용자 요청 시에만 띄움).
- 한계(안내서와 같음): 체크섬은 같은 서버를 거치므로 방어선은 TLS 이다. 파일 서명은 범위 밖.

## 2026-11-21 - 시작 시 업데이트 확인 문구 변경, 릴리스 노트 자동 생성
- 정보 창의 체크 상자 문구를 "앱 시작 시 업데이트 확인" 으로 바꿨다(기본 켜짐). 확인은 시작 10초 뒤이고, 하루(24시간)에 한 번만 한다(마지막 확인 시각은 userData/update.json).
- `scripts/release-notes.js`: git 기록으로 릴리스 노트(일반 텍스트)를 만든다. 범위는 app/package.json 의 version 이 현재와 달랐던 가장 최근 커밋(= 이전 릴리스)부터 HEAD 까지(병합 커밋 제외, "Version x.y.z:" 접두어 제거, 중복 제거). `--since <ref>` 로 시작점 지정. `npm run distro` 가 매번 `dist/RELEASE-NOTES-<version>.txt` 로 만든다(--check-only 제외). 사이트 manager 에 올릴 때 이 내용을 붙여 넣으면 업데이트 창의 "새로운 내용" 에 보인다.
- (수정) 릴리스 산출물은 `dist/<version>/` 폴더로 모은다: 설치 파일(.exe / .dmg / --zip 의 zip), `release-note.txt`, `SHA256SUMS.txt`(해시 + 파일명). `npm run distro` 가 성공하면 `scripts/release-dir.js` 가 자동으로 만든다(--stage-only·--check-only 제외). 단독 실행: `node scripts/release-dir.js [--version x.y.z]`. 업로드는 토큰이 필요해 자동화하지 않고, 이 폴더를 사이트 manager 에 올린다. 앞 항목의 `dist/RELEASE-NOTES-<version>.txt` 는 이 폴더의 release-note.txt 로 대체됐다.
- 한글 릴리스 노트: `release-notes/<version>.txt` 가 있으면 release-note.txt 는 이 파일(손으로 쓴 한글)을 그대로 쓰고, 없으면 git 기록(영어 커밋 제목)으로 만든다. 새 버전을 낼 때 이 파일을 먼저 쓴다(0.3.0 은 작성함). 서버의 notes 는 한 덩어리 문자열이라 언어별로 나눌 수 없다.

## 2026-11-21 - macOS 빌드 통과 (정보 화면 라이선스 경로, brand-exe-check)
- Mac(arm64)에서 `npm run bootstrap` 은 통과했으나 `npm run build` 가 `about-check`·`brand-exe-check` 에서 실패했다. 원인과 수정:
- macOS 앱(dmg)에는 `LICENSE.txt` 대신 `Contents/Resources/license/LICENSE.html`(AGPL 전문 + 업스트림 추가 조건)만 있고 `3DPARTYLICENSE.txt` 는 없다. `upstream-macos-arm64.txt` 의 `resources` 에 `license` 를 더해 가져오고, `app/about.js` 는 `LICENSE.txt` → `license/LICENSE.html` 순으로 찾는다. `3DPARTYLICENSE.txt` 가 없는 트리에서는 서드파티 단추를 보이지 않고, `about-check` 도 그 경우에만 이 단추를 요구하지 않는다(Windows 트리는 그대로 필수).
- Electron 의 `LICENSE`·`LICENSES.chromium.html` 은 macOS 에서 `Electron.app` 안이 아니라 옆(`node_modules/electron/dist`)에 있다. `about.electronLicenseDir()` 가 설치본은 `Contents/Resources`, 체크아웃은 `.app` 옆에서 찾고, `scripts/distro.js` 가 두 파일(과 트리의 `license/`)을 앱에 넣는다.
- `tools/brand-exe-check.js` 는 설치 파일 exe 브랜딩(Windows 전용)을 검사하므로 `scripts/build.js` 가 Windows 가 아니면 건너뛴다.
- 확인: 이 Mac 에서 `npm run build` BUILD OK(헤드리스 시험 전부 통과, brand-exe-check 만 건너뜀). 아직 안 한 것: `npm run distro`(dmg), 앱 창 실행, 한글 IME, 시스템 글꼴 목록(`main.js` 의 PowerShell 경로), macOS 앱 메뉴(Edit).

## 2026-11-21 - macOS 설치본(dmg) 시험에서 나온 문제 4건
- Mac 에서 `npm run distro` 로 dmg 를 만들어 설치·실행해 본 결과를 고쳤다. 로그는 `~/Library/Application Support/Daylight Office/data/bridge-log/`.
- **codesign 실패(심볼릭 링크)**: `scripts/make-branded.js` 의 `fs.cpSync` 가 `.framework` 의 상대 링크를 이 PC 의 절대 경로로 바꿔 `codesign --verify` 가 "invalid destination for symbolic link" 로 실패했다(다른 PC 에서도 동작 불가). `verbatimSymlinks: true` 로 해결.
- **모든 편집기가 "파일을 여는 동안 오류"**: x2t 변환은 성공(`exit=0`)했고, `app/main.js` 의 글꼴 허용 목록(`loadFontAllowList`)이 `C:\...` 형태만 읽어 macOS 경로(`/System/Library/Fonts/...`)가 전부 거부(`ascdesktop font refused`)돼 엔진이 글꼴을 못 받았다(`cellGetMetrics` of null). 정규식이 `/` 로 시작하는 경로도 받도록 고쳤다.
- **다이얼로그 아래쪽이 잘림**: 보이기 전의 모달 자식 창에 준 `setContentSize` 가 macOS 에서 적용되지 않아(요청 232 px, 실제 200 px) 버튼 줄이 잘렸다. `app/dialog-window.js` 가 `show()` 뒤 크기를 확인해 다시 지정한다(임시 Electron 하네스로 재현·확인).
- **한글 조합이 끊김(원인 미확정)**: 다음 글자의 첫 자음이 사라지고 모음이 낱자모로 남는 현상(로그의 맞춤법 요청에 `엔ㅣ디아` 등). 다시 설치한 빌드에서는 정상이었고, 원인은 확정하지 못했다(첫 실행, 모달 다이얼로그 뒤의 입력 상태, 부하 등 추정). 재발에 대비해 진단 기능을 넣었다: `<data>/ime-log.flag` 파일이 있으면 편집기 입력창의 key·composition·input 이벤트를 bridge-log 에 `IME ...` 줄로 남긴다(입력한 글자가 기록되므로 기본은 꺼짐).
- 아직 안 한 것: 시스템 글꼴 목록(`main.js` 의 PowerShell 경로), macOS 앱 메뉴(Edit), 맞춤법·인쇄·클립보드의 Mac 시험.
- (추가) dmg 를 열면 큰 창에 작은 아이콘으로 보이던 문제: `hdiutil create -srcfolder` 만으로는 Finder 창 배치가 저장되지 않는다. `scripts/distro.js` 가 쓰기 가능한 이미지를 만들어 `osascript` 로 Finder 에 창 크기(540x380)·아이콘 크기(128)·아이콘 위치를 지정한 뒤(`.DS_Store` 에 저장) 압축한다. Finder 제어가 막히면 경고만 하고 기본 창의 dmg 를 만든다.
- (추가) 앱 아이콘의 회색 배경: `app/assets/app.ico` 는 배경이 투명해서 macOS 26 이 자체 회색 판을 깐다. `tools/gen-mac-icon.py` 가 Saturn 팔레트의 파란색(Word 제목 줄 `#1F4E8C` 기준, 위 `#1A3E6E` → 아래 `#102138`) 둥근 사각 타일 위에 고양이를 올린 `assets/brand/app-mac-1024.png` 를 만들고, `scripts/distro.js` 가 이 PNG 로 `daylight.icns`(16~1024 px)를 만든다. PNG 가 없으면 예전처럼 `.ico` 를 쓴다. 색은 `python3 tools/gen-mac-icon.py --top '#RRGGBB' --bottom '#RRGGBB'` 로 바꾼다.

## 2026-11-21 - 한글이 네모 박스로 나옴 (macOS 글꼴 대체)
- 증상: Windows 글꼴(`Microsoft GothicNeo`)을 쓰는 docx 가 Mac 에서 한글이 전부 `[?]` 박스로 나온다(글꼴 칸에는 엉뚱한 글꼴). 파일은 정상.
- 원인: `app/fonts-gen.js` 가 만드는 AllFonts.js 의 대체 글꼴 표(`__fonts_ranges`)에서 127 이후 모든 문자가 `.LastResort` 로 잡혀 있었다. 이름이 `.` 으로 시작하는 macOS 숨은 시스템 글꼴이고, 모든 코드 포인트에 박스 글리프가 있어 정렬 맨 앞에서 한글 대체까지 차지했다.
- 수정: `.` 으로 시작하는 글꼴 가족은 글꼴 목록(`AllFonts.js`·`font_selection.bin`)에서 뺀다. 대체 우선순위(`PREFER`)에 macOS 글꼴(Apple SD Gothic Neo, Hiragino Sans, PingFang SC)을 더했다. 생성기 버전(`GEN_VERSION = 2`, `fonts-source.txt` 에 `<트리>|gen2` 로 기록)을 도입해, 이전 생성기로 만든 목록은 설치된 앱의 첫 실행과 `npm run execute` 에서 다시 만든다.
- 확인: 재생성한 표에서 한글 → Apple SD Gothic Neo, 한자 → Arial Unicode MS, 이모지 → Apple Color Emoji, `.` 글꼴 0개. `fonts-gen-check` 통과. 문서 화면에서의 모양은 사용자가 확인한다.
- 알려진 한계: 영문(0-127) 대체가 Arial 이 아니라 Apple SD Gothic Neo 로 잡힌다(`buildRanges` 의 "앞 범위의 글꼴 유지" 규칙 때문; Arial 이 제어 문자 0-31 을 덮지 않아서).

## 2026-11-21 - macOS: Cmd+C / Cmd+V 가 안 먹음 (앱 메뉴)
- 원인: macOS 에서 Cmd+C/V/X 는 앱 메뉴의 편집 항목을 거쳐 웹 화면에 전달되는데 `app/main.js` 의 메뉴가 File/View/Help 뿐이었다(macOS 는 첫 메뉴를 앱 이름 메뉴로 쓰므로 File 이 그 자리에 들어가 있었다).
- 수정(macOS 에서만, Windows 메뉴는 그대로): 앱 메뉴(정보/About `Cmd+Shift+F1`, 가리기, 종료), File(열기), Edit(실행 취소·다시 실행·잘라내기·복사·붙여넣기·모두 선택), View, Window. Help 는 About 이 앱 메뉴로 가서 뺐다.
- 확인: Electron 에서 메뉴 구성이 정상적으로 만들어지는 것까지. 실제 복사·붙여넣기와 편집기의 Cmd+Z 처리는 사용자가 확인한다. Edit 메뉴가 편집기의 Cmd+Z/Cmd+A 를 가로채면 Undo/Redo/Select All 항목만 뺀다.

## 2026-11-21 - macOS: Finder 에서 문서 열기 (open-file, 문서 형식)
- 증상: Finder 더블클릭·"다음으로 열기"·Dock 에 끌어다 놓기로는 문서가 열리지 않고 시작 화면만 뜬다. macOS 는 문서를 인자가 아니라 `open-file` 이벤트로 보내는데 `app/main.js` 에 처리가 없었고, `Info.plist` 에도 문서 형식이 없어 Finder 가 이 앱을 후보로 보이지도 않았다.
- 수정: `app/main.js` 가 시작 직후부터 `open-file` 을 받는다(시작 중에 온 것은 모았다가 시작 화면 없이 연다, 실행 중이면 새 창). 시작이 끝나기 전에는 `window-all-closed` 로 종료하지 않는다 — 글꼴 목록을 만드는 첫 실행에서 안내 창이 닫힌 직후 문서 창이 열리기 전에 앱이 끝나 버리는 것을 시험에서 재현했다. `scripts/distro.js` 가 `Info.plist` 에 문서 형식(Word·Excel·PowerPoint·PDF·HWP, 순위 `Alternate` = 기본 앱을 가로채지 않음)을 넣는다.
- 확인: 새 dmg 에서 꺼낸 앱 복사본으로 `open -n -a` 시험 — 실행 중이 아닐 때, 실행 중일 때, 글꼴 목록 생성 중일 때 모두 문서가 열렸다. 설치본에서 Finder 의 "다음으로 열기" 후보 표시는 사용자가 확인한다.
- 같이 점검한 것(예제 11개, x2t 열기·PDF 변환 + 앱 창 캡처): 한글·한자·가나·아랍 문자 표시와 글꼴 대체는 정상. 발견: x2t 의 PDF 내보내기에서 한글이 굵게 나온다(편집 화면은 정상) — 원인 미확정, 아직 안 고침.

## 2026-11-21 - PDF 내보내기에서 한글이 굵게 나옴 (Apple 글꼴의 굵기 변종)
- 증상: x2t 로 PDF 를 만들면 Apple SD Gothic Neo 로 쓴 글과, 한글이 없는 글꼴(Arial·Calibri·Times New Roman·Courier New, Mac 에 없는 글꼴)의 한글 대체 글꼴이 굵게 나온다(편집 화면은 정상). PDF 의 글꼴 설명에 `FontWeight 900`(Heavy) 이 박혀 있었다.
- 원인: `AppleSDGothicNeo.ttc` 는 굵기별 9개 글자체(Thin … Heavy)가 모두 같은 글꼴 이름을 쓰고 굵기는 스타일 이름으로만 구분하며, Bold 글자체도 굵은 글씨 표시를 켜지 않는다. 같은 이름의 "보통" 글자체가 9개라 x2t 가 마지막인 Heavy 를 골랐다. Windows 글꼴은 굵기별로 이름이 달라("Segoe UI Semibold") 이런 일이 없다.
- 수정(`app/fonts-gen.js`): 스타일 이름(name ID 17 / 2)이 Regular·Bold 계열이 아닌 글자체는 `<가족> <스타일>` 이라는 별도 글꼴 가족으로 만든다(Apple SD Gothic Neo Medium 등). Bold 글자체에는 굵은 글씨 표시를 켠다(진짜 Bold 글자체를 쓴다). 생성기 버전 `GEN_VERSION = 3` 으로 올려 설치된 앱의 글꼴 목록을 첫 실행에서 다시 만든다.
- 확인: 같은 xlsx/pptx 를 다시 PDF 로 변환하면 Apple SD Gothic Neo 의 `FontWeight` 가 400 이고 화면에서도 보통 굵기. `fonts-gen-check` 포함 build 시험 통과. 글꼴 가족 수 386 → 498 (굵기 변종이 목록에 나온다). 앱에서 직접 "PDF 로 저장" 해 본 것은 아니다.
- 알려진 한계: 맑은 고딕·굴림·바탕 같은 Mac 에 없는 글꼴은 엔진의 대체 규칙이 설치된 `Hakgyoansim Santteutdotum`(도톰한 글꼴)을 고른다. 굵기 문제가 아니라 대체 선택 문제이고, 명시적 대체표(맑은 고딕·굴림·돋움 → Apple SD Gothic Neo, 바탕 → AppleMyungjo)를 두는 방법이 있다.

## 2026-11-23 — 쪽 나누기 미리보기에서 스크롤하면 화면이 깨지는 문제

- 증상: xlsx(보기 설정이 쪽 나누기 미리보기)를 휠로 스크롤하면 행 자리에 흰 띠가 생기고 행 번호가 빠지며 틀 고정 행이 잘린다. 세로 스크롤이 멈춘 것처럼 보이는 경우도 있었다(원인은 아래와 별개: 틀 고정 영역이 화면 대부분을 차지해 고정 영역은 스크롤되지 않았을 뿐).
- 원인: **부드러운 스크롤(`sse-settings-smooth-scroll`, 기본 켜짐)의 픽셀 단위 스크롤 + 쪽 나누기 미리보기 그리기**. 원본(패치 없는) 편집기 트리에서도 같으므로 업스트림 문제. 같은 파일을 일반 보기로 열면 정상, 정수 휠 값(120)으로는 재현되지 않고 세밀한 휠 값(53, 41, 67 ...)에서만 재현됨. 부드러운 스크롤을 끄면 사라짐. 행 높이 변경은 필수 조건이 아니었다(사용자 말은 "높이 조절 후 스크롤"이었으나, 재현은 세밀한 휠 입력이면 충분).
- 수정: 엔진 패치 `patches/sdkjs/0005-no-smooth-scroll-in-page-break-preview.patch`. `WorkbookView.getSmoothScrolling()` 이 쪽 나누기 미리보기 시트에서는 false 를 돌려주고, `EventsController` 의 휠 처리는 `wb.smoothScroll` 대신 이 함수를 쓰며, 보기 전환 때 픽셀 오프셋을 0 으로 되돌린다. 일반 보기는 그대로 부드럽게 스크롤된다(설정 값은 바뀌지 않음).
- 확인: `npm run build` OK(엔진 5패치). 같은 파일·같은 휠 입력(CDP `Input.dispatchMouseEvent mouseWheel`)으로 재현이 사라짐을 화면 캡처로 확인. 일반 보기에서 부드러운 스크롤이 그대로인지는 값(`getSmoothScrolling`)으로만 보고 화면으로는 보지 않음. 자동 시험(`tools/*-check.js`)은 추가하지 않음.
- 시험 파일: 사용자 파일의 복사본(원본 `E:\` 는 건드리지 않음). 저장소에는 넣지 않았다.
- 남은 것: 틀 고정 경계선이 얇아 구분이 안 된다는 불만(사용자 의견)은 손대지 않음.

## 2026-11-23 — 데이터 > 부분합 (Excel 의 Subtotal)
- 배경: ONLYOFFICE 에는 피벗 테이블 부분합과 `SUBTOTAL()` 함수만 있고, Excel 의 데이터 > 부분합 명령이 없다(v10.0.0.169 UI 문자열·엔진 API 확인). 표 서식(Format as Table) 은 이미 있어서 대상에서 뺐다.
- 엔진 `patches/sdkjs/0006-subtotal.patch`: `asc_getSubtotal()`(선택 주변 목록을 찾아 선택하고 머리글 이름·기본값을 돌려줌), `asc_setSubtotal(props)`, `asc_removeSubtotal(props)`. `changeWorksheet("subtotal")` 경로를 타서 잠금·다시 그리기·**실행 취소 한 번**이 기존 행 삽입과 같다. 행은 아래에서 위로 행 전체를 넣는다(옆 열·목록 아래 내용·메모·데이터 유효성·그림이 함께 내려감). 수식은 UI 언어와 상관없이 영어 함수명·A1(`=SUBTOTAL(9,C2:C3)`), 이름은 UI 가 넘기는 틀("%1 요약", "총합계"). 윤곽 수준은 Excel 과 같다(데이터 2, 요약 행 1, 총합계 0). "새로운 값으로 대치" 를 끄면 기존 요약 행을 그룹 경계로 보고 한 단계 안쪽을 더한다(중첩, 총합계는 다시 넣지 않음). 표·피벗·다중 선택·보호 시트는 거절.
- UI `patches/web-apps/0006-data-subtotal.patch`: 데이터 탭 그룹/그룹 해제 옆 "부분합" 단추, 대화상자 `view/SubtotalDialog.js`(새 파일, 처음 쓸 때 require): 그룹화할 항목 / 사용할 함수(합계·개수(COUNTA=3)·평균·최대·최소·곱·숫자 개수·표준 편차·분산) / 부분합 계산 항목(체크 목록) / 새로운 값으로 대치 / 모두 제거. 한국어는 `tools/ko/terms.json` 의 `add.spreadsheeteditor`.
- 시험 기반: `app/main.js --selftest=<script> --selftest-out=<json>` — 문서 창을 **보이지 않게** 열고, 문서가 다 열리면 편집기 프레임에서 스크립트를 돌린 뒤 필요하면 저장(`saveForClose`)하고 결과를 쓰고 끝낸다(업데이트 확인·복구 질문 없음, 창 위치 저장 안 함). `tools/subtotal-check.js` 가 빈 xlsx 사본과 별도 `--user-data-dir` 로 이것을 돌리고(사용자 최근 문서·설정은 그대로), 저장된 sheet1.xml 의 윤곽 수준과 수식을 읽는다. `npm run build` 의 새 5단계("editor checks on the branded tree")에서 돈다.
- 확인: `npm run build` BUILD OK(3단계 헤드리스 시험 전부 + 5단계 subtotal-check ALL PASS). subtotal-check 의 항목: 대화상자 기본값, 합계 결과(이름·수식·값), 행 전체 이동, 실행 취소 한 번에 원상복구, 다시 실행, 개수로 대치, 모두 제거, 데이터 탭 단추·대화상자 열림(열 3개, 마지막 열 체크, 모두 제거 단추)·취소, x2t 저장, 저장 파일의 윤곽 수준 `[0,2,2,1,2,2,2,1,2,1,0,-,0]` 과 SUBTOTAL 수식 4개.
- 아직 안 한 것: 대화상자에서 "확인"을 눌러 적용하는 경로(엔진 호출은 시험됨, 단추 연결은 눈으로 확인 필요), 중첩 부분합(대치 끄기), 표·피벗 오류 메시지, "그룹 사이 페이지 나누기"·"요약을 데이터 위에 표시" 옵션(만들지 않음), Excel 에서 저장 파일 열어 보기. 앱 창은 띄우지 않았다.

## 2026-12-01 - 스프레드시트 PDF 내보내기 실패 (인쇄 영역)
- 증상: 인쇄 영역이 있는 xlsx 를 "PDF 로 저장" 하면 "이 파일을 저장하거나 생성할 수 없습니다" 경고. 같은 파일은 MS Office 에서 내보내진다. 로그: `save: x2t exit=80 TypeError: Cannot read property '0' of undefined`.
- 원인: 편집기가 넘기는 인쇄 옵션(`spreadsheetLayout.sheetsProps[i].pageSetup.printArea`)에 인쇄 영역이 정의된 이름의 JSON 복사본(`{name, ref, sheetId, ...}`)으로 들어 있고, x2t 안의 엔진(`asc_nativePrint` -> `setJson` -> `calcPagesPrint`)이 이 평범한 객체를 다루지 못해 죽는다. 인쇄 영역이 있는 시트면 무조건 재현된다(받아 둔 upstream 엔진도, 다시 빌드한 엔진도 같다). 인쇄도 같은 경로라 같은 영향을 받는다.
- 수정(`app/x2t.js` `fixJsonParams`): x2t 에 넘기기 전에 객체인 `printArea` 만 지운다. 그러면 엔진이 문서 자체의 Print_Area(편집 중 바꾼 것도 변경 내역으로 반영됨)를 쓴다. `printArea: false`(인쇄 영역 없음)는 그대로 둔다. 내보내기와 인쇄 둘 다 `buildParams` 를 거치므로 한 곳에서 고쳤다.
- 확인: 새 시험 `node tools\print-area-check.js` (`tests\make-print-area-xlsx.py` 로 200행 + 인쇄 영역 A1:C20 문서를 만든다): 원래 옵션은 여전히 exit 80, 고친 옵션은 1쪽(인쇄 영역 유지), 인쇄 영역 무시면 4쪽. 사용자 파일(시트 3개)은 build\app 의 x2t 로 3쪽 PDF 가 나온다. 앱 창에서 직접 내보내 본 것은 아니다(편집기가 보내는 옵션 원문은 로그에서 잘려 비슷하게 재구성했다).

## 2026-12-01 - Excel 에서 열려 있는 파일을 열지 못함 (x2t exit 89)
- 증상: "파일을 열 수 없습니다 ... x2t exit 89". 같은 파일의 복사본은 열린다.
- 원인: 그 파일이 Excel 에서 열려 있었다. Excel 은 파일을 쓰기 공유로 잡고 있고, x2t 는 입력을 다른 쓰기 공유 없이 열어서 실패한다(PowerShell 로 확인: 공유 Read 로 열기 실패, 공유 ReadWrite 로 열기 성공).
- 수정(`app/main.js` `convertToBin`): 원본을 작업 폴더에 `source.<확장자>` 로 복사(Node 의 복사는 공유를 허용해 읽는다)한 뒤 그 복사본을 x2t 로 변환하고, 끝나면 복사본을 지운다.
- 확인: Excel 이 연 상태의 파일을 Node 로 복사해 build\app 의 x2t 로 변환 -> exit 0. `npm run build` 통과. 앱 창에서 열어 본 것은 아니다. Excel 이 쥐고 있는 동안 같은 파일에 저장(덮어쓰기)하는 것은 여전히 실패한다(Excel 이 쓰기를 막는다).

## 2026-12-01 - 스프레드시트가 로딩 화면에서 멈춤 (부품 의존성 누락, web-apps 0006)
- 증상: 파일 변환은 성공(exit 0)했는데 편집기가 뼈대 화면에서 멈춘다. 로그: `TextareaField.js:46 Cannot read properties of undefined (reading 'extend')`. 같은 파일이 이전 실행에서는 열렸다.
- 원인: 편집기(`app.js`)는 UI 소스 파일을 RequireJS 로 하나씩 읽는다. `common/main/lib/component` 의 8개 부품(AceEditor, ColorPaletteExt, ComboBoxDataView, HSBColorPicker, MaskedField, MonacoEditor, TableStyler, TextareaField)은 `Common.UI.BaseView` 를 상속하는데 의존성을 `define([])` 로 비워 둬서, 읽는 순서에 따라 BaseView 보다 먼저 실행되면 죽는다. 타이밍 문제라 가끔만 재현된다(업스트림 그대로의 결함).
- 수정: `patches/web-apps/0006-component-baseview-deps.patch` 가 8개 파일에 의존성 `common/main/lib/component/BaseView` 를 적는다.
- 확인: 새 시험 `node tools\component-deps-check.js` — 원본 트리는 8개 FAIL, `npm run build` 후 build\app 은 ALL PASS. 타이밍 문제라 앱 창에서 "이제 안 멈춘다" 를 재현으로 증명하지는 못했다.

## 2026-12-01 - "다른 이름으로 저장" 창이 열린 동안 "저장 중" 표시가 뜸
- 증상: PDF 로 저장(다른 이름으로 저장)을 고르면 파일 이름을 고르는 동안 이미 "스프레드시트 저장 중" 표시가 문서 위에 떠 있다.
- 원인: 엔진(`sdkjs/*/Local/api.js` `DesktopOfflineAppDocumentStartSave`)이 저장을 요청하기 **전에** `sync_StartAction(BlockInteraction, Save)` 를 켠다. 셸은 그 요청 안에서 저장 창을 띄우므로 창이 열린 내내 표시가 남는다.
- 수정(`app/main.js` `saveOverlay`): 저장 창을 띄우기 직전에 요청한 프레임에서 `sync_EndAction` 으로 끄고, 창이 닫히면(취소 포함) `sync_StartAction` 으로 다시 켠다. 끝나면 엔진의 `DesktopOfflineAppDocumentEndSave` 가 평소대로 한 번 끈다. 문서·스프레드시트·프레젠테이션·PDF 모두 같은 호출이다.
- 확인: `node --check`, `npm run build` 통과. 앱 창에서 직접 본 것은 아니다(사용자 확인 필요).

## 2026-12-01 - PDF 로 내보낸 뒤 바로 열기 (설정)
- 요청: MS Office 의 "게시 후 파일 열기" 처럼, PDF 내보내기가 성공하면 그 PDF 를 곧바로 연다.
- 구현: `app/main.js` `protoSave` 가 문서·스프레드시트·프레젠테이션을 PDF(513)로 저장하는 데 성공하면 `shell.openPath` 로 시스템 기본 PDF 앱에서 연다(PDF 편집기에서 저장한 PDF 는 그 문서 자체라 열지 않는다). 설정 `openPdfAfterExport`(기본 켜짐)를 `app/start.js` 에 저장하고, 설정 창(`start.html`/`start-page.js`)에 체크 상자 "내보낸 PDF 를 바로 열기 (기본 PDF 앱)" 를 8개 언어로 추가.
- 확인: `tools/start-check.js` 에 기본값·끄기·유지 시험 추가, ALL PASS. `npm run build` 통과. 앱 창에서 직접 본 것은 아니다.

## 2026-12-02 - preparing the repository for public release
- Added `LICENSE` (GNU AGPL v3, unmodified text from gnu.org); the upstream's additional terms stay in `app/NOTICE.txt` and the About window.
- Seoul Namsan font files must not be redistributed: removed from the repo, `assets/fonts/seoul-namsan/README.md` keeps the link (https://www.seoul.go.kr/seoul/font.do), `*.ttf`/`*.otf` there are git-ignored. `npm run distro` / `tools/package.ps1` no longer copy it, `tools/theme/apply.py` uses the files only when a developer placed them, NOTICE and brand credits updated. The font list entry appears only when the files exist.
- Personal paths / user name removed from docs/EXPERIMENTS.md and tools/start-check.js (HEAD only; git history still has them, and the font files stay in history from commit 9aee7e5 until the history is rewritten).
- `npm run build` on macOS: ALL PASS and branded tree built without the font files.

## 2026-12-02 - bundled interface font: Gowun Dodum (SIL OFL)
- Seoul Namsan cannot be redistributed, so the interface font is now Gowun Dodum (`assets/fonts/gowun-dodum/`, OFL.txt next to it) for the same look on every OS. It is the default when its file is found (setting empty -> `effectiveUiFont()` in app/main.js); the settings list has "Gowun Dodum (Daylight default)" and "OS system font" (value `system-ui`). The branded editor tree (tools/theme/apply.py) puts it first in the editors' font stack and ships it in `fonts/`; `npm run distro` / tools/package.ps1 copy it (+ licence) into the package for a stock tree too.
- One weight only: bold text is synthesized by the browser. Compare sheet of candidates: _fontcompare/font-compare.pdf (kept outside the repo).
- Checked on macOS: `npm run build` ALL PASS with the new font (needs `npm run bootstrap` first for build/fonts-own). NOT checked in a window: how the start page, dialogs and editors look; Windows.

## 2026-12-02 - 새 저장소(daylight-office-family)로 이전, 로컬 작업 합침
- 새 origin `https://github.com/jejezz/daylight-office-family.git` 은 서울남산체를 이력에서 빼려고 다시 쓴 이력이라 옛 저장소와 공통 커밋이 없다. 그래서 병합 대신 로컬 `staging` 에만 있던 7개 커밋(인쇄 영역 PDF, Excel 이 연 파일, 부품 의존성 패치, 저장 중 표시, PDF 내보낸 뒤 열기, 0.3.2, pycache 제거)을 새 `main` 위에 cherry-pick 했다. 부품 의존성 패치는 이전 병합과 같이 `web-apps/0007` 번호. 옛 staging 은 로컬 `backup/staging-old` 로 남김.
- 확인: 글꼴·PROGRESS 를 빼면 옛 staging 과의 차이가 새 origin 의 변경과 파일마다 같다. `npm run build` BUILD OK(헤드리스 시험 전부 + subtotal-check ALL PASS, 7 web-apps / 6 engine 패치), `tools/print-area-check.js`·`tools/component-deps-check.js` ALL PASS, build/app/fonts 에 고운돋움 있고 서울남산체 없음. 앱 창은 띄우지 않음.
- 폴더 이름을 `daylight-office-family` 로 바꾸고 origin 을 새 주소로 바꿨다. npm 패키지 이름(`daylight-office-family2-proto`)은 Electron 사용자 데이터 폴더가 바뀌지 않게 그대로 둠.

## 2026-12-02 - 글꼴 목록이 이유 없이 다시 만들어지던 문제
- 증상: 설치 후 시작 때 글꼴 준비 창이 여러 번 뜸. 로그상 11-20 ~ 12-02 에 5번 생성했고 그중 몇 번은 글꼴 파일 목록이 같았다.
- 원인: 지문(`fingerprint`)이 글꼴 폴더의 수정 시각(mtime)을 썼다. 글꼴을 설치했다 지우거나 Windows 글꼴 캐시가 갱신되면 파일이 같아도 mtime 이 움직인다. 생성기 버전·편집기 경로가 바뀔 때(업데이트)도 다시 만드는데, 이는 의도한 동작.
- 수정: `app/fonts-gen.js` 지문을 "글꼴 파일 이름+크기 목록의 sha1" 로 변경(`v2:` 접두). `staleReason()` 추가, `app/main.js` `ensureFonts` 가 다시 만들 때 이유(첫 실행 / 업데이트 / 글꼴 변경)를 로그(`fonts: regenerating - ...`)에 남김.
- 참고: 지문 형식이 바뀌어서 이 버전으로 올린 뒤 첫 시작에 한 번은 다시 만든다(로그에 "old fingerprint format, one-time"). 그 뒤로는 파일이 실제로 바뀔 때만.
- 확인: 지문이 같은 상태에서 두 번 계산하면 같은 값, `node --check app/main.js` 통과. 앱 창은 띄우지 않았다.

## 2026-12-02 - 글꼴 준비 시간 줄이기: 미리보기 시트를 필요한 것만 먼저
- 배경: 준비 창이 15.6초(로그)였다. 시트 10장(배율 5 x 일반/동아시아)을 다 그리는데, 편집기는 실행마다 1장(화면 배율에 가장 가까운 것, 한·중·일이면 `_ea`)만 읽는다. `web-apps` 의 `ComboBoxFonts.js` 만 시트를 쓴다(조사 결과, 다른 곳 없음).
- 변경: `ensureFonts` 는 이번 실행에 필요한 시트 1장(`fonts-gen.js neededSheet(설정 언어, 화면 배율)`)만 그려 준비 창을 닫고, 나머지는 20초 뒤 백그라운드로 채운다(`scheduleSheets`, 한 번에 하나). 목록을 다시 만들 때는 옛 시트를 지운다(`clearSheets`, 글꼴 순서가 바뀌면 시트가 틀리므로). 시트가 아직 없을 때 편집기가 요청하면 가장 가까운 시트를 대신 주고(`fallbackSheet`) 보충을 예약한다. `isCurrent` 는 더 이상 시트를 요구하지 않는다(시트는 `sheetsMissing` 로 따로).
- `font-thumbs.html/.js`: `only`(시트 이름 목록)로 일부만 그린다. 파일은 임시 파일 + rename, `.bin` 을 마지막에 쓴다(서빙 중 반쯤 쓴 파일을 주지 않으려고). 점검 도구(`tools/gen-thumbs.js`, 체크아웃 `scripts/run.js`)는 그대로 10장 전부.
- 확인: `tools/fonts-gen-check.js`(시트 선택·누락·대체·삭제 시험 추가), `tools/splash-check.js` ALL PASS, `npm run build` BUILD OK.
- 확인 못 한 것: 실제 창에서 `only` 로 그리기, 시간 단축 폭(1.5초 안팎은 추정), 배율이 다른 모니터로 옮겼을 때의 대체 시트 표시. 설치본을 만들어 첫 실행 로그(`fonts: ... preview sheet(s)`, `background sheets`)로 확인해야 한다.

## 2026-12-03 - GitHub Actions 자동 패키지 빌드 + 릴리즈
- `.github/workflows/release.yml` 추가. `v*` 태그를 push 하면: (1) 태그가 `app/package.json` 버전과 같은지 확인 → (2) Windows(`windows-latest`)·macOS arm64(`macos-14`)에서 `npm run bootstrap` + `npm run distro` → (3) 설치 파일(exe, dmg)과 SHA256SUMS.txt 를 GitHub Release 로 올림. 릴리즈 노트는 `release-notes/<버전>.txt` 가 있으면 그것, 없으면 커밋 제목(`scripts/release-notes.js`). `-` 가 붙은 태그(v1.0.0-beta.1)는 pre-release.
- 수동 실행(workflow_dispatch)은 빌드만 하고 Actions 의 artifact 로 14일 보관, 릴리즈는 만들지 않는다(시험용).
- `external/`(공식 편집기 설치본 300 MB)는 고정 파일 해시로 캐시.
- 확인 못 한 것: 실제 러너에서의 실행. 첫 실행은 workflow_dispatch 로 해 보는 것이 안전하다. 앱의 자동 업데이트(`app/updater.js`)는 brand.json 의 업데이트 서버를 보며 GitHub Release 를 직접 읽지 않는다 - 서버가 이 릴리즈를 가져가게 할지는 따로 정해야 한다. macOS dmg 는 ad-hoc 서명(공증 없음).

## 2026-12-03 - 0.3.3 릴리즈 준비
- 버전 0.3.2 -> 0.3.3 (`app/package.json`, `app/package-lock.json`), 정보 화면 수정 날짜 2026-12-03(`app/brand.json`), 릴리즈 노트 `release-notes/0.3.3.txt`. 태그 `v0.3.3` push 로 `release.yml` 이 설치 파일을 만들어 Release 로 올린다.
- 수동 실행 시험에서 고친 것: Windows 러너의 `PSModulePath`(PowerShell 7 값) 때문에 5.1 이 서명 확인 모듈을 못 불러오던 문제(`scripts/lib/common.js` 에서 제거), macOS 러너 `macos-14` 미지원 -> `macos-15`.

## 2026-12-04 - 탐색기에서 문서 형식마다 다른 아이콘
- 원인: 설치 프로그램이 13개 형식을 모두 ProgID 하나(`Daylight2.Document`, DefaultIcon = 앱 아이콘)에 연결했다. 탐색기는 파일을 "그 형식을 여는 ProgID 의 DefaultIcon" 으로 그리므로, 기본 프로그램으로 고르면 Word·Excel·PowerPoint·ODT 가 모두 같은 고양이 아이콘이 됐다.
- 변경: 확장자마다 ProgID 를 따로 둔다(`Daylight2.docx` ... `Daylight2.hwpx`). 각각 형식 이름(탐색기 "유형" 열, `{cm:TypeDocx}` 등 한/영), 아이콘 `app/assets/filetypes/<ext>.ico`, 열기 명령, FriendlyAppName. "연결 프로그램" 목록과 Capabilities\FileAssociations 도 새 ProgID 를 가리킨다. `ChangesAssociations=yes` 로 설치/제거 끝에 탐색기에 알린다. 설정에서 기본 프로그램을 고르는 즉시 아이콘이 바뀐다(따로 고를 것 없음).
- 아이콘: `tools/gen-file-icons.py`(Pillow, 저장소의 Gowun Dodum)가 만든다. 흰 종이 + 접힌 모서리 + 계열 기호(문서=줄, 시트=표, 프레젠테이션=차트 슬라이드, PDF, 한글=「한」) + 아래 색 띠에 확장자. 색은 `palette.json` light 제목 줄 색(한글은 #1C8FBF). 16/24/32 px 는 띠에 글자 없이 따로 그린다. 결과 .ico(16~256 px)는 커밋한다(빌드는 `app/` 을 복사만 함). 모양을 바꿀 때만 다시 돌린다.
- 0.3.x 에서 올리는 경우: 설치 후(`ssPostInstall`) 옛 `Daylight2.Document` 의 "연결 프로그램" 값을 지운다(두 번 보이지 않게). ProgID 자체는 남긴다 - 이미 그것을 기본 프로그램으로 고른 형식이 계속 열리도록(Windows 가 UserChoice 를 보호해 설치 프로그램이 옮길 수 없다). 그런 형식은 설정에서 기본값을 한 번 다시 고르면 새 아이콘이 된다. 옛 ProgID 는 옛 제거 기록이 제거 때 지운다.
- 확인: `tools/installer-check.js` ALL PASS(73, 형식마다 ProgID 4줄·아이콘 파일 16/32/48/256 px·옛 값 정리·ChangesAssociations 시험 추가), ISCC 로 가짜 트리에 컴파일 성공.
- 확인 못 한 것: 실제 설치·업그레이드 후 탐색기 아이콘(설치는 돌리지 않음).

## 2026-12-04 - macOS Finder 문서 아이콘도 형식별로
- `scripts/distro.js`: `CFBundleDocumentTypes` 를 계열 5개(아이콘 없음)에서 확장자 13개(`DOC_TYPES`)로 나누고, 각각 `CFBundleTypeIconFile: <ext>.icns`. Finder 는 파일을 "기본 응용 프로그램의 해당 문서 형식 아이콘" 으로 그리므로, Daylight Office 를 그 형식의 기본 앱으로 고르면(정보 가져오기 > 다음으로 열기 > 모두 변경) 바로 형식별 아이콘이 된다. `LSHandlerRank Alternate`(기본 앱을 빼앗지 않음), UTI 는 그대로. .icns 를 `Contents/Resources` 에 복사하고 4단계 점검 목록에 넣었다.
- 아이콘: `tools/gen-file-icons.py` 가 Windows .ico 와 같은 그림으로 `assets/brand/filetypes/<ext>.icns` 도 만든다(커밋, 13개 1.1 MB). `app/` 이 아닌 곳에 둬서 Windows 패키지에 들어가지 않는다. Pillow 의 ICNS 쓰기는 1x 16/32 px 칸(icp4/icp5)을 빼먹어서 직접 쓴다(icns 헤더 + 칸마다 PNG, iconutil 과 같은 10칸). 16/32 px 은 간단한 그림. sips/iconutil 이 필요 없어 어느 OS 에서든 만든다.
- 확인: `tools/installer-check.js` ALL PASS(86, macOS 문서 형식 13개 = KINDS, .icns 마다 칸 확인 추가), `node --check scripts/distro.js`, plutil 에 넘길 JSON 모양 확인.
- 확인 못 한 것: Mac 에서의 `npm run distro` 실행(plutil 반영, 서명), Finder 표시. hwp/hwpx 는 시스템 UTI 가 없어 확장자로만 선언 - macOS 가 동적 UTI 에 아이콘을 붙이는지 확인 필요.

## 2026-12-04 - 0.3.4 릴리즈 준비
- 버전 0.3.3 -> 0.3.4 (`app/package.json`, `app/package-lock.json`), 정보 화면 수정 날짜 2026-12-04(`app/brand.json`), 릴리즈 노트 `release-notes/0.3.4.txt`(형식별 문서 아이콘, Windows/macOS, 이미 기본 앱이었던 형식은 한 번 다시 고르기).
- 참고: `release-notes/0.3.3.txt` 는 커밋되지 않은 채 v0.3.3 태그가 달려, 0.3.3 Release 본문은 커밋 제목으로 만들어졌다.

## 2026-12-07 - macOS: 설치 후 "악성 코드가 없음을 확인할 수 없음" 차단 (서명·공증)
- 원인: `scripts/distro.js` 가 ad-hoc 서명만 하고 공증을 하지 않았다.
- 수정: `scripts/lib/mac-sign.js`(+ `mac-entitlements.plist`). 키체인의 Developer ID 로 앱 안의 실행 코드를 안쪽부터 서명(하드닝 런타임; `--deep` 은 `Resources` 안의 x2t 를 서명하지 않는다), 자격 증명이 있으면 dmg 공증 + 확인표 붙이기. CI 는 인증서를 가져오고, 태그 빌드에서 secret 이 없으면 실패한다. 준비 방법은 `docs/RELEASE.md`.
- 확인: `npm run distro -- --stage-only` 에서 33개 항목 서명, `codesign --verify --deep --strict` 통과, 서명된 묶음의 x2t 로 `pdf-password-check`·`frozen-check` 통과, Electron 실행 파일을 node 모드로 실행.
- 아직 안 한 것: **실제 공증(이 Mac 에 자격 증명 없음)**, dmg 생성 경로, 서명된 앱의 창 실행, GitHub secret 등록과 CI 실행.

## 2026-12-07 - macOS: 한글 조합 끊김 재발 (관찰 중)
- v0.3.4 의 첫 문서 창에서 낱자모(`분ㅕㅇ`)가 남았고, 이후 창과 다시 설치한 뒤에는 재현되지 않았다. 원인 미확정, 코드 변경 없음.
- 사용자 PC 에 `ime-log.flag` 를 켜 두었다. 재발하면 bridge-log 의 `IME` 줄부터 본다. 해결 뒤 flag 삭제.

## 2026-12-07 - 0.3.5 릴리즈 준비
- 버전 0.3.4 -> 0.3.5, 정보 화면 수정 날짜 2026-12-07, 릴리즈 노트 `release-notes/0.3.5.txt`(macOS 서명·공증).
- 위 서명·공증 항목의 "아직 안 한 것" 중 secret 등록, CI 실행, 실제 공증은 CI 실행 47719031057 에서 끝났다.
