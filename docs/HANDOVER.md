# HANDOVER (for a fresh session)

Read first: `CLAUDE.md`, then `docs/PROGRESS.md`, `docs/EXPERIMENTS.md` (sections 4-11 = prototype history), `docs/BRIDGE-INVENTORY.md`.

State (git, branch main, not pushed):
- `370fd0e` step 1-2: bridge inventory, x2t + font-cache experiments, minimal Electron shell (hello.docx renders, Korean OK, no errors).
- `f92b932` save implemented (x2t with changes) and a headless check; NOT yet tried in the window.

Run (the user runs it; the permission check denies agent launches of app windows):
`powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1` (add `-AutoQuit 40` for an unattended run that writes a screenshot to `build\bridge-log\`). Log: `build\bridge-log\bridge-*.log`.

Next, in order:
1. User types text (incl. Korean IME + hanja) in the window, saves, then check `build\x2t-out\saved.docx` and the log for `LocalFileSave*` calls and errors.
2. Open dialog (`OpenFilenameDialog`) and a second document (tab/window).
3. xlsx / pptx entry pages (more sync calls, e.g. `LocalFileGetImageUrl`).
4. Images (`<documentUrl>/media/`), font-list sprite, spell check, print.

Notes: old repo `..\daylight-office-family` is read-only (sources in its `external\`, x2t in `external\upstream-10.0.0.169\converter`). Font cache is in `build\fonts-cache` (PC specific, untracked). Electron pinned 39.8.10 because Node 20 cannot install 40+.
