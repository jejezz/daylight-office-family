; Daylight Office (Electron shell) installer. Built by tools\package.ps1 (passes AppVersion, SourceDir = dist\stage\DaylightOffice, OutDir).
; Per-user install by default (no administrator rights needed). Settings, recent files, the generated font list and logs live in
; %APPDATA%\Daylight Office and are never touched by install, upgrade or uninstall (nothing is written into the install folder).
#ifndef AppVersion
  #define AppVersion "0.3.0"
#endif
#ifndef SourceDir
  #define SourceDir "..\..\dist\stage\DaylightOffice"
#endif
#ifndef OutDir
  #define OutDir "..\..\dist"
#endif
#define AppName "Daylight Office"
; the name inside a settings link (ms-settings:defaultapps?registeredAppUser=...)
#define AppNameUrl "Daylight%20Office"
#define AppExe "DaylightOffice.exe"

[Setup]
; the AppId of the Qt/CEF generation is NOT reused: both can be installed side by side while the new shell is being proven
AppId={{3C6E9A52-8B1D-4F07-A6D4-5E2B7C91F0A8}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Daylight family edition
DefaultDirName={autopf}\Daylight Office
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutDir}
OutputBaseFilename=DaylightOffice-Setup-{#AppVersion}
Compression=lzma2/normal
SolidCompression=yes
SetupIconFile={#SourceDir}\resources\app\assets\app.ico
UninstallDisplayIcon={app}\resources\app\assets\app.ico
LicenseFile={#SourceDir}\resources\office\LICENSE.txt
InfoBeforeFile={#SourceDir}\resources\app\NOTICE.txt
WizardStyle=modern
CloseApplications=yes
; tells Explorer at the end of setup / uninstall that the associations changed, so the file icons are redrawn
ChangesAssociations=yes

[Languages]
Name: "korean"; MessagesFile: "compiler:Languages\Korean.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
korean.AssocGroup=파일 형식 연결
english.AssocGroup=File type associations
korean.AssocParent=고른 형식을 {#AppName}(으)로 열 수 있게 등록 (기본 프로그램은 바꾸지 않음)
english.AssocParent=Register {#AppName} to open the types you pick (the default program is not changed)
korean.AssocDocx=Word 문서 (.docx)
english.AssocDocx=Word document (.docx)
korean.AssocDoc=Word 97-2003 문서 (.doc)
english.AssocDoc=Word 97-2003 document (.doc)
korean.AssocOdt=OpenDocument 텍스트 (.odt)
english.AssocOdt=OpenDocument text (.odt)
korean.AssocRtf=서식 있는 텍스트 (.rtf)
english.AssocRtf=Rich Text Format (.rtf)
korean.AssocXlsx=Excel 통합 문서 (.xlsx)
english.AssocXlsx=Excel workbook (.xlsx)
korean.AssocXls=Excel 97-2003 통합 문서 (.xls)
english.AssocXls=Excel 97-2003 workbook (.xls)
korean.AssocOds=OpenDocument 스프레드시트 (.ods)
english.AssocOds=OpenDocument spreadsheet (.ods)
korean.AssocPptx=PowerPoint 프레젠테이션 (.pptx)
english.AssocPptx=PowerPoint presentation (.pptx)
korean.AssocPpt=PowerPoint 97-2003 프레젠테이션 (.ppt)
english.AssocPpt=PowerPoint 97-2003 presentation (.ppt)
korean.AssocOdp=OpenDocument 프레젠테이션 (.odp)
english.AssocOdp=OpenDocument presentation (.odp)
korean.AssocPdf=PDF 문서 (.pdf)
english.AssocPdf=PDF document (.pdf)
korean.AssocHwp=한글 문서 (.hwp) - 변환한 사본으로 열기, 저장은 DOCX/PDF
english.AssocHwp=Hangul document (.hwp) - opened as a converted copy, saved as DOCX/PDF
korean.AssocHwpx=한글 문서 (.hwpx) - 변환한 사본으로 열기, 저장은 DOCX/PDF
english.AssocHwpx=Hangul document (.hwpx) - opened as a converted copy, saved as DOCX/PDF
korean.AssocInfoTitle=파일 형식 연결에 대해
english.AssocInfoTitle=About file type associations
korean.AssocInfoSub=다음 화면에서 고르는 항목이 컴퓨터에 하는 일
english.AssocInfoSub=What the choices on the next page do to your computer
korean.AssocInfoLead=아래 설명을 끝까지 읽은 뒤 [다음]을 누르세요.
english.AssocInfoLead=Please read all of this, then click Next.
korean.AssocInfoBody=다음 화면에서 연결할 파일 형식을 고릅니다. 고른 형식에 대해서만 아래 두 가지를 등록합니다.%n%n  1. 파일을 마우스 오른쪽 단추로 눌렀을 때의 “연결 프로그램” 목록에 {#AppName} 추가%n  2. Windows 설정의 “기본 앱” 목록에 {#AppName} 추가 (설정에서 기본 프로그램으로 고르려면 필요합니다)%n%nWindows는 설치 프로그램이 기본 프로그램을 직접 바꾸지 못하게 합니다. 설치가 끝난 뒤 Windows 설정에서 사용자가 직접 한 번 골라야 하며, 그 방법은 설치가 끝날 때 안내합니다.%n%n프로그램을 제거하면 등록 항목이 모두 지워집니다.
english.AssocInfoBody=On the next page you pick the file types to connect. For the types you pick, and only for them, this installer registers two things:%n%n  1. {#AppName} in the "Open with" list you get when you right-click a file%n  2. {#AppName} in the "Default apps" list of Windows Settings (needed to choose it as the default program there)%n%nWindows does not let an installer change the default program. After the installation you choose it yourself once in Windows Settings; the last page explains how.%n%nUninstalling removes all these entries.
korean.DefaultsTitle=기본 프로그램 설정 안내
english.DefaultsTitle=Setting the default program
korean.DefaultsSub=Windows 설정에서 한 번 더 고르셔야 합니다
english.DefaultsSub=One more step in Windows Settings
korean.DefaultsLead=아래 설명을 읽고, 다음 화면에서 Windows 설정을 열어 주세요.
english.DefaultsLead=Please read this, then let the next page open Windows Settings.
korean.DefaultsBody={#AppName}을(를) 고른 형식의 “연결 프로그램”과 Windows “기본 앱” 목록에 등록했습니다. 아직 기본 프로그램은 바뀌지 않았습니다. 더블클릭했을 때 {#AppName}(으)로 열리게 하려면 Windows 설정에서 직접 한 번 고르셔야 합니다.%n%n[다음]을 누르고 [마침]을 누르면 Windows 설정이 열립니다(확인란을 그대로 두세요). 열리면:%n  1. “{#AppName}” 페이지 맨 위의 “기본값 설정”을 누르면 고른 형식이 한 번에 바뀝니다.%n  2. 형식을 하나씩 바꾸려면 목록에서 형식(예: .docx)을 눌러 {#AppName}을(를) 고르세요.%n%n놓쳐도 괜찮습니다. {#AppName} 시작 화면의 설정(톱니바퀴) → “기본 앱 설정 안내”에서 언제든 다시 할 수 있습니다.
english.DefaultsBody={#AppName} is registered in the "Open with" and "Default apps" lists for the types you picked. The default program is not changed yet: for a double-click to open files in {#AppName}, you choose it yourself once in Windows Settings.%n%nWindows Settings opens when you finish (leave the check box on). Then:%n  1. On the "{#AppName}" page, "Set default" at the top switches all the types you picked at once.%n  2. To change types one by one, click a type in the list (for example .docx) and choose {#AppName}.%n%nIt is fine if you miss this: on the start screen of {#AppName}, Settings (the gear) > "Default apps" shows it again at any time.
korean.CapDescription=문서·스프레드시트·프레젠테이션·PDF 편집기
english.CapDescription=Editor for documents, spreadsheets, presentations and PDF
korean.OpenDefaultApps=Windows 기본 앱 설정 열기 (고른 형식을 {#AppName}(으)로 열려면 필요합니다)
english.OpenDefaultApps=Open the Windows default apps settings (needed to open the types you picked in {#AppName})

; the type name Explorer shows in its "Type" column for a file opened by Daylight Office (default value of the ProgID)
korean.TypeDocx=Word 문서
english.TypeDocx=Word document
korean.TypeDoc=Word 97-2003 문서
english.TypeDoc=Word 97-2003 document
korean.TypeOdt=OpenDocument 텍스트
english.TypeOdt=OpenDocument text
korean.TypeRtf=서식 있는 텍스트
english.TypeRtf=Rich Text Format
korean.TypeXlsx=Excel 통합 문서
english.TypeXlsx=Excel workbook
korean.TypeXls=Excel 97-2003 통합 문서
english.TypeXls=Excel 97-2003 workbook
korean.TypeOds=OpenDocument 스프레드시트
english.TypeOds=OpenDocument spreadsheet
korean.TypePptx=PowerPoint 프레젠테이션
english.TypePptx=PowerPoint presentation
korean.TypePpt=PowerPoint 97-2003 프레젠테이션
english.TypePpt=PowerPoint 97-2003 presentation
korean.TypeOdp=OpenDocument 프레젠테이션
english.TypeOdp=OpenDocument presentation
korean.TypePdf=PDF 문서
english.TypePdf=PDF document
korean.TypeHwp=한글 문서
english.TypeHwp=Hangul document
korean.TypeHwpx=한글 문서 (HWPX)
english.TypeHwpx=Hangul document (HWPX)

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
; One task per file type: each can be switched on or off by itself ("assoc" is the parent: it switches all of them). Only the
; "Open with" list is filled in, the default program of a type stays the user's choice in Windows Settings (Windows does not let
; an installer take it over).
Name: "assoc"; Description: "{cm:AssocParent}"; GroupDescription: "{cm:AssocGroup}"; Flags: unchecked
Name: "assoc\docx"; Description: "{cm:AssocDocx}"; Flags: unchecked
Name: "assoc\doc"; Description: "{cm:AssocDoc}"; Flags: unchecked
Name: "assoc\odt"; Description: "{cm:AssocOdt}"; Flags: unchecked
Name: "assoc\rtf"; Description: "{cm:AssocRtf}"; Flags: unchecked
Name: "assoc\xlsx"; Description: "{cm:AssocXlsx}"; Flags: unchecked
Name: "assoc\xls"; Description: "{cm:AssocXls}"; Flags: unchecked
Name: "assoc\ods"; Description: "{cm:AssocOds}"; Flags: unchecked
Name: "assoc\pptx"; Description: "{cm:AssocPptx}"; Flags: unchecked
Name: "assoc\ppt"; Description: "{cm:AssocPpt}"; Flags: unchecked
Name: "assoc\odp"; Description: "{cm:AssocOdp}"; Flags: unchecked
Name: "assoc\pdf"; Description: "{cm:AssocPdf}"; Flags: unchecked
Name: "assoc\hwp"; Description: "{cm:AssocHwp}"; Flags: unchecked
Name: "assoc\hwpx"; Description: "{cm:AssocHwpx}"; Flags: unchecked

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Excludes: "unins000.*"; Flags: recursesubdirs createallsubdirs ignoreversion
; licence of the icons of the start screen next to the other licences
Source: "{#SourceDir}\resources\app\assets\icons\phosphor\LICENSE.txt"; DestDir: "{app}\licenses"; DestName: "phosphor-LICENSE.txt"; Flags: ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\resources\app\assets\app.ico"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\resources\app\assets\app.ico"; Tasks: desktopicon

[Registry]
; ProgID and "Open with" entries only; the default program stays the user's choice. Formats the shell opens: see KINDS in app\main.js.
; One ProgID per extension (Daylight2.<ext>), each with its own type name and icon (app\assets\filetypes\<ext>.ico, made by
; tools/gen-file-icons.py): Explorer draws a file with the DefaultIcon of the ProgID that opens it, so with the single ProgID of before
; every document had the same icon. The icon shows as soon as Daylight Office is the default program of the type.
; FriendlyAppName is the name Windows shows in "Open with" / "Choose a default app": without it, it reads the file description of the
; exe (which is still "Electron" until the exe is branded, see tools/package.ps1).
Root: HKA; Subkey: "Software\Classes\Daylight2.docx"; ValueType: string; ValueData: "{cm:TypeDocx}"; Flags: uninsdeletekey; Tasks: assoc\docx
Root: HKA; Subkey: "Software\Classes\Daylight2.docx\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\docx.ico"; Tasks: assoc\docx
Root: HKA; Subkey: "Software\Classes\Daylight2.docx\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\docx
Root: HKA; Subkey: "Software\Classes\Daylight2.docx\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\docx
Root: HKA; Subkey: "Software\Classes\Daylight2.doc"; ValueType: string; ValueData: "{cm:TypeDoc}"; Flags: uninsdeletekey; Tasks: assoc\doc
Root: HKA; Subkey: "Software\Classes\Daylight2.doc\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\doc.ico"; Tasks: assoc\doc
Root: HKA; Subkey: "Software\Classes\Daylight2.doc\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\doc
Root: HKA; Subkey: "Software\Classes\Daylight2.doc\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\doc
Root: HKA; Subkey: "Software\Classes\Daylight2.odt"; ValueType: string; ValueData: "{cm:TypeOdt}"; Flags: uninsdeletekey; Tasks: assoc\odt
Root: HKA; Subkey: "Software\Classes\Daylight2.odt\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\odt.ico"; Tasks: assoc\odt
Root: HKA; Subkey: "Software\Classes\Daylight2.odt\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\odt
Root: HKA; Subkey: "Software\Classes\Daylight2.odt\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\odt
Root: HKA; Subkey: "Software\Classes\Daylight2.rtf"; ValueType: string; ValueData: "{cm:TypeRtf}"; Flags: uninsdeletekey; Tasks: assoc\rtf
Root: HKA; Subkey: "Software\Classes\Daylight2.rtf\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\rtf.ico"; Tasks: assoc\rtf
Root: HKA; Subkey: "Software\Classes\Daylight2.rtf\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\rtf
Root: HKA; Subkey: "Software\Classes\Daylight2.rtf\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\rtf
Root: HKA; Subkey: "Software\Classes\Daylight2.xlsx"; ValueType: string; ValueData: "{cm:TypeXlsx}"; Flags: uninsdeletekey; Tasks: assoc\xlsx
Root: HKA; Subkey: "Software\Classes\Daylight2.xlsx\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\xlsx.ico"; Tasks: assoc\xlsx
Root: HKA; Subkey: "Software\Classes\Daylight2.xlsx\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\xlsx
Root: HKA; Subkey: "Software\Classes\Daylight2.xlsx\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\xlsx
Root: HKA; Subkey: "Software\Classes\Daylight2.xls"; ValueType: string; ValueData: "{cm:TypeXls}"; Flags: uninsdeletekey; Tasks: assoc\xls
Root: HKA; Subkey: "Software\Classes\Daylight2.xls\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\xls.ico"; Tasks: assoc\xls
Root: HKA; Subkey: "Software\Classes\Daylight2.xls\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\xls
Root: HKA; Subkey: "Software\Classes\Daylight2.xls\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\xls
Root: HKA; Subkey: "Software\Classes\Daylight2.ods"; ValueType: string; ValueData: "{cm:TypeOds}"; Flags: uninsdeletekey; Tasks: assoc\ods
Root: HKA; Subkey: "Software\Classes\Daylight2.ods\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\ods.ico"; Tasks: assoc\ods
Root: HKA; Subkey: "Software\Classes\Daylight2.ods\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\ods
Root: HKA; Subkey: "Software\Classes\Daylight2.ods\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\ods
Root: HKA; Subkey: "Software\Classes\Daylight2.pptx"; ValueType: string; ValueData: "{cm:TypePptx}"; Flags: uninsdeletekey; Tasks: assoc\pptx
Root: HKA; Subkey: "Software\Classes\Daylight2.pptx\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\pptx.ico"; Tasks: assoc\pptx
Root: HKA; Subkey: "Software\Classes\Daylight2.pptx\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\pptx
Root: HKA; Subkey: "Software\Classes\Daylight2.pptx\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\pptx
Root: HKA; Subkey: "Software\Classes\Daylight2.ppt"; ValueType: string; ValueData: "{cm:TypePpt}"; Flags: uninsdeletekey; Tasks: assoc\ppt
Root: HKA; Subkey: "Software\Classes\Daylight2.ppt\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\ppt.ico"; Tasks: assoc\ppt
Root: HKA; Subkey: "Software\Classes\Daylight2.ppt\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\ppt
Root: HKA; Subkey: "Software\Classes\Daylight2.ppt\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\ppt
Root: HKA; Subkey: "Software\Classes\Daylight2.odp"; ValueType: string; ValueData: "{cm:TypeOdp}"; Flags: uninsdeletekey; Tasks: assoc\odp
Root: HKA; Subkey: "Software\Classes\Daylight2.odp\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\odp.ico"; Tasks: assoc\odp
Root: HKA; Subkey: "Software\Classes\Daylight2.odp\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\odp
Root: HKA; Subkey: "Software\Classes\Daylight2.odp\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\odp
Root: HKA; Subkey: "Software\Classes\Daylight2.pdf"; ValueType: string; ValueData: "{cm:TypePdf}"; Flags: uninsdeletekey; Tasks: assoc\pdf
Root: HKA; Subkey: "Software\Classes\Daylight2.pdf\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\pdf.ico"; Tasks: assoc\pdf
Root: HKA; Subkey: "Software\Classes\Daylight2.pdf\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\pdf
Root: HKA; Subkey: "Software\Classes\Daylight2.pdf\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\pdf
Root: HKA; Subkey: "Software\Classes\Daylight2.hwp"; ValueType: string; ValueData: "{cm:TypeHwp}"; Flags: uninsdeletekey; Tasks: assoc\hwp
Root: HKA; Subkey: "Software\Classes\Daylight2.hwp\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\hwp.ico"; Tasks: assoc\hwp
Root: HKA; Subkey: "Software\Classes\Daylight2.hwp\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\hwp
Root: HKA; Subkey: "Software\Classes\Daylight2.hwp\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\hwp
Root: HKA; Subkey: "Software\Classes\Daylight2.hwpx"; ValueType: string; ValueData: "{cm:TypeHwpx}"; Flags: uninsdeletekey; Tasks: assoc\hwpx
Root: HKA; Subkey: "Software\Classes\Daylight2.hwpx\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\filetypes\hwpx.ico"; Tasks: assoc\hwpx
Root: HKA; Subkey: "Software\Classes\Daylight2.hwpx\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Tasks: assoc\hwpx
Root: HKA; Subkey: "Software\Classes\Daylight2.hwpx\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\hwpx
Root: HKA; Subkey: "Software\Classes\Applications\{#AppExe}"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "{#AppName}"; Flags: uninsdeletekey; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx
Root: HKA; Subkey: "Software\Classes\Applications\{#AppExe}\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx
Root: HKA; Subkey: "Software\Classes\.docx\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.docx"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\docx
Root: HKA; Subkey: "Software\Classes\.doc\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.doc"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\doc
Root: HKA; Subkey: "Software\Classes\.odt\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.odt"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\odt
Root: HKA; Subkey: "Software\Classes\.rtf\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.rtf"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\rtf
Root: HKA; Subkey: "Software\Classes\.xlsx\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.xlsx"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\xlsx
Root: HKA; Subkey: "Software\Classes\.xls\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.xls"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\xls
Root: HKA; Subkey: "Software\Classes\.ods\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.ods"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\ods
Root: HKA; Subkey: "Software\Classes\.pptx\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.pptx"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\pptx
Root: HKA; Subkey: "Software\Classes\.ppt\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.ppt"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\ppt
Root: HKA; Subkey: "Software\Classes\.odp\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.odp"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\odp
Root: HKA; Subkey: "Software\Classes\.pdf\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.pdf"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\pdf
Root: HKA; Subkey: "Software\Classes\.hwp\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.hwp"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\hwp
Root: HKA; Subkey: "Software\Classes\.hwpx\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.hwpx"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc\hwpx
; Windows Settings > Apps > Default apps shows a page of a program only when it declares its capabilities: the key below lists the
; types the user selected, RegisteredApplications points to it. That page is where the user sets the default program (Windows does
; not let an installer do that). The name "{#AppName}" is also what the settings link on the finish page and in the program uses.
Root: HKA; Subkey: "Software\{#AppName}"; Flags: uninsdeletekeyifempty; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx
Root: HKA; Subkey: "Software\{#AppName}\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "{#AppName}"; Flags: uninsdeletekey; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx
Root: HKA; Subkey: "Software\{#AppName}\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "{cm:CapDescription}"; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".docx"; ValueData: "Daylight2.docx"; Flags: uninsdeletevalue; Tasks: assoc\docx
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".doc"; ValueData: "Daylight2.doc"; Flags: uninsdeletevalue; Tasks: assoc\doc
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".odt"; ValueData: "Daylight2.odt"; Flags: uninsdeletevalue; Tasks: assoc\odt
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".rtf"; ValueData: "Daylight2.rtf"; Flags: uninsdeletevalue; Tasks: assoc\rtf
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xlsx"; ValueData: "Daylight2.xlsx"; Flags: uninsdeletevalue; Tasks: assoc\xlsx
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xls"; ValueData: "Daylight2.xls"; Flags: uninsdeletevalue; Tasks: assoc\xls
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ods"; ValueData: "Daylight2.ods"; Flags: uninsdeletevalue; Tasks: assoc\ods
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pptx"; ValueData: "Daylight2.pptx"; Flags: uninsdeletevalue; Tasks: assoc\pptx
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".ppt"; ValueData: "Daylight2.ppt"; Flags: uninsdeletevalue; Tasks: assoc\ppt
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".odp"; ValueData: "Daylight2.odp"; Flags: uninsdeletevalue; Tasks: assoc\odp
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pdf"; ValueData: "Daylight2.pdf"; Flags: uninsdeletevalue; Tasks: assoc\pdf
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".hwp"; ValueData: "Daylight2.hwp"; Flags: uninsdeletevalue; Tasks: assoc\hwp
Root: HKA; Subkey: "Software\{#AppName}\Capabilities\FileAssociations"; ValueType: string; ValueName: ".hwpx"; ValueData: "Daylight2.hwpx"; Flags: uninsdeletevalue; Tasks: assoc\hwpx
Root: HKA; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "{#AppName}"; ValueData: "Software\{#AppName}\Capabilities"; Flags: uninsdeletevalue; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
Filename: "ms-settings:defaultapps?registeredAppUser={#AppNameUrl}"; Description: "{cm:OpenDefaultApps}"; Flags: shellexec nowait postinstall skipifsilent; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx; Check: IsUserInstall
Filename: "ms-settings:defaultapps?registeredAppMachine={#AppNameUrl}"; Description: "{cm:OpenDefaultApps}"; Flags: shellexec nowait postinstall skipifsilent; Tasks: assoc\docx assoc\doc assoc\odt assoc\rtf assoc\xlsx assoc\xls assoc\ods assoc\pptx assoc\ppt assoc\odp assoc\pdf assoc\hwp assoc\hwpx; Check: IsMachineInstall

[Code]
var
  AssocInfoPage, DefaultsPage: TOutputMsgMemoWizardPage;

function AnyTypeSelected: Boolean;
begin
  Result := WizardIsTaskSelected('assoc\docx') or WizardIsTaskSelected('assoc\doc') or WizardIsTaskSelected('assoc\odt') or WizardIsTaskSelected('assoc\rtf') or WizardIsTaskSelected('assoc\xlsx') or WizardIsTaskSelected('assoc\xls') or WizardIsTaskSelected('assoc\ods') or WizardIsTaskSelected('assoc\pptx') or WizardIsTaskSelected('assoc\ppt') or WizardIsTaskSelected('assoc\odp') or WizardIsTaskSelected('assoc\pdf') or WizardIsTaskSelected('assoc\hwp') or WizardIsTaskSelected('assoc\hwpx');
end;

{ shown after the installation, before the finish page, only when at least one file type was selected }
procedure InitializeWizard;
begin
  { read BEFORE the tick boxes: what the file type choices register, where, what they do not do and why }
  AssocInfoPage := CreateOutputMsgMemoPage(wpSelectDir, CustomMessage('AssocInfoTitle'), CustomMessage('AssocInfoSub'),
    CustomMessage('AssocInfoLead'), CustomMessage('AssocInfoBody'));
  DefaultsPage := CreateOutputMsgMemoPage(wpInstalling, CustomMessage('DefaultsTitle'), CustomMessage('DefaultsSub'),
    CustomMessage('DefaultsLead'), CustomMessage('DefaultsBody'));
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := (PageID = DefaultsPage.ID) and (not AnyTypeSelected);
end;

{ Upgrade from 0.3.x and older: those had one ProgID (Daylight2.Document) for every type. Its "Open with" values are removed, otherwise
  the program is listed twice. The ProgID itself stays: a type whose default program the user had already set to it keeps opening
  (Windows protects that choice, an installer cannot move it to the new ProgID); the uninstall log of the old version still removes
  it on uninstall. Choosing the default again in Windows Settings switches the type to the new ProgID and its own icon. }
procedure RemoveOldOpenWithOf(Ext: String);
begin
  RegDeleteValue(HKA, 'Software\Classes\.' + Ext + '\OpenWithProgids', 'Daylight2.Document');
end;

procedure RemoveOldOpenWith;
begin
  RemoveOldOpenWithOf('docx'); RemoveOldOpenWithOf('doc'); RemoveOldOpenWithOf('odt'); RemoveOldOpenWithOf('rtf');
  RemoveOldOpenWithOf('xlsx'); RemoveOldOpenWithOf('xls'); RemoveOldOpenWithOf('ods');
  RemoveOldOpenWithOf('pptx'); RemoveOldOpenWithOf('ppt'); RemoveOldOpenWithOf('odp');
  RemoveOldOpenWithOf('pdf'); RemoveOldOpenWithOf('hwp'); RemoveOldOpenWithOf('hwpx');
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
    RemoveOldOpenWith;
end;

{ per-user installs register under HKCU (registeredAppUser), all-users installs under HKLM (registeredAppMachine) }
function IsUserInstall: Boolean;
begin
  Result := not IsAdminInstallMode;
end;

function IsMachineInstall: Boolean;
begin
  Result := IsAdminInstallMode;
end;
