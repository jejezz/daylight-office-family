# Run the Electron shell (start screen by default). ASCII only (Windows PowerShell 5.1).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1                 # start screen, branded overlay tree when it exists
#   powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1 -Stock          # stock editor tree instead of the overlay tree
#   powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1 -Docx C:\a.docx # open one document (no start screen)
#   powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1 -Theme theme-night -AutoQuit 40
#
# The bridge log of every run is written to build\bridge-log\bridge-<time>.log.
param(
  [string]$Docx = '',
  [string]$Theme = '',
  [string]$AutoQuit = '',
  [string]$OldRepo = '',
  [string]$Upstream = '',   # any upstream-shaped tree; overrides the choice below
  [switch]$Stock            # use the stock tree even when the branded overlay tree exists
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
if ($OldRepo -eq '') { $OldRepo = Join-Path (Split-Path $root -Parent) 'daylight-office-family' }

# ---- preflight: say what is missing instead of failing inside the app ----
$electron = Join-Path $root 'app\node_modules\electron\dist\electron.exe'
if (-not (Test-Path $electron)) { throw 'Electron is not installed: run bootstrap.ps1 (or build.ps1)' }
if (-not (Test-Path (Join-Path $root 'build\fonts-cache\AllFonts.js'))) { throw 'build\fonts-cache is missing: run bootstrap.ps1 (it copies the font cache of an installed editor app)' }

# ---- which editor tree ----
if ($Upstream -eq '') {
  $overlay = Join-Path $OldRepo 'build\app'
  $stockTree = Join-Path $OldRepo 'external\upstream-10.0.0.169'
  if ((-not $Stock) -and (Test-Path (Join-Path $overlay 'editors\web-apps'))) { $Upstream = $overlay }
  elseif (Test-Path (Join-Path $stockTree 'editors\web-apps')) { $Upstream = $stockTree }
  else { throw "no editor tree found under $OldRepo (run bootstrap.ps1 -PrepareUpstream)" }
}
Write-Host ('editor tree: ' + $Upstream)

# ---- hand over to the prototype runner (stops leftover instances of THIS electron, converts, starts) ----
$args2 = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $root 'tools\run-proto.ps1'), '-Upstream', $Upstream)
if ($Docx -ne '') { $args2 += @('-Docx', $Docx) } else { $args2 += '-Start' }
if ($Theme -ne '') { $args2 += @('-Theme', $Theme) }
if ($AutoQuit -ne '') { $args2 += @('-AutoQuit', $AutoQuit) }
& powershell @args2
exit $LASTEXITCODE
