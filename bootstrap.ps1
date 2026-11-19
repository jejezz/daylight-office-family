# Prepare a fresh clone of daylight-office-family2 on a new PC so that build.ps1 and run.ps1 work.
# Safe to run again: every step checks first and skips what is done. ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File bootstrap.ps1                    # prepare what can be prepared, report the rest
#   powershell -NoProfile -ExecutionPolicy Bypass -File bootstrap.ps1 -CheckOnly         # only report, change nothing
#   powershell -NoProfile -ExecutionPolicy Bypass -File bootstrap.ps1 -PrepareUpstream   # also run the old repo's bootstrap (downloads the pinned editor tree)
#
# What this repo needs (nothing of it is in git):
#   1. Node.js 20+ and npm                       -> app\node_modules (Electron 39.8.10, pinned in app\package.json)
#   2. the old repo next to this one             -> ..\daylight-office-family   (read-only reference; override with -OldRepo)
#      with its pinned editor tree               -> external\upstream-10.0.0.169  (made by ITS tools\bootstrap.ps1 -> use -PrepareUpstream)
#      optional: its branded overlay tree        -> build\app  (made by ITS tools\build.ps1 -> build.ps1 -Overlay)
#   3. a font cache of an installed editor app   -> build\fonts-cache  (AllFonts.js, font_selection.bin, thumbnails)
#      AllFonts.js holds absolute font paths of THIS PC, so it must be copied again on every PC (the shell has no generator yet).
param(
  [string]$OldRepo = '',
  [switch]$CheckOnly,
  [switch]$PrepareUpstream
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = $PSScriptRoot
Set-Location $root
if ($OldRepo -eq '') { $OldRepo = Join-Path (Split-Path $root -Parent) 'daylight-office-family' }
$UpVer = '10.0.0.169'
$problems = New-Object System.Collections.ArrayList
function Step([string]$m) { Write-Host ''; Write-Host "== $m" }
function Ok([string]$m)   { Write-Host "  ok:      $m" }
function Todo([string]$m) { Write-Host "  missing: $m"; [void]$problems.Add($m) }
function Say([string]$m)  { Write-Host "  $m" }

Write-Host ('Daylight Office (Electron shell) bootstrap' + $(if ($CheckOnly) { '  [check only]' } else { '' }))
if (-not [Environment]::Is64BitOperatingSystem) { throw 'Windows x64 is required.' }

# ---- 1. tools -----------------------------------------------------------------------------------------------
Step '1. tools'
$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
if ($node) {
  $nv = (& node --version).Trim()
  if ([int]($nv.TrimStart('v').Split('.')[0]) -ge 20) { Ok "node $nv" } else { Todo "node 20 or newer (found $nv): https://nodejs.org/" }
} else { Todo 'node 20 or newer: https://nodejs.org/  (winget install OpenJS.NodeJS.LTS)' }
if ($npm) { Ok 'npm' } else { Todo 'npm (comes with Node.js)' }
if (Get-Command git -ErrorAction SilentlyContinue) { Ok (& git --version) } else { Say 'git not found (only needed to clone / commit): https://git-scm.com/download/win' }

# ---- 2. npm packages (Electron) ----------------------------------------------------------------------------------
Step '2. app\node_modules (Electron)'
$app = Join-Path $root 'app'
$electron = Join-Path $app 'node_modules\electron\dist\electron.exe'
if (Test-Path $electron) { Ok 'electron.exe present' }
elseif ($CheckOnly) { Todo 'app\node_modules (run bootstrap.ps1 without -CheckOnly)' }
elseif ($npm) {
  Say 'npm ci in app\ ...'
  Push-Location $app
  try { & npm ci --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw "npm ci failed ($LASTEXITCODE)" } } finally { Pop-Location }
  if (Test-Path $electron) { Ok 'electron.exe installed' } else { Todo 'electron.exe was not installed (look at the npm output above)' }
} else { Todo 'app\node_modules (needs npm)' }

# ---- 3. old repo and its editor tree ------------------------------------------------------------------------------
Step '3. editor tree (from the old repo, read-only)'
$upStock = Join-Path $OldRepo "external\upstream-$UpVer"
$upOver = Join-Path $OldRepo 'build\app'
if (-not (Test-Path (Join-Path $OldRepo 'tools\bootstrap.ps1'))) {
  Todo "old repo not found at $OldRepo (git clone https://github.com/jejezz/daylight-office-family next to this repo, or pass -OldRepo)"
} else {
  Ok "old repo: $OldRepo"
  if (Test-Path (Join-Path $upStock 'converter\x2t.exe')) { Ok "stock tree: $upStock" }
  elseif ($PrepareUpstream -and -not $CheckOnly) {
    Say 'running the old repo bootstrap (downloads and verifies the pinned installer, about 300 MB; writes only into its git-ignored external\) ...'
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $OldRepo 'tools\bootstrap.ps1')
    if ($LASTEXITCODE -ne 0) { throw "old repo bootstrap failed ($LASTEXITCODE)" }
    if (Test-Path (Join-Path $upStock 'converter\x2t.exe')) { Ok "stock tree: $upStock" } else { Todo "stock tree still missing: $upStock" }
  } else { Todo "stock tree $upStock (run: bootstrap.ps1 -PrepareUpstream)" }
  if (Test-Path (Join-Path $upOver 'editors\web-apps')) { Ok "overlay tree (branded, optional): $upOver" }
  else { Say 'overlay tree not built (optional; run.ps1 then uses the stock tree). Build it with: build.ps1 -Overlay' }
}

# ---- 4. font cache ------------------------------------------------------------------------------------------------
Step '4. build\fonts-cache (AllFonts.js of THIS PC)'
$cache = Join-Path $root 'build\fonts-cache'
if ((Test-Path (Join-Path $cache 'AllFonts.js')) -and (Test-Path (Join-Path $cache 'font_selection.bin'))) { Ok 'font cache present' }
else {
  $cands = @('ONLYOFFICE', 'Daylight', 'DAYLIGHTOF') | ForEach-Object { Join-Path $env:LOCALAPPDATA "$_\DesktopEditors\data\fonts" }
  $src = $cands | Where-Object { (Test-Path (Join-Path $_ 'AllFonts.js')) -and (Test-Path (Join-Path $_ 'font_selection.bin')) } | Select-Object -First 1
  if ($src -and -not $CheckOnly) {
    New-Item -ItemType Directory -Force $cache | Out-Null
    Copy-Item (Join-Path $src '*') $cache -Force
    Ok "copied from $src"
  } elseif ($src) { Todo "font cache (found at $src; run bootstrap.ps1 without -CheckOnly)" }
  else {
    Todo 'font cache: install an ONLYOFFICE / Daylight desktop editor once, open any document (this makes the cache), then run bootstrap.ps1 again'
  }
}

# ---- result -------------------------------------------------------------------------------------------------------
Write-Host ''
if ($problems.Count -eq 0) { Write-Host 'READY. Next: build.ps1 (checks), run.ps1 (start screen).' }
else { Write-Host ('NOT READY: ' + $problems.Count + ' item(s) missing (listed above).'); exit 1 }
