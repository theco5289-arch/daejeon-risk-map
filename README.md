# 대전역 일대 재난위험지도

대전역 반경 약 1km(가로 2.2km × 세로 1.9km)를 대상으로 건물 단위 재난위험(침수·화재·인파 밀집)과 안전점수를 보여 주는 개인 테스트용 웹 지도다. 서버 없이 GitHub Pages로 배포하고, 교통소통정보는 GitHub Actions가 하루 세 번 받아 갱신한다.

## 구성

| 경로 | 내용 |
|---|---|
| `index.html`, `app.js` | 지도 화면 (SVG 렌더링, 외부 라이브러리 없음) |
| `data/bld.json` | 건물 10,871동 외곽선과 속성, 제한속도 기준 소방 도달시간 |
| `data/data.json` | 도로·하천·철도·공원·역 (OSM) |
| `data/net.json` | 지도 범위 표준노드링크 1,002개, 소방서 위치 |
| `data/cctv.json` | 교통 관제용·차량방범용·불법주정차용 CCTV |
| `data/traffic.json` | 최신 교통소통정보와 그 기준 소방 도달시간 (자동 갱신) |
| `data/traffic_history.json` | 갱신 기록 최근 30건 (자동 생성) |
| `scripts/graph.json` | 대전 동·중구 일대 표준노드링크 라우팅 그래프 |
| `scripts/update_traffic.py` | 소통정보 수집과 도달시간 재계산 |
| `.github/workflows/update-traffic.yml` | 한국시간 08:30, 13:00, 18:30 자동 실행 |

## 처음 설정

1. Settings → Pages → Source를 `Deploy from a branch`, 브랜치를 `main` / `/(root)`로 지정한다.
2. Settings → Secrets and variables → Actions → New repository secret에 `ITS_API_KEY`(국가교통정보센터 오픈API 인증키)를 등록한다.
3. Actions 탭에서 "교통소통정보 갱신"을 열고 Run workflow로 한 번 실행해 동작을 확인한다.

인증키는 저장소 파일에 넣지 않는다. 브라우저는 저장소의 json만 읽으므로 키가 노출되지 않는다.

## 산출 방식 요약

- 위험지수 R = H × E × (1 − 0.6 × S). H는 시나리오별 재해위험, E는 연면적 기반 노출, S는 안전점수다.
- S = 0.30·대피소 + 0.20·대중교통 + 0.15·공원 + 0.20·CCTV + 0.15·소방 도달.
- 침수 범위는 하천 중심선 버퍼, 대피소와 지하상가 범위는 가상 배치다. 계수와 등급 경계값은 테스트용이며 검증 대상이다.

## 데이터 출처

- 건물: 국가공간정보포털 GIS건물통합정보 (2026.12.09)
- 도로망: 국토교통부 표준노드링크 (2026.12.01)
- 교통소통정보: 국가교통정보센터 오픈API
- CCTV: 대전광역시 교통 관제용·차량방범용·불법주정차용 CCTV (공공데이터포털)
- 도로·하천·철도·역·소방서 위치, 배경지도: © OpenStreetMap 기여자 (ODbL)
