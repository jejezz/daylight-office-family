# HANDOVER (for a fresh session)

Read first: `CLAUDE.md`, `README.md`, then `docs/PROGRESS.md` (newest entries at the bottom), `docs/COMPARISON.md` (decisions, gaps), `docs/EXPERIMENTS.md` (history; 53 = font names), `docs/BRIDGE-INVENTORY.md` (section 8 = predictions vs results).

## State (git, branch main, pushed to the private remote `jejezz/daylight-office-family2`)
The shell is feature-complete for the prototype scope: open / new / save / Save As / print (PDF) / pictures (insert, paste) / clipboard / drag and drop / spell check / font list preview / recent documents / own start screen (8 languages, settings: language, theme, user name, interface font, drop zone, 2 x 2 new-document cards) / About screen (8 languages, licence statements) / window title and icon / no Electron menu bar in document windows. Works with the stock editor tree and with the old repo's branded overlay tree.
`test/` is the user's scratch folder (git-ignored). Commit and push only when the user asks ("commit and push" = both).

## New PC (see README.md)
`bootstrap.ps1` (-CheckOnly, -PrepareUpstream) -> `build.ps1` (-Overlay, -SkipTests) -> `run.ps1` (-Stock, -Docx, -Theme, -AutoQuit, -Upstream). The old repo must sit next to this one (`..\daylight-office-family`); the font cache `build\fonts-cache` is copied from an installed editor app on every PC (AllFonts.js holds absolute font paths).

## Run (the user runs it; agent launches of app windows are not allowed by CLAUDE.md)
`powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1`  (older form: `tools\run-proto.ps1 [-Start] [-Upstream <tree>] [-Theme theme-night] [-AutoQuit n]`). Start-up stops leftover electron.exe processes of this app. Log: `build\bridge-log\bridge-*.log` (bridge calls with time stamps; `main` lines come from the main process; `start page:` lines from the start window).

## Headless checks (no window; `build.ps1` runs them all; each must print ALL PASS)
`node tools\start-check.js`, `start-page-check.js`, `about-check.js`, `spell-check.js`, `frozen-check.js`, `gen-start-icons.js --check`; `overlay-check.js` and `x2t-save-check.js` need arguments (see their headers); `tools\x2t-docx-to-bin.ps1` converts one docx by hand.

## Layout
- `app/main.js` windows, sessions (one work dir per document under `build/docs`), x2t save / print, dialogs, menus (hidden bar, shortcuts: Ctrl+O, Ctrl+R, Ctrl+Shift+I, About = Ctrl+Shift+F1), protocol handlers (`file://` redirects, `ascdesktop://fonts/`), IPC, system font list (PowerShell dump cached in userData, refreshed when the settings dialog opens).
- `app/preload.js` the `window.AscDesktopEditor` bridge for editor frames (unknown names are logged, not faked); `app/start-preload.js` the narrow `startAPI` of the sandboxed start page.
- `app/start.js` (recents, settings, templates, font list data; no Electron), `start.html` + `start-page.js` + `start-page.css` (start page, 8 languages), `about.js` + `about-text.js` + `about.html` + `brand.json` + `NOTICE.txt` (About), `spell*.js`, `x2t.js`.
- Interface font: stored in the settings (`uiFont`), applied to the start page, About and every editor frame (`--font-family-base-custom`); default = OS system font; Seoul Namsan from the tree's `fonts` folder.

## Waiting for a window check by the user
Drop zone opening documents; interface font on the start page / About / editors; font list refresh after installing a font; start page in the 6 new languages (long German / French texts); About shortcut Ctrl+Shift+F1; no menu bar and no "ONLYOFFICE" in the title bar.

## Next (candidates, see COMPARISON.md section 8)
1. PDF: the editor tree has `pdfeditor` and `sdkjs/pdf`, x2t handles PDF; missing is the open / save path (PDF is not in `KINDS`) and the bridge calls of the PDF editor. First a small open-only experiment. The "New PDF" card is still "coming soon".
2. Own dialogs instead of `dialog.showMessageBox` (close confirmation with a Save button, errors, missing recent file), same look as the start screen. Do all of them at once.
3. Document tabs (`WebContentsView`) and the "tabs / windows" setting (stored only, no effect yet).
4. Performance tests ported from the old repo (input latency, long documents, Korean typing) and compared with the old numbers.
5. Print for xlsx / pptx, page range, paper; font-list generation (AllFonts.js generator, see EXPERIMENTS 53); packaging; recovery list; remember window size and position.

## Notes
- Old repo `..\daylight-office-family` is read-only reference (its `external\` and `build\app` are used as editor trees, x2t comes from the tree). Its own build scripts write only into its git-ignored folders.
- Electron is pinned to 39.8.10 because Node 20 cannot install 40+.
- Save safety rule: plain Save writes `<work>/saved.<ext>` (original untouched) until Save As was used, or `--save-in-place` is passed.
- Pitfall when editing from a shell: heredocs and `node -e` lose backslashes in regexes; use the Write / Edit tools. `.ps1` files must be ASCII.
- Known gaps and risks: COMPARISON.md section 5.

## Tomorrow (2026-11-20): AllFonts.js generator
Plan is in `docs/EXPERIMENTS.md` section 54 (A: AllFonts.js in Node with an own sfnt reader, diffed against `build\fonts-cache`; B: font_selection.bin; C: thumbnails via Electron canvas). x2t needs none of these files. Also open: PDF open experiment, then packaging with Inno Setup (needs the font cache solved first).

## Font cache next steps (after 2026-11-19)
Step A (AllFonts.js) is done, see `docs/EXPERIMENTS.md` section 55. Next: C thumbnails via Electron canvas (+ `.png.bin`), then switch main.js / bootstrap to `buildonts-own` and test in a window; B (`font_selection.bin`) only if the core renderer needs it.

Update: step C (thumbnails) is done, see `docs/EXPERIMENTS.md` section 56. Remaining for the font cache: use `buildonts-own` in main.js (`--fonts`), x2t.js, run.ps1, bootstrap.ps1; window test of the font drop-down.

## Packaging (2026-11-19)
`powershell -NoProfile -ExecutionPolicy Bypass -File tools\package.ps1` -> `dist\DaylightOffice-Setup-<version>.exe` (needs the old repo's overlay tree `build\app`, Electron in `app\node_modules`, Inno Setup in the old repo's `external\innosetup`). Details and gaps: `docs/EXPERIMENTS.md` section 62. Next: install it on a clean PC / VM and start it (first-start font generation, start screen, double-click open), then signing, exe icon and version info, single instance, update path.
