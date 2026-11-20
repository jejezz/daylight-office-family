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
