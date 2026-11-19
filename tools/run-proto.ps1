# Run x2t (docx -> Editor.bin) then start the Electron prototype. ASCII only, Windows PowerShell 5.1.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-proto.ps1 [-Docx path]
# Close: close the window (app quits on window-all-closed), or Ctrl+C here,
#        or from another shell: Stop-Process -Name electron -Force
# Bridge log: build\bridge-log\bridge-<timestamp>.log (every AscDesktopEditor access + renderer console).
param([string]$Docx = "", [string]$AutoQuit = "")
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$app = Join-Path $root "app"
$electron = Join-Path $app "node_modules\electron\dist\electron.exe"
if (-not (Test-Path $electron)) { throw "electron not installed: run 'npm install' in $app" }

if ($Docx -ne "") { & (Join-Path $here "x2t-docx-to-bin.ps1") -Docx $Docx }
else { & (Join-Path $here "x2t-docx-to-bin.ps1") }
$bin = Join-Path $root "build\x2t-out\Editor.bin"
if (-not (Test-Path $bin)) { throw "Editor.bin was not produced" }

$title = "hello.docx"
if ($Docx -ne "") { $title = Split-Path -Leaf $Docx }
$docxArg = $Docx
if ($docxArg -eq "") { $docxArg = Join-Path (Split-Path -Parent $root) "daylight-office-family\tests\data\hello.docx" }
$extra = @(); if ($AutoQuit -ne "") { $extra = @("--autoquit=" + $AutoQuit) }
Write-Host "starting Electron (close the window to exit)"
& $electron $app ("--bin=" + $bin) ("--title=" + $title) ("--docx=" + $docxArg) $extra
Write-Host ("electron exit code: " + $LASTEXITCODE)
