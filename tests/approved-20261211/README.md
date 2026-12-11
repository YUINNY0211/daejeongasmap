# 최종 승인 메뉴바 회귀 테스트

`original/`은 8844 검수에 실제 사용한 테스트 원본이다. 가격·운영 DB·Secret 사본은 포함하지 않는다. `verification.json`은 이미 통과한 검수의 범위와 실기기 미검증 사항을 기록한다.

## 재사용

기존 로컬 서버를 사용한다. 새 포트를 열지 않는다. 기본 주소는 `http://127.0.0.1:8844/`이며, 실제 가격 사본을 Git에 넣지 않고 기존 로컬 API/fixture를 사용한다. 운영 전체 회귀 호출은 허용하지 않는다.

```powershell
node tests/approved-20261211/run.mjs geometry
node tests/approved-20261211/run.mjs resets
node tests/approved-20261211/run.mjs functional
node tests/approved-20261211/run.mjs colors
node tests/approved-20261211/run.mjs same-page
node tests/approved-20261211/run.mjs protected
```

필요한 경우 `PLAYWRIGHT_MODULE`, `CHROME_PATH`, `APPROVED_SOURCE_DIR`, `APPROVED_TEST_URL`을 지정한다. 소스 기본값은 저장소 루트이며 테스트 URL은 loopback만 허용한다. 결과는 `.local-backups/approved-regression/`에 저장되어 배포·커밋에서 제외된다.

`node tests/approved-20261211/run.mjs --prepare-only`는 브라우저나 네트워크 없이 실행용 스크립트만 만들고 구문 검사한다. 이미 통과한 전체 UI 검수의 반복 실행이 아니다.

## 범위

- `geometry`: 홈 카드 경계, 유종 단독 홈 3줄 예외, 닫힘 복귀, 내부 지도/PC 비교용 기록.
- `resets`: 5개 구·5개 유종의 독립 전체 복귀, 반대 선택·목록·캐시백·내 주변 거리순 보존 및 재선택 해제.
- `functional`: 실제 렌더링 핀 ID와 주변 목록 ID·가격·거리·순서를 기존 규칙과 비교하는 64개 조합.
- `layout`: 폭별 36px 높이·옅은 테두리·2↔3줄과 PC 원본 유종 선택 영역.
- `colors`: 흰색/민트/선택색, 토글 색상과 상태 전환.
- `same-page`: 자동 scrollIntoView 차이를 배제하고 같은 페이지에서 팔레트 적용 전후 좌표·스크롤·토글·PC가 정확히 같은지 비교.
- `protected`: 계산기 두 경로/빈 지도 접기/입력 유지, LPG·등유, 주변 헤더 탭·스와이프/정렬/행/3↔5곳, 카드 순환/로고/위치 안내.

어댑터는 원본을 수정하지 않고 실행 복사본에 경로·브라우저 설정을 주입한다. 중간 검수 때의 통과 항목 생략은 제거한다. 최신 승인된 전체 복귀 의미에 맞춰 기능 테스트의 예전 '닫아도 선택 유지' 가정만 최종 독립 전체 복귀로 교체하며, 숨긴 목록의 높이 0을 오류로 세지 않도록 표시된 항목을 검사한다. 앱의 필터·지도 로직을 대체하지 않는다.

가격순·거리순은 기존 `GasNearbyRules` 결과뿐 아니라 실제 핀 ID·목록 DOM·가격·거리·순서를 함께 대조한다. 버튼이 보이는 것만으로 통과시키지 않는다. 지역/유종의 결과 0개는 기존 데이터와 반경에 따라 정상일 수 있다.

실제 기기·Safari 기존 저장 데이터 상태는 이 브라우저 테스트로 검증한 것으로 간주하지 않는다.
