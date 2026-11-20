# daylight-office-family2

가족·친지용 오피스의 2세대. [ONLYOFFICE Desktop Editors](https://www.onlyoffice.com) 10.0.0.169(AGPLv3) **기반의 수정본**이며, ONLYOFFICE 또는 Ascensio System SIA 가 보증하거나 제공하는 제품이 아닙니다. 원 개발자는 Ascensio System SIA 입니다.

1세대([daylight-office-family](https://github.com/jejezz/daylight-office-family))는 공식 설치본에 패치를 덮어쓰는 방식이었습니다. 이 저장소는 그 **Qt/CEF 네이티브 껍데기를 Electron 으로 대체**합니다. 편집 엔진(sdkjs)과 화면(web-apps)은 그대로 재사용합니다.

> 진행 중인 시험 구현입니다. 옛 Qt 빌드와 병행하며, 시험이 통과하는 범위만 넘깁니다.

## 화면

| 시작 화면 | 문서 편집 |
| --- | --- |
| ![시작 화면 (스크린샷 자리)](docs/images/placeholder-start.svg) | ![문서 편집 (스크린샷 자리)](docs/images/placeholder-editor.svg) |

| 설정 (언어·테마·인터페이스 글꼴) | 정보 화면 |
| --- | --- |
| ![설정 (스크린샷 자리)](docs/images/placeholder-settings.svg) | ![정보 화면 (스크린샷 자리)](docs/images/placeholder-about.svg) |

## 구성

```
Electron main + preload (window.AscDesktopEditor 재구현)
   └ 문서 창 1개 = web-apps + sdkjs (`external/upstream-10.0.0.169` 의 편집기 트리를 file:// 로 읽음)
   └ x2t(변환)를 자식 프로세스로 호출: 열기 / 저장 / PDF 인쇄
   └ 시작 화면·정보 화면·설정은 자체 페이지 (app/start.html, app/about.html)
```

구현된 것: 문서 열기·새로 만들기·저장·다른 이름으로 저장·인쇄(PDF), 그림 삽입·붙여넣기, 클립보드, 끌어다 놓기, 맞춤법 검사, 글꼴 목록 미리보기, 최근 문서, 시작 화면(8개 언어, 끌어다 놓기 영역, 새 문서 카드), 설정(언어·테마·사용자 이름·인터페이스 글꼴; 글꼴 목록은 설정 창을 열 때 새로 읽음), 정보 화면(8개 언어, 로그 폴더 열기), 창 크기·위치·최대화 기억, 문서 창에는 Electron 메뉴바 없음. 남은 일과 위험은 [docs/COMPARISON.md](docs/COMPARISON.md) 와 [docs/HANDOVER.md](docs/HANDOVER.md) 에 있습니다.

### 단축키

메뉴바를 숨겨도 아래 단축키는 동작합니다.

| 키 | 동작 |
| --- | --- |
| `Ctrl+O` | 파일 열기 |
| `Ctrl+Shift+F1` | 정보 화면 (시작 화면에서도 정보 단추로 열 수 있음) |
| `Ctrl+R` | 새로 고침 (개발·시험용) |
| `Ctrl+Shift+I` | 개발자 도구 (개발·시험용) |

편집기 안의 단축키(`Ctrl+S`, `Ctrl+P`, `F1` 도움말 등)는 편집기가 처리합니다.

## 새 PC 에서 시작하기

필요한 것: Windows x64 또는 macOS(Apple Silicon), Node.js 20+(macOS: `brew install node@22`), git. **이 저장소만 받으면 됩니다.** 옛 저장소(`daylight-office-family`)는 Windows 에서 브랜드가 입혀진 편집기 트리(`build\app`)를 쓰고 싶을 때만 같은 폴더에 둡니다(선택).

```bash
git clone https://github.com/jejezz/daylight-office-family2
cd daylight-office-family2
npm run bootstrap -- --prepare-upstream
npm run build
npm run execute
```

명령은 이 4개뿐이고 Windows·macOS 가 같습니다. 모두 저장소 루트에서 실행하며 `app/` 로 이동할 필요가 없습니다(`npm start` 는 `npm run execute` 의 별칭, `npm run app:install` 은 `app/` 의 `npm ci` 만 따로 실행). 옵션은 `--` 뒤에 붙입니다(`npm run execute -- --docx 파일`).

| 명령 | 하는 일 |
| --- | --- |
| `npm run bootstrap` | 도구 확인, `npm ci`(Electron 39.8.10), 편집기 트리 준비, 글꼴 목록 생성. `--check-only`(확인만), `--prepare-upstream`(편집기 트리 내려받기: 결과는 `external/upstream-10.0.0.169`(git 무시). Windows 는 공식 설치본을 `upstream-windows-x64.txt` 대로 크기·SHA-256·서명 확인 후 무인 설치해 복사하고 매니페스트로 검증, macOS 는 `upstream-macos-arm64.txt` 의 dmg 를 크기·SHA-256 확인 후 `hdiutil`+`ditto` 로). |
| `npm run build` | 컴파일할 것은 없습니다. 패키지·문법·헤드리스 검사(창 없음). `--skip-tests`, `--overlay`(Windows 전용, 옛 저장소 필요: 브랜드 트리 다시 만들기). 편집기 트리가 없으면 트리가 필요한 검사는 건너뜁니다. |
| `npm run execute` | 시작 화면을 엽니다(앱 창이 뜹니다). 옛 저장소의 브랜드 트리가 있으면 그것을, 없으면 `external/` 의 원본 트리를 씁니다. `--stock`, `--docx <파일>`, `--theme`, `--autoquit <초>`, `--no-font-gen`. |
| `npm run distro` | 설치 파일을 만듭니다(창은 열지 않음). Windows: `dist\DaylightOffice-Setup-<버전>.exe`(`tools/distro.ps1` → `tools\package.ps1` → Inno Setup(`external/innosetup`, 없으면 내려받음), 5~10분). macOS: `dist/DaylightOffice-<버전>-mac-arm64.dmg`(ad hoc 서명, 공증 없음). `--check-only`, `--version`, `--skip-tests`, `--stage-only`, `--keep-stage`, `--office-tree`, Windows 만 `--zip` `--overlay`. |

글꼴 목록·미리보기(`build/fonts-own`)는 `bootstrap`/`execute` 가 이 PC 의 글꼴로 직접 만듭니다(약 12초, 편집기 트리가 바뀌면 다시; `--no-font-gen` 으로 건너뜀). `AllFonts.js` 에 이 PC 의 글꼴 경로가 들어 있어 PC 마다 필요합니다. 예전 `build/fonts-cache` 는 `build/fonts-own` 이 없을 때만 씁니다. 실행 기록은 `build/bridge-log/` 에 남습니다. 남아 있는 `tools/distro.ps1`·`tools/package.ps1` 은 `npm run distro` 가 Windows 에서 부르는 내부 도구입니다.

## 폴더

| 경로 | 내용 |
| --- | --- |
| `app/` | Electron 앱(main, preload, 시작·정보 화면, x2t 호출, 맞춤법) |
| `tools/` | 헤드리스 검사(`*-check.js`), 아이콘 생성, 실행 보조 스크립트 |
| `docs/` | 브리지 목록, 실험 기록, 옛 방식과의 비교, 진행 기록, 인수인계 |
| `external/`, `build/`, `dist/`, `node_modules/` | git 에 넣지 않음. 스크립트로 각 PC 에서 재현 |

## 라이선스

AGPLv3 + 업스트림의 추가 조건. 정보 화면에 원 개발자 표시, 수정본 표시, 라이선스 열람을 유지해야 합니다. 자세한 내용은 앱의 정보 화면, [app/NOTICE.txt](app/NOTICE.txt), 옛 저장소의 `docs/INVESTIGATION.md` 1절을 보세요. 아이콘은 Phosphor Icons(MIT), 서울남산체는 서울시 서울서체 이용 조건을 따릅니다. ONLYOFFICE 는 Ascensio System SIA 의 상표입니다.

## 문서

- 작업 규칙: [CLAUDE.md](CLAUDE.md)
- 진행 기록: [docs/PROGRESS.md](docs/PROGRESS.md)
- 인수인계: [docs/HANDOVER.md](docs/HANDOVER.md)
- 브리지 함수 목록: [docs/BRIDGE-INVENTORY.md](docs/BRIDGE-INVENTORY.md)
- 실험 기록: [docs/EXPERIMENTS.md](docs/EXPERIMENTS.md)
- 옛 방식과의 비교: [docs/COMPARISON.md](docs/COMPARISON.md)
