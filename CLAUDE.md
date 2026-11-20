# CLAUDE.md — daylight-office-family2

## 목표
`..\daylight-office-family`(1세대, 이하 "옛 저장소")는 ONLYOFFICE Desktop Editors 공식 설치본에 패치·덮어쓰기를 얹는 오버레이 방식이다. 이 저장소(2세대)는 그 **Qt/CEF 네이티브 껍데기를 Electron 으로 대체**할 수 있는지 검증하고, 가능하면 구현한다. 편집 엔진(sdkjs)과 UI(web-apps)는 그대로 재사용한다.
옛 저장소는 건드리지 않고 읽기 전용 참고로만 쓴다(브랜드 자원, 패치). **이 저장소만 클론해도 빌드·실행·설치 파일 생성이 된다**(편집기 트리는 `external/`, 글꼴·시험 문서는 `assets/`·`tests/`로 가져옴). 옛 저장소가 필요한 것은 Windows 의 브랜드 트리(`build\app`, 선택)뿐이다.

## 명령 (Windows·macOS 공통)
`npm run bootstrap`(클론 후 준비), `npm run build`, `npm run execute`(창이 뜸), `npm run distro`. 옵션은 `--` 뒤에. 구현은 `scripts/*.js`(Node), Windows 설치 파일만 `tools/distro.ps1`/`tools/package.ps1` 이 한다.

## 이유
오버레이 방식은 전역 수정·설정 추가에서 한계가 분명하다(바이너리 문자열 치환 등). 껍데기를 웹 기술로 바꾸면 창·탭·시작 화면·설정을 자유롭게 고칠 수 있다.

## 구조 가설 (소스로 확인할 것)
```
Electron main + preload(window.AscDesktopEditor 재구현)
   └ 문서 탭 = WebContentsView 1개, 안에서 web-apps + sdkjs 동작
   └ core 연동: x2t(변환)/폰트 처리를 자식 프로세스 또는 N-API 애드온으로
```
핵심 위험은 `AscDesktopEditor` 브리지 전체 재구현(동기 반환 함수 포함), 폰트 목록 생성(AllFonts.js), 인쇄/PDF, 클립보드, 한글 IME/한자 변환이다.

## 단계
1. 함수 목록 추출·분류(소스 읽기 전용): web-apps/sdkjs 의 `AscDesktopEditor` 호출을 전부 뽑아 "Electron 기본 / x2t 호출 / 네이티브 애드온 / 불확실" 로 분류 → `docs/BRIDGE-INVENTORY.md`
2. 최소 프로토타입: Electron 창에 web-apps 를 띄우고 x2t 로 docx 를 변환해 sdkjs 에 로드, 화면에 그려지는지 확인
3. 브리지 확장: 저장, 인쇄, 클립보드, 폰트, 탭 등을 자동 시험과 함께 하나씩
4. 옛 Qt 빌드와 병행, 시험이 통과하는 범위만 넘긴다

## 작업 규칙
- 업스트림 소스·바이너리, node_modules, 빌드 산출물은 git 에 넣지 않는다(`external/`, `build/`, `dist/`). 각 PC에서 스크립트로 재현한다.
- 업스트림 버전은 `upstream-windows-x64.txt`·`upstream-macos-arm64.txt`(v10.0.0.169)에 고정한다. 바꾸면 `docs/PROGRESS.md` 에 이유를 적는다. 소스는 `-c core.autocrlf=false` 얕은 복제.
- 이름·로고에 ONLYOFFICE 를 쓰지 않는다. 라이선스는 옛 저장소 CLAUDE.md 와 `docs/INVESTIGATION.md` 1절을 따른다(AGPLv3 + 추가 조건, 정보 화면의 원 개발자 표시 유지).
- ps1 은 Windows PowerShell 5.1 에서 도니까 ASCII 로만 쓴다. `.patch` 는 줄바꿈 변환 금지.
- **앱·UI 시험 창을 사용자가 요청하지 않으면 띄우지 않는다.** 빌드까지만 하고 멈춘다.
- commit/push 는 사용자가 요청할 때만 한다. 작업 끝에 `docs/PROGRESS.md` 를 갱신한다.

## 사용자 배경
C/C++/Java 고급, Python/JavaScript 초급. 코드는 이유를 짧게 설명한다.
