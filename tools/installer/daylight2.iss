; Daylight Office (Electron shell) installer. Built by tools\package.ps1 (passes AppVersion, SourceDir = dist\stage\DaylightOffice, OutDir).
; Per-user install by default (no administrator rights needed). Settings, recent files, the generated font list and logs live in
; %APPDATA%\Daylight Office and are never touched by install, upgrade or uninstall (nothing is written into the install folder).
#ifndef AppVersion
  #define AppVersion "0.0.1"
#endif
#ifndef SourceDir
  #define SourceDir "..\..\dist\stage\DaylightOffice"
#endif
#ifndef OutDir
  #define OutDir "..\..\dist"
#endif
#define AppName "Daylight Office"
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

[Languages]
Name: "korean"; MessagesFile: "compiler:Languages\Korean.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "assoc"; Description: "docx, xlsx, pptx, pdf ... 열기 프로그램에 {#AppName} 를 추가 (Windows 에서 기본 프로그램은 직접 고릅니다) / Add {#AppName} to the Open with list"; Flags: unchecked

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Excludes: "unins000.*"; Flags: recursesubdirs createallsubdirs ignoreversion
; licence of the icons of the start screen next to the other licences
Source: "{#SourceDir}\resources\app\assets\icons\phosphor\LICENSE.txt"; DestDir: "{app}\licenses"; DestName: "phosphor-LICENSE.txt"; Flags: ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\resources\app\assets\app.ico"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; IconFilename: "{app}\resources\app\assets\app.ico"; Tasks: desktopicon

[Registry]
; ProgID and "Open with" entries only; the default program stays the user's choice. Formats the shell opens: see KINDS in app\main.js.
Root: HKA; Subkey: "Software\Classes\Daylight2.Document"; ValueType: string; ValueData: "{#AppName}"; Flags: uninsdeletekey; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\Daylight2.Document\DefaultIcon"; ValueType: string; ValueData: "{app}\resources\app\assets\app.ico"; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\Daylight2.Document\shell\open\command"; ValueType: string; ValueData: """{app}\{#AppExe}"" ""%1"""; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.docx\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.doc\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.odt\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.rtf\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.xlsx\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.xls\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.ods\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.pptx\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.ppt\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.odp\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc
Root: HKA; Subkey: "Software\Classes\.pdf\OpenWithProgids"; ValueType: string; ValueName: "Daylight2.Document"; ValueData: ""; Flags: uninsdeletevalue; Tasks: assoc

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
