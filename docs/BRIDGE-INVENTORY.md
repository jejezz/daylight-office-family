# AscDesktopEditor 브리지 목록 (1단계, 소스 읽기 전용 조사)

작성 방식: 소스 grep + 네이티브 쪽 핸들러 대조. **앱을 실행하거나 빌드하지 않았다.** 추측인 부분은 "(추정)"으로 표시했다.

## 0. 조사 범위와 한계

| 항목 | 내용 |
|---|---|
| 소스 | 옛 저장소 `..\daylight-office-family\external` 의 기존 복제본을 **읽기 전용**으로 사용(`web-apps`, `sdkjs`, `desktop-sdk`, `desktop-apps`). 이 폴더에 새로 복제하지 않았다(중복 용량 방지). |
| 태그 불일치 | web-apps = v10.0.0.166, sdkjs = v10.0.0.167, desktop-sdk = v10.0.0.156, desktop-apps = v10.0.0.169. 정확히 169 가 아니다. 함수 이름·시그니처는 minor 차이만 있을 것으로 보지만 **확인하지 못했다**. 설치본(`upstream-10.0.0.169\editors`)은 minified 라 문자열 대조만 가능. |
| 네이티브 쪽 | `desktop-sdk/.../cefwrapper/client_renderer_wrapper.cpp` 의 V8 핸들러(`Execute`)에서 등록 이름 202개를 추출. "동기"는 핸들러 블록에 `retval` 쓰기가 있는지로 판정한 **휴리스틱**이다(실제로는 `undefined` 반환일 수 있음). |
| 호출 추출 | `AscDesktopEditor["X"]` / `.X` 패턴 정규식. 별칭 변수(`var n = AscDesktopEditor`)·동적 호출은 놓칠 수 있다. web-apps 는 `window.desktop`(= AscDesktopEditor 별칭, `desktopinit.js`) 경유 호출을 따로 확인했다. |
| 미확인 | 플러그인(`editors/sdkjs-plugins`)과 로그인 페이지(`desktop-apps/common/loginpage`)의 호출은 이름만 훑었다. core(C++) 내부 동작(x2t 옵션 전체, `CApplicationFonts`)은 소스가 없어 호출부와 문자열로만 추정했다. |

분류 기준: **A** Electron 기본 기능으로 충분 / **B** x2t(또는 core 실행파일)를 자식 프로세스로 호출 / **C** 네이티브 애드온·core 라이브러리 바인딩 필요 / **D** 불확실(실험 필요). 맨 뒤 "drop" 표시는 기능을 빼도 되는 항목(스텁이 `false`/빈값 반환).

## 1. 구조 요약 (핵심 발견)

1. **브리지는 두 방향이다.**
   - JS → 네이티브: `window.AscDesktopEditor.*` 약 202개 등록, sdkjs/web-apps 가 실제 호출하는 것은 약 100개.
   - 네이티브 → JS: `window["DesktopOfflineAppDocumentEndLoad"]`, `...ApplyChanges`, `...StartSave`, `...EndSave`, `DesktopSaveQuestionReturn`, `OnNativeReturnCallback`, `on_editor_native_message`, `DesktopAfterOpen`, `UpdateInstallPlugins`, `NativeCorrectImageUrlOnCopy/Paste`, `asc_IsVisibleSign` 등 (`sdkjs/*/Local/*.js` 에 정의). 이 쪽도 재현해야 한다.
2. **오프라인(로컬) 모드의 본체는 `sdkjs/*/Local/*.js` 4개 + `common/Local/common.js`** (합 약 2천 줄). sdkjs 가 "서버 없이" 돌 때 `CDocsCoApi.saveChanges` 를 `LocalFileSaveChanges` 로 바꿔치기하고, 열기/저장을 네이티브에 위임한다. 이 계약만 지키면 sdkjs 를 수정하지 않아도 된다.
3. **x2t 는 이미 "자식 프로세스 + XML 파라미터 파일"로 호출된다**(`fileconverter.h`: `<TaskQueueDataConvert><m_sFileFrom/><m_sFileTo/><m_nFormatTo/><m_sFontDir/><m_sThemeDir/><m_bFromChanges/><m_sJsonParams/>...`). 열기 = 원본 → `Editor.bin`, 저장 = `Editor.bin`+변경분(`m_bFromChanges`) → 원본 형식. 따라서 열기/저장은 Electron 에서 `child_process.spawn('x2t.exe', [xml])` 로 재현 가능(B).
4. **폰트가 가장 큰 덩어리.** `AllFonts.js` 는 설치본에 파일로 없다. 네이티브가 사용자 데이터 폴더(`fonts_cache_info_path`)에 `AllFonts.js`·`font_selection.bin`·썸네일 스프라이트를 생성(core `CApplicationFontsWorker`, `ascdocumentscore.dll` 안)하고, 웹뷰 요청(`sdkjs/common/AllFonts.js`)을 가로채 그 파일을 준다(`cefview.cpp:5350`). x2t 도 같은 폰트 폴더를 `m_sFontDir` 로 받는다. 설치본 `converter\`·루트에는 폰트 생성 전용 실행파일이 **없다**.
5. **동기 호출이 많다.** `LoadFontBase64`(호출 직후 `window[id]` 를 읽음), `IsLocalFile`, `LocalFileGetImageUrl`, `LocalFileGetSourcePath` 등 sdkjs 내부 로직이 반환값을 즉시 쓴다. Electron 에서는 preload 의 `ipcRenderer.sendSync` 또는 "시작 시 캐시" 로 구현해야 한다.
6. 인쇄는 페이지 이미지가 아니라 **sdkjs 가 만든 그리기 명령 스트림(base64)** 을 `Print_Page` 로 넘기고 네이티브(`fileprinter.cpp`, core 그래픽/PDF 라이브러리)가 PDF·프린터로 렌더한다.
7. 한글 IME 는 브리지 호출이 **없다**. `common/text_input.js`/`text_input2.js` 가 숨은 textarea 의 표준 composition 이벤트를 처리한다(→ Chromium 이 동작하면 Electron 도 동일, 단 Chromium 버전 차이 실험 필요). 한자 변환은 OS IME 몫이라 브리지 대상이 아니다.

## 2. 함수 표

열 설명: **동기** S = 반환값을 호출 직후 사용(동기), A = 비동기/콜백 또는 반환값 무시. **호출** = sdkjs 호출 위치(파일 수). 

### 2.1 열기 / 저장 / 파일 상태

| 함수 | 호출(sdkjs) | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| LocalStartOpen | common/Local/common.js:64 | A | 오프라인 열기 시작. 네이티브가 x2t 로 `Editor.bin` 을 만든 뒤 `DesktopOfflineAppDocumentEndLoad(url, data, len)` 로 응답 | B |
| GetOpenedFile | common.js:206, editorscommon.js:16084 | S | `"binary_content://..."` 키로 변환된 바이너리(ArrayBuffer) 반환 | B (x2t 결과를 preload 로 전달) |
| LocalFileSave | word/cell/slide/visio Local/api.js | A | 저장/다른 이름 저장. 완료 시 `DesktopOfflineAppDocumentEndSave(err, hash, pw)` | B (x2t, `m_bFromChanges`) |
| LocalFileSaveChanges | common/Local/common.js:424 | A | 편집 변경분(JSON 조각)을 네이티브에 누적 | A (임시 파일 append) + B (저장 시 x2t 가 소비) |
| AddChanges | word/Local/api.js:261 | A | 네이티브 뷰어(PDF 등) 주석 변경 추가 | D |
| LocalFileGetOpenChangesCount / SetOpenChangesCount | 4곳 | S / A | 복구 파일에서 열 때 변경분 개수 | A |
| LocalFileGetCurrentChangesIndex | (네이티브 등록) | S | 변경 인덱스 | A |
| LocalFileGetSourcePath / SetSourcePath | cell/model/Serialize.js:104 외 6 | S / A | 원본 파일 경로(외부 링크 상대경로 계산) | A |
| LocalFileGetRelativePath | cell/Local/api.js:205 | S | 상대경로 계산 | A (path.relative) |
| LocalFileGetSaved / SetSaved | 8곳 | S / A | 이 문서가 디스크에 저장된 적 있는지 | A |
| IsLocalFile | 20개 파일, 45회 | S | 로컬 문서 여부(오프라인 모드 스위치). **항상 true 로 시작 가능** | A |
| IsLocalFileExist / getLocalFileSize | common.js:306 | S | 파일 존재/크기 | A (fs.statSync) |
| OnSave | cell/api.js:3625 외 3 | A | 저장 요청 알림 | A |
| onDocumentModifiedChanged | 8곳 | A | 수정 표시(제목/탭 *) | A |
| SetDocumentName | common.js:414 외 | A | 문서 이름 → 탭 제목 | A |
| onDocumentContentReady | apiBase.js:1594 | A | 문서 로드 완료 알림 | A |
| onFileLockedClose | cell/api.js:3179 | A | 잠금 파일 닫기 | A |
| SaveQuestion → `DesktopSaveQuestionReturn` | common.js:712 | A | 닫기 전 "저장할까요?" | A (dialog.showMessageBox) |
| SetLocalRestrictions | common.js:84 | A | 읽기전용 제한 알림 | A |
| SetIsReadOnly | (네이티브 등록) | A | 읽기 전용 설정 | A |
| ResaveFile / RemoveFile / LocalFileRecoverFolder / LocalFileRecovers / OpenRecover / RemoveRecover* | (web-apps 시작 화면·복구) | A | 자동 복구 파일 관리 | A (복구 폴더 직접 관리) |
| CheckUserId | common.js:196 | S | 사용자 ID(UUID) | A |
| GetEditorId / SetEditorId / GetFrameId / CallInFrame | (네이티브 등록) | S/A | 창/프레임 식별 | A |

### 2.2 대화상자 / 파일 열기 대화상자 / 드래그앤드롭

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| OpenFilenameDialog(filter, multi, cb) | 12개 파일, 19회 (`"images"`, `"cell"`, `"csv/txt"`, `"(*.xml)"`, 비디오/오디오 등 필터 문자열) | A (콜백) | 파일 선택 | A (dialog.showOpenDialog; 필터 키 → 확장자 표 필요) |
| SaveFilenameDialog | (injected) | A | 저장 대화상자 | A |
| loadLocalFile(path, cb, start, len) | cell/api.js:632 | A | 로컬 파일 바이트 읽기 | A |
| DownloadFiles(src[], dst[], cb) | word/Editor/InsertDocumentFile.js:237 외 | A | 파일 다운로드/복사 | A (net.fetch / fs) |
| GetDropFiles / SetDropFiles / ClearDropFiles | common.js:538 | S / A | 파일 드롭 목록(경로). **이미지 드롭이 이 경로로 동작** | A (preload 에서 `webUtils.getPathForFile`) — D: 드롭 이벤트 순서(네이티브는 DnD 훅에서 SetDropFiles 후 JS drop 이벤트가 발생) 재현 실험 필요 |
| IsImageFile | common.js:545 | S | 확장자/시그니처로 이미지 판별 | A |
| DropOfficeFiles | (네이티브 등록) | A | 오피스 파일 드롭 시 새 탭 열기 | A |

### 2.3 이미지

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| LocalFileGetImageUrl(path) | 12개 파일, 27회 | S | 이미지 경로 → 문서 media 폴더로 복사하고 `media/imageN.ext` URL 반환. 포맷 변환 포함(추정) | D (복사만이면 A, EMF/WMF/TIFF 변환이면 C) |
| LocalFileGetImageUrlCorrect / NativeCorrectImageUrlOnCopy·Paste | common.js:244, 428 | S | 복사·붙여넣기 시 이미지 URL 보정 | A |
| GetImageBase64(path) | editorscommon.js:12304, wordcopypaste.js:2962 | S | 이미지 파일 → base64 | A |
| GetImageOriginalSize(url) | apiCommon.js:4350 | S | 이미지 원본 크기 | A (헤더 파싱) |
| GetImageFormat | (네이티브) | S | 이미지 형식 | A |
| LocalFileGetImageUrlFromOpenFileDialog | (네이티브) | A | 열기 대화상자에서 바로 이미지 URL | A |

### 2.4 변환 / 문서 합치기 / 비교

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| convertFile(path, format, cb) | cell/api.js:676 (XML 데이터 소스 등) | A | 다른 형식으로 변환 후 콜백 | B |
| convertFileExternal / startExternalConvertation | common.js:103 | A | 다른 형식으로 내보내기(대화상자 포함) | B |
| saveAndOpen(content, fmtSrc, pathDst, fmtDst, cb, isOpen) | (injected) | A | 내용을 저장·변환 후 열기 | B |
| localSaveToDrawingFormat / 2 | apiBase.js:5845, word/api.js:2907 | A | 도형/차트 등 그리기 형식으로 로컬 저장 | B |
| CompareDocumentFile/Url, MergeDocumentFile/Url | word/api.js:13157–13290 | A | 다른 문서를 열어(x2t → bin) 비교·병합 | B |
| OpenBinaryAsNewFile / OpenWorkbook | cell/api.js:4290 | A | 바이너리를 새 문서(새 탭)로 열기 | B + 탭 관리(A) |
| SetAdvancedOptions | cell/Local/api.js:99 외 3 | A | CSV/텍스트 인코딩·구분자 선택 결과 전달 → x2t 파라미터(`m_nCsvDelimiter`, `m_nCsvTxtEncoding`) | B |
| openExternalReference | frameManager.js:171 | A | 외부 링크 문서 열기 | B |
| generateNew / getGenerationInfo / getOfficeFileType | (네이티브) | S/A | 새 문서/파일 종류 판별 | A / B |

### 2.5 인쇄 / PDF

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| Print_Start(id, pages, ..) / Print_Page(base64, w, h) / Print_End(flags) | cell/api.js:7319–7365, word/slide/pdf 각 4–6곳 | A (연속 호출) | sdkjs 가 만든 **그리기 명령 스트림**(base64)을 페이지 단위로 네이티브에 전달 → 네이티브가 PDF 생성·인쇄 | **C/D** — 스트림 → PDF 변환이 core(`graphics`/`PdfFile`)에만 있다. 대안: sdkjs 가 같은 페이지를 HTML 캔버스로 그리게 하여 `webContents.printToPDF`(A) — 정확도 다름, 실험 필요 |
| Print(json) | cell/api.js:456 | A | 인쇄 옵션 대화상자 트리거 | A (Electron 인쇄 대화상자) |
| IsFilePrinting / IsSupportNativePrint | Metafile.js:1974 | S | 인쇄 진행 여부 / 네이티브 인쇄 지원 | A |
| emulateCloudPrinting / SetPdfCloudPrintFileInfo / IsCachedPdfCloudPrintFileInfo | apiBase.js:5831, pdf/api.js:5324 | A / S | PDF "클라우드 인쇄"(PDF 로 만든 뒤 인쇄) 에뮬레이션 | D (PDF 생성 경로에 종속) |

### 2.6 폰트 / 맞춤법 / 사전

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| LoadFontBase64(id) | Externals.js:173, pdf/engine/viewer.js:112 | **S** | 폰트 파일을 읽어 **호출 직후 `window[id]`("크기;base64")** 에 넣어 둠. sdkjs 가 바로 읽음 | A (preload 에서 `fs.readFileSync` 후 `window[id]` 설정. 시스템 폰트 접근 허용 목록 `CheckFont` 필요) |
| getFontsSprite | (네이티브) | S | 폰트 목록 썸네일 스프라이트 | C (스프라이트 생성은 core 폰트 렌더) / D |
| GetFontThumbnailHeight | commonDefines.js:453 | S | 썸네일 높이 | A (상수) |
| **AllFonts.js / font_selection.bin 생성** | (요청 가로채기, cefview.cpp:5350; `window.native.GenerateAllFonts` 폴백) | 비동기 생성 | 시스템·번들 폰트를 스캔해 sdkjs 가 쓰는 폰트 사전(AllFonts.js), x2t 용 `font_selection.bin`, 썸네일 PNG 생성 | **C** (core `CApplicationFonts`/`CApplicationFontsWorker`; 설치본에 단독 실행파일 없음 → core 에서 `allfontsgen` 빌드해 자식 프로세스로 쓰면 B 로 내려갈 수 있음, 미확인) |
| SpellCheck(json) | apiBase.js:2468 외 | A (콜백) | 맞춤법 검사 | C/D (hunspell.dll 바인딩, 또는 JS/WASM hunspell(nodehun 등), 또는 Chromium 스펠체커 — 한글 사전 제공 여부 실험 필요) |
| getDictionariesPath | engine.js:938 | S | 하이픈 사전 폴더 URL | A (`file://` 또는 커스텀 프로토콜) |

### 2.7 클립보드 / 창 / 입력

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| Copy / Paste / Cut | (네이티브가 컨텍스트 메뉴·툴바용으로 등록; sdkjs 는 직접 호출 안 함) | A | 웹뷰 복사·붙여넣기 | A (`webContents.copy/paste/cut`) |
| getEngineVersion | clipboard_base.js:1051 | S | 앱 간 클립보드 호환 판정용 엔진 버전 | A (상수) — 형식 호환은 D |
| CheckNeedWheel | EventsController.js:2137 외 6 | S | 휠 이벤트 처리 여부(true/false) | A |
| GetSupportedScaleValues | device_scale.js:39, plugins.js:1812 | S | 모니터 배율 목록(HiDPI 대응) | A (`screen`) |
| SetFullscreen | Transitions.js:3425 | A | 슬라이드쇼 전체 화면 | A |
| execCommand(cmd, arg) | web-apps Desktop.js(31회) | S(반환 사용 일부) | 문자열 명령 채널. 사용 명령: `editor:config`, `editor:onready`, `editor:event`, `doc:onready`, `webapps:entry`, `webapps:features`, `title:button`, `title:dblclick/mousedown/mousemove/mouseup`(창 이동), `althints:show/keydown`, `uitheme:changed`, `quickaccess:changed`, `create:new`, `open:recent`, `recent:forget`, `go:folder` | A (ipcRenderer, 창 제어는 BrowserWindow). 창 이동 마우스 이벤트는 `app-region: drag` 로 대체 가능 |
| getViewportSettings / `_setViewportSettings` | Desktop.js | S | 창 뷰포트(제목줄 높이 등) | A |
| features(객체), attachEvent, LocalFileRecents, LocalFileTemplates, getClouds, getPortalsList, getPortalAuthToken | Desktop.js, 시작 화면(desktop-apps/loginpage) | S/A | 시작 화면·최근 파일·템플릿·클라우드 | A — **시작 화면은 어차피 새로 만드는 부분**(설계 목표 1순위) |
| CreateEditorApi(`_CreateEditorApi`) | apiBase.js:265 | A | 에디터 API 객체 등록 통지 | A |
| ConsoleLog | (네이티브) | A | 콘솔 로그 | A |
| LoadJS(url) | editorscommon.js:11699 | **S** | 스크립트 텍스트 동기 로드 후 반환 | A (preload `fs.readFileSync`) |
| startReporter/endReporter/sendToReporter/sendFromReporter | slide/api.js:7701–8000 | A | 발표자 보기(두 번째 창) | A (BrowserWindow 2개 + IPC) — D: 창 간 메시지 지연 |

### 2.6b 플러그인 / 매크로 / 미디어

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| GetInstallPlugins / GetBackupPlugins | common.js:439 외 | S | 설치된 플러그인 목록 | A |
| PluginInstall / PluginUninstall | apiBase_plugins.js:1569, 1946 | S | 플러그인 zip 설치·제거 | A (zip 해제 라이브러리) |
| isSupportPlugins / isSupportMacroses / isSupportNetworkFunctionality | plugins.js:995, apiBase.js:4815, Main.js:483 | S | 기능 스위치(불리언) | A (true/false 상수) |
| MediaStart / MediaEnd / CallMediaPlayerCommand / IsSupportMedia / AddAudio / AddVideo | apiBase.js:3591·3724, GraphicObjectBase.js:3142, slide/Local/api.js | S/A | 슬라이드 내 동영상·오디오: **네이티브 libvlc 창을 문서 위에 겹쳐 재생** | D (HTML5 `<video>` 오버레이로 대체 가능한지, 코덱 범위). 먼저 `IsSupportMedia=false` 로 시작 가능 |

### 2.7b 서명 / 암호화 / 클라우드 — 대부분 drop 가능

| 함수 | 호출 | 동기 | 하는 일 | 분류 |
|---|---|---|---|---|
| IsSignaturesSupport / IsProtectionSupport | apiBase.js:4202, 4208 | S | 전자서명·보호 지원 여부 | A **drop** (false) |
| Sign / RemoveSignature / RemoveAllSignatures / ViewCertificate / SelectCertificate / GetDefaultCertificate / SetSupportSign, `DesktopOfflineAppDocumentSignatures`, `asc_LocalRequestSign` | apiBase.js:4150–4197, common.js:587–699 | A | 전자서명(`ooxmlsignature.dll` + 인증서 저장소) | **drop** (필요하면 C) |
| isBlockchainSupport / IsCloudCryptoSupport / IsCachedPdf… / PreloadCryptoImage | FileMenu.js:405, viewer.js:117 | S | 블록체인·클라우드 암호화 지원 여부 | A **drop** (false) |
| CryptoAES_* / CryproRSA_* / CryptoGetHash / GetEncryptedHeader / SetCryptoMode / GetCryptoMode / Get·SetAdvancedEncryptedData / buildCrypted* / cloudCryptoCommand / _CloudCrypto* / _OpenFileCrypt / CryptoDownloadAs / Crypto_GetLocalImageBase64 / isFileCrypt / isFileSupportCloudCrypt / CheckCloudFeatures | 암호화 플러그인(`encrypt/*`), apiBase.js, 로그인 | S/A | 문서 암호화(로컬 암호 문서·클라우드 암호화) | **drop** (CryptoAES/RSA 는 node crypto 로 쉬움 A; 문서 암호 열기는 x2t `m_sPassword` B) |
| setCookie / setAuth / getAuth / checkAuth / Logout / getCookiePresent / sendSimpleRequest / setPortalsList / updateClouds / addCloud | 로그인·클라우드 페이지 | A | 클라우드(포털) 로그인 | **drop** (가족용 오프라인 앱) |
| SendByMail | (네이티브) | A | 메일 보내기 | drop |
| ApplyAction / InitJSContext / SetInitFlags / js_message / `_CallInAllWindows` / `_sendSystemMessage` / `_GetHash` | 내부 | A | 내부 배관(창 간 메시지) | A |
| getToolFunctions / callToolFunction / `_createProcess` / `_stdin` / `_endProcess` | AI 에이전트 플러그인 | S/A | AI 도구 호출·자식 프로세스 | **drop** (AI 플러그인 제외) |
| NativeViewerOpen / IsNativeViewer | word/Local/api.js:48 | S | PDF·XPS·DjVu 를 core 로 렌더하는 "네이티브 뷰어" | D (v10 은 PDF 를 sdkjs 의 wasm 뷰어로도 처리 — 어느 경로를 쓰는지 실험) |

## 3. 항목별 집계 (표의 행 단위가 아니라 **함수 이름 단위**, 대략)

네이티브에 등록된 202개 중 sdkjs/web-apps 가 실제 호출하는 것 ≈ 100개를 기준으로 분류했다. (표에서 `/` 로 묶인 행은 같은 분류로 센다.)

| 분류 | 개수(대략) | 비고 |
|---|---|---|
| A Electron 기본 | ≈ 70 | 파일 시스템·대화상자·창·클립보드·상수 반환 |
| B x2t 자식 프로세스 | ≈ 15 | 열기/저장/변환/비교·병합/CSV 옵션 |
| C 네이티브/코어 바인딩 | ≈ 4 | AllFonts 생성, 폰트 스프라이트, 인쇄 스트림→PDF, 맞춤법(+전자서명은 drop) |
| D 불확실 | ≈ 8 | `LocalFileGetImageUrl` 변환, 미디어, 네이티브 뷰어, 클라우드 인쇄, 드롭 타이밍, AddChanges |
| drop 가능(A 스텁) | ≈ 45 | 서명·암호화·클라우드·AI·블록체인 |

(정확한 숫자 집계는 하지 않았다. 표를 갱신하면서 맞출 것.)

## 4. 동기 반환 함수 (Electron 에서 가장 까다로운 부류)

`LoadFontBase64`(부수효과로 `window[id]` 설정), `LoadJS`, `IsLocalFile`, `IsLocalFileExist`, `LocalFileGetImageUrl`, `LocalFileGetSourcePath`, `LocalFileGetSaved`, `LocalFileGetOpenChangesCount`, `LocalFileGetRelativePath`, `GetOpenedFile`, `GetImageBase64`, `GetImageOriginalSize`, `GetDropFiles`, `IsImageFile`, `CheckUserId`, `CheckNeedWheel`, `GetSupportedScaleValues`, `GetInstallPlugins`, `PluginInstall/Uninstall`, `getDictionariesPath`, `getEngineVersion`, `getFontsSprite`, 각종 `is*Support`.

대응 전략: (1) 상수·상태성 값은 preload 가 문서 열 때 메인에서 받아 캐시 → 호출은 로컬 변수 읽기. (2) 파일 읽기류는 preload 에서 `fs` 직접 사용(contextIsolation 끄거나 `contextBridge` 로 노출 — `window.AscDesktopEditor` 는 메인 월드 전역이어야 하고 sdkjs 가 `window["X"]` 로 직접 읽으므로 **`contextIsolation:false` 또는 메인 월드 주입이 필요**). (3) 나머지는 `ipcRenderer.sendSync`(느리지만 호출 빈도 낮음). `LocalFileGetImageUrl` 은 이미지 삽입마다 호출되므로 sendSync 로 충분.

## 5. 위험 상위 5개

1. **폰트 파이프라인(AllFonts.js/font_selection.bin/스프라이트)**: core 라이브러리 안에서만 생성. 설치본에 단독 도구가 없다. 한글 폰트(이름 매핑, 대체)·시스템 폰트 스캔 정확도가 직접 걸림. 없으면 에디터가 안 뜸 → **프로토타입 전제 조건**.
2. **인쇄/PDF**: `Print_Page` 스트림을 PDF 로 바꾸는 렌더러가 core 에 있음. 대체 경로(Chromium printToPDF)는 레이아웃 차이 위험.
3. **열기/저장 계약 재현**: x2t XML 파라미터(`m_bFromChanges`, 폰트·테마 경로, 비밀번호, CSV 옵션)와 변경분 파일 형식, `Editor.bin` 위치, 복구 폴더 규칙을 소스 없이 재현해야 함. core 소스가 없어 일부는 시행착오.
4. **동기 브리지 + 컨텍스트 격리**: sdkjs 가 `window["AscDesktopEditor"]` 를 직접 읽고 반환값을 바로 씀. preload 격리 설정과 성능(sendSync)·보안(file 접근) 균형.
5. **버전/태그 불일치와 Chromium 차이**: 분석 소스가 166/167/156 이고, Electron 의 Chromium 은 CEF(설치본)와 버전이 다름. 한글 IME 조합 이벤트, 클립보드 형식, 드롭 이벤트 순서, SharedArrayBuffer/wasm(x2t 아님, sdkjs 의 pdf 엔진) 동작이 달라질 수 있음.

(그다음: 미디어 재생, 맞춤법, 발표자 보기, 서명 — 모두 범위 축소·후순위 가능.)

## 6. 프로토타입(2단계) 실현 가능성 — 의견

**가능성 높음(조건부).** 근거: (a) 열기·저장이 이미 x2t 자식 프로세스 + XML 파라미터 방식이라 껍데기 교체에 걸림이 없다. (b) 편집기와 네이티브의 접점이 `sdkjs/*/Local` 의 얇은 계약(약 2천 줄)으로 모여 있다. (c) 서명·암호화·클라우드·AI 등 약 45개는 `false` 스텁으로 뺄 수 있다. (d) 한글 IME 는 브리지 밖(브라우저 표준 이벤트).

**전제 실험(2단계 시작 전/중에 확인할 것):**
1. **AllFonts.js 확보**: 먼저 옛 설치본이 실행 후 만든 사용자 데이터의 폰트 캐시(AllFonts.js, font_selection.bin)를 **복사해서 재사용**하면 폰트 생성 문제를 프로토타입에서 미룰 수 있는지. 그 다음 core 의 `allfontsgen` 을 빌드할 수 있는지(core 저장소 소스 필요).
2. **x2t 단독 호출**: docx → `Editor.bin` 변환을 XML 파라미터로 손으로 호출해 성공하는지(필요한 `m_sFontDir`, `m_sThemeDir`, `m_sTempDir` 포함). 여기까지가 2단계 목표 그대로.
3. **`DesktopOfflineAppDocumentEndLoad` 로 문서가 그려지는지**: `binary_content://` + `GetOpenedFile` 경로 또는 base64 직접 전달 중 어느 쪽이 맞는지 (`common/Local/common.js:184–` 열람 필요).
4. web-apps 를 `file://`/커스텀 프로토콜로 띄울 때 `AllFonts.js` 요청 가로채기, `contextIsolation` 설정, 한글 IME 조합 동작.
5. (후순위) 인쇄 스트림 → PDF 변환기 존재 여부, 시스템 폰트에 한글 폰트 포함 확인.

**못 한 것(정직하게):** 앱 실행·x2t 실행·빌드 일절 안 함. 태그가 정확히 일치하지 않는 소스로 읽음. core 소스가 없어 `x2t` 의 전체 옵션과 인쇄 스트림 처리, `LocalFileGetImageUrl` 의 변환 범위는 확인하지 못했다. 표의 "동기" 판정은 휴리스틱. 플러그인·로그인 페이지 쪽 호출은 전수하지 않았다.

## 7. 다음에 할 일 제안

- 2단계 착수: (1) `docs\`에 x2t 수동 변환 시험 스크립트(ps1, ASCII), (2) Electron 최소 껍데기 + preload 에 §2.1·2.2·2.6 의 A 항목만 구현, (3) 나머지는 스텁.
- 필요하면 옛 저장소 `external\upstream-10.0.0.169` 의 `converter\x2t.exe` 와 같은 버전 `fonts\` 를 그대로 사용(복사 금지, 경로 참조).

## 8. 1단계 예측 vs 프로토타입 결과 (2026-11-19 추가)

위 1~7절은 **앱을 실행하기 전**의 소스 조사다. 그 뒤 프로토타입(`app/`)을 만들고 사용자가 창에서 시험한 결과로 예측을 점검한다. 자세한 기록은 `docs/EXPERIMENTS.md`(절 번호), 옛 앱과의 비교는 `docs/COMPARISON.md`.

### 8.1 5대 위험 점검

| # | 1단계 예측 | 결과 |
|---|---|---|
| 1 | 폰트 파이프라인이 core 안에서만 생성되어 가장 큰 위험 | **여전히 열려 있음.** 공식 앱이 만든 캐시를 복사해 사용하면 `AllFonts.js` 인터셉트·글꼴 목록·미리보기 모두 정상(EXPERIMENTS 1, 8, 33). 생성기는 이 트리에 없음 |
| 2 | 인쇄 스트림→PDF 렌더러가 core 에만 있음 | **우회 성공(docx).** `x2t` 로 PDF 를 만들어 선택한 프린터로 인쇄. 저장 전 수정·프린터 목록·취소 처리 확인. 레이아웃 동일성·xlsx/pptx 는 미확인(25~31) |
| 3 | 열기/저장 계약 재현이 까다로움 | **해결.** `LocalStartOpen`→`EndLoad`→`GetOpenedFile`, 변경분 파일 형식(`"변경",` 반복), `m_bFromChanges` 로 저장, 다른 이름으로 저장·취소(0x5678)까지 재현(3, 11, 12, 23, 24) |
| 4 | 동기 브리지 + 컨텍스트 격리 | **해결(보안 타협).** `contextIsolation:false`, 하위 프레임 Node 허용으로 동기 호출을 그대로 지원. 동기 IPC 는 이미지 변환·내려받기에만 사용(34) |
| 5 | 버전 불일치·Chromium 차이로 IME/클립보드가 달라질 수 있음 | **문제 없음.** 한글 IME·한자·클립보드·끌어다 놓기가 Chromium 표준 동작으로 정상(19, 20, 35~37). 예상 밖 차이는 `dragover` 가 `drop` 을 막는 점(37) |

그다음 순위로 적었던 맞춤법은 설치본의 웹용 hunspell wasm 엔진을 워커 스레드로 구동해 해결(32).

### 8.2 분류 점검 (A/B/C/D)

- **C(네이티브 필요)로 본 것**: AllFonts 생성(미해결), 폰트 스프라이트(복사본으로 해결), 인쇄 스트림→PDF(x2t 로 우회), 맞춤법(wasm 으로 해결). 네이티브 애드온은 **아직 하나도 쓰지 않았다.**
- **D(불확실)로 본 것**: `LocalFileGetImageUrl` 변환(해결: 복사 + Chromium 디코드로 PNG 변환, tiff/emf/wmf 제외), 드롭 타이밍(해결: 캡처 단계 리스너), 클라우드 인쇄·네이티브 뷰어·미디어·`AddChanges` 는 손대지 않음.
- 예상 못 한 항목: `printer:config`(프린터 목록을 네이티브가 밀어 넣어야 인쇄 버튼이 켜짐), `SpellCheck("clear")` 응답 규약, `endReporter`, 폰트 스프라이트의 `isSupportBinaryFontsSprite`·`getFontsSprite`, 리본 `Copy/Cut/Paste`.

### 8.3 실제 사용 집계 (브리지 로그 31개 분석)

- docx/xlsx/pptx 를 열고 저장·인쇄·붙여넣기까지 하는 동안 편집기가 **실제로 호출한 브리지 함수는 36개**였고 전부 구현했다. 구현 멤버는 56개(상수·기능 스위치 포함).
- 구현이 없어 `undefined` 를 돌려준 채로 조회된 이름은 3개뿐(`GetImageOriginalSize`, `getViewportSettings`, `onFileLockedClose`)이며 오류는 없었다.
- 1단계 표의 약 100개 중 나머지(시작 화면·클라우드·플러그인·서명·암호·복구·미디어·PDF 뷰어 등)는 문서 3종의 편집 흐름에서는 호출되지 않았다. 즉 "편집 코어"에 필요한 브리지는 약 36개이고, 제품화에 필요한 나머지는 각 기능(시작 화면, 복구 등)을 만들 때 하나씩 늘리면 된다.
