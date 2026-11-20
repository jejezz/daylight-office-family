# Makes the installer: checks the prerequisites, runs the headless checks, builds the installed layout and compiles the Inno Setup installer.
# ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1                   # checks + installer  -> dist\DaylightOffice-Setup-<version>.exe
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1-Version 0.2.0      # another version number (default: app\package.json)
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1-CheckOnly          # only report what is missing (nothing is built)
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1-SkipTests          # no headless checks (build.js --skip-tests: syntax only)
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1-StageOnly          # only dist\stage\DaylightOffice (no installer)
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1-Zip                # also dist\DaylightOffice-<version>-portable.zip
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1-Overlay            # rebuild the branded editor tree in the old repo first
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools/distro.ps1-KeepStage          # keep dist\stage after the build (1 GB, deleted by default)
#
# Needs (npm run bootstrap prepares them): Node, app\node_modules\electron, the old repo next to this one with the editor tree
# (build\app = branded overlay, else external\upstream-10.0.0.169) and its Inno Setup (external\innosetup\ISCC.exe).
# The work itself is done by tools\package.ps1 (layout, Inno Setup script tools\installer\daylight2.iss, tools\package-check.js).
# No application window is opened. Takes about 5 to 10 minutes (copying 1 GB, compressing it).
param(
  [string]$Version = '',
  [string]$OldRepo = '',
  [string]$OfficeTree = '',   # editor tree to ship (default: decided by tools\package.ps1)
  [switch]$CheckOnly,
  [switch]$SkipTests,
  [switch]$StageOnly,
  [switch]$Zip,
  [switch]$Overlay,
  [switch]$KeepStage
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent   # repo root (this file lives in tools/)
Set-Location $root
function Step([string]$m) { Write-Host ''; Write-Host "== $m" }
$problems = New-Object System.Collections.ArrayList
function Ok([string]$m) { Write-Host ('  ok    ' + $m) }
function Todo([string]$m) { Write-Host ('  TODO  ' + $m); [void]$problems.Add($m) }

# the old repo sits next to this one; from a worktree (.claude\worktrees\<name>) walk up until it is found
if ($OldRepo -eq '') {
  $d = $root
  while ($d -and -not $OldRepo) {
    $p = Split-Path $d -Parent
    if (-not $p) { break }   # reached the drive root: no old repo (it is optional)
    $c = Join-Path $p 'daylight-office-family'
    if (Test-Path (Join-Path $c 'tools')) { $OldRepo = $c }
    $d = $p
  }
}

# ---- 1. prerequisites ----
Step '1. prerequisites'
if (Get-Command node -ErrorAction SilentlyContinue) { Ok ('node ' + (& node --version)) } else { Todo 'node not found (run npm run bootstrap)' }
$electron = Join-Path $root 'app\node_modules\electron\dist\electron.exe'
if (Test-Path $electron) { Ok 'electron (app\node_modules)' } else { Todo 'Electron is not installed (run npm run bootstrap)' }
if ($OldRepo -ne '' -and (Test-Path $OldRepo)) { Ok ('old repo (optional, for the branded tree) ' + $OldRepo) } else { Write-Host '  note  no old repo: the stock (not branded) editor tree is shipped'; $OldRepo = '' }
if ($OfficeTree -eq '') {
  # branded overlay tree of the old repo when it exists, else our own external\upstream-*, else one the old repo made earlier
  $cands = @($(if ($OldRepo) { Join-Path $OldRepo 'build\app' }), (Join-Path $root 'external\upstream-10.0.0.169'), $(if ($OldRepo) { Join-Path $OldRepo 'external\upstream-10.0.0.169' })) | Where-Object { $_ }
  $OfficeTree = $cands | Where-Object { (Test-Path (Join-Path $_ 'editors\web-apps')) -and (Test-Path (Join-Path $_ 'converter\x2t.exe')) } | Select-Object -First 1
}
if ($OfficeTree -and (Test-Path (Join-Path $OfficeTree 'converter\x2t.exe'))) {
  $kind = if ($OfficeTree -like '*\build\app') { 'branded overlay tree' } else { 'stock tree (not branded)' }
  Ok ('editor tree: ' + $OfficeTree + '  [' + $kind + ']')
} elseif (-not $Overlay) { Todo 'no editor tree (npm run bootstrap -- --prepare-upstream, or npm run build -- --overlay, or -OfficeTree <folder>)' }
$iscc = Join-Path $root 'external\innosetup\ISCC.exe'
if (-not (Test-Path $iscc) -and $OldRepo) { $iscc = Join-Path $OldRepo 'external\innosetup\ISCC.exe' }
if ($StageOnly -or (Test-Path $iscc)) { Ok ('Inno Setup ' + $iscc) } else { Todo 'Inno Setup compiler missing (npm run distro downloads it into external\innosetup)' }
$pkg = Get-Content (Join-Path $root 'app\package.json') -Raw | ConvertFrom-Json
if ($Version -eq '') { $Version = $pkg.version }
Ok ('version ' + $Version)
$brand = Get-Content (Join-Path $root 'app\brand.json') -Raw | ConvertFrom-Json
Write-Host ('  note  About screen says "modified ' + $brand.modified + '" (app\brand.json): update it for a release')
$free = [math]::Round((Get-PSDrive -Name ((Split-Path $root -Qualifier).TrimEnd(':'))).Free / 1GB, 1)
if ($free -lt 3) { Todo ('free disk space ' + $free + ' GB; the stage needs about 1 GB and the installer 0.3 GB') } else { Ok ('free disk space ' + $free + ' GB') }
if ($problems.Count -gt 0) { Write-Host ''; Write-Host ('NOT READY: ' + $problems.Count + ' item(s) missing (listed above).'); exit 1 }
if ($CheckOnly) { Write-Host ''; Write-Host 'READY. Run tools/distro.ps1 without -CheckOnly to build the installer.'; exit 0 }

# ---- 2. optional overlay tree, checks ----
$buildArgs = @((Join-Path $root 'scripts\build.js'))
if ($OldRepo) { $buildArgs += @('--old-repo', $OldRepo) }
if ($Overlay) { $buildArgs += '--overlay' }
if ($SkipTests) { $buildArgs += '--skip-tests' }
Step ('2. scripts\build.js ' + $(if ($SkipTests) { '(syntax only)' } else { '(syntax + headless checks)' }) + $(if ($Overlay) { ' + overlay tree' } else { '' }))
& node @buildArgs
if ($LASTEXITCODE -ne 0) { throw 'build failed: fix the checks before making an installer' }
if ($OfficeTree -eq '' -and $OldRepo) { $OfficeTree = Join-Path $OldRepo 'build\app' } # the overlay step just made it

# ---- 3. layout + installer ----
Step '3. tools\package.ps1'
$pa = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $root 'tools\package.ps1'), '-Version', $Version, '-OfficeTree', $OfficeTree)
if ($OldRepo) { $pa += @('-OldRepo', $OldRepo) }
if ($StageOnly) { $pa += '-StageOnly' }
if ($Zip) { $pa += '-Zip' }
$t0 = Get-Date
& powershell @pa
if ($LASTEXITCODE -ne 0) { throw 'tools\package.ps1 failed' }

# ---- 4. result ----
$dist = Join-Path $root 'dist'
$stage = Join-Path $dist 'stage'
if (-not $StageOnly -and -not $KeepStage -and (Test-Path $stage)) { Remove-Item $stage -Recurse -Force; Write-Host '  (dist\stage deleted; -KeepStage keeps it)' }
Step ('done in ' + [math]::Round(((Get-Date) - $t0).TotalMinutes, 1) + ' min')
if ($StageOnly) { Write-Host ('staged folder: ' + (Join-Path $stage 'DaylightOffice')) }
else {
  $exe = Join-Path $dist ('DaylightOffice-Setup-' + $Version + '.exe')
  if (-not (Test-Path $exe)) { throw "installer not found: $exe" }
  Write-Host ('installer: ' + $exe + '  (' + [math]::Round((Get-Item $exe).Length / 1MB, 1) + ' MB)')
  Write-Host ('sha256:    ' + (Get-FileHash $exe -Algorithm SHA256).Hash.ToLower())
  Write-Host 'Try it on a clean PC / VM first: install, start (first start makes the font list, about 15 s), open a document and a PDF.'
}
