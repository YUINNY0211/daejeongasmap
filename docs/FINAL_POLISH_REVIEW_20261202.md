# 8801 추가 검수 마무리 — 최종 운영자 검수 대기

## 공식 기준과 누적 작업

main 2f22f13116fba9db80af5a4638a953897e19f6c4 / 운영 Pages c0c557e9-9d5c-4efa-a4aa-488d3ee74877. 이전 docs/POST_RELEASE_UI_REVIEW_20261202.md 및 docs/SEARCH_FEEDBACK_REVIEW_20261202.md 수정본을 그대로 이어서 작업했다. 이 문서가 메인 FAQ 페이지 수와 업데이트 디자인의 최신 정정 기준이다. 독립 FAQ/업데이트 페이지는 변경하지 않았다.

## 반영 결과

1. 일반 검색 input은 보완됐지만 조회 검색 input은 넓은 모바일/터치 화면의16px 대상에서 빠져 있었다. 두 검색창 모두 max767px 또는 coarse touch에서16px를 적용했다. PC는15px 그대로다. 포커스만으로 지도/줌/전체화면을 바꾸지 않고, viewport 확대를 제한하는 속성도 넣지 않았다.
2. 한눈에 보기 FAQ만 Q1~4/Q5~8/Q9~12의3페이지(4·4·4), 점3개로 변경했다. 기존 질문/답변/링크/이전·다음/토글/내용 높이 조절은 유지. 전체메뉴의 독립 FAQ는 기존4카테고리/12질문 그대로다.
3. 업데이트 팝업의 카드에 기존 서비스 공지와 동일한 faq-item/faq-answer를 재사용했다. 제목과 오른쪽 날짜/+/− 표시를 같은 방식으로 구성했다. 첫 항목만 기본 펼침, 이후 항목 접힘, native accordion 토글. 기록/문구와 전체 안내 페이지 보기 그대로. 앞으로 최상단 기록이 추가되어도 index0 기준이므로 동일하게 적용된다.
4. 이용 가이드의1~3단계 본문만 요청 전문으로 변경했다. 기존4단계 구성·제목·아이콘·디자인과4단계 의견 보내기 문구는 구조 SHA 비교로 보존했다.
5. 로컬 안내 표시는 localPreview 플래그와 loopback origin을 함께 만족할 때만 허용하도록 보완했다. 운영 API가 실수로 localPreview:true를 반환하는 경우에도 공식/preview 원격 도메인에서 안내가 나타나지 않음을 VM 회귀 검사했다. 토큰·제보·보안 로직은 변경하지 않았다.

## 실제 화면 및 회귀 검사

실제 로컬 Chrome/NAVER SDK: PC1440×1000, 모바일390×844, 넓은 모바일700×900, 태블릿820×1180. 두 검색창의 focus 전후 중심/줌/scale1/전체화면 상태가 동일했다. 터치 기기는 둘 다16px, PC는 둘 다15px. 초기 타임월드 중심과 줌12/12/12/11을 확인했다(700px는 기존 모바일 분기).

메인 FAQ의3페이지별4개, 점3개, 이전/다음, 답변 토글 및 오피넷 링크 확인. 업데이트 최신/이전 토글과 전체 안내 링크 확인. 실제 공지 카드와 업데이트 카드의 계산 스타일을 비교해 글꼴12px/굵기750/색상/배경/패딩12px/모서리11px/날짜12px·굵기400/접기 기호가 모두 같음을 확인했다. 이용 가이드4단계와 새 본문 확인. 페이지 가로 넘침/JavaScript pageerror 없음. 검수 화면은 비공개 백업에 저장했다.

focused9개 테스트 통과: final-polish, faq-seo, search-feedback, post-release-ui, fuel-detail, fuel-calculator, map-fuel-integration, sources-approved, service-update. 변경 JS/인라인 문법 및 diff 검사 통과. 앞선 실제 연속 검색·복합필터·다중 주유소 등록창 연결 검증은 유지하며, 해당 코드와 데이터가 동일함을 비교했다. 이번에 관련 깊은 검색을 불필요하게 반복하지 않았다.

## 운영 배포본 확인(읽기 전용)

- 현재 공식 운영은 c0c557e9 그대로. 실제 운영 Chrome에서 로컬 안내가 보이지 않고, localPreview=false 및 previewSandbox=false 확인.
- 운영 저장 유가 API는 server_stored이며 로컬 import가 아니다. /scripts/operations-local.mjs는404로 로컬 서버 소스가 공개되지 않는다.
- 시민 DB의 알려진 프리뷰 제보ID900001~900007은0건, 테스트/검증용 주유소명 표식도0건. 집계만 조회했고 제보 내용·개인정보를 읽거나 삭제하지 않았다. 이는 알려진 표식 검사이며 임의의 과거 수동 테스트 제보 원문까지 전수 판독한 것은 아니다.
- DB 주유소 행222개 중 현행 화면 원본220개 외 ID205/206 두 행은 active0/visible0인 기존 보존 행이다. 공개 복구/삭제/수정하지 않았다. 화면 데이터220/공개218과는 다른 보존 기준이다.
- 현재 및 후보 HTML에는 안내문이 hidden 상태로 포함되지만 화면에는 운영에서 표시되지 않는다. 원시 HTML에서 문구 자체를 제거한 변경은 아니다. 후보102개 정적 파일의 빌드 허용목록 검사에서 로컬 서버/scripts/tests/docs/백업/SQLite/env 원본 유입 없음. 프리뷰 샘플 생성기는 공식 호스트에서 플래그와 무관하게 실행되지 않는 회귀 검사도 통과했다.

## 변경 파일

index.html(메인FAQ3페이지·가이드 본문·캐시), assets/open-ui.css(두 검색창16px), assets/resource-popups.js/css(공지 카드 재사용), citizen-client.js(loopback 안내 조건), tests/faq-seo.test.cjs·search-feedback.test.mjs·ui-preview.test.cjs·ui-navigation.test.cjs(표시 경로별 최신 기준), tests/final-polish.test.mjs 및 tests/fixtures/guide-shell.json(가이드/안내/두 검색창 보존 검사). 기존 독립 페이지/승인 전문·문서 및 이전 수정사항은 이번 범위 외 그대로다.

## 미검증·보존·재개

미실시: iPhone/Safari 실기기의 자동 입력 확대/키보드, 실물 기기·모든 크기, 제보 실제 등록/변경/취소, GPS/외부 길찾기 앱, 하루6회 수집 장시간 관찰, 운영에 새 UI가 배포된 상태의 검사. Chrome viewportscale1 확인을 Safari 자동 확대의 실기기 검수로 보고하지 않는다.

시작216개 파일 중 이번9개 대상 외207개 SHA 동일. 주유소/좌표/ID/공개 여부, 이전 검색 보완/피드백 모드/초기 지도/배너/출처·약관/모든 정보 페이지 보존. 추가 수동 오피넷 API 호출0, 운영 DB/설정 쓰기0, Worker/D1/Queue/Cron/Secret 변경0. 커밋/푸시/운영 배포0.

8801 http://127.0.0.1:8801/ 에 반영되어 최종 검수 대기. 실제 운영본은 위 기존 배포 ID이며 새 후보와 구분한다. 승인 후 기존 절차로 후보 manifest·보안 검사·Pages 배포·skip-ci GitHub 동기화 및 중복 배포 방지 확인을 진행한다.

백업 .local-backups/final-polish-review-20261202/: before-working.zip(이번 직전 누적 작업), before-hashes.json, production-read.json, station-delta.json, browser.json, 검수 PNG, build-check.json, after-working.zip, RESUME.md. 이번 변경만 되돌릴 때는 before-working.zip의 대상 파일만 복구한다. 이전 누적 작업을 Git 운영본으로 reset하거나 운영 DB/설정으로 복원하지 않는다.
