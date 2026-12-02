# 유가 운영 설정

운영 Worker는 `gasmap-fuel`, 전용 D1 바인딩은 `FUEL_DB`, Queue 바인딩은 `FUEL_QUEUE`다. Pages는 같은 유가 DB의 저장값을 조회한다. 기존 시민 DB와 통계 DB는 그대로 유지한다.

한국시간 01:30·02:30·09:30·12:30·16:30·19:30, UTC Cron `30 0,3,7,10,16,17 * * *`를 사용한다. 정상 계획은 28요청×6 + 전국 평균 하루1 = 169회/일이다. 최초 수동 수집·재시도는 별도 사용량이며 장부와 한도 보호에 포함한다.

현재 설정의 비밀값 없는 예시는 `workers/fuel/production.example.toml`이다. 이는 불완전한 참고 파일이며 배포 명령이 아니다. 실제 ID와 예산 기준을 확인하지 않고 적용하지 않는다. 검토용 비활성 설정 `wrangler.example.toml`을 현재 운영에 덮어쓰지 않는다.

API키는 Worker Secret `OPINET_API_KEY`에만 둔다. 자동 자원 검사는 기존 `CF_ANALYTICS_READ_TOKEN`을 사용한다. Secret 값을 파일·명령 인수·로그·GitHub에 저장하지 않는다. Pages 환경의 마스킹된 Secret을 다시 전송하거나 빈 값으로 갱신하지 않는다.

KST 일일 및 rolling24h의 보수적300회 보호, 외부 사용량 장부, 중복 슬롯/작업 차단, 자원 여유의 단기 승인과 갱신을 유지한다. 한도300은 기존 확인 기록과 보호 기준이며 사업자 계정의 최신 상한/리셋 시각을 임의 추정하지 않는다. 기존 사용량을0으로 초기화하지 않는다.

수집 실패/0원/누락은 정상 가격과 수집 기준시각을 덮어쓰지 않는다. 데이터 부재와 미취급을 구분한다. 배너는 성공적으로 저장한 가격 행의 기준시각을 사용하며 접속·예정·가격 변경 시각과 혼동하지 않는다. 전체 배치 종료시각과도 구분한다.

공개 GET·검색·필터·계산기 조작은 오피넷 수집을 호출하지 않는다. 수동 갱신은 별도 운영 제어이며 일반 방문자 기능으로 개방하지 않는다. 새로운 유종/프리미엄 API/광고·추적 기능을 승인 없이 추가하지 않는다.

필수 오프라인 검사 예:

```text
node scripts/verify-production.mjs
node --test tests/fuel-integration.test.mjs tests/fuel-dispatch-separation.test.mjs tests/fuel-technical-readiness.test.mjs tests/fuel-retention-capacity.test.mjs tests/fuel-predeploy-audit.test.mjs tests/price-pins.test.mjs
```

공개 검사는 명시적 합성 응답과 격리 SQLite를 사용한다. 원본 공급자 응답/로컬 백업이 없어도 실행되며 실제 오피넷·운영 DB에는 접근하지 않는다. 과거 원본 응답169회 재생 검증과 실수집 증빙은 비공개 보관한다.
