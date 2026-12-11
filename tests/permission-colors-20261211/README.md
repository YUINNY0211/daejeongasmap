# 위치 권한 안내·선택 색상 추가 회귀

기준: `approved-8844-20261211-permission-emerald`. 기존 `tests/approved-20261211`을 보존하며 색상 기대값 두 개만 이번 승인값으로 바꾼 실행 복사본을 사용한다.

기존 8844 서버를 그대로 사용한다. 새 포트·운영 API 전체 순회·실제 위치정보 전송은 하지 않는다.

```powershell
node tests/permission-colors-20261211/run.mjs
node tests/permission-colors-20261211/run.mjs all --prepare-only
```

`APPROVED_SOURCE_DIR`은 실제 8844 정적 파일 루트로 지정할 수 있다. `APPROVED_TEST_URL`은 loopback 주소만 허용한다. Chrome/Playwright 경로는 `CHROME_PATH`, `PLAYWRIGHT_MODULE`로 지정한다. 출력은 `.local-backups/permission-colors-regression`이며 배포 대상이 아니다. `before.css`는 이 변경 직전 승인 CSS다.

- `permissions`: 16개 UA/platform/touch 조합의 순수 함수 분기, 대표 4환경을 Chrome에서 모사한 최초 안내/상세 펼침/다시 접기/닫기/개인정보 문구/자동 닫힘 방지 검증.
- `surface`: 홈·확대 지도에서 선택 버튼 본체/가상 요소와 모든 상위 opacity/filter/mix-blend-mode 검사, 짧은 모바일 화면의 안내 경계 및 NAVER 로고 겹침 검사.
- `colors`: 기존 테스트로 320·390·690·768·1024px 터치 및 1440px PC에서 홈/확대 지도의 선택·해제·ON/OFF 색상 검사.
- `same-page`: 같은 페이지에서 이전 CSS와 현재 CSS의 좌표·스크롤·토글 색상·지도 상태 비교. PC는 전체 측정값 동일성 검사.

필터·내 주변 기존 연동은 `node tests/approved-20261211/run.mjs functional`의 64개 조합을 재사용한다. 가격·정렬 데이터는 기존 로컬 fixture/서버 경로를 사용한다. `verification.json`은 승인 시 검사 범위와 결과다.

실물 iPhone/iPad/Galaxy 및 각 브라우저 앱의 실제 설정 화면·실제 GPS는 미검증이다. UA 모사 결과를 실기기 검수 완료로 해석하지 않는다. 버전·UA 위장에 따른 식별 제한이 있다.
