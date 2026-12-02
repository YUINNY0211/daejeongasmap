# 정보 출처 및 갱신 기준 — 8801 통합 검수 대기

기존 미배포 8801 수정본을 그대로 이어서 작업했다. 기준 커밋 `4639821e1d4f25ac291e6ab15adbc2d049fe1196`, 운영 배포 `2da63bdd-1b10-480c-8287-1abcb6ec30d0`는 변경하지 않았다. 운영자 전체 메뉴 검토 및 통합 승인 전 커밋·푸시·배포 금지.

## 이번 변경

- `content/sources.md`: 운영자가 제공한 최종 전문을 그대로 반영.
- `sources/index.html`: 기존 페이지 틀, 메뉴, URL, 4개 섹션 순서와 ID를 유지하며 본문만 교체. 자동 갱신 시간표는 기존 `.table-scroll` 표 스타일 재사용. 공식 오피넷 홈페이지 링크 추가.
- `scripts/render-sources.mjs`: 승인 원문에서 정적 본문을 생성해 원문/독립 페이지 불일치를 예방. 다른 페이지 및 디자인 파일은 변경하지 않는다.
- `tests/sources-approved.test.mjs`, `tests/fixtures/sources-approved.json`: 승인 원문과 페이지 틀 해시, 정적 본문 일치, 섹션 순서, 시간표 및 출처 표시 검사.

## 보존 및 검증

수정 전 통합 작업 소스 203개를 백업했다. 이번 대상 원문/페이지 2개를 제외한 기존 201개 파일 해시가 모두 동일하다. 상세창 유종 누락 보완, 업데이트/공지와 팝업, 메인 오피넷 출처 한 줄, 사이트 소개 및 기존 테스트·재개 문서는 초기화하거나 되돌리지 않았다. 주유소 원본/좌표, 운영 환경/API 설정, Worker/DB/Secret/Cron은 수정하지 않았다.

`sources-approved` 검사 통과. `/sources`, `/sources/`, `/content/sources.md` HTTP200 및 제공 파일 원문 일치. 정적 페이지에는 Markdown 자동 교체 설정이 없어 구원문으로 덮어쓰는 경로가 없다. 다른 안내 경로는 기존 `/sources`로 연결된다.

로컬 실제 headless Chrome에서 모바일390×844, 태블릿820×1180, PC1440×1000을 확인했다. 4개 섹션, 시간표 6행, 페이지 가로 넘침 없음, JavaScript pageerror 없음. 표는 기존 CSS와 내부 가로 스크롤을 그대로 사용한다. 검수 화면은 비공개 백업 PNG에 저장했다. 실물 기기 및 운영 사이트의 새 화면은 검수하지 않았다.

공식 링크 `https://www.opinet.co.kr/` 홈페이지는 HTTP200 확인. 홈페이지 접근만 했으며 추가 수동 유가 API 호출은 0회다. 운영 설정 쓰기·운영 DB 쓰기·커밋·푸시·배포는 하지 않았다. 기존 정규 자동 수집은 그대로 유지한다.

## 백업과 다음 작업

`.local-backups/sources-final-20261202/`에 수정 전 `before-integrated.zip`, 기존 소스 해시, 승인 원고, `verification.json`, 모바일/태블릿/PC PNG, 수정 후 `after-integrated.zip`, `RESUME.md`를 보관한다. 기존 `.local-backups/fuel-detail-notices-20261202/` 백업과 기록도 유지한다.

8801 접속 주소: http://127.0.0.1:8801/sources/ . 나머지 전체 메뉴 검토 후 현재 누적 수정본을 통합 검수하고, 운영자 승인 후 배포 manifest 갱신·보안 검사·운영 배포·GitHub 동기화를 진행한다. 이전 유종/공지 검수 보고서의 출처 페이지 보존 설명은 당시 작업 범위 기록이며, 이번 최종 전문이 새 출처 페이지 기준이다.

후속 확정: 이 문서의 검수 대기 상태는 운영자의 통합 배포 승인으로 해소됐다. 최종 결과와 운영 기준은 INTEGRATED_RELEASE_20261202.md 및 PRODUCTION_BASELINE.md를 따른다.
