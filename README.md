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
   └ 문서 창 1개 = web-apps + sdkjs (옛 저장소의 편집기 트리를 file:// 로 읽음)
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

필요한 것: Windows x64, Node.js 20+, git, 그리고 이 저장소와 **같은 폴더**에 받은 옛 저장소.

```powershell
git clone https://github.com/jejezz/daylight-office-family
git clone https://github.com/jejezz/daylight-office-family2
cd daylight-office-family2
powershell -NoProfile -ExecutionPolicy Bypass -File bootstrap.ps1 -PrepareUpstream
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1
```

Windows 와 macOS(Apple Silicon) 모두 **같은 Node 스크립트**로 합니다(Node.js 20+ 만 있으면 됩니다. macOS 는 `brew install node@22`).

```bash
node scripts/bootstrap.js --prepare-upstream   # 도구 확인, npm ci, 편집기 트리(공식 설치본 내려받기), 글꼴 목록
node scripts/build.js                          # 문법·헤드리스 검사(창 없음)
node scripts/run.js                            # 시작 화면
```

| 명령 | 하는 일 |
| --- | --- |
| `node scripts/bootstrap.js` | `--check-only`(확인만), `--prepare-upstream`(편집기 트리 준비). Windows 는 옛 저장소 `tools\bootstrap.ps1`, macOS 는 `upstream-macos-arm64.txt` 의 dmg(크기·SHA-256 확인 → `hdiutil` → `ditto`)로 만듭니다. |
| `node scripts/prepare-upstream.js` | 편집기 트리만 준비. 내려받기는 `--download` 를 줘야 하고, 받아 둔 파일은 `--dmg <파일>`. |
| `node scripts/build.js` | 패키지·문법·헤드리스 검사. `--skip-tests`, `--overlay`(Windows 전용). 편집기 트리가 없으면 트리가 필요한 검사는 건너뜁니다. |
| `node scripts/run.js` | 시작 화면. `--stock`, `--docx <파일>`, `--theme`, `--autoquit <초>`, `--no-font-gen`. |

아래 `.ps1` 스크립트는 Windows 에서 그대로 쓸 수 있습니다(설치 파일은 `distro.ps1`). macOS 의 .app/.dmg 패키징은 아직 없습니다.

| 스크립트 | 하는 일 |
| --- | --- |
| `bootstrap.ps1` | 도구 확인, `npm ci`(Electron 39.8.10), 옛 저장소의 편집기 트리 준비(`-PrepareUpstream`), 글꼴 캐시 복사. `-CheckOnly` 는 확인만 합니다. |
| `build.ps1` | 컴파일할 것은 없습니다. 패키지·문법·헤드리스 검사(창 없음)를 돌립니다. `-Overlay` 는 옛 저장소의 브랜드 트리를 다시 만듭니다. |
| `run.ps1` | 시작 화면을 엽니다. 브랜드 트리가 있으면 그것을, 없으면 원본 트리를 씁니다. `-Stock`, `-Docx <파일>`, `-Theme`, `-AutoQuit`. |
| `distro.ps1` | 설치 파일(`dist\DaylightOffice-Setup-<버전>.exe`)을 만듭니다: 준비물 점검 → `build.ps1` 검사 → `tools\package.ps1`(배치 폴더 + Inno Setup). `-CheckOnly`(점검만), `-Version`, `-SkipTests`, `-StageOnly`, `-Zip`, `-Overlay`, `-KeepStage`. 창은 열지 않고 5~10분 걸립니다. |

글꼴 목록·미리보기(`build\fonts-own`)는 `bootstrap.ps1`/`run.ps1` 이 이 PC 의 글꼴로 직접 만듭니다(약 12초, 편집기 트리가 바뀌면 다시; `run.ps1 -NoFontGen` 으로 건너뜀). `AllFonts.js` 에 이 PC 의 글꼴 경로가 들어 있어 PC 마다 필요합니다. 예전 `build\fonts-cache` 는 `build\fonts-own` 이 없을 때만 씁니다. 실행 기록은 `build\bridge-log\` 에 남습니다.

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
