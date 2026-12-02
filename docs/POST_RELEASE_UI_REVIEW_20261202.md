# 운영 승인본 이후 추가 UI 개선 — 8801 검수 대기

## 공식 기준과 범위

GitHub main: 2f22f13116fba9db80af5a4638a953897e19f6c4
운영 Pages: c0c557e9-9d5c-4efa-a4aa-488d3ee74877
운영 배포 시각: 2026-12-02 20:38:28 한국시간
기존 보고서 docs/INTEGRATED_RELEASE_20261202.md와 기존 백업/재개 기록은 보존했다. 현재 수정본은 미배포·미커밋이며 운영자 검수 승인 후에만 배포/푸시한다.

## 최초 지도

갤러리아 공식 오시는 길 https://ir.timeworld.co.kr/utility/map.html 의 공개 지도 data-latlng에서 위도36.351955207606984, 경도127.37816638310345 확인. 공식 매장 주소는 대전 서구 대덕대로211. 공개 원본 HTML은 비공개 백업에 보관했다. 주유소 좌표를 재추출/수정하지 않았다.

기존 설정 상한은 PC12/모바일10이었으나 실제 첫 화면은 전체 핀 fitBounds 후 더 낮아졌다. 초기 표시 한 번만 기존 fitted zoom에 요청한 상대 확대를 더하고 중심을 이동한다. 기존 initialMapZoom/fitInitialView, HOME·지역 중심, 선택·GPS·검색·홈 복귀·라벨 전환은 그대로다. 태블릿은 기존767px 분기를 유지한다.

| 실제 Chrome 화면 | 기존 최초 줌 | 변경 최초 줌 | 적용 |
|---|---:|---:|---|
| PC1440×1000 | 11 | 12 | +1 |
| 모바일390×844 | 10 | 12 | +2 |
| 태블릿820×1180 | 10 | 11 | 기존 PC 분기 +1 |

세 화면 모두 실제 SDK 중심36.3519552/127.3781664 확인. 첫 줌에서는 기존 일반핀83개/가격핀0개이며 기존 가격 전환 기준을 변경하지 않았다. 실제 SDK 줌14 가격핀 표시도 확인 후 원래 줌으로 복귀했다. 다른 크기는 기존 fitted zoom에 같은 기기별 델타를 적용한다.

## 배너와 피드백

사용자가 화면 이동이 아닌 배너 내부 롤링으로 정정했다. 기존 코드의 row.matches(':hover')가 터치 후 남아 모바일 타이머를 영구 중단하는 원인을 실제 재현했다. hover 일시정지를 (hover:hover) and (pointer:fine) 마우스 환경에만 적용했다. PC 기존 정지 동작/방향/6초 주기/0.55초 키프레임/감소 모션 설정은 유지했다. 모바일 터치 후 두 방향 교대에서 outgoing Y<0, incoming Y>0, 모두0.55초를 측정했다. 배너에 링크/버튼/클릭 기능은 추가하지 않았다.

미선택 캐시백 피드백: 기존 문구·모양을 유지하고 smooth 스크롤로 map-section 상단12px 여백을 확보한다. 자동 선택/입력창 열기/검색·필터 초기화/줌 변경 없음. PC·모바일·태블릿 실제 클릭에서 안내/스크롤/미선택/null/입력창 닫힘/줌 보존 확인. 이후 실제 지도 핀을 직접 클릭해 선택하고 기존 피드백 입력창 열기·닫기 및 선택 후 상세창 버튼 동작을 확인했다. 제보를 제출하지 않았다.

## 요청한 추가 UI

- 메인 FAQ만 안내문/카테고리 제목·아이콘 제거. 질문12/4페이지(4·2·3·3)/이전·다음/점/접기·펼치기/의견 보내기 연결 유지. 현재 페이지 높이에 맞춰 FAQ track 높이를 갱신해 짧은 페이지의 빈 공간 축소. 별도 애니메이션 추가 없음. 독립 faq.html/원문은 바이트 그대로이며 전체메뉴 FAQ의4개 제목과12개 질문 유지.
- 메인 업데이트 팝업만 각 기존 기록을 native details로 변환. 매번 첫 기록만 기본 펼침, 이전 기록은 제목/날짜 클릭으로 펼침. 첫 항목 기준이므로 이후 최상단 기록 추가 때도 적용. 기존 문구·전체 안내 페이지 보기 유지. 독립 updates/index.html은 바이트 그대로.
- 출처 시간표만 최대320px/화면 너비 이하, 중앙 배치. 제목과 모든 셀 중앙 정렬. 실제 행 높이 PC/태블릿39px·모바일37.25px. 원래 색상·테두리·시간·승인 전문 그대로. scoped CSS로 다른 표/정보 페이지에 영향 없음.

## 이용약관

제1조 기존①~③과 현재 위치 항목 앞에 요청한④·⑤를 그대로 삽입했다. 나머지 약관 전체·메뉴·URL·링크는 제거 전 SHA 비교로 동일함을 확인했다. 검수용 개정안 시행일은2026년12월2일. 현재 운영 약관은 아직 바뀌지 않았으며 실제 승인/배포일이 다른 날이면 그 날짜로 최종 시행일을 맞춰야 한다. 기존 약관은 정적 terms/index.html이 표시 원본이며 비어 있던 content/terms.md와 원문 로딩 구조는 변경하지 않았다. 개인정보/문의 전문·시행일은 바이트 그대로다.

## 변경 파일

index.html: 최초 지도 적용, 메인 FAQ 여백/제목, 피드백 스크롤 브리지 및 캐시 버전.
citizen-page.js: 미선택 피드백 스크롤 호출만 추가.
assets/map-fuel.js: 터치 hover로 인한 롤링 중단 방지.
assets/resource-popups.js·css: 메인 업데이트 접기·펼치기.
assets/info-pages.css, scripts/render-sources.mjs, sources/index.html: 시간표만 반응형 축소/중앙 정렬.
terms/index.html: 약관④·⑤와 검수용 시행일.
tests/faq-seo.test.cjs, tests/sources-approved.test.mjs: 이번 승인 범위를 반영하되 독립 FAQ/원문과 페이지 틀 검사를 유지.
tests/post-release-ui.test.mjs, tests/fixtures/post-release-terms.json: 상대 줌/정확 좌표/약관 보존/롤링/스크롤 회귀 검사.

## 검사 및 한계

focused8개 검사 통과: post-release-ui, faq-seo, sources-approved, about-approved, service-update, fuel-detail, fuel-calculator, map-fuel-integration. 실제 로컬 Chrome3폭에서 위 새 기능 및 SDK를 검사했다. FAQ 높이는 모바일 첫310px→둘째147px, 태블릿/PC236px→128px이며 답변 펼침에 맞춰 다시 확대된다. JS pageerror 없음, 소스/약관 페이지 가로 넘침 없음, 지도 이동 대상 상단이 약12px로 노출된다. PNG와 세부 JSON은 비공개 백업에 있다.

미실시: 실제 휴대폰/폴더블/태블릿 하드웨어, Safari/iOS, 모든 창 크기, 운영 사이트에 새 UI가 적용된 상태의 검사, 운영 제보 쓰기·GPS 권한·외부 길찾기 앱·장시간 자동 갱신 관찰. 예전 유종 전수 검사 결과는 그대로 보존하고 이번에는 관련 로직/데이터의 변경 없음과 핵심 회귀 검사로 확인했으며 DB 전수 조회를 불필요하게 반복하지 않았다.

## 보존·운영·복구

시작 기준211개 파일 중 이번 대상11개를 제외한200개 해시 동일. 주유소 전체 JSON, HOME/지역 좌표, FAQ 답변/독립 FAQ, 메뉴, 공지, 소개, sources 원문, 업데이트 독립 페이지, 개인정보/약관 외 법률 문서, 시민/수집 백엔드 보존. 운영 Pages/설정·Worker/Secret/Cron 전후 해시 동일. 추가 수동 오피넷 API 호출0, 운영 DB 쓰기0, 배포/커밋/푸시0. 현재 운영 기준 manifest는 유지하며 승인 후 새 후보 해시로 갱신한다.

8801: http://127.0.0.1:8801/ . 운영자 검수 대기.
백업: .local-backups/post-release-ui-20261202/ 의 before.zip, before-hashes.json, before-operating.json, before-sdk.json, browser.json, compact-browser.json, 검수 PNG, after-working.zip, RESUME.md. 이번 수정만 취소하려면 before.zip의 해당 변경 파일을 복구한다. 운영 DB/Worker/Secret/Cron을 복구/초기화하지 않는다. 기존 승인본과 통합 보고서는 그대로 유지한다.
