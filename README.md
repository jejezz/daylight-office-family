# Daylight Office

가족·친지용 오피스. [ONLYOFFICE Desktop Editors](https://www.onlyoffice.com) 10.0.0.169(AGPLv3)를 **기반으로 한 수정본**이며, ONLYOFFICE 또는 Ascensio System SIA 가 보증하거나 제공하는 제품이 아닙니다. 원 개발자는 Ascensio System SIA 입니다.

편집 엔진(sdkjs)과 화면(web-apps)은 공식 것을 그대로 쓰고, 그것을 담는 **데스크톱 껍데기를 Electron 으로 구현**했습니다. 창·시작 화면·설정을 웹 기술로 자유롭게 고칠 수 있는 것이 목적입니다. Windows(x64)와 macOS(Apple Silicon)를 지원합니다.

> 진행 중인 시험 구현입니다. 시험이 통과하는 범위만 넘깁니다.

## 화면

| 시작 화면 | 문서 편집 |
| --- | --- |
| ![시작 화면](docs/images/start.png) | ![문서 편집](docs/images/editor.png) |

| 설정 (언어·테마·인터페이스 글꼴) | 정보 화면 |
| --- | --- |
| ![설정](docs/images/settings.png) | ![정보 화면](docs/images/about.png) |

## 기능

문서 열기·새로 만들기·저장·다른 이름으로 저장·인쇄(PDF), 그림 삽입·붙여넣기, 클립보드, 끌어다 놓기, 맞춤법 검사, 글꼴 목록 미리보기, 최근 문서, 시작 화면(8개 언어, 끌어다 놓기 영역, 새 문서 카드), 설정(언어·테마·사용자 이름·인터페이스 글꼴), 정보 화면(8개 언어, 로그 폴더 열기), 업데이트 확인·내려받기·설치(자동·수동), 창 크기·위치·최대화 기억.

남은 일과 위험은 [docs/HANDOVER.md](docs/HANDOVER.md) 와 [docs/COMPARISON.md](docs/COMPARISON.md) 에 있습니다.

### 단축키

메뉴바를 숨겨도 아래 단축키는 동작합니다.

| 키 | 동작 |
| --- | --- |
| `Ctrl+O` | 파일 열기 |
| `Ctrl+Shift+F1` | 정보 화면 (시작 화면에서도 정보 단추로 열 수 있음) |
| `Ctrl+R` | 새로 고침 (개발·시험용) |
| `Ctrl+Shift+I` | 개발자 도구 (개발·시험용) |

편집기 안의 단축키(`Ctrl+S`, `Ctrl+P`, `F1` 도움말 등)는 편집기가 처리합니다.

## 구성

```
Electron main + preload (window.AscDesktopEditor 재구현)
   └ 문서 창 1개 = web-apps + sdkjs (편집기 트리를 file:// 로 읽음)
   └ x2t(변환)를 자식 프로세스로 호출: 열기 / 저장 / PDF 인쇄
   └ 시작 화면·정보 화면·설정은 자체 페이지 (app/start.html, app/about.html)
```

편집기 트리(`external/upstream-10.0.0.169`: web-apps, sdkjs, x2t, 사전, 글꼴)는 이 저장소에 들어 있지 않고, 공식 배포본을 받아 만듭니다(아래 `bootstrap`).

## 시작하기

필요한 것: Windows x64 또는 macOS(Apple Silicon), Node.js 20 이상(macOS: `brew install node@22`), git, Python 3(테마·아이콘 단계용, `bootstrap` 이 Pillow·numpy 를 설치). 다른 저장소는 필요 없습니다.

Node.js·git·Python 3 은 시스템 프로그램이라 `bootstrap` 이 설치하지 않습니다. Node 가 없으면 `npm` 도 없어서 `bootstrap` 을 실행할 수 없으므로 **먼저** 직접 설치하고 터미널을 새로 여세요. (Python 은 없어도 `bootstrap` 이 안내를 출력합니다.)

```powershell
# Windows (PowerShell)
winget install OpenJS.NodeJS.LTS
winget install Git.Git
winget install Python.Python.3.12
```

```bash
# macOS
brew install node git python
```

```bash
git clone https://github.com/jejezz/daylight-office-family
cd daylight-office-family
npm run bootstrap
npm run build
npm run execute
```

명령은 모두 저장소 루트에서 실행하고 Windows·macOS 가 같습니다. `app/` 로 이동할 필요가 없습니다. 옵션은 `--` 뒤에 붙입니다(예: `npm run execute -- --docx 파일.docx`).

| 명령 | 하는 일 |
| --- | --- |
| `npm run bootstrap` | 도구 확인(Node, git, Python), `npm ci`(Electron 39.8.10), Python 패키지 설치, 편집기 트리 준비, 이 PC 의 글꼴 목록 생성. 편집기 트리는 `external/` 에 자동으로 내려받음(약 300 MB). 옵션: `--check-only`(확인만), `--skip-upstream`(편집기 트리 건너뜀) |
| `npm run build` | 패키지 설치, 문법 검사, 헤드리스 검사(창 없음), 그리고 **브랜드 편집기 트리 `build/app` 만들기**(원본 트리 + 패치·테마·아이콘·한글 용어·엔진; 입력이 같으면 건너뜀, 첫 실행은 sdkjs 소스를 받아 빌드해 수십 분). 옵션: `--skip-tests`, `--skip-brand`, `--force-brand` |
| `npm run execute` | 시작 화면을 엽니다(**앱 창이 뜹니다**). `build/app` 이 있으면 그것을 씁니다. 옵션: `--docx <파일>`, `--theme <id>`, `--autoquit <초>`, `--stock`(원본 트리로 실행), `--upstream <트리>`, `--no-font-gen`. `npm start` 도 같습니다. |
| `npm run distro` | 설치 파일을 만듭니다(창은 열지 않음, 5~10분). 옵션: `--check-only`, `--version`, `--skip-tests`, `--stage-only`, `--keep-stage`, `--office-tree`, Windows 만 `--zip` |
| `npm run app:install` | `app/` 의 `npm ci` 만 따로 실행합니다. |

### 브랜드 편집기 트리 (`build/app`)

원본 편집기 트리는 건드리지 않고 복사본에 아래를 적용합니다(`scripts/make-branded.js`).

| 단계 | 내용 |
| --- | --- |
| `patches/web-apps/*.patch` | 리본 탭 숨김, 텍스트 경계(여백 표시), 눈금선, 표준 여백 25.4mm, 탐색 패널 페이지 썸네일 |
| `tools/theme` | 테마 팔레트, 문서별 제목줄 색, 인터페이스 크기, 글꼴 |
| `tools/icons` | Phosphor Duotone 아이콘을 아이콘 시트에 그려 넣기 |
| `tools/ko` | 한국어 용어 보정 |
| `patches/sdkjs/*.patch` | 엔진 패치(여백 경계, 눈금선, 쪽 썸네일, 틀 고정 저장 오류). `external/sdkjs` 를 받아 빌드해 교체 |

Python 3(Pillow, numpy)과 git 이 필요합니다. 설치 파일도 이 트리를 담습니다.

### 편집기 트리

- Windows: 공식 설치본을 `upstream-windows-x64.txt` 에 적힌 크기·SHA-256·서명으로 확인한 뒤 현재 사용자 권한으로 임시 폴더에 무인 설치하고, 필요한 폴더만 복사한 다음 매니페스트로 검증하고 제거합니다.
- macOS: `upstream-macos-arm64.txt` 의 dmg 를 크기·SHA-256 으로 확인하고 `hdiutil`·`ditto` 로 복사합니다.
- 저장소를 너무 깊은 폴더에 클론하면 Windows 설치본이 경로 길이 제한으로 실패할 수 있습니다. 짧은 경로(예: `C:\work\daylight-office-family`)에 클론하세요.

### 글꼴 목록

`build/fonts-own` 의 글꼴 목록과 미리보기는 `bootstrap`·`execute` 가 이 PC 의 글꼴로 직접 만듭니다(약 12초, 편집기 트리가 바뀌면 다시. `--no-font-gen` 으로 건너뜀). `AllFonts.js` 에 이 PC 의 글꼴 경로가 들어 있어 PC 마다 따로 필요합니다. 설치본은 첫 실행 때 만듭니다(약 15초). 실행 기록은 `build/bridge-log/` 에 남습니다.

### 설치 파일

- Windows: `dist/DaylightOffice-Setup-<버전>.exe`. `tools/distro.ps1` 이 `tools/package.ps1` 로 배치 폴더를 만들고 Inno Setup 으로 묶습니다. Inno Setup 은 없으면 `external/innosetup` 에 내려받습니다. 설치 폴더에는 아무것도 쓰지 않고, 설정·기록·글꼴 목록은 `%APPDATA%\Daylight Office` 에 저장합니다.
- macOS: `dist/DaylightOffice-<버전>-mac-arm64.dmg`. Developer ID 서명과 Apple 공증을 합니다(준비는 `docs/RELEASE.md` 의 "macOS 서명과 공증"). 인증서나 자격 증명이 없으면 경고하고 공증 없이 만들며, 그 dmg 는 다른 Mac 에서 시스템 설정 > 개인정보 보호 및 보안 > 그래도 열기 로 열어야 합니다.
- 설치본에 들어가는 앱 이름·버전은 `app/package.json`, 정보 화면의 "수정 날짜"는 `app/brand.json` 에 있습니다. 배포 전에 갱신하세요.

### GitHub 자동 릴리즈

`app/package.json` 버전을 올려 main 에 반영한 뒤 같은 버전의 태그를 push 하면 `.github/workflows/release.yml` 이 Windows·macOS 설치 파일을 만들어 GitHub Release 로 올립니다(태그와 `package.json` 버전이 다르면 중단). 릴리즈 노트는 `release-notes/<버전>.txt` 가 있으면 그것을 씁니다. Actions 탭의 Run workflow 로 수동 실행하면 릴리즈 없이 빌드만 해 시험할 수 있습니다.

```
git tag v0.3.3
git push origin v0.3.3
```

## 폴더

| 경로 | 내용 |
| --- | --- |
| `app/` | Electron 앱(main, preload, 시작·정보 화면, x2t 호출, 맞춤법) |
| `scripts/` | npm 명령의 구현(Node, Windows·macOS 공용) |
| `patches/` | 편집기(web-apps)·엔진(sdkjs) 패치 |
| `tools/` | 브랜드 단계(`theme/`, `icons/`, `ko/`), 헤드리스 검사(`*-check.js`), 글꼴 생성, Windows 설치 파일(`distro.ps1`, `package.ps1`, `installer/`) |
| `assets/`, `tests/` | 인터페이스 글꼴 고운돋움(OFL), 아이콘 원본(`phosphor-duotone`), 사용자 CSS, 시험용 문서 |
| `docs/` | 브리지 목록, 실험 기록, 비교, 진행 기록, 인수인계 |
| `upstream-*.txt`, `upstream/` | 편집기 배포본의 고정 정보(크기·SHA-256·파일 매니페스트) |
| `external/`, `build/`, `dist/`, `node_modules/` | git 에 넣지 않음. 스크립트로 각 PC 에서 다시 만듭니다. |

## 라이선스

[GNU AGPLv3](LICENSE) + 업스트림의 추가 조건. 정보 화면에 원 개발자 표시, 수정본 표시, 라이선스 열람을 유지해야 합니다. 자세한 내용은 앱의 정보 화면과 [app/NOTICE.txt](app/NOTICE.txt) 를 보세요. 아이콘은 Phosphor Icons(MIT), 인터페이스 글꼴 고운돋움은 SIL OFL 1.1 로 함께 배포합니다(`assets/fonts/gowun-dodum/OFL.txt`). ONLYOFFICE 는 Ascensio System SIA 의 상표입니다.

## 문서

- 작업 규칙: [CLAUDE.md](CLAUDE.md)
- 릴리즈 방법: [docs/RELEASE.md](docs/RELEASE.md)
- 진행 기록: [docs/PROGRESS.md](docs/PROGRESS.md)
- 인수인계: [docs/HANDOVER.md](docs/HANDOVER.md)
- 브리지 함수 목록: [docs/BRIDGE-INVENTORY.md](docs/BRIDGE-INVENTORY.md)
- 실험 기록: [docs/EXPERIMENTS.md](docs/EXPERIMENTS.md)
- 이전 방식과의 비교: [docs/COMPARISON.md](docs/COMPARISON.md)
