# 최종 누적 승인본 운영 릴리스

이전 공식 기준 main2f22f13116fba9db80af5a4638a953897e19f6c4 / Pagesc0c557e9-9d5c-4efa-a4aa-488d3ee74877. FINAL_POLISH_REVIEW_20261202.md까지의 모든 누적 작업과 FAQ 고정 높이를 운영자가 승인했다. 검색 후 지도 배경 관련 추가 요청은 보류되었으며 이번 단계에서는 검색/지도 코드를 추가 수정하지 않았다.

## 최종 구성

타임월드 초기 중심·기기별 확대, 모바일 단방향 배너, 피드백 미선택 안내/지도 스크롤, 검색/필터 문맥 분리·주소/대표 장소 이동·피드백 조회 선택 연동, 두 검색창 터치16px, 지도 고급유 문구, 메인 FAQ3페이지4·4·4, 공지 카드 형식 업데이트, 이용 가이드1~3 본문, 출처 축소 시간표, 약관④⑤ 등 기존 승인 누적 작업을 모두 포함한다. 주유소220/공개218, 승인 좌표/ID, 정보 페이지/독립 FAQ·업데이트 및 운영 데이터는 보존한다.

FAQ는 세 페이지를 접은 자연 높이 중 최댓값을 화면 폭마다 측정한다. 답변 펼침은 높이 기준에 포함하지 않으며 각 페이지 내부에서 스크롤한다. 팝업/탐색 영역은 고정하고 짧은 화면은85vh 한도 안에서 FAQ만 줄인다. 원래 접기·펼치기·링크/색상/탐색과 전체메뉴 FAQ는 유지한다.

## 검증

기존 POST_RELEASE_UI_REVIEW, SEARCH_FEEDBACK_REVIEW, FINAL_POLISH_REVIEW의 실제 NAVER SDK/검색/필터/폰트/카드/운영 비노출 검증을 재사용했다. 새 FAQ는 Chrome PC1440×1000/태블릿820×1180/모바일390×844/짧은 모바일390×500에서 세 페이지 전환·답변 펼침·내부 스크롤과 팝업/탐색 위치 불변 확인, JS 오류0. 필수7개 회귀 검사 통과. Safari/실물 기기, 시민 제보 실제 쓰기, GPS/외부 길찾기, 장시간6회 수집 관찰은 재실시하지 않았다.

로컬 안내는 hidden 원문과 loopback+localPreview 조건을 유지한다. 운영에서 화면 비노출/localPreviewfalse/previewSandboxfalse, fuelserver_stored, 로컬 서버 소스404, 알려진 샘플 표식0 확인 기록을 유지한다. 원시 HTML에는 hidden 안내 문구가 존재하며 UI 노출과 구분한다. 로컬 전용 서버·백업·SQLite·수집 원본·인증정보는 Git/정적 배포에서 제외한다.

이번 변경은 index.html FAQ 높이와 실제 배포일에 맞춘 약관 시행일만 추가했다. 이용약관의 나머지 문구와 개인정보/문의는 유지한다. 실제 시행일은 effective-date 기록과 배포 후 기준 문서에 명시한다.

## 운영·보안·복구

추가 수동 오피넷 API 호출0. Worker/D1/Queue/Cron/Secret 및 운영 DB에 쓰기 없음. Pages만 배포하고 GitHub는 skip-ci로 중복 자동 배포를 차단한다. 전체136개 배포 소스와 정적 출력·공식 페이지를 대조하며 관리자 페이지403와 _headers 예약 설정은 공개 파일 대조와 구분한다.

백업 .local-backups/final-release-20261202/: before-working.zip, before-hashes.json, before-operating.json, faq-check.json, STATE.json, 배포 기록, 최종 ZIP/Gitbundle/RESUME.md. 이전3개 검수 보고서와 각 백업을 보존한다. FAQ 수정→필수 검증→후보/운영 백업→Pages 배포→GitHub 동기화→최종 확인의 상태를 STATE.json에 기록한다. upload.txt가 있으면 재배포하지 않고 현재 배포부터 확인한다. UI 복구는 이전 Pages 또는 소스만 복원하며 DB/Worker/Cron/Secret은 되돌리지 않는다.

## 운영 배포 확인

Pages d94a07c5-299b-4ee4-8f9f-7b0d8ab583ec / 26. 12. 2. 21:59:27 한국시간. 공개100개 파일 응답 바이트와 공식 주요6경로 본문 일치,136개 소스 해시 일치. 관리자403 및 예약 _headers는 별도 구분했다. 저장 유가 API5유종 정상, Worker 배포 버전/운영 설정/Secret/Cron 불변. 약관 시행일2026-12-02. 실기기 검수와 장시간 자동 수집 관찰은 완료로 보고하지 않는다. 직접 업로드의 commit 메타데이터가 이전 Git 기준일 수 있으므로 실제 바이트와 최종 Git 소스로 일치 여부를 판단한다.
