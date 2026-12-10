"""국가교통정보센터 교통소통정보를 받아 data/traffic.json을 갱신한다.

- 지도 범위의 링크별 통행속도·통행시간을 받는다.
- 표준노드링크 그래프(scripts/graph.json)에 실측 통행시간을 넣고,
  소방서에서 각 건물까지 최단 도달시간을 다시 계산한다.
- 소통정보가 없는 링크는 제한속도로 계산한다.

인증키는 환경변수 ITS_API_KEY로 받는다(GitHub Secrets).
"""
import heapq
import json
import os
import sys
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BBOX = dict(minX=127.27, maxX=127.565, minY=36.18, maxY=36.435)  # 대전 동·중·서구 일대
URL = "https://openapi.its.go.kr:9443/trafficInfo"
ACCESS_SPEED = 10 / 3.6  # 건물↔노드 접근 구간 (m/s)
FIRE_ACCESS_SPEED = 20 / 3.6  # 소방서↔노드 접근 구간 (m/s)


def fetch(key):
    q = dict(apiKey=key, type="all", drcType="all", getType="json", **BBOX)
    url = URL + "?" + urllib.parse.urlencode(q)
    with urllib.request.urlopen(url, timeout=60) as r:
        body = json.load(r)
    if body.get("header", {}).get("resultCode") not in (0, "0"):
        raise RuntimeError(f"API 오류: {body.get('header')}")
    return body["body"]["items"]


def load(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as f:
        return json.load(f)


def dijkstra(adj, sources):
    dist, src, pq = {}, {}, []
    for i, (node, t) in enumerate(sources):
        if t < dist.get(node, float("inf")):
            dist[node], src[node] = t, i
            heapq.heappush(pq, (t, node))
    while pq:
        t, u = heapq.heappop(pq)
        if t > dist[u]:
            continue
        for v, w in adj[u]:
            nt = t + w
            if nt < dist.get(v, float("inf")):
                dist[v], src[v] = nt, src[u]
                heapq.heappush(pq, (nt, v))
    return dist, src


def main():
    key = os.environ.get("ITS_API_KEY")
    if not key:
        sys.exit("ITS_API_KEY 환경변수가 없습니다.")
    items = fetch(key)
    speed = {i["linkId"]: float(i["speed"]) for i in items if i.get("speed") not in (None, "")}
    ttime = {i["linkId"]: float(i["travelTime"]) for i in items if i.get("travelTime") not in (None, "")}
    created = items[0]["createdDate"] if items else datetime.now(timezone(timedelta(hours=9))).strftime("%Y%m%d%H%M%S")

    g = load("scripts/graph.json")
    adj = defaultdict(list)
    for lid, f, t, length, spd in g["edges"]:
        w = ttime.get(lid) or length / (max(spd, 20) / 3.6)
        adj[f].append((t, w))
    sources = [(node, d / FIRE_ACCESS_SPEED) for node, d in g["fire_snap"]]
    dist, src = dijkstra(adj, sources)

    tr, fs2 = [], []
    for node, d in g["bld_snap"]:
        tr.append(round((dist.get(node, 1e9) + d / ACCESS_SPEED) / 60, 2))
        fs2.append(src.get(node, 0))

    out = {"t": created, "src": "국가교통정보센터 교통소통정보", "v": speed, "tt": ttime, "tr": tr, "fs2": fs2}
    with open(os.path.join(ROOT, "data/traffic.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    # 시간대 비교용 기록(최근 30건만 보관)
    hist_path = os.path.join(ROOT, "data/traffic_history.json")
    hist = load("data/traffic_history.json") if os.path.exists(hist_path) else []
    s = sorted(tr)
    hist.append({"t": created, "links": len(speed), "median_min": s[len(s) // 2],
                 "over5": round(sum(x > 5 for x in tr) / len(tr), 3),
                 "avg_speed": round(sum(speed.values()) / max(len(speed), 1), 1)})
    with open(hist_path, "w", encoding="utf-8") as f:
        json.dump(hist[-30:], f, ensure_ascii=False, indent=1)
    print(f"{created}: 링크 {len(speed)}개, 도달시간 중앙값 {s[len(s)//2]}분")


if __name__ == "__main__":
    main()
