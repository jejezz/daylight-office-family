# Experiment: docx -> Editor.bin using x2t.exe as a child process (ASCII only, PS 5.1).
# Usage: powershell -File tools\x2t-docx-to-bin.ps1 [-Docx path] [-Out build\x2t-out]
param(
  [string]$Docx = "",
  [string]$Out = ""
)
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here
$old = Join-Path (Split-Path -Parent $root) "daylight-office-family"
$up = Join-Path $old "external\upstream-10.0.0.169"
$x2t = Join-Path $up "converter\x2t.exe"
$themes = Join-Path $up "editors\sdkjs\slide\themes"
$fonts = Join-Path $root "build\fonts-cache"
if ($Docx -eq "") { $Docx = Join-Path $old "tests\data\hello.docx" }
if ($Out -eq "") { $Out = Join-Path $root "build\x2t-out" }
foreach ($p in @($x2t, $themes, $Docx, (Join-Path $fonts "font_selection.bin"))) {
  if (-not (Test-Path $p)) { throw "missing: $p" }
}
$tmp = Join-Path $Out "tmp"
New-Item -ItemType Directory -Force $tmp | Out-Null
$bin = Join-Path $Out "Editor.bin"
if (Test-Path $bin) { Remove-Item $bin -Force }
# 0x2001 = AVS_OFFICESTUDIO_FILE_CANVAS_WORD = 8193
$xml = @"
<?xml version="1.0" encoding="utf-8"?>
<TaskQueueDataConvert>
<m_sFileFrom>$Docx</m_sFileFrom>
<m_sFileTo>$bin</m_sFileTo>
<m_nFormatTo>8193</m_nFormatTo>
<m_sThemeDir>$themes</m_sThemeDir>
<m_bDontSaveAdditional>true</m_bDontSaveAdditional>
<m_sFontDir>$fonts</m_sFontDir>
<m_sTempDir>$tmp</m_sTempDir>
</TaskQueueDataConvert>
"@
$xmlPath = Join-Path $Out "params.xml"
[System.IO.File]::WriteAllText($xmlPath, $xml, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "x2t: $x2t"
$p = Start-Process -FilePath $x2t -ArgumentList ('"' + $xmlPath + '"') -NoNewWindow -Wait -PassThru
Write-Host ("exit code: " + $p.ExitCode)
if (Test-Path $bin) { Get-Item $bin | Format-List FullName, Length } else { Write-Host "Editor.bin NOT created" }
Get-ChildItem $Out -Recurse | Select-Object FullName, Length | Format-Table -AutoSize
