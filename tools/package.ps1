# Builds the installed layout (dist\stage\DaylightOffice) and, unless -StageOnly, the Inno Setup installer in dist\. ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\package.ps1                 # stage + installer
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\package.ps1 -StageOnly      # only the folder (checked by tools\package-check.js)
#   ... -Zip                                                                              # also a portable zip of the staged folder
#
# Layout of the staged folder:
#   DaylightOffice.exe (= electron.exe), Electron runtime files, locales (8 UI languages)
#   resources\app      the shell (app\*.js, start page, assets; no node_modules)
#   resources\office   the editor tree: editors, converter (x2t), dictionaries, fonts, LICENSE.txt, 3DPARTYLICENSE.txt
# Nothing is written into the install folder at run time: documents' work folders, logs, the generated font list and settings go to
# %APPDATA%\Daylight Office (the first start generates the font list for that PC, see app\main.js ensureFonts).
param(
  [string]$Version = '',
  [string]$OfficeTree = '',   # editor tree to ship; default: build\app (branded) when it exists, else external\upstream-10.0.0.169
  [string]$ElectronDist = '', # default: app/node_modules/electron/dist
  [string]$Iscc = '',         # Inno Setup 6 compiler; default: external\innosetup\ISCC.exe
  [switch]$StageOnly,
  [switch]$Zip
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
function Say($m) { Write-Host ('== ' + $m) }
function Copy-Tree($from, $to, $extra) {
  New-Item -ItemType Directory -Force $to | Out-Null
  & robocopy $from $to /E /NFL /NDL /NJH /NJS /NP /R:1 /W:1 @extra | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE): $from -> $to" }
  $global:LASTEXITCODE = 0
}

# ---- inputs ----
$pkg = Get-Content (Join-Path $root 'app\package.json') -Raw | ConvertFrom-Json
if ($Version -eq '') { $Version = $pkg.version }
$electron = if ($ElectronDist -ne '') { $ElectronDist } else { Join-Path $root 'app/node_modules/electron/dist' }
if (-not (Test-Path (Join-Path $electron 'electron.exe'))) { throw 'Electron is not installed: run npm run bootstrap' }
if ($OfficeTree -eq '') {
  # the branded tree (npm run build makes it) when it exists, else the stock tree
  $OfficeTree = Join-Path $root 'build\app'
  if (-not (Test-Path (Join-Path $OfficeTree 'converter\x2t.exe'))) { $OfficeTree = Join-Path $root 'external\upstream-10.0.0.169' }
}
if (-not $OfficeTree -or -not (Test-Path (Join-Path $OfficeTree 'converter\x2t.exe'))) { throw 'no editor tree found (run npm run bootstrap, or pass -OfficeTree)' }
Say ('version ' + $Version + ', editor tree ' + $OfficeTree)

$dist = Join-Path $root 'dist'
$stage = Join-Path $dist 'stage\DaylightOffice'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force $stage | Out-Null

# ---- Electron runtime (only the UI languages the app has) ----
Say 'Electron runtime'
Copy-Tree $electron $stage @('/XD', (Join-Path $electron 'locales'), '/XF', 'default_app.asar')
$keep = @('en-US', 'ko', 'ja', 'zh-CN', 'zh-TW', 'de', 'fr', 'es', 'ru')
New-Item -ItemType Directory -Force (Join-Path $stage 'locales') | Out-Null
foreach ($l in $keep) { Copy-Item (Join-Path $electron "locales\$l.pak") (Join-Path $stage 'locales') -ErrorAction SilentlyContinue }
Rename-Item (Join-Path $stage 'electron.exe') 'DaylightOffice.exe'
# Windows reads the program name from the file description of the exe (Open with, Default apps, Task Manager): brand the COPY (the texts are in tools\brand-exe.js)
Say 'Branding DaylightOffice.exe (description, product name, version, icon)'
& node (Join-Path $root 'tools\brand-exe.js') (Join-Path $stage 'DaylightOffice.exe') $Version
if ($LASTEXITCODE -ne 0) { throw 'branding DaylightOffice.exe failed (npm run bootstrap installs rcedit)' }

# ---- the shell ----
Say 'resources\app'
Copy-Tree (Join-Path $root 'app') (Join-Path $stage 'resources\app') @('/XD', 'node_modules')

# ---- the editor tree ----
Say 'resources\office (editors, converter, dictionaries, fonts) - this takes a while'
$office = Join-Path $stage 'resources\office'
foreach ($d in @('editors', 'converter', 'dictionaries', 'fonts')) {
  if (-not (Test-Path (Join-Path $OfficeTree $d))) { throw "editor tree has no $d folder" }
  Copy-Tree (Join-Path $OfficeTree $d) (Join-Path $office $d) @()
}
foreach ($f in @('LICENSE.txt', '3DPARTYLICENSE.txt', 'daylight-user.css', 'BUILD-INFO.txt')) { if (Test-Path (Join-Path $OfficeTree $f)) { Copy-Item (Join-Path $OfficeTree $f) $office } }
# bundled interface font (Gowun Dodum, SIL OFL) + its licence: the branded tree has them; a stock tree gets them here
$gd = Join-Path $root 'assets\fonts\gowun-dodum'
New-Item -ItemType Directory -Force (Join-Path $office 'fonts') | Out-Null
if (-not (Test-Path (Join-Path $office 'fonts\GowunDodum-Regular.ttf'))) { Copy-Item (Join-Path $gd 'GowunDodum-Regular.ttf') (Join-Path $office 'fonts') }
Copy-Item (Join-Path $gd 'OFL.txt') (Join-Path $office 'fonts\GowunDodum-OFL.txt')

# ---- notices ----
$commit = ''
try { $commit = (& git -C $root rev-parse --short HEAD).Trim() } catch { }
Set-Content -Path (Join-Path $stage 'BUILD-INFO.txt') -Encoding ASCII -Value @(
  ('Daylight Office ' + $Version), ('built ' + (Get-Date -Format 'yyyy-MM-dd HH:mm')), ('shell commit ' + $commit), ('editor tree ' + $OfficeTree))

# ---- check ----
Say 'check'
& node (Join-Path $PSScriptRoot 'package-check.js') $stage
if ($LASTEXITCODE -ne 0) { throw 'package check failed' }
if ($StageOnly) { Say ('staged: ' + $stage); exit 0 }

# ---- installer ----
if ($Iscc -eq '') {
  $Iscc = Join-Path $root 'external\innosetup\ISCC.exe'
}
if (-not (Test-Path $Iscc)) { throw "Inno Setup compiler not found: $Iscc (pass -Iscc)" }
Say 'Inno Setup'
# Inno Setup stops with "path not found" when a source path passes 260 characters (the editor tree has deep plugin folders):
# from a long checkout path (e.g. a worktree) it reads the staged folder through a short junction in %TEMP%.
$src = $stage
$link = ''
if ($stage.Length -gt 90) {
  $link = Join-Path $env:TEMP 'dlstage'
  if (Test-Path $link) { & cmd /c rmdir $link }
  New-Item -ItemType Junction -Path $link -Target $stage | Out-Null
  $src = $link
}
try {
  & $Iscc "/DAppVersion=$Version" "/DSourceDir=$src" "/DOutDir=$dist" (Join-Path $PSScriptRoot 'installer\daylight2.iss')
  if ($LASTEXITCODE -ne 0) { throw "ISCC failed ($LASTEXITCODE)" }
} finally { if ($link -ne '' -and (Test-Path $link)) { & cmd /c rmdir $link } }
if ($Zip) {
  $zip = Join-Path $dist "DaylightOffice-$Version-portable.zip"
  if (Test-Path $zip) { Remove-Item $zip }
  Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip -CompressionLevel Optimal
}
Get-ChildItem $dist -File | Where-Object { $_.Name -ne 'SHA256SUMS.txt' } | ForEach-Object { '{0}  {1}' -f (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower(), $_.Name } | Set-Content (Join-Path $dist 'SHA256SUMS.txt') -Encoding ASCII
Get-ChildItem $dist -File | Select-Object Name, @{n = 'MB'; e = { [math]::Round($_.Length / 1MB, 1) } }
