"""S&P 500 52주 신고가(종가 기준)와 상승·하락 종목 수 → data/newhigh.json. update_heatmap.py 다음에 실행."""
import sys, time, datetime as dt
import urllib.parse
from common import get_json, load, save


def regular_close(sym):
    """spark의 마지막 종가가 비어 있을 때 정규장 종가(장후 가격 아님)를 따로 읽는다."""
    j = get_json(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?range=1d&interval=1d", retries=2)
    try:
        return j["chart"]["result"][0]["meta"]["regularMarketPrice"]
    except (KeyError, IndexError, TypeError):
        return None


def main():
    stocks = load("heatmap.json", {}).get("us", {}).get("stocks", [])
    info = {s["t"]: s for s in stocks}
    syms = list(info)
    hits, seen, last_days, moves = [], 0, {}, []
    for i in range(0, len(syms), 20):
        j = get_json("https://query1.finance.yahoo.com/v8/finance/spark?symbols="
                     + ",".join(syms[i:i + 20]) + "&range=1y&interval=1d")
        for s, v in (j or {}).items():
            if s not in info:
                continue
            raw = list(zip(v.get("timestamp") or [], v.get("close") or []))
            if raw and raw[-1][1] is None:
                raw[-1] = (raw[-1][0], regular_close(s))
            pts = [(t, c) for t, c in raw if c is not None]
            if len(pts) < 200:
                continue
            seen += 1
            day = dt.datetime.fromtimestamp(pts[-1][0] - 5 * 3600, dt.timezone.utc).date().isoformat()
            last_days[day] = last_days.get(day, 0) + 1
            cl = [c for _, c in pts]
            moves.append((day, cl[-1] - cl[-2]))
            if cl[-1] > max(cl[:-1]):
                hits.append((day, {"t": s, "n": info[s]["n"], "s": info[s]["sector"], "p": round(cl[-1], 2),
                                   "d1": round((cl[-1] / cl[-2] - 1) * 100, 2), "cap": info[s]["cap"]}))
        time.sleep(0.3)
    if not syms or seen < len(syms) * 0.9:
        print(f"[err] newhigh: {seen}/{len(syms)}종목만 수집 — 기존 파일 유지", file=sys.stderr)
        return 1
    asof = max(last_days, key=last_days.get)
    items = sorted((x for d, x in hits if d == asof), key=lambda x: -x["cap"])
    mv = [m for d, m in moves if d == asof]
    up, down = sum(m > 0 for m in mv), sum(m < 0 for m in mv)
    save("newhigh.json", {"asof": asof, "basis": "close", "n": len(mv), "up": up, "down": down,
                          "flat": len(mv) - up - down, "items": items})
    return 0


if __name__ == "__main__":
    sys.exit(main())
