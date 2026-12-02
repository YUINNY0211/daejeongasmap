# 정상 운영 버전 복구 기준

공식 기준과 파일 해시는 `PRODUCTION_BASELINE.md`, `release/production-manifest.json`을 사용한다. Git 저장소는 소스 백업이며 운영 DB와 Secret의 백업을 대신하지 않는다.

1. 기존 운영 배포 ID·DB 연결·Worker/Queue/Cron·Secret 이름/유형을 읽기 확인한다. 값을 로그에 출력하지 않는다.
2. Pages 장애는 정상 배포 `18e90d95-757a-4e26-930b-0a278e594e15`를 우선 복구 기준으로 삼는다. 그 이전 기준은 `0faf30e9-3f35-4a4e-a920-3e5288e5e04d`다. 운영자 승인 없이 재배포/롤백하지 않는다.
3. 수집 핵심 장애 시 승인 범위 안에서 전용 Worker/consumer/Cron만 중단한다. 기존 시민/통계 DB와 정상 가격·호출 증빙은 삭제하지 않는다.
4. DB 복구는 별도 승인된 백업/Time Travel 기준으로 수행한다. Git의 테스트 데이터나 로컬 가격 스냅샷을 운영에 import하지 않는다.
5. Secret은 기존 서버 바인딩을 보존한다. 프로젝트 설정 전체나 마스킹된 환경변수 사전을 덮어쓰지 않는다. 실제 자원 ID/비공개 설정은 운영자 보관소를 확인한다.
6. 복구 후 주유소220/218, 실제 저장 유가와 기준시각, 시민 기능·인증·Cron 상태를 확인하고 실제 화면/코드 검사 범위를 구분해 기록한다.

동기화 시 로컬 비공개 보관소에 소스 원본·운영 설정 메타·배포 증빙·Git bundle·SHA-256 매니페스트를 보관한다. 해당 백업과 임시 검사 파일을 GitHub나 Pages 정적 출력에 포함하지 않는다.

자동 재배포 방지: 배포하지 않을 소스 동기화 커밋은 `[skip ci]` 접두어를 사용하고, 푸시 후 정상 운영 배포 ID와 설정이 유지됐는지 확인한다. [Cloudflare 공식 안내](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/)에 따른 방식이며 자동 배포 전체 설정을 임의로 변경하지 않는다.
