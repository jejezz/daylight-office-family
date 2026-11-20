# HANDOVER (for a fresh session)

Read first: `CLAUDE.md`, `README.md`, then `docs/PROGRESS.md` (newest entries at the bottom), `docs/COMPARISON.md` (decisions, gaps), `docs/EXPERIMENTS.md` (history; 53 = font names), `docs/BRIDGE-INVENTORY.md` (section 8 = predictions vs results).

## State (git, branch main, pushed to the private remote `jejezz/daylight-office-family2`)
The shell is feature-complete for the prototype scope: open / new / save / Save As / print (PDF) / pictures (insert, paste) / clipboard / drag and drop / spell check / font list preview / recent documents / own start screen (8 languages, settings: language, theme, user name, interface font, drop zone, 2 x 2 new-document cards) / About screen (8 languages, licence statements) / window title and icon / no Electron menu bar in document windows. Works with the stock editor tree and with the old repo's branded overlay tree.
`test/` is the user's scratch folder (git-ignored). Commit and push only when the user asks ("commit and push" = both).

## New PC (see README.md)
`npm run bootstrap` (--check-only, --prepare-upstream) -> `npm run build` (--skip-tests) -> `npm run execute` (--docx, --theme, --autoquit, --upstream, --no-font-gen); same on Windows and macOS (scripts/*.js). No other repository is needed: the editor tree is made in external/ by `npm run bootstrap -- --prepare-upstream`. The font list (build/fonts-own) is generated on every PC (AllFonts.js holds absolute font paths).

## Run (the user runs it; agent launches of app windows are not allowed by CLAUDE.md)
`npm run execute` (start screen; options after `--`). Start-up stops leftover electron processes of this app. Log: `build/bridge-log/bridge-*.log` (bridge calls with time stamps; `main` lines come from the main process; `start page:` lines from the start window).

## Headless checks (no window; `npm run build` runs them all; each must print ALL PASS)
`node tools/start-check.js`, `start-page-check.js`, `about-check.js`, `spell-check.js`, `frozen-check.js`, `fonts-gen-check.js`, `gen-start-icons.js --check`; `x2t-save-check.js` needs arguments (see its header); `tools/x2t-docx-to-bin.js` converts one docx by hand.

## Layout
- `app/main.js` windows, sessions (one work dir per document under `build/docs`), x2t save / print, dialogs, menus (hidden bar, shortcuts: Ctrl+O, Ctrl+R, Ctrl+Shift+I, About = Ctrl+Shift+F1), protocol handlers (`file://` redirects, `ascdesktop://fonts/`), IPC, system font list (PowerShell dump cached in userData, refreshed when the settings dialog opens).
- `app/preload.js` the `window.AscDesktopEditor` bridge for editor frames (unknown names are logged, not faked); `app/start-preload.js` the narrow `startAPI` of the sandboxed start page.
- `app/start.js` (recents, settings, templates, font list data; no Electron), `start.html` + `start-page.js` + `start-page.css` (start page, 8 languages), `about.js` + `about-text.js` + `about.html` + `brand.json` + `NOTICE.txt` (About), `spell*.js`, `x2t.js`.
- Interface font: stored in the settings (`uiFont`), applied to the start page, About and every editor frame (`--font-family-base-custom`); default = OS system font; Seoul Namsan from the tree's `fonts` folder.

## Waiting for a window check by the user
Drop zone opening documents; interface font on the start page / About / editors; font list refresh after installing a font; start page in the 6 new languages (long German / French texts); About shortcut Ctrl+Shift+F1; no menu bar and no "ONLYOFFICE" in the title bar.

## Next (order decided by the user on 2026-11-20; the first implementation round ends with version 0.1.0, commit a3b3462)
1. **Try the Windows build on ANOTHER Windows PC, from an empty clone**: install Node 20+, Git, Python 3 first (README "start": winget commands; bootstrap only checks them), then `npm run bootstrap -- --prepare-upstream` -> `npm run build` -> `npm run distro`. Never run from an empty clone so far (bootstrap was only checked with `--check-only` on the development PC). Then install the installer and look at what is still unchecked: wizard pages (file type tick boxes, explanation pages), registry entries, "Open with" / Default apps showing "Daylight Office" with the icon (exe branding by rcedit, `tools/brand-exe.js`), the Settings page opened by `registeredAppUser=Daylight%20Office`, the font splash with its progress bar. Fix whatever breaks; record it in PROGRESS.
2. **macOS support**: `upstream-macos-arm64.txt` and the dmg route of `prepare-upstream.js` exist; missing are the macOS packaging (the counterpart of `tools/distro.ps1` / `package.ps1`: app bundle, signing / notarization, file types, name and icon of the app instead of Electron.app), and a check of the bridge on macOS (paths, fonts, print, clipboard, IME). Windows-only parts to keep out of the macOS path: Inno Setup, rcedit, `defaultAppsUrl()` (Settings page), PowerShell calls.
3. **Second round: only when a support request comes in** (the user expects requests; nothing is planned). The candidate list below stays as the pool to pick from.

### Candidate pool (updated 2026-11-20)
Done since the old list (see PROGRESS): PDF open / save / form fields / password-protected files, own (Tabler) dialogs incl. close confirmation, saving onto the original file with a backup, recovery of unsaved work (startup dialog stays by decision + start screen button and dock), start screen with 5 recent documents and a dock, text rendering default, line spacing 1.0 for new Word documents.

Candidates:
1. (done 2026-11-20, waits for the user's check in the app) Printing a password-protected PDF: `Print` passes the password to `proto:print`, x2t gets `password` only (unprotected print copy), the copy is deleted after printing. See PROGRESS.
2. **Recovery of password-protected PDFs.** Now they are not offered (merging the edits needs the password, which is never stored). Needs a themed dialog with a password field (`dialog-window.js` has buttons only), then `recoverOne` with `password` + `savePassword`.
3. (done 2026-11-20, waits for the user's check in the app) Space after a paragraph of new Word documents: now 0 (`AFTER` in `tools/templates/apply.py`, with `LINE`).
4. (dropped) Document tabs: decided on 2026-11-20 not to build them, every document keeps its own window. The stored `editorwindowmode` setting has no effect and no control in the settings dialog; leave it.
5. Performance tests (input latency, long documents, Korean typing).
6. Print for xlsx / pptx, page range, paper; printing a PDF in general is not checked (EXPERIMENTS: print route was checked for docx only).
7. Smaller things noted on the way: the editors' default text rendering is set by `preload.js` only where nothing is stored (users who once pressed Apply in Advanced settings keep "like Windows"); only the first-run state of a fresh profile has not been checked; translations other than ko / en are not reviewed by native speakers; the recovered / temporary work folders hold unencrypted edits for up to 3 days (30 days with edits).

## Notes
- No other repository is read: the editor tree (x2t, web-apps, sdkjs, dictionaries) is made in this repo's git-ignored external/ by scripts/prepare-upstream.js.
- Electron is pinned to 39.8.10 because Node 20 cannot install 40+.
- Save: plain Save writes onto the opened file itself (via `<file>.part-<pid>` then rename). Formats that cannot be saved as they are (doc, xls, ppt ...) and new documents get the Save As dialog. The old safe-copy rule (`<work>/saved.<ext>`, `--save-in-place`) was removed on 2026-11-20. Word / Excel / PowerPoint saves re-create the whole file from Editor.bin through x2t (not an incremental update like PDF), so features x2t does not carry are lost on save. Before an existing file is replaced, `app/backup.js` copies it once per session and file to `<data>/backup/<yyyymmdd-hhmmss>_<name>` (newest 50 kept; none for a PDF saved onto itself; if the copy fails the file is not replaced). Recovery: see PROGRESS 2026-11-20 (work folders `<data>/docs/<id>/` with `session.json`; removed on a normal close; offered at the next start). Data folder: `build/` in a checkout, `%APPDATA%\Daylight Office\data` when installed.
- Pitfall when editing from a shell: heredocs and `node -e` lose backslashes in regexes; use the Write / Edit tools. `.ps1` files must be ASCII.
- Known gaps and risks: COMPARISON.md section 5.

## Tomorrow (2026-11-20): AllFonts.js generator
Plan is in `docs/EXPERIMENTS.md` section 54 (A: AllFonts.js in Node with an own sfnt reader, diffed against `build\fonts-cache`; B: font_selection.bin; C: thumbnails via Electron canvas). x2t needs none of these files. Also open: PDF open experiment, then packaging with Inno Setup (needs the font cache solved first).

## Font cache next steps (after 2026-11-19)
Step A (AllFonts.js) is done, see `docs/EXPERIMENTS.md` section 55. Next: C thumbnails via Electron canvas (+ `.png.bin`), then switch main.js / bootstrap to `buildonts-own` and test in a window; B (`font_selection.bin`) only if the core renderer needs it.

Update: step C (thumbnails) is done, see `docs/EXPERIMENTS.md` section 56. Remaining for the font cache: use `buildonts-own` in main.js (`--fonts`), x2t.js, scripts/run.js, scripts/bootstrap.js; window test of the font drop-down.

## Packaging (2026-11-19)
`npm run distro` (Windows: tools/distro.ps1 -> tools/package.ps1) -> `dist/DaylightOffice-Setup-<version>.exe`; it needs the editor tree in `external/upstream-10.0.0.169`, Electron in `app/node_modules` and Inno Setup in `external/innosetup` (bootstrap and distro prepare them). Details and gaps: `docs/EXPERIMENTS.md` section 62. Next: see "Next" above (another Windows PC from an empty clone, then macOS). Exe icon and version info are done (tools/brand-exe.js); still open: code signing, single instance, update path.
