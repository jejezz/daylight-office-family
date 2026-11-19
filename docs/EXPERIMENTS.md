# EXPERIMENTS (2026-11-19) - prerequisites from BRIDGE-INVENTORY section 6

No app window was started. DesktopEditors.exe was not run. Only x2t.exe was run as a child process.

## 1. Font cache (read-only search, copy)

Found three user-data font caches written earlier by the old app (all with the same file set):
- `%LOCALAPPDATA%\ONLYOFFICE\DesktopEditors\data\fonts\` (stock app, 2026-11-17)  <- copied
- `%LOCALAPPDATA%\Daylight\DesktopEditors\data\fonts\` (generation 1 app, 2026-11-19)
- `%LOCALAPPDATA%\DAYLIGHTOF\DesktopEditors\data\fonts\` (older gen 1 name, 2026-11-17)
Nothing under `daylight-office-family\build` (no AllFonts.js there).

Copied all 25 files of the ONLYOFFICE one to `build\fonts-cache\` (untracked):
- `AllFonts.js` (184 KB, UTF-8 with BOM). Format: `window["__all_fonts_js_version__"] = 2;` then `window["__fonts_files"] = [ "<absolute font path>", ... ]` plus the font-info arrays. **Paths are absolute and machine specific** (e.g. `C:/Users/<user>/AppData/Local/Microsoft/FontCache/4/CloudFonts/Aptos Display/...ttf`), so the cache is valid only on this PC and must be regenerated per PC. Korean fonts are present (7 matches for Malgun/Batang/Gulim).
- `AllFonts.js.1`, `AllFonts.js.2`: variants. The native side serves `.1` to editors older than major version 6 (see cefview.cpp:5352-5360 and 5645). Not needed for us.
- `font_selection.bin` (119 KB): used by x2t via `<m_sFontDir>`. The native waits for this file before calling x2t.
- `fonts_thumbnail*.png` and `*.png.bin` (normal and `_ea` East-Asian variants, scales 1x, 1.25x, 1.5x, 1.75x, 2x): font-list preview sprites (`getFontsSprite`, `GetFontThumbnailHeight`).
- `fonts.log`: list of scanned font files (header `ONLYOFFICE_FONTS_VERSION_15`).

Standalone allfontsgen: **not found**. Searched `daylight-office-family` (whole tree, names `allfontsgen*`, `docbuilder.exe`): no match; the install root and `converter\` have no such exe. Generation is done inside `ascdocumentscore.dll` (core `CApplicationFontsWorker`). Still unknown: whether any binary in the install (`x2t.exe`, `doctrenderer.dll`) can generate AllFonts.js by itself (DoctRenderer.config has an `<allfonts>` entry, meaning doctrenderer reads it, not writes it). Next idea: build `allfontsgen` from the core repo, or write our own generator that emits the same format.

## 2. x2t by hand: docx -> Editor.bin  (SUCCESS)

Script: `tools\x2t-docx-to-bin.ps1` (ASCII, Windows PowerShell 5.1). It references `..\daylight-office-family\external\upstream-10.0.0.169\converter\x2t.exe` (nothing copied), fonts from `build\fonts-cache`, themes from `...\editors\sdkjs\slide\themes`, temp dir `build\x2t-out\tmp`.
Params XML (written to `build\x2t-out\params.xml`): `m_sFileFrom`, `m_sFileTo`, `m_nFormatTo=8193` (0x2001, CANVAS_WORD), `m_sThemeDir`, `m_bDontSaveAdditional=true`, `m_sFontDir`, `m_sTempDir`.
Input: `daylight-office-family\tests\data\hello.docx`.
Result: exit code 0 on the first try; `Editor.bin` = 220,370 bytes, header text `DOCY;v10;0;` (the sdkjs "DOCY" serialized format, `AscCommon.c_oSerFormat.Signature`); a `media\` folder (empty for this file) and `tmp\docx_unpacked\` were created next to it.
Extra check (manual, not scripted): Editor.bin -> docx with `m_nFormatTo=65` also exit 0, `roundtrip.docx` 25,576 bytes. Content of the round trip was not inspected, so "valid docx" is not verified.
Not tested: xlsx (0x2002) / pptx (0x2003) / password / `m_bFromChanges` (applying changes) / CSV params.

## 3. How Editor.bin reaches sdkjs (read from sdkjs/common/Local/common.js:184-225)

`DesktopOfflineAppDocumentEndLoad(url, data, len)`:
- `url` -> `AscCommon.g_oDocumentUrls.documentUrl`; if it does not start with `file:` it is prefixed with `file://`. Images are then resolved as `documentUrl + "/media/" + name` (`getImageUrl`), i.e. the **media folder next to Editor.bin must be reachable via that URL** (file:// or a custom protocol).
- If `data` starts with `binary_content://`, sdkjs calls `AscDesktopEditor.GetOpenedFile(data)` (sync) and expects an ArrayBuffer; otherwise `getBinaryArray(data, len)` decodes `data` (looks like base64 string / length). Not verified which text encoding `getBinaryArray` expects; read it next.
- Then `editor.openDocument(file)`, `DesktopAfterOpen`, `asc_onDocumentPassword`.

## Status / first concrete question for step 2

Prerequisites 1 and 2 are met on this PC (fonts cache reuse + x2t child process). A minimal Electron shell can start.
First question: **which web-apps entry page and which init sequence make the editor call `LocalStartOpen`** (so that our preload can answer with `DesktopOfflineAppDocumentEndLoad`)? Concretely: with `window.AscDesktopEditor` stubbed, does `web-apps/apps/documenteditor/main/index.html` (served from the upstream install `editors\web-apps`) reach `LocalStartOpen` without a server? Then choose `binary_content://` + `GetOpenedFile` (no big base64 string) vs base64 `data`; the first is the likely better one.
Other unknowns: AllFonts.js is served by request interception (needs a custom protocol or `webRequest` redirect); font paths are PC specific; whether sdkjs needs `window["native"]["GenerateAllFonts"]` fallback.

## 4. Electron prototype (written, NOT yet run) - 2026-11-19

Files: `app/package.json`, `app/main.js`, `app/preload.js`, `tools/run-proto.ps1`. `app/node_modules` and `build/` are git-ignored.
Electron **39.8.10** (Chromium 142), exact pin. Why not the newest (45.4.1): Electron 40+ `install.js` needs Node >= 22.12 (`require()` of ESM); this PC has Node 20.15 and its installer failed with ERR_REQUIRE_ESM. 39.x installs on Node 20. Upgrading Node would allow a newer Electron later. `electron.exe --version` was run once (prints v39.8.10, no window).

Entry page: **`editors/web-apps/apps/api/documents/index.html`**, not documenteditor/main/index.html. That is the page the desktop app wraps: it builds a `DocsAPI.DocEditor` with `document.url = '_offline_'`, `createUrl: 'desktop://create.new'`, and api.js adds `targetApp='desktop'` when `window.AscDesktopEditor` exists; the real editor then loads in an **iframe** (documenteditor/main/index.html). Query: `lang=ko&title=&filetype=docx&doctype=word&mode=edit`.

main.js: custom privileged protocol `app://upstream/<path>` -> old upstream install tree (read by path, not copied). `.../sdkjs/common/AllFonts.js` -> `build/fonts-cache/AllFonts.js`; `fonts_thumbnail*.png` -> font cache if present. 404s and renderer console messages go to the log. Path escape out of the upstream root is refused.
Window settings: `contextIsolation:false` (sdkjs reads `window["AscDesktopEditor"]` directly and uses return values synchronously, and a Proxy that logs unknown names cannot cross a contextBridge), `nodeIntegration:false`, `nodeIntegrationInSubFrames:true` (so the preload also runs in the editor iframe), `sandbox:false` (preload needs `fs`). Only our own app:// content is loaded.

preload.js: `window.AscDesktopEditor` = Proxy over a stub object. Every property read, call (with args and return value) and set is appended to `build/bridge-log/bridge-<timestamp>.log` with a short caller line; renderer console output and 404s are written by main. Unknown names return `undefined` (not a fake function) so feature checks keep their meaning.
Implemented: `LocalStartOpen` (then async `DesktopOfflineAppDocumentEndLoad(file:///.../build/x2t-out, "binary_content://proto-1", 0)`), `GetOpenedFile` (sync, returns ArrayBuffer of Editor.bin copied into a page-realm Uint8Array), `LoadFontBase64` (sets `window[id]="size;base64"` from the font path), `IsLocalFile`=true, `CheckUserId`, `CreateEditorApi`, constants (`GetSupportedScaleValues`, `getEngineVersion`=Chromium major, `CheckNeedWheel`, `is*Support` switches), no-op notifications (`SetDocumentName`, `onDocumentModifiedChanged`, `execCommand`, ...).
Stubbed/absent: saving, printing, dialogs, clipboard hooks, drag-and-drop, plugins, spell check, recents/start screen, media, signatures, encryption.

Self-checks done (no window): `node --check` on main.js and preload.js passes; both ps1 files parse with no errors and are ASCII.
Start command: `powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1` (runs x2t, then opens the Electron window). Exit: close the window, Ctrl+C in the shell, or `Stop-Process -Name electron -Force`.

Open unknowns (to be answered by the first run's log):
- Does api.js -> iframe reach `LocalStartOpen` without further native calls? `web-apps` Desktop.js (`execCommand('editor:config'...)`, `webapps:entry`, `window.native_message_cmd`, `RendererProcessVariable`) may expect native-to-page messages (`on_native_message`) we do not send yet.
- Does the iframe get its own `window.AscDesktopEditor` (subframe preload) and does `api.js` in the parent also need it (it checks `window.AscDesktopEditor`; present in the parent too).
- Do wasm / worker / font requests work through the app:// handler (MIME, Range), and do `file://` image URLs (`<documentUrl>/media/...`) load from an app:// page (probably blocked: needs a mapping).
- Whether AllFonts.js font paths (absolute, `C:/...`) pass; `LoadFontBase64` has no allow-list yet (prototype only).
- Korean IME, clipboard, drag-and-drop remain untested.

## 5. First run of the prototype (run by the user, launch 1) - 2026-11-19

Result (user screenshot + `build/bridge-log/bridge-2026-11-19T04-43-04-901Z.log`): **the editor UI rendered** (ribbon, Korean UI, dark theme, empty page with placeholder lines, title "hello.docx") and then an error dialog "error while opening the file" appeared. Document text did not show.
Evidence from the log:
- Preload ran in both the wrapper page and the editor iframe (nodeIntegrationInSubFrames works). Desktop mode detection works (`webapps:entry`, `webapps:features`, `editor:config`, `editor:onready` execCommand calls came from web-apps Desktop.js).
- `IsLocalFile()` was called by sdkjs, but **`LocalStartOpen` was never called**. The flow died first: `UpdateSystemPlugins` threw `AscDesktopEditor.GetInstallPlugins is not a function` (sdk-all-min.js:952, log line 27) -> sdkjs "changesError" -> open error dialog. `GetInstallPlugins` must return a JSON string `[{url,pluginsData:[]},{url,pluginsData:[]}]` (see sdkjs/common/Local/common.js:437-475).
- Other unknown names hit: `GetFontThumbnailHeight` (default 28 is used when absent, harmless), `getFontsSprite` (x5, from Desktop.js:724, guarded), `getViewportSettings` (x2, guarded).
- Other console messages: ServiceWorker registration fails on app:// (harmless, offline cache only); 404 for `.../resources/help/en/Contents.json` (help pages, ignorable); Electron CSP warning.
- Calls that worked and were used: GetSupportedScaleValues (x2), CreateEditorApi, isSupportNetworkFunctionality, IsProtectionSupport, IsLocalFile, execCommand (several).
- The font cache was NOT yet exercised (no LoadFontBase64 call yet; no text rendered).
Fix applied after the run (not yet re-run): `GetInstallPlugins` stub in app/preload.js. Launch count so far: 1 (by the user; my own launch attempts were denied by the permission check).
Next expected hurdles after this fix: `LocalStartOpen` -> EndLoad -> font loading (`LoadFontBase64`, AllFonts.js interception) and image URLs under `<documentUrl>/media/`.

## 6. Second run (user, launch 2) - 2026-11-19

Log `bridge-2026-11-19T04-44-47-164Z.log`. Progress: `GetInstallPlugins` worked; **`LocalStartOpen` was called**, our `DesktopOfflineAppDocumentEndLoad(file:///.../build/x2t-out, "binary_content://proto-1")` ran, sdkjs called `CheckUserId` and `GetOpenedFile("binary_content://proto-1")` -> ArrayBuffer 220370 (the binary_content:// path is confirmed to work). Still the same error dialog, new cause:
1. `LocalFileGetSourcePath` missing (sync, called by `DesktopOfflineUpdateLocalName` right after open; returns the source file path) -> TypeError -> open error.
2. Fonts: sdkjs does NOT use `LoadFontBase64` in this mode. `sdkjs/common/Local/common.js:131` overrides `CFontFileLoader.LoadFontAsync` to XHR **`ascdesktop://fonts/<absolute font path>`** (also used for wasm modules: `"ascdesktop://fonts/" + wasmBinaryFile.substr(8)`, i.e. it expects a `file:///` page origin; plugin content uses `ascdesktop://plugin_content/`). 15 such requests were blocked by CORS (unregistered scheme).
3. Also missing/ignored: `isSupportBinaryFontsSprite` (Desktop.js:718, guarded), `getViewportSettings`, `getFontsSprite`.
Fixes applied after this run (not yet re-run): `LocalFileGetSourcePath` returns the docx path; registered privileged scheme `ascdesktop` with a handler serving `ascdesktop://fonts/<path>` only for paths listed in AllFonts.js or under the upstream/font-cache dirs; switched the page origin from `app://upstream` to **`file://`** (the `substr(8)` wasm logic and `<documentUrl>/media/` image URLs assume file://), with `protocol.handle('file')` redirecting only `sdkjs/common/AllFonts.js` and `fonts_thumbnail*.png` to `build/fonts-cache`. `run-proto.ps1` passes `--docx`.
Unknown: whether Electron's `protocol.handle('file')` interception works for an iframe/script on file:// origin (to be seen in the next log: "404"/AllFonts errors), and wasm loading via ascdesktop.
Launch count: 2 (both by the user).

## 7. Third run (user, launch 3) - 2026-11-19

Log `bridge-2026-11-19T04-46-15-034Z.log`, screenshot: editor skeleton only (grey ribbon placeholders, blank page, no error dialog) - the loader never finished.
Cause: `404 file:///.../editors/sdkjs/common/AllFonts.js` -> requirejs "Script error for allfonts". The file:// handler's regex was `[\/]` (backslash lost while generating the code), so it never matched the Windows path `...\sdkjs\common\AllFonts.js`, and the request went to the (non-existent) install file. The `file://` origin itself works: both frames got the preload, execCommand/`GetSupportedScaleValues` were called, the font allow-list loaded (590 entries). Fix: regex now `[\/]`. Launch count: 3 (user). Not yet re-run.

## 8. Fourth run (user, launch 4) - 2026-11-19

Log `bridge-2026-11-19T04-47-24-034Z.log`. Progress: the AllFonts.js interception works, the editor loaded fully (ribbon with Korean UI, undo/redo enabled), no `ascdesktop://fonts` errors, no CORS errors. Open sequence in the log: `LocalStartOpen` -> EndLoad -> `CheckUserId` -> `GetOpenedFile` (220370) -> `LocalFileGetSourcePath` -> `SetDocumentName("hello.docx")` -> `doc:onready`. The page area still shows placeholder lines and a warning dialog "error while using the document" appeared.
Errors now:
1. `native.LocalFileRecents is not a function` (Desktop.js:393, called right after `doc:onready`; web-apps expects a no-arg call, native answers later via a message). Stub added (no-op).
2. `TypeError: Cannot read properties of undefined (reading 'theme')` in sdk-all-min.js (stack only shows a wrapper at line 1521, real site unknown) - may be a cascade of (1) or may need `window.RendererProcessVariable` (`{theme:{id,type,system}, localthemes, rtl}`) that the native app injects before page load (read in Desktop.js:77 and desktopinit.js:52-74). Not verified.
3. `button.menu.on is not a function` (HeaderFooterTab.js:101) - probably a cascade of a failed ribbon init after (1)/(2); unverified.
4. Harmless: 404 `.../resources/help/en/Contents.json`, 404 `.../documenteditor/main/undefined`, permissions-policy messages, `getFontsSprite`/`getViewportSettings`/`isSupportBinaryFontsSprite`/`GetFontThumbnailHeight` reads.
Also seen: `title:mousemove` execCommand flood (custom title bar drag; harmless, to be ignored or mapped to window drag later).
Fix applied: LocalFileRecents no-op. Next run decides whether (2) and (3) disappear; if not, add RendererProcessVariable in preload and capture a stack for the 'theme' error (e.g. log `error.stack` in the window error handler). Launch count: 4 (user).

## 9. Fifth run (user, launch 5) - 2026-11-19

Log `bridge-2026-11-19T04-48-37-001Z.log`. **Milestone: the document content rendered in Electron.** The page shows the three lines of hello.docx (English, Korean "hangul display test" line, digits) in Times New Roman with the ribbon font box populated, so x2t Editor.bin -> sdkjs, AllFonts.js interception and `ascdesktop://fonts/` all work, and Korean glyphs render.
Still failing: sdkjs calls `LocalFileGetOpenChangesCount()` (sync, count of changes restored from a recovery file) right after `onDocumentContentReady`; missing -> TypeError -> warning dialog "error while using the document" (the dialog is a consequence, content is already drawn). Stub added: returns 0. Also added `LocalFileGetSaved` -> true (assumption). `reading 'theme'` TypeError is still present and its real source is still unknown; the window error handler now logs `error.stack` and unhandled rejections so the next log shows it. Launch count: 5 (user).

## 10. Sixth run (user, launch 6) - 2026-11-19

Log `bridge-2026-11-19T04-49-27-285Z.log`. Text still renders; `LocalFileGetOpenChangesCount`/`LocalFileGetSaved` stubs are called many times (cheap, constant). The warning dialog persists, now with a known cause: the new stack logging shows `systemThemeSupported` (Desktop.js:755) reading `nativevars.theme` where `nativevars = window.RendererProcessVariable` is undefined; called from `Themes.js:540` <- `ViewTab._fill_themes` (ViewTab.js:263), an unhandled promise rejection that sdkjs's error hook turns into the dialog. So the earlier mysterious `reading 'theme'` error = missing `RendererProcessVariable`, which the native app injects before page scripts (`{theme:{id,type,system}, localthemes, rtl, os, helpUrl, defaultPrinterName, keyboard}`).
Fix applied (not yet re-run): preload defines `window.RendererProcessVariable = {theme:{id:'theme-dark',type:'dark',system:'dark'}, localthemes:{}, defaultPrinterName:''}`. Also seen: `SpellCheck` read (missing, sdkjs checks existence; fine for now). Launch count: 6 (user).

## 11. Seventh run (user, launch 7) - 2026-11-19: step 2 goal reached

Log `bridge-2026-11-19T04-50-27-479Z.log` (146 lines). Screenshot: full editor (ribbon with style gallery, rulers, Korean UI, dark theme), hello.docx content rendered (English + Korean + digits), **no error dialog, no JS errors, no unhandled rejections** in the log. So the minimal chain works end to end in Electron 39 (Chromium 142): web-apps + sdkjs from the old install tree over file://, x2t docx -> Editor.bin by child process, `LocalStartOpen` -> `DesktopOfflineAppDocumentEndLoad` -> `GetOpenedFile` (binary_content://), fonts via `ascdesktop://fonts/` + AllFonts.js from the copied cache.
Bridge surface actually used for open+render (everything else was never touched): `LocalStartOpen`, `GetOpenedFile`, `CheckUserId`, `LocalFileGetSourcePath`, `SetDocumentName`, `onDocumentContentReady`, `LocalFileGetOpenChangesCount`, `LocalFileGetSaved`, `onDocumentModifiedChanged`, `IsLocalFile`, `CreateEditorApi`, `GetInstallPlugins`, `LocalFileRecents`, `GetSupportedScaleValues`, `isSupportNetworkFunctionality`, `IsSignaturesSupport`, `IsProtectionSupport`, `execCommand` (18 calls), plus `window.RendererProcessVariable`. About 17 functions. `LoadFontBase64` is not used in this mode.
Still unknown-name reads (all harmless so far): `getFontsSprite` x5, `getViewportSettings` x2, `isSupportBinaryFontsSprite`, `GetFontThumbnailHeight`, `SpellCheck` x2 (no spell check). Harmless 404s: help `Contents.json`, `.../main/undefined`.
Not verified: editing (typing, Korean IME), undo, save, anything beyond display; the edited state of the doc (modified flag callbacks are called with false only); xlsx/pptx entry pages; fonts list thumbnails (font sprite) in the font dropdown; media/image docs.
Proposed next steps, in order: (1) typing + Korean IME composition + hanja check by the user in this window; (2) save: `LocalFileSaveChanges` collects changes, `LocalFileSave` + x2t `m_bFromChanges` back to docx (needs the change-file format; read fileconverter.h save path); (3) open dialog/`OpenFilenameDialog` and a second window/tab with another docx; (4) xlsx and pptx entry pages (`cell`, `slide` Local/api.js use more sync calls, e.g. `LocalFileGetImageUrl`); (5) images via `LocalFileGetImageUrl` and `<documentUrl>/media/`; (6) font list sprite, spell check, print.
Launch count total: 7, all by the user (my own launches were blocked by the permission check).

## 12. Save (written, headless-checked; not yet tried in the window) - 2026-11-19

### Contract found (native side: desktop-sdk `client_renderer_wrapper.cpp` ~2251-2330, 5760-5800; `fileconverter.h` ~1000-1160, 1590-1700)
- Working folder ("recovery dir") holds `Editor.bin` and `changes/changes0.json`. x2t gets `m_sFileFrom = <dir>/Editor.bin`, `m_sFileTo = <target file>`, `m_nFormatTo` (docx = 65; `fileType` arg 0 means "current format"), `m_bFromChanges = true` only if `changes/changes0.json` exists (x2t finds the changes file next to the input Editor.bin), plus `m_sFontDir`, `m_sAllFontsPath` (`<fonts>/AllFonts.js`), `m_sThemeDir`, `m_sTempDir`, `m_bDontSaveAdditional=true`, `m_sJsonParams` (= the `jsonOptions` string of `LocalFileSave`; native default `{"spreadsheetLayout":{"fitToWidth":1,"fitToHeight":1}}`), `m_nDoctParams=1`, optional `m_sPassword` (old password), `m_sSavePassword`, `m_sDocumentID`.
- **Change-file format** (`LocalFileSaveChanges(param, deleteIndex, count)`): plain text; every change is written as `"<change>",` (double quote, change string verbatim, double quote, comma); no surrounding brackets, no escaping, trailing comma. `param` is one string (sdkjs already joins up to 100000 changes with `","`, so the file stays valid) or an array of strings. State: `curChanges = deleteIndex + count`. If `deleteIndex < curChanges` (undo past already-saved changes) the file is first truncated at the byte of the `2*(openChanges+deleteIndex)`-th double quote (each change owns two quotes; change strings are assumed quote-free). `LocalFileGetOpenChangesCount` returns `openChanges` (changes restored from a recovery file; set by `LocalFileSetOpenChangesCount`).
- **Save sequence in sdkjs** (`word/Local/api.js`): `asc_Save` -> `CoAuthoringApi.askSaveChanges` flushes pending changes via `saveChanges` -> `LocalFileSaveChanges`, then `DesktopOfflineAppDocumentStartSave(isSaveAs, ...)` -> `LocalFileSave(param, password, docinfo, fileType, jsonOptions, oldPassword)` (`param` = `"saveas=true;"` for Save As). Native runs x2t asynchronously and answers `DesktopOfflineAppDocumentEndSave(error, hash, password)` (0 ok; 2 -> `ConvertationSaveError`). Editor.bin is never rewritten; each save re-applies the whole changes file to the original Editor.bin.

### Implemented
- `app/x2t.js`: `buildParams` / `runX2t` (child process, windowsHide), params layout as above.
- `app/main.js`: deletes a stale `changes/` folder at start (old changes must never be applied to a new Editor.bin); `ipcMain.handle('proto:save')` runs x2t `Editor.bin (+changes) -> build/x2t-out/saved.docx` (SAFE target; the test docx in the old repo is never written) and logs the exit code.
- `app/preload.js`: `LocalFileSaveChanges` (append in the format above + `removeChanges` truncation), `LocalFileGet/SetOpenChangesCount`, `LocalFileGetCurrentChangesIndex`, `LocalFileSave` (async IPC to main, then `window.DesktopOfflineAppDocumentEndSave(error, '', undefined)`, both logged), `LocalFileGet/SetSaved`, `LocalFileGet/SetSourcePath`, `OnSave` (no-op). Save As is treated like Save (always `saved.docx`, no dialog yet).
- `tools/x2t-save-check.js` (headless, no window): `node tools\x2t-save-check.js [--changes=<file>] [--expect=<text>]... [--out=<docx>]`; runs x2t on `build/x2t-out/Editor.bin`, reads `word/document.xml` with a built-in zip reader, checks the text.

### Headless results (this session)
- No changes: x2t exit 0, 25,321-byte docx, text contains "Daylight smoke test document" and the Korean line -> PASS.
- Empty `changes0.json` with `m_bFromChanges=true`: exit 0, 25,582 bytes, same text -> PASS (x2t's changes path runs and accepts an empty file).
- NOT verified: a non-empty changes file (real change strings are sdkjs-serialized and cannot be hand-made). After a manual edit run the preload leaves the real file in `build/x2t-out/changes/changes0.json` (deleted only at the next start); check it with `node tools\x2t-save-check.js --changes=build\x2t-out\changes\changes0.json --expect="<typed text>"`.
- Not verified in the window: that `asc_Save` reaches `LocalFileSave` with our stubs; that EndSave(0) clears the modified state; `removeChanges` (written from the native code, never executed).

### What to try (needs the user)
`powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1` (without -AutoQuit): click in the page, type text, Ctrl+S (or the save button), close the window. Then read the newest `build\bridge-log\*.log` (`call LocalFileSaveChanges`, `call LocalFileSave`, `main: save: x2t exit=`, `NATIVE->JS DesktopOfflineAppDocumentEndSave`) and run the check command with the typed text.
Open questions: is the save button / Ctrl+S enabled with our `execCommand` stub (`title:button` states); do `docinfo`/`hash` matter; which `fileType` values arrive for Save As; behaviour of a second save.

## 13. Real edit save verified; multi-document open - 2026-11-19

- Log `bridge-2026-11-19T04-55-08` (user run): typed text -> `LocalFileSaveChanges` (90 changes) -> `LocalFileSave` -> x2t exit 0 -> `EndSave(0)`, modified flag cleared (`onDocumentModifiedChanged(false)`, `execCommand title:button disabled save`). `build/x2t-out/saved.docx` text = original + typed `asdfasdfsdfased` and an inserted `qtm` mid-word -> **save path with non-empty changes works**. Not seen: Korean IME / hanja typing in that run (only ASCII was typed); `removeChanges` (undo past saved) and second save.
- Editor-side `OpenFilenameDialog` is only used for images, cell (insert from file), word (insert text from file). Opening a *document* is native start-screen work, so here it is main-process: `File > Open` / Ctrl+O or command-line args -> `convertToBin` (x2t) -> new window.
- x2t canvas targets verified headless: 8193 DOCY, 8194 XLSY, 8195 PPTY (8196 and wrong-type combos give exit 88). csv/txt input needs extra params (exit 89), not supported yet.
- Code: `app/main.js` now keeps one session per window (`webContents.id` -> {work dir, Editor.bin, ext, kind}); work dirs `build/docs/<ts>-<n>/`; save goes to `<work>/saved.<ext>`. `proto:open-dialog` IPC + `OpenFilenameDialog` in preload. Legacy `--bin=` mode (run-proto.ps1) still works.
- NOT run in a window (CLAUDE.md: no app windows unless asked). To try: `powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1`, then Ctrl+O and pick a docx/xlsx/pptx (e.g. `..\daylight-office-family\build\shots\tour.xlsx`, `tour.pptx`). Expect new sync calls for xlsx/pptx; read the new log.

## 14. First pptx open (user run, newest log 04-59-50) - 2026-11-19
- Ctrl+O -> x2t convert of a Korean-named pptx OK (exit 0), slide text rendered; warning dialog came from `TypeError: AscDesktopEditor.SpellCheck is not a function` (slide editor calls it right after open; docx only probed it).
- Contract (client_renderer_wrapper.cpp ~1659, 6889): `SpellCheck(jsonString)` async; answer = `window.asc_nativeOnSpellCheck(<request object + "usrCorrect":[bool per usrWords]>)`; `"clear"` = restart (no answer); `{"type":"add"}` = user dictionary. Stub in preload answers all-correct (no dictionaries yet). Not re-run.
- Still-unknown reads seen for all editors (harmless so far): GetFontThumbnailHeight, getFontsSprite, isSupportBinaryFontsSprite, getViewportSettings; 404 for help/Contents.json.

## 15. xlsx first open (user run, same log 04-59-50) - 2026-11-19
- xlsx (Korean file name, 12 sheets, formatting, Korean text, won format) opens and renders with **no window errors**; only new reads: `onFileLockedClose` (feature probe). Cell editor polls `LocalFileGetSaved` / `LocalFileGetOpenChangesCount` ~1/s (840 log lines) -> now excluded from the log (QUIET set in preload).
- pptx in the same run also hit `endReporter` (presenter window teardown, right after open) -> no-op stub added. Presenter mode itself is not implemented.
- Not exercised: editing/saving xlsx and pptx, images, formulas recalculation after edit.

## 16. pptx re-run (log 05-02-02) - 2026-11-19
No window errors, no error-level console lines, no 404 apart from the known help/undefined ones. Slide with Korean text and an embedded screenshot renders; thumbnail panel works (so `<documentUrl>/media/` image loading works for pptx). Remaining unknown reads are the same harmless ones (getFontsSprite, getViewportSettings, GetFontThumbnailHeight, isSupportBinaryFontsSprite).

## 17. xlsx / pptx save with real edits (user run, log 05-03-50) - 2026-11-19
- xlsx (`2. 신규 Wall-pad RFP Q&A표(협력사명).xlsx`): edit -> LocalFileSave (format 257) -> x2t exit 0 -> EndSave(0). saved.xlsx texts = original 17 + new `내가 고쳐봤다`, nothing lost. The user also re-opened `saved.xlsx` in the app (Ctrl+O) without errors.
- pptx (`크롬_알림_끄는_방법.pptx`): edit -> LocalFileSave (format 129) -> x2t exit 0 -> EndSave(0). saved.pptx (4.99 MB, image kept) texts = original 28 + new `고쳐볼게`.
- Save path is therefore verified for docx, xlsx, pptx. Checked text only (not layout/formatting fidelity of the saved file).
- Note: the xlsx edit went through the `jsonOptions` = "" case (empty) and still worked.

## 18. Window could not be closed after editing - 2026-11-19
Symptom: after typing, closing the prototype window did nothing; electron.exe processes stayed (killed by hand). Cause (not yet confirmed in a window): the editor's `beforeunload` guard while the doc is modified; Electron cancels the close silently unless `webContents` 'will-prevent-unload' is handled. Fix in main.js: confirm dialog (close without saving / cancel), `e.preventDefault()` = proceed. Also added temporary key/IME diagnostics in preload (`KEY` / `IME` log lines) for the Hanja-key problem: Han/Eng key works, Hanja key blocked (user report); log analysis pending.

## 19. Korean IME / Hanja key diagnostics (log 05-12-45) - 2026-11-19
- **Korean composition works**: typed "대한민국" -> compositionstart/update/end sequence per syllable, keyCode 229 "Process" keydowns, in the editor's hidden `TEXTAREA#area_id`. No bridge call needed. Han/Eng key arrives as keyup `HangulMode` keyCode 21 and toggles fine.
- **Hanja key reaches the page** as keydown/keyup `key=HanjaMode code=ControlRight keyCode=25`, `prevented=false` (sdkjs does not swallow it). In that run it was pressed with text *selected* (Shift+Home after composition ended), not during a composition: the hidden textarea does not hold the document text, so the OS IME has nothing to convert. So the run did not test the normal case (Hanja while a syllable is still being composed).
- Window close: no `will-prevent-unload` event appeared in this run (window closed without the guard dialog); the earlier "cannot close" cause is still unconfirmed.
- Pending: Hanja pressed right after typing a syllable, before the next one (composition still active); if still no candidate window, compare with the old Qt/CEF app (is it the same there?).

## 20. Hanja conversion confirmed - 2026-11-19
User test: Hanja key while a syllable is still being composed -> candidate window appears and converts. So Korean IME (Han/Eng, composition, Hanja) works in the Electron shell with no bridge code (hidden textarea + standard composition events). The temporary key/IME log block was removed from preload.js afterwards (it wrote typed text into the log).

## 21. Image insert: LocalFileGetImageUrl (written, tested without a window) - 2026-11-19
- Contract (sdkjs `word/Local/api.js` AddImage/AddImageUrl, `common/Local/common.js`; native `GetLocalImageUrl` in client_renderer_wrapper.cpp ~5825): insert = `OpenFilenameDialog("images", false, cb)` -> `LocalFileGetImageUrl(path)` (sync) -> returns a name inside `<doc folder>/media/` -> sdkjs builds `documentUrl + "/media/" + name`. Same function is used for paste (`NativeCorrectImageUrlOnPaste`, data: URLs and file:// URLs) and drag/drop. Names starting with `image` / `display` are returned unchanged; failure = `"error"`. Native copies png/jpg/gif/svg as they are, converts other raster formats and emf/wmf to png/svg, de-duplicates by CRC32.
- Implemented in `app/preload.js` (`localImageUrl`): accepts a path, `file://` URL or `data:` URL; type detected by magic bytes; png/jpg/gif/svg copied to `<work>/media/imageN.ext` (N continues after the largest existing `imageN` of the opened document); de-dup by md5 and by source string. Not done: bmp/tif/webp/emf/wmf (needs a synchronous conversion to png; logged as `unsupported image format`, returns `error`), EXIF orientation removal for jpg.
- Headless test of the function in a vm sandbox: numbering continues after existing image4 (-> image5), same content from two paths = one file, `file://` and `data:` inputs work, svg/jpg OK, bmp and missing file -> `error`, existing media name passes through. (Caught and fixed two regex escapes lost in my first write.)
- Not tested in a window: insert via the ribbon (docx / pptx / xlsx), picture shown after insert, picture survives save (x2t reads `media/` next to Editor.bin - pptx round trip already kept images).

## 22. Image insert verified in the window (log 05-18-49) - 2026-11-19
docx: Insert > Picture -> `OpenFilenameDialog("images")` -> native file dialog -> `cb([path])` -> `LocalFileGetImageUrl` -> `image1.png` (2327 bytes, identical to the source). No 404 / window error. Save (x2t exit 0, EndSave(0)): `saved.docx` contains `word/media/image1.png` (2327 bytes) and a `<w:drawing>` referencing it. Image insert works end to end for docx. Not yet exercised: pptx/xlsx insert, paste/drag-drop, bmp/tif/webp/emf.

## 23. Save As (written; dialog not yet tried in a window) - 2026-11-19
- Native logic (cefview.cpp `onlocaldocument_onsavestart`): dialog if Save As (`param` "saveas=true;"), if a format is forced (`fileType != 0`, e.g. Download As -> dialog limited to that format) or if the opened format cannot be saved (doc/xls/ppt...). Otherwise save in place. After success native calls `LocalFileSetSaved(true)` and `LocalFileSetSourcePath(new path)` **before** `DesktopOfflineAppDocumentEndSave`; cancel = EndSave(0x5678) (`ASC_CONSTANT_CANCEL_SAVE`; sdkjs only resets its saved index, shows nothing).
- Implemented: `proto:save` in main.js with `SAVE_FORMATS` (word: docx 65 / odt 67 / rtf 68 / pdf 513; cell: xlsx 257 / ods 259 / pdf; slide: pptx 129 / odp 131 / pdf; codes from sdkjs commonDefines.js), `showSaveDialog`, write to `<target>.part-<pid>` then rename (a failed x2t run cannot damage an existing file). Saved file (not PDF) becomes the session source: later Saves go there, window title follows (`SetDocumentName` -> `proto:title`). PDF is export only. Preload sets `LocalFileGetSourcePath` before EndSave.
- Safety rule kept: plain Save writes `<work>/saved.<ext>` (original untouched) until the user has used Save As, or when started with `--save-in-place`.
- Headless x2t check of all 10 target formats from Editor.bin (hello.docx, tour.xlsx, tour.pptx): all exit 0 with the right signature (PK / `{\rtf` / `%PDF-`). txt/csv not offered (x2t needs encoding/delimiter parameters).
- Not tested: the dialog itself, cancel path, overwrite prompt, title change, Save after Save As, Save As to another format and re-opening it.

## 24. Save As verified in the window (log 05-23-45) - 2026-11-19
docx run: (1) first Ctrl+S -> safe copy `<work>/saved.docx` (original untouched, as designed); (2) Save As (`saveas=true;`) -> save dialog -> `...확인1.docx` in OneDrive, x2t ok, EndSave(0), `LocalFileGetSourcePath` returned the new path and `SetDocumentName` followed; (3) Ctrl+S afterwards -> wrote the same new file (in place after Save As); (4) Save As PDF -> `...확인1.pdf` (`%PDF-`, 476,679 bytes), EndSave(0), source stayed the docx. No `.part-*` leftovers, no window errors. Cancel path and Save As to odt/rtf/xlsx/pptx not exercised in this run.

## 25. Print (written; not yet tried in a window) - 2026-11-19
- Contract: editors call `AscDesktopEditor.Print(json)` (`_printDesktop`: word `{nativeOptions?, printOptions:{selection}, documentLayout:{drawPlaceHolders:false,drawFormHighlight:false,isPrint:true}}`; slide `{presentationPrintOptions, nativeOptions}`; cell `{nativeOptions}` + `window.AscDesktopEditor_PrintOptions`). Native then runs `asc_nativePrint`, which streams page drawing commands (`Print_Start/Print_Page/Print_End`) to a core printer renderer - not available here.
- Replacement (PDF route, same engine as Save As PDF): preload `Print` flushes unsaved edits with `editor.asc_Save(true)` (isNoUserSave: only `LocalFileSaveChanges`, no `LocalFileSave`; native print needs the changes too; changes are otherwise only written at save time), builds params = `getAdditionalSaveParams()` + the print json + `isPrint:true`, main (`proto:print`) runs x2t Editor.bin(+changes) -> `<work>/print/print-<ts>.pdf` (format 513) and opens it in a `plugins:true` BrowserWindow (Chromium PDF viewer: its toolbar prints); on `did-fail-load` it falls back to the default PDF app (`shell.openPath`).
- Headless x2t: word with print params -> PDF OK (82 KB); slide OK with `isPrint` / documentLayout / locale / translate; **x2t exit 80 when `nativeOptions` or `presentationPrintOptions` is present but an empty object** -> preload drops empty ones.
- Unknown until a window test: does `asc_Save(true)` really flush and leave the editor usable (`canSave` reset), does the PDF viewer plugin load under our `file://` protocol handler, does the web-apps print panel work without printer info (native sends `printer:config` / `setPrintersInfo`), do page range / selection options arrive and take effect (`printPages`, `printOptions.selection`), cell print areas.

## 26. Print window test 1 (log 05-36-40) - 2026-11-19
- User: print settings panel opens, but the printer list is empty and the Print button is disabled (`PDF로 인쇄` enabled). No `Print` call in the log yet. Cause: the panel enables Print only when a printer record is selected (`btnPrint.setDisabled(!record)`), and printers are supplied by the native side via `on_native_message('printer:config', {printers:[{name, paper_supported, duplex_supported, color_supported}], current_printer})`.
- Fix written: `proto:printers` (main, `webContents.getPrintersAsync()`), preload `sendPrinters()` on `execCommand('doc:onready')`; paper list omitted (panel uses its default list). Not run yet.
- Notes: (a) `LocalFileSaveChanges` is also called spontaneously a few changes after typing (calls with 4 and 9 changes before any save), so unsaved edits are mostly already in `changes0.json` before Print; the `asc_Save(true)` flush in `Print` is kept as a safety net. (b) `PDF로 인쇄` = DownloadAs(PDF) with print options: goes through the Save As dialog (PDF only) - the dialog's default folder is the source file's folder.
- Known limitation of the PDF route: the printer chosen in the panel is only passed as `nativeOptions.printer`; the actual printer is chosen again in the PDF viewer window's print dialog.

## 27. Print verified in the window (log 05-41-22) - 2026-11-19
- Print panel now lists the 4 system printers (default selected: SEC842519CD8278(M203x Series)), `인쇄` enabled. Clicking it: `Print(json)` (nativeOptions: printer, colorMode, pages "all", paperSize 210x297, ...) -> x2t exit 0 -> `x2t-out/print/print-<ts>.pdf` (82 KB) -> Chromium PDF viewer window shows the page (Korean text OK, viewer print button available). Three prints in a row all OK, no window errors.
- NOT verified: that **unsaved edits** reach the PDF (all three prints ran with `fromChanges=false`, i.e. nothing had been flushed to changes0.json - the text in the PDF is the original document text, `doqtmg` is in the original hello.docx), page range / current page, selection, xlsx/pptx print, the viewer's own print dialog to a real printer, color/duplex options.
- Side effect to clean up: `..\daylight-office-family\tests\data\hello.pdf` (untracked) was created by an earlier Save As.

## 28. Print flow shortened (user feedback) - 2026-11-19
Feedback: Print needed three steps (print panel -> PDF viewer window -> OS print dialog without preview). The panel itself already shows the page preview, so the native behaviour is: panel "Print" prints straight to the chosen printer; the "use system dialog" link opens the OS dialog.
Change: `proto:print` now loads the PDF in a hidden window (`plugins:true`) and calls `webContents.print()` after 2 s with `deviceName` (printer), `color` (colorMode), `copies`, `duplexMode` (sides one / both-long / both-short), `silent` = not usesystemdialog. Failure (not a user cancel) -> the old PDF viewer window as fallback. Page range: `printPages` (+ `nativeOptions.currentPage`) passed to x2t when pages != 'all' (mirrors sdkjs' Save-as-PDF print path; effect unverified). Unverified in a window: that silent printing of the PDF viewer content is not blank (test with "Microsoft Print to PDF" to save paper), whether the 2 s wait is enough, duplex/colour/copies, page range.

## 29. "docx loads ~3x slower" report - 2026-11-19
- User report after the print changes: opening docx feels ~3x slower than at the start. The newest log (05-48-02) shows no repeated calls / errors; `x2t-docx-to-bin.ps1` (conversion done by run-proto.ps1 before the window) takes 1.8 s total, so it is not the cause.
- The old logs have no timestamps, so a before/after comparison is impossible. Added `HH:MM:SS.mmm` to every log line (main and preload) plus `timing:` milestones in main (app ready, window created, top frame did-finish-load). Next run gives the timeline: app ready -> LocalStartOpen -> EndLoad -> onDocumentContentReady.
- Suspects (not tested): `getPrintersAsync` at `doc:onready` (system spooler, only matters if the UI waits for it), per-call log writes, GPU/cache state of the first run after a build.
- Result (log 05-50-39): app ready -> document content shown = 2.5 s (editor scripts 0.7 s, open request -> ready 0.4 s); printer list 8 ms and delivered after the document is visible. User perceived about 2 s this time. The earlier "3x slower" feeling was not reproducible (probably system load); no code change made for it. Timestamps stay in the log.

## 30. Several prototype instances at once (user report) - 2026-11-19
User saw 4 app instances while it felt slow. Likely cause: earlier runs that did not exit (the earlier "window cannot be closed" case, and helper windows: the hidden print window / PDF viewer count for `window-all-closed`, so a print that never finishes keeps the process alive). Fixes: (1) main.js: when the last *document* window closes, destroy all other windows and `app.quit()`; hidden print window is destroyed after 5 min at the latest; (2) `tools/run-proto.ps1` stops leftover processes of this app's electron.exe before starting (only that exact executable path). Checked: no electron process was running at the time of the report. Not verified in a window.

## 31. Print with unsaved edits verified (log 05-52-01) - 2026-11-19
Edit (typed text, not saved) -> print panel -> printer "Microsoft Print to PDF" -> `LocalFileSaveChanges("", 175, 0)` (the flush in `Print`) -> x2t `fromChanges=true` exit 0, PDF 84,002 bytes (original 82,343) -> hidden window `webContents.print` silent -> `success=true` after the OS save dialog (~10 s, user interaction). User confirmed the resulting PDF is right. Second print: user cancelled the OS dialog -> `success=false reason=Print job canceled`, no fallback viewer shown (cancel handled). Timing: x2t ~0.6-0.8 s, 2 s fixed wait before print.
Print is therefore verified for docx: unsaved edits included, chosen printer used, silent print works (not blank), cancel handled. Untested: xlsx/pptx print, page range / current page, duplex / copies, system-dialog link.

## 32. Spell check with the real dictionaries (written, engine tested headless; not yet tried in a window) - 2026-11-19
- Assets already in the install: `dictionaries/<lang>/<lang>.aff/.dic` (65 languages incl. ko_KR, en_US) and the sdkjs hunspell-wasm engine `editors/sdkjs/common/spell/spell/spell.js + spell.wasm` (the web editor runs it as a Web Worker; protocol: `{type:'init', dictionaries_path, languages:{lcid:name}}`, then `{type:'spell'|'suggest', usrWords[], usrLang[lcid]}` -> same object back with `usrCorrect[]` / `usrSuggest[[]]`). The worker ignores/chokes on other types (`add` has no `usrLang`).
- Design: `app/spell-worker.js` runs that engine in a `worker_thread` (vm sandbox with `self`, `XMLHttpRequest` -> disk, `Module.wasmBinary`), `app/spell.js` (main side) owns the worker, the lcid->folder table (`app/spell-languages.json`, copied from sdkjs `common/spell/spell.js`, since the installed sdkjs only has it inside the minified bundle) and the user dictionary (`<userData>/user-dictionary.txt`; `{"type":"add"}`; user words always count as correct), preload `SpellCheck` -> IPC `proto:spell` -> `window.asc_nativeOnSpellCheck(answer)`.
- **Bug of the earlier stub fixed:** sdkjs sets `isRestart=true` on `SpellCheck("clear")` and ignores every answer until it receives `asc_nativeOnSpellCheck("clear")`; the stub never answered it, so after one restart (e.g. adding a word, language change) no spell answers would ever be applied. Now `clear` bumps an epoch (queued answers are dropped) and is answered with "clear".
- Words of a language without a dictionary are treated as correct (the engine would flag all of them).
- Headless test `node tools\spell-check.js`: ALL PASS - en ("helo", "wrold" wrong), ko ("대한미국", "안뇽하세요" wrong; "대한민국", "맞춤법", "안녕하세요" right), suggestions ("helo" -> hole/help/helot, "안뇽하세요" -> "안녕하세요"), unknown language, user dictionary add/persist. Timing: en first request 120 ms, ko first request (dictionary load) 1.1 s, later requests ~0-1 ms.
- Not tested in a window: red underline in the document, right-click suggestions / replace, "add to dictionary" / "ignore", language switch, performance on a long document, the spell-check settings (File > Advanced > Proofing), ko hanja/mixed text.
- User test in the window: spell check works (underline / suggestions confirmed by the user, "잘 구현되었네").

## 33. Font list preview sprites (written, checked headless; not yet seen in a window) - 2026-11-19
- Contract (web-apps `common/main/lib/component/ComboBoxFonts.js`, native `getFontsSprite` in client_renderer_wrapper.cpp ~1612): `Desktop.call('getFontsSprite', suffix)` (suffix '', '@1.25x', '@1.5x', '@1.75x', '@2x') -> `ascdesktop://fonts/fonts_thumbnail[_ea]<suffix>.png`; `_ea` when the frame URL has lang=zh/ja/ko. `isSupportBinaryFontsSprite` (a property, true) makes the editor load `<url>.bin` (12-byte header width/rowHeight/count, alpha mask with run-length zeros) instead of the png. `GetFontThumbnailHeight()` = 28. Before this, the three were undefined (404 `main/undefined`; font list had no preview).
- Implemented: preload `getFontsSprite` / `isSupportBinaryFontsSprite` / `GetFontThumbnailHeight`; main `ascdesktop://fonts/fonts_thumbnail*.png(.bin)` -> `build/fonts-cache/` (strict name regex, no path parts).
- Headless: the 10 sprite names the editor can ask for (plain / `_ea` x 5 scales, png and .bin) all exist in the cache; header of every .bin says 370 rows, `AllFonts.js` has 370 fonts (counts match, so row i = font i). Sprites are PC specific (generated with AllFonts.js by the stock app; see section 1-3).
- Not tested in a window: that the font drop-down shows the preview images (Korean UI uses the `_ea` sprite), HiDPI scale switching, behaviour when the installed fonts change (sprite and AllFonts.js must be regenerated together; no generator in this tree).
- User test in the window: font list is populated and the preview images show (confirmed).

## 34. Picture paste (written; syntax-checked only, not tried in a window) - 2026-11-19
- How sdkjs pastes pictures (clipboard_base.js ~300-430, `Local/common.js` `sendImgUrls`): an image on the clipboard (`kind=file, image/*`) becomes `<img src="data:...">`; pasted HTML keeps its `<img src>` (data:, file:///, http(s)://). Every `src` goes through `AscDesktopEditor.LocalFileGetImageUrl(src)` -> name in `<doc>/media`. So Ctrl+V of png/jpg/gif/svg already worked with the section-21 function; keyboard Ctrl+C/V need no bridge (browser clipboard events on the hidden textarea).
- Added: (1) `Copy` / `Cut` / `Paste` (`asc_desktop_copypaste`, used by the ribbon buttons and the context menu; were undefined) -> main runs `webContents.copy/cut/paste()` on the sender frame; (2) `LocalFileGetImageUrl` for `http(s)://` sources (copied from a web page): main downloads (`proto:img-download`, sendSync, 15 s / 50 MB / no cookies / http(s) only); (3) bmp / webp / ico / avif ... -> png: main decodes in a hidden window (`createImageBitmap` + `OffscreenCanvas`, `proto:img-to-png`); the renderer's `sendSync` waits while main answers asynchronously (10 s limit); tiff / emf / wmf stay `error` (Chromium cannot decode them); (4) `GetImageBase64(path|file://)` -> data URL.
- Not done: EXIF orientation removal for jpg (native calls `RemoveOrientation`), `blob:` sources, emf/wmf/tiff conversion.
- To test in a window: copy a screenshot / picture from Paint or Snipping Tool (BMP/PNG on the Windows clipboard) and Ctrl+V; copy a picture from a web page and paste; ribbon Paste button; ribbon Copy/Cut; then save and check `media/` in the saved file; insert a .bmp / .webp through Insert > Picture (dialog) - was `error` before.

## 35. Picture paste - first window test (log 06-10-33) - 2026-11-19
- Verified from the log + the saved file (`test/docx/hello1.docx`, written with Save As by the user): (1) pasted screenshot -> `LocalFileGetImageUrl("data:image/png;base64,...")` -> `word/media/image1.png` (92,563 bytes); (2) picture copied from a web page -> `img-download` 36,332 bytes (jpg) -> `word/media/image2.jpg` (36,332 bytes, same size); (3) ribbon Paste button -> `call Paste()` reached the bridge and the picture was pasted (same URL -> same media file, dedup works).
- NOT exercised in this run (despite the report): `Copy()` / `Cut()` (no call in the log), `img-to-png` (never called): the file dialog for step 4 was cancelled (`open-dialog filter=images -> canceled`), so bmp / webp insertion is still untested.
- Second window test (log 06-14-57): ribbon `Cut()` and `Paste()` verified (both calls in the log); picture inserted from the dialog was a .jpg (`image3.jpg`, numbering continued after the images of the reopened document), so `img-to-png` (bmp/webp) is still not exercised. Test picture prepared: `build/testimg/test.bmp` (24-bit BMP 240x120). Ribbon `Copy()` not seen yet.
- Third window test (log 06-17-14): **bmp -> png verified**. Insert > Picture with `build/testimg/test.bmp` -> `img-to-png 86454 -> 2911 bytes in 166 ms` (hidden decoder window, first call included) -> `LocalFileGetImageUrl` -> `image4.png`; the file in `media/` is a valid PNG 240x120. Ribbon `Cut()` + `Paste()` again OK. webp / ico / avif use the same path (not separately tested); tiff / emf / wmf still unsupported.

## 36. Clipboard with other programs and drag & drop of files (written; syntax-checked only) - 2026-11-19
- Clipboard: keyboard Ctrl+C / X / V and the ribbon buttons need nothing beyond sections 21/34 (standard Chromium clipboard events on the hidden textarea; sdkjs puts html + text + its own `text/x-custom` data on copy, reads html / text / image items on paste). Cross-program checks are user tests: text and formatted text Notepad / Word / browser -> editor and editor -> Notepad / Word; pictures (done, section 35).
- Drag & drop contract (sdkjs `Local/common.js` `InitDragAndDrop`; native `SetDropFiles` / `ClearDropFiles` / `GetDropFiles` / `IsImageFile` / `DropOfficeFiles` in client_renderer_wrapper.cpp ~2628-2690): the native side fills the dropped path list when the drag enters; sdkjs' `ondrop` calls `GetDropFiles()` (returns and clears), `IsImageFile(path)` and inserts a picture via `LocalFileGetImageUrl`; without images it tries `text/html`. Office documents are opened as new documents by the native window (`DropOfficeFiles` -> `DropOfficeFiles` message -> open).
- Implemented in preload: capture-phase `dragover` / `drop` listeners on the frame window (they run before sdkjs' handlers): `preventDefault` (otherwise Chromium navigates the window to the dropped file), paths from `webUtils.getPathForFile`, Office documents (`docx doc odt rtf xlsx xls ods pptx ppt odp`) -> `proto:open-files` -> `openFile` per file in a new window and the event is stopped (the editor does not see it); other files -> stored for `GetDropFiles()`. `IsImageFile` sniffs the file header (png jpg gif bmp webp ico tiff; svg by extension). `SetDropFiles` / `ClearDropFiles` / `DropOfficeFiles` implemented too. Main: `will-navigate` is blocked in document windows (a drop that slips through can no longer replace the editor).
- Test in a window: drag a png / jpg / bmp from Explorer into the document (inserted at the drop position?); drag a docx / xlsx / pptx from Explorer onto the window (opens a new window); drag a txt file (nothing should happen, window must stay); drag selected text inside the document (internal move) and from the browser (html paste); Notepad <-> editor text copy/paste.

## 37. Drag & drop / clipboard window test (log 06-20-19) - 2026-11-19
- Pictures dragged from Explorer (bmp, png x3, jpeg): `drop: 1 file(s)` -> `GetDropFiles` -> `IsImageFile` true -> `LocalFileGetImageUrl` (bmp converted in 150 ms), numbering image5..image9. OK. A non-image file (txt) did nothing and the editor stayed (navigation guard OK). Text copy/paste Notepad <-> editor OK.
- **Office document drop did not work**: no `drop` line at all in the log. Cause: sdkjs' `ondragover` sets `dropEffect='none'` for non-pictures, and Chromium then never fires `drop`. Fix: preload capture-phase `dragover` allows the drop (`copy`) and stops sdkjs' handler when a dragged file item is not an image and its MIME is an Office type (officedocument / msword / ms-excel / ms-powerpoint / opendocument / rtf) or empty (unknown). Not re-tested yet.
- Word text box -> editor pasted as a picture: the log shows `LocalFileGetImageUrl("file:///.../AppData/Local/Temp/msohtmlclip1/01/clip_image001.png")`, i.e. the html Word puts on the clipboard describes the text box as an image (Word's own picture rendering of the shape); sdkjs pasted that `<img>`. This comes from the clipboard content, not from the bridge; whether the stock Qt app behaves the same is not verified (compare with the stock install in the old repo: `external\upstream-10.0.0.169\DesktopEditors.exe`).
- Re-test: Office document drag & drop now works (user: OK). Text box copied between two document windows of this app pastes as a text box (sdkjs internal clipboard format works); only text boxes copied from Word arrive as a picture (Word's clipboard html describes them as an image) - user judged it not a problem; comparison with the stock Qt app was not done.

## 38. Cleanup and comparison - 2026-11-19
Wrote `docs/COMPARISON.md` (old Qt/CEF overlay vs this Electron shell: structure, feature matrix with verification status, performance, risks, hand-over scope, next steps) and `docs/BRIDGE-INVENTORY.md` section 8 (stage-1 predictions vs results; usage count from the 31 bridge logs: 36 functions actually called, all implemented). No code change.
