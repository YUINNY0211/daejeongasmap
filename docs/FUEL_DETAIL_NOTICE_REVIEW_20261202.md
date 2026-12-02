# 8801 유종 누락·공지·출처 표시 검수 대기

기준 main: 4639821e1d4f25ac291e6ab15adbc2d049fe1196
운영 배포: 2da63bdd-1b10-480c-8287-1abcb6ec30d0
운영/GitHub 반영은 검수 승인 전 미실시. 기존 운영 배포 기준 manifest는 의도적으로 그대로 유지한다.

## 변경

- citizen-page.js: 상세 유종 목록을 지도와 같은 identity 확인 availability에 연결. 기존 취급정보와 정상 저장 가격을 결합하고 매 렌더마다 계산해 갱신에도 반영한다. LPG/등유 지원, 기존 고급유 표기·뱃지 구조·시설 표시는 유지.
- updates/index.html, assets/resource-popups.js: 승인 업데이트를 페이지 및 한눈에 보기 최상단에 추가. 기존 기록 내용/날짜 보존.
- notice/index.html, index.html: 승인 서비스 공지와 동일 접기·펼치기 추가. 기존 독립 상세 이동 링크 2개만 제거, 페이지/URL 유지. 한눈에 보기 서비스 안내에도 같은 공지 반영. 정책 본문/기존 운영 원칙 보존.
- index.html: 오피넷 외부 이동 카드를 회색 한 줄 출처로 교체. 기존 앵커 ID는 유지.
- faq.html, index.html: 사라진 외부 이동 버튼을 지칭하던 Q6 링크 문장만 /sources 안내로 변경. sources 페이지/원문은 바이트 단위 그대로이며, 기준본에는 오피넷 외부 href가 없었다. 새 링크를 추가하거나 출처 페이지를 편집하지 않았다.
- tests/fuel-detail.test.mjs, tests/helpers/station-fuels.mjs, tests/service-update.test.mjs 추가. tests/map-fuel-integration.test.mjs는 새 승인 공지/출처를 검사하면서 기존 정책과 원본 데이터 해시 검사를 유지.

## 저장 데이터 전수 대조

조회 시각: 2026-12-02T10:43:11.087Z (한국시간 2026-12-02 19:43). 마지막 정상 실행 종료: 2026-12-02T10:31:17.245Z. 관리 220, 공개 218, 비공개 ID208/209 그대로. 공개218×5=1,090조합을 실제 필터·상세 렌더 함수 및 계산기 모델로 대조.

| 유종 | 가격 확인 | 필터/상세 포함 | 상세 누락 전 → 후 | 가격 없는 기존 취급 |
|---|---:|---:|---:|---:|
| 휘발유 | 198 | 199 | 11 → 0 | 1 |
| 경유 | 198 | 198 | 10 → 0 | 0 |
| 고급휘발유 | 62 | 62 | 3 → 0 | 0 |
| LPG | 16 | 16 | 16 → 0 | 0 |
| 등유 | 57 | 57 | 57 → 0 | 0 |

가격 없는 기존 휘발유 취급정보 ID29 두바이주유소 도안씨티㈜ 유지. 미확인은 null이며 0원/미판매로 바꾸지 않음. 유종×지역×캐시백×검색 조합 및 유가 ON/OFF 집합 일치 검사 통과. 계산기 선택 유종·가격·실제 수집시각 일치. 신규 가격/스냅샷 갱신, UNI_ID 불일치, 0원/명시 미판매 분류 회귀 검사 통과.

## 검사와 한계

통과: fuel-detail, service-update, map-fuel-integration, fuel-calculator, fuel-controls, fuel-five-fuels, panel-layout, about-approved 검사. 변경 JS 및 인라인 script 문법, diff 공백(CRLF 허용), 보안 패턴 검사 통과. 이전 공지/업데이트 기존 항목과 승인 사이트 소개 보존 확인.

실제 로컬 headless Chrome: 모바일390×844, 태블릿820×1180, PC1440×1000에서 상세창 고급유/등유/LPG/가격 없는 휘발유 표시, 공지 접기·펼치기, 페이지 가로 넘침 없음, 상세 영역 가로 넘침 없음, JS pageerror 없음. 한눈에 보기 업데이트/공지 팝업 추가 내용과 공지 토글 확인. notice/current-location/, sources, about HTTP200. 검수 화면은 비공개 백업 PNG에 저장.

브라우저 테스트는 외부 요청을 차단했으므로 실제 NAVER SDK 지도/핀 클릭·줌 및 실물 모바일/태블릿/PC 검수는 미실시. 시민 제보 쓰기/공유/길찾기 외부 앱 실동작은 재검사하지 않았다. 원격 운영 브라우저 검수 미실시. 기존 백엔드 전체 검사는 이번 변경 범위 밖이라 반복하지 않았다.

## 보존·백업

운영 배포/Pages 연결/Worker/Secret 설정/Cron 전후 해시 동일, 원본 주유소와 좌표 동일. 기존 135개 배포 소스 중 요청한 6개 외 129개 해시 동일. 추가 수동 오피넷 호출0. 운영 DB 쓰기0. 운영의 기존 자동 수집은 유지. 광고/분석/추적 코드 추가 없음.

8801은 기존 operations-local 서버를 유지했다. 로컬 유가 SQLite만 백업 후 이번에 읽은 운영 저장 가격561건(개별531+지역평균30)을 오프라인 반영했다. 로컬 시민 DB는 건드리지 않았다. 비공개 백업: .local-backups/fuel-detail-notices-20261202/ (before.zip, fuel-local-before.sqlite, snapshot.json, audit.json, browser-results.json, 검수 PNG, after-working.zip, RESUME.md).

다음 작업: 운영자 8801 직접 확인 및 승인 → 배포 manifest 갱신/최종 보안 검사 → 운영 배포와 GitHub 동기화. 현재 신규 커밋·푸시·배포 없음.

후속 확정: 이 문서의 검수 대기 상태는 운영자의 통합 배포 승인으로 해소됐다. 최종 결과와 운영 기준은 INTEGRATED_RELEASE_20261202.md 및 PRODUCTION_BASELINE.md를 따른다.
