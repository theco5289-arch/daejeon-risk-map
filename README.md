# 대전 동·중·서구 재난위험지도

대전 동구·중구·서구 건물 116,954동을 대상으로 건물 단위 재난위험(침수·화재·인파 밀집), 안전점수, 소방 도달시간을 보여 주는 개인 테스트용 웹 지도다. 서버 없이 GitHub Pages로 배포하고, 교통소통정보는 GitHub Actions가 하루 세 번 받아 갱신한다. 지도 엔진은 MapLibre GL, 배경지도는 OpenStreetMap 타일이다.

## 구성

| 경로 | 내용 |
|---|---|
| `index.html`, `app.js` | 지도 화면 (MapLibre GL 4.7.1) |
| `data/geo.json` | 건물 외곽선 (1e-5도 정수, 델타 부호화) |
| `data/attr.json` | 건물 속성과 사전 계산값 (열 단위 배열, 문자열은 사전 부호화) |
| `data/traffic.json` | 최신 교통소통정보와 그 기준 소방 도달시간 (자동 갱신) |
| `data/traffic_history.json` | 갱신 기록 최근 30건 (자동 생성) |
| `data/layers.json` | 구 경계, 하천, 공원, 역, 소방서, CCTV, 가상 대피소, 지하상가 |
| `data/links.json` | 표준노드링크 (3개 구 범위) |
| `scripts/graph.json` | 라우팅 그래프, 소방서·건물의 그래프 노드 대응 |
| `scripts/update_traffic.py` | 소통정보 수집과 도달시간 재계산 |
| `.github/workflows/update-traffic.yml` | 한국시간 08:30, 13:00, 18:30 자동 실행 |

## 처음 설정

1. Settings → Pages → Source를 `Deploy from a branch`, 브랜치를 `main` / `/(root)`로 지정한다.
2. Settings → Secrets and variables → Actions → New repository secret에 `ITS_API_KEY`(국가교통정보센터 오픈API 인증키)를 등록한다.
3. Actions 탭에서 "교통소통정보 갱신"을 열고 Run workflow로 한 번 실행해 동작을 확인한다.

국가교통정보센터 API가 GitHub 호스팅 서버(해외)의 접속을 받지 않아 TLS 연결 단계에서 시간 초과가 난다. 그래서 갱신 워크플로는 Windows PC에 등록한 자체 호스팅 실행기(`runs-on: [self-hosted, Windows]`)에서 돌린다. PC에는 Git과 Python(모든 사용자용 설치, PATH 등록)이 필요하고, 정해진 시각에 PC가 꺼져 있으면 그 회차는 건너뛴다. 공개 저장소이므로 Settings → Actions → General에서 외부 기여자의 워크플로 실행에 승인을 요구하도록 설정해 둔다.

인증키는 저장소 파일에 넣지 않는다. 브라우저는 저장소의 json만 읽으므로 키가 노출되지 않는다.

## 산출 방식 요약

- 위험지수 R = H × E × (1 − 0.6 × S). H는 시나리오별 재해위험, E는 연면적 기반 노출, S는 안전점수다.
- S = 0.30·대피소 + 0.20·대중교통 + 0.15·공원 + 0.20·CCTV + 0.15·소방 도달.
- 침수 H는 하천 규모 계수로 나눈 유효거리를 쓴다. 침수 범위는 하천 중심선 버퍼, 대피소와 지하상가 범위는 가상 배치다. 계수와 등급 경계값은 테스트용이며 검증 대상이다.
- 도시부에 맞춰 정한 정규화 기준이라 서구 남쪽 농촌 지역은 안전점수가 0에 가깝게 나온다.

## 데이터 출처

- 건물: 국가공간정보포털 GIS건물통합정보 (2026.12.09)
- 도로망: 국토교통부 표준노드링크 (2026.12.01)
- 교통소통정보: 국가교통정보센터 오픈API
- CCTV: 행정안전부 전국CCTV표준데이터(대전광역시, 2026.05.20 기준), 대전광역시 교통 관제용·차량방범용·불법주정차용 CCTV (공공데이터포털)
- 구 경계·하천·공원·역·소방서 위치, 배경지도: © OpenStreetMap 기여자 (ODbL)
