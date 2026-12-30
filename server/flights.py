#!/usr/bin/env python3
"""Live aircraft for moremaps.org: OpenSky -> one small file for all visitors.

Usage: flights.py <credentials.json> <output, e.g. /www/moremaps.org/www/live/flights.json.gz>

The credentials file must stay outside the web folder and outside git.
A world request costs 4 credits; one each 90 s is 3840 of the 4000 credits a day.
"""
import gzip, json, os, pathlib, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

TOKEN = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token"
STATES = "https://opensky-network.org/api/states/all"
INTERVAL = 90
AGENT = "MoreMaps live flights (moremaps.org; one shared request each 90 s)"


def request(url, data=None, headers=None):
    call = urllib.request.Request(url, data=data, headers={"User-Agent": AGENT, **(headers or {})})
    with urllib.request.urlopen(call, timeout=60) as answer:
        return json.load(answer)


class Token:
    def __init__(self, path):
        self.path, self.value, self.until = path, "", 0

    def get(self):
        if time.time() >= self.until:
            key = json.loads(pathlib.Path(self.path).read_text())
            form = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": key["clientId"], "client_secret": key["clientSecret"]})
            answer = request(TOKEN, form.encode())
            self.value, self.until = answer["access_token"], time.time() + answer.get("expires_in", 1800) - 120
        return self.value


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


def publish(data, target):
    """Replace the file in one step, so that nobody reads half of it."""
    target.parent.mkdir(parents=True, exist_ok=True)
    handle, name = tempfile.mkstemp(dir=target.parent, prefix=".flights-")
    try:
        with os.fdopen(handle, "wb") as out:
            out.write(gzip.compress(json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode(), 6, mtime=0))
        os.chmod(name, 0o644)
        os.replace(name, target)
    except BaseException:
        os.unlink(name)
        raise


def main():
    token, target = Token(sys.argv[1]), pathlib.Path(sys.argv[2])
    while True:
        start, wait = time.time(), INTERVAL
        try:
            data = convert(request(STATES, headers={"Authorization": "Bearer " + token.get()}))
            if len(data["rows"]) < 500:
                raise ValueError(f"only {len(data['rows'])} aircraft, keeping the previous file")
            publish(data, target)
        except urllib.error.HTTPError as error:
            if error.code == 401:
                token.until = 0
            if error.code == 429:  # no credits left; the server says for how long
                try:
                    wait = max(INTERVAL, int(error.headers.get("X-Rate-Limit-Retry-After-Seconds") or 900))
                except ValueError:
                    wait = 900
            print(f"OpenSky: HTTP {error.code}, next try in {wait} s", flush=True)
        except Exception as error:  # a network problem must not end the service
            print(f"{type(error).__name__}: {error}", flush=True)
        time.sleep(max(5, wait - (time.time() - start)))


if __name__ == "__main__":
    main()
