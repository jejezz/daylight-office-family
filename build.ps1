# "Build" of the Electron shell: there is nothing to compile, so this makes the checkout ready to run and proves it works.
# ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1            # npm packages, syntax check, headless checks (no window)
#   powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 -Overlay   # also (re)build the branded editor tree in the OLD repo
#   powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1 -SkipTests # npm packages and syntax check only
#
# Steps: 1 npm ci when app\node_modules is missing or older than package-lock.json   2 node --check of every app\*.js
#        3 headless checks (tools\*-check.js, icons in sync; every one must print ALL PASS)   4 -Overlay: old repo tools\build.ps1
# No application window is opened. The overlay step writes only into the old repo's git-ignored build\ (its own build script).
param(
  [string]$OldRepo = '',
  [switch]$Overlay,
  [switch]$SkipTests
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location $root
if ($OldRepo -eq '') { $OldRepo = Join-Path (Split-Path $root -Parent) 'daylight-office-family' }
function Step([string]$m) { Write-Host ''; Write-Host "== $m" }
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { throw 'node not found: run bootstrap.ps1 first' }
$app = Join-Path $root 'app'

# ---- 1. npm packages ----
Step '1. npm packages'
$electron = Join-Path $app 'node_modules\electron\dist\electron.exe'
$lock = Join-Path $app 'package-lock.json'
$stamp = Join-Path $app 'node_modules\.package-lock.json'
$stale = (-not (Test-Path $electron)) -or ((Test-Path $stamp) -and (Test-Path $lock) -and ((Get-Item $lock).LastWriteTime -gt (Get-Item $stamp).LastWriteTime.AddMinutes(1)))
if ($stale) {
  Push-Location $app
  try { & npm ci --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { throw "npm ci failed ($LASTEXITCODE)" } } finally { Pop-Location }
} else { Write-Host '  up to date' }

# ---- 2. syntax ----
Step '2. syntax check (node --check)'
$bad = 0
foreach ($f in Get-ChildItem $app -Filter *.js -File) {
  & node --check $f.FullName 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Host ('  FAIL ' + $f.Name); $bad++ }
}
if ($bad -gt 0) { throw "$bad file(s) with syntax errors" }
Write-Host '  ok'

# ---- 3. headless checks ----
if (-not $SkipTests) {
  Step '3. headless checks (no window)'
  $fonts = Join-Path $root 'build\fonts-own\AllFonts.js'
  $checks = @('start-check.js', 'start-page-check.js', 'about-check.js', 'spell-check.js', 'frozen-check.js', 'fonts-gen-check.js')
  $failed = @()
  foreach ($c in $checks) {
    Write-Host ('  ' + $c) -NoNewline
    $out = & node (Join-Path $root "tools\$c") 2>&1
    if ($LASTEXITCODE -eq 0 -and (($out | Select-Object -Last 1) -match 'ALL PASS')) { Write-Host '  ALL PASS' }
    else { Write-Host '  FAILED'; $failed += $c; ($out | Where-Object { $_ -match 'FAIL' } | Select-Object -First 8) | ForEach-Object { Write-Host ('      ' + $_) } }
  }
  & node (Join-Path $root 'tools\gen-start-icons.js') --check | Out-Null
  if ($LASTEXITCODE -eq 0) { Write-Host '  gen-start-icons --check  in sync' } else { Write-Host '  gen-start-icons --check  FAILED (run node tools\gen-start-icons.js)'; $failed += 'gen-start-icons' }
  if (-not (Test-Path $fonts)) { Write-Host '  note: build\fonts-own is missing (bootstrap.ps1 / run.ps1 generate it); some checks and the app need it' }
  if ($failed.Count -gt 0) { throw ('checks failed: ' + ($failed -join ', ')) }
}

# ---- 4. overlay tree ----
if ($Overlay) {
  Step '4. branded editor tree (old repo tools\build.ps1)'
  $ob = Join-Path $OldRepo 'tools\build.ps1'
  if (-not (Test-Path $ob)) { throw "old repo build script not found: $ob" }
  & powershell -NoProfile -ExecutionPolicy Bypass -File $ob
  if ($LASTEXITCODE -ne 0) { throw "old repo build failed ($LASTEXITCODE)" }
}

# ---- environment line for bug reports ----
Step 'environment'
$pkg = Get-Content (Join-Path $app 'package.json') -Raw | ConvertFrom-Json
$treeInfo = 'stock tree'
$overlayInfo = Join-Path $OldRepo 'build\app\BUILD-INFO.txt'
if (Test-Path $overlayInfo) {
  $built = (Get-Content $overlayInfo | Where-Object { $_ -match '^(upstream_version|built_at|repo_commit)=' }) -join ' '
  $treeInfo = 'overlay tree (' + $built + ')'
}
$commit = ''
if (Get-Command git -ErrorAction SilentlyContinue) {
  $commit = (& git -C $root rev-parse --short HEAD 2>$null)
  if ((& git -C $root status --porcelain 2>$null | Where-Object { $_ -notmatch '^\?\?' }).Count -gt 0) { $commit += ' (with uncommitted changes)' }
}
Write-Host ('  shell:  daylight-office-family2 ' + $commit)
Write-Host ('  node:   ' + (& node --version) + '   electron: ' + $pkg.devDependencies.electron + '   windows: ' + [Environment]::OSVersion.Version)
Write-Host ('  editor: ' + $treeInfo)

Write-Host ''
Write-Host 'BUILD OK. Next: run.ps1'
