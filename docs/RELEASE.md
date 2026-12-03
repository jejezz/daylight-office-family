# 새 버전 릴리즈 방법

`v*` 태그를 push 하면 GitHub Actions(`.github/workflows/release.yml`)가 Windows 설치 파일(exe)과 macOS dmg 를 만들어 GitHub Release 로 올립니다. 보통 20분 안팎입니다.

## 순서

1. **버전 올리기** (같은 값으로 세 곳)
   - `app/package.json` 의 `version`
   - `app/package-lock.json` 맨 위 `version` 두 곳 (`"version"` 과 `packages[""].version`)
   - `app/brand.json` 의 `modified` 를 오늘 날짜로 (정보 화면의 "수정 날짜", 라이선스 요구사항)
2. **릴리즈 노트** (선택): `release-notes/<버전>.txt` 에 한글로 한 줄씩 `- ` 로 적습니다. 있으면 그대로 본문이 되고, 없으면 이전 버전 이후 커밋 제목이 영어·한글 섞여 들어갑니다. **태그를 달기 전에** main 에 들어가 있어야 합니다.
3. `docs/PROGRESS.md` 에 기록하고 main 에 커밋·push (PR 을 거쳐도 됩니다).
4. **태그 달고 push**
   ```
   git checkout main
   git pull
   git tag v0.3.4
   git push origin v0.3.4
   ```
5. Actions 탭에서 `release` 실행이 끝나면 Releases 페이지에 설치 파일과 `SHA256SUMS.txt` 가 올라갑니다.

태그(`v0.3.4`)와 `app/package.json` 버전(`0.3.4`)이 다르면 첫 단계에서 실패합니다. `v1.0.0-beta.1` 처럼 `-` 가 붙은 태그는 pre-release 로 올라갑니다.

## 먼저 시험하고 싶을 때

Actions 탭 → `release` → Run workflow (브랜치 선택). 빌드만 하고 Release 는 만들지 않으며, 결과 파일은 14일간 artifact 로 받을 수 있습니다.

## 실패했을 때

- 실행 로그에서 실패한 단계를 확인해 고친 뒤 main 에 반영합니다.
- 태그가 이미 push 됐고 Release 는 만들어지지 않았다면, 태그를 지우고 다시 답니다:
  ```
  git push origin --delete v0.3.4
  git tag -d v0.3.4
  ```
  수정을 main 에 넣은 뒤 4번부터 다시 합니다. 이미 만들어진 Release 는 GitHub 에서 지운 다음 다시 시도합니다.

## 참고

- macOS dmg 는 ad-hoc 서명이며 공증이 없습니다.
- 앱의 자동 업데이트는 `app/brand.json` 의 업데이트 서버를 보며 GitHub Release 를 직접 읽지 않습니다.
- 편집기 트리(`external/`)는 고정 파일 해시로 캐시되어, 업스트림 버전을 바꾸지 않는 한 다운로드는 첫 실행에만 일어납니다.
