# 운영 기준 소스 동기화 — 2026-12-02

공식 저장소는 `YUINNY0211/daejeongasmap`, 기준 브랜치는 main이다. Cloudflare에 남아 있는 과거 repo_name 표기는 이전 이름이며 repository ID가 같은 저장소임을 확인했다.

동기화 전 로컬 HEAD는 `769ae8a`, GitHub main은 그 다음 승인 커밋 `165d095`였다. 현재 정상 배포 `18e90d95-757a-4e26-930b-0a278e594e15`는 이후 미커밋 통합 소스를 직접 업로드한 버전이다. 원격 승인 커밋을 보존해 병합하고 실제 배포 파일 해시를 기준으로 동기화한다.

포함: 현재 운영 정적/서버/Worker 소스, SQL 스키마, 비밀값 없는 운영 설정 참고본, 오프라인 검사, 배포 파일 해시, 공식 기준/복구 문서. 운영 UI·정보 페이지·주유소 데이터의 바이트는 바꾸지 않는다.

제외: 로컬 백업·DB/가격 스냅샷·원본 API 응답·실수집 장부·인증/환경 파일·운영자 PC 경로·임시 원격 검사/관리 스크립트·비공개 데이터에 의존하는 과거 화면 검수 파일. 실제 API 키/토큰/Secret은 서버에 유지한다. 공개 시험 응답은 합성값이고 개인정보를 포함하지 않는다.

재배포 방지: 원격에 GitHub Actions workflow가 없음을 확인하고, Pages가 main push 자동 배포를 사용함을 확인했다. 동기화/병합 커밋에는 `[skip ci]` 접두어를 사용한다. Worker build trigger 목록은 현재 API 권한으로403이어서 직접 확인하지 못했다. [공식 SDK 유지보수자의 안내](https://github.com/cloudflare/workers-sdk/discussions/13216)에 따라 Worker도 지원하는 `[skip ci]`를 사용하고 푸시 후 Worker 상태/번들 불변을 확인한다. 푸시 뒤 Pages 배포 ID·환경 해시·DB 연결·Worker 설정·Cron을 비교하며 설정을 바꾸지 않는다. [Cloudflare 안내](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/)의 커밋별 배포 생략 방식이다.

`release/production-manifest.json`과 `node scripts/verify-production.mjs`가 공식 파일 기준이다. 공개 저장소만 내보낸 새 디렉터리에서 핵심 검사 및 해시 검증을 수행한다. Git 줄바꿈 변환은 `.gitattributes`로 막아 실제 업로드한 소스 바이트를 보존한다. 검사 정리는 런타임 기능 변경이 아니다.

최종 커밋 ID와 푸시·운영 유지 확인 결과는 해당 Git 기록 및 동기화 완료 보고를 기준으로 한다. 복구 절차는 `RECOVERY.md`, 운영 일정/한도는 `FUEL_OPERATIONS.md`를 사용한다. 비공개 최종 백업은 운영자 로컬 보관소에 보관하며 공개하지 않는다.

이번 작업은 재배포·추가 오피넷 호출을 수행하지 않는다. 하루6회 실제 전체 실행과 실제 브라우저 화면의 과거 미검증 범위를 동기화 검사로 대체하거나 완료로 표기하지 않는다.
