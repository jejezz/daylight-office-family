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
