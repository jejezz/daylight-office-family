# Run x2t (docx -> Editor.bin) then start the Electron prototype. ASCII only, Windows PowerShell 5.1.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1 [-Docx path]
# Close: close the window (app quits on window-all-closed), or Ctrl+C here,
#        or from another shell: Stop-Process -Name electron -Force
# Bridge log: build\bridge-log\bridge-<timestamp>.log (every AscDesktopEditor access + renderer console).
param([string]$Docx = "", [string]$AutoQuit = "", [string]$Upstream = "", [string]$Theme = "", [switch]$Start)
# -Start: start screen first (no document is opened or converted up front)
# -Upstream <dir>: use another upstream-shaped tree (the patched/branded overlay tree of the old repo, read only)
# -Theme theme-night|theme-white|theme-dark: colour theme id handed to the editor (default theme-dark)
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$app = Join-Path $root "app"
$electron = Join-Path $app "node_modules\electron\dist\electron.exe"
if (-not (Test-Path $electron)) { throw "electron not installed: run 'npm install' in $app" }

# Leftover prototype instances (window closed but process alive) slow everything down: stop them first.
# Only processes started from THIS electron.exe are touched.
$stale = @(Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object { $_.ExecutablePath -eq $electron })
if ($stale.Count -gt 0) {
  Write-Host ("stopping " + $stale.Count + " leftover prototype process(es)")
  foreach ($p in $stale) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
}

$extra = @(); if ($AutoQuit -ne "") { $extra += ("--autoquit=" + $AutoQuit) }
if ($Upstream -ne "") {
  if (-not (Test-Path (Join-Path $Upstream "editors\web-apps"))) { throw "not an upstream-shaped tree: $Upstream" }
  $extra += ("--upstream=" + (Resolve-Path $Upstream).Path)
}
if ($Theme -ne "") { $extra += ("--theme=" + $Theme) }

# -Start: open the start screen (recent files, new document, settings, about); documents are opened from there
if ($Start) {
  Write-Host "starting Electron with the start screen (close all windows to exit)"
  & $electron $app "--start" $extra
  Write-Host ("electron exit code: " + $LASTEXITCODE)
  exit 0
}

if ($Docx -ne "") { & (Join-Path $here "x2t-docx-to-bin.ps1") -Docx $Docx }
else { & (Join-Path $here "x2t-docx-to-bin.ps1") }
$bin = Join-Path $root "build\x2t-out\Editor.bin"
if (-not (Test-Path $bin)) { throw "Editor.bin was not produced" }

$title = "hello.docx"
if ($Docx -ne "") { $title = Split-Path -Leaf $Docx }
$docxArg = $Docx
if ($docxArg -eq "") { $docxArg = Join-Path (Split-Path -Parent $root) "daylight-office-family\tests\data\hello.docx" }
Write-Host "starting Electron (close the window to exit)"
& $electron $app ("--bin=" + $bin) ("--title=" + $title) ("--docx=" + $docxArg) $extra
Write-Host ("electron exit code: " + $LASTEXITCODE)
