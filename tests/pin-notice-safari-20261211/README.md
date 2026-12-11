# 핀 선택색·안내 간격·Safari 문구 집중 회귀

기준: `approved-8844-20261211-pin-notice-safari`. 기존 8844만 사용하며 새 포트는 만들지 않는다.

```powershell
node tests/pin-notice-safari-20261211/run.mjs
node tests/pin-notice-safari-20261211/run.mjs all --prepare-only
```

`APPROVED_SOURCE_DIR`은 실제 8844 정적 파일 루트로 지정한다. 생략하면 현재 저장소를 사용한다. `APPROVED_TEST_URL`은 loopback만 허용한다. `PLAYWRIGHT_MODULE`, `CHROME_PATH`로 기존 브라우저 환경을 재사용할 수 있다. 출력은 `.local-backups/pin-notice-safari-regression`이다.

- `focused`: Git 기준 커밋 b9cbe7f의 변경 전 네 파일을 읽기 전용으로 가져와 현재 화면과 비교한다. 320·390·690·768·1024px 터치 및 1024·1440px PC의 홈/확대 지도 색상, 메뉴 치수/글꼴/토글, 지도 상태 및 안내 여백을 확인한다. PC에서는 안내 글줄 중심을 롤링 카드 하단과 검색창 상단의 중앙과 대조한다. 목록의 자동 scrollIntoView 차이를 제외하도록 동일한 스크롤 위치로 측정한다. 과거 파일은 테스트 요청에만 사용하며 실제 8844 파일을 덮지 않는다.
- `permissions`: 기존 16개 기기/브라우저 판별 사례와 대표 4환경의 DOM 동작 검사를 재사용한다. iPhone/iPad Safari 최종 문구, 기본·개인정보·재시도 문구, 상세 열기/접기/닫기와 읽는 중 유지 동작을 검사한다.
- `colors`: 기존 승인 테스트를 재사용하여 선택 배경 `#11945C`/흰색 글씨, 해제 복귀, 열린 민트색, 테두리, 유가 OFF/ON 및 PC 상태를 확인한다.

다른 브라우저 안내는 변경 전 helper 결과와 정확히 비교한다. 기존 서버/데이터/API/DB/갱신 코드는 수정하지 않으며 공개 가격 fixture/기존 로컬 서버만 사용한다. 테스트 실행 중 POST는 차단하고 GET 응답을 재사용한다.

`verification.json`은 실제 검사 범위를 기록한다. 실물 iPhone/iPad/Galaxy, 실제 Safari 앱·권한 설정 화면 및 GPS는 미검증이다. Chrome의 UA·화면 폭 모사를 실기기 검수로 간주하지 않는다.
