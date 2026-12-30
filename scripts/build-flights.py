#!/usr/bin/env python3
"""One world picture of aircraft from OpenSky, without an account, for all visitors.

Usage: build-flights.py <output.json>
A world request costs 4 of the 400 free credits a day, so do not run it more often than each 15 minutes.
"""
import json, pathlib, sys, urllib.request

STATES = "https://opensky-network.org/api/states/all"
AGENT = "MoreMaps flights (moremaps.org; one shared request each 15 minutes)"


def convert(answer):
    """Aircraft in the air with a recent position, as short rows (see earth-flights.js)."""
    now, countries, rows = answer["time"], {}, []
    whole = lambda v: None if v is None else round(v)
    for s in answer.get("states") or []:
        lon, lat, at = s[5], s[6], s[3]
        if s[8] or lon is None or lat is None or at is None or now - at > 120:
            continue
        height = s[7] if s[7] is not None else s[13]
        rows.append([s[0], (s[1] or "").strip(), countries.setdefault(s[2], len(countries)), round(lon, 4), round(lat, 4),
                     whole(height), whole(s[9]), whole(s[10]), None if s[11] is None else round(s[11], 1), now - at])
    return {"time": now, "source": "The OpenSky Network, https://opensky-network.org", "countries": list(countries), "rows": rows}


if __name__ == "__main__":
    call = urllib.request.Request(STATES, headers={"User-Agent": AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(call, timeout=60) as reply:
        data = convert(json.load(reply))
    if len(data["rows"]) < 500:
        raise SystemExit(f"Only {len(data['rows'])} aircraft; the previous file stays")
    pathlib.Path(sys.argv[1]).write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print("Aircraft in the air:", len(data["rows"]))
