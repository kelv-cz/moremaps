#!/usr/bin/env python3
"""Aircraft from OpenSky to moremaps.org/data/flights-live.json.gz, again and again.

Usage: build-flights.py <minutes>   (0 = once, and check the public file)
Runs in .github/workflows/flights-cache.yml. OPENSKY_KEY is the content of the credentials file from OpenSky.
A world request costs 4 of the 4000 credits a day; one each 100 s uses 3456.
"""
import base64, gzip, io, json, os, sys, tempfile, time, urllib.error, urllib.parse, urllib.request, uuid
import paramiko

TOKEN = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token"
STATES = "https://opensky-network.org/api/states/all"
TARGET, PUBLIC = "/web/data/flights-live.json.gz", "https://www.moremaps.org/data/flights-live.json.gz"
AGENT = "MoreMaps flights (moremaps.org; one shared request each 100 s)"
HOST = "37.205.8.44"
HOST_KEY = "AAAAC3NzaC1lZDI1NTE5AAAAICiDksZ3wdz8PV2mYhxNGqta/WuqeiExkHZF4DsYtgEl"
INTERVAL = 100
token = {"value": "", "until": 0}


def request(url, data=None, headers=None):
    call = urllib.request.Request(url, data=data, headers={"User-Agent": AGENT, "Accept": "application/json", **(headers or {})})
    with urllib.request.urlopen(call, timeout=60) as answer:
        return json.load(answer)


def bearer():
    if time.time() >= token["until"]:
        try:
            key = json.loads(os.environ["OPENSKY_KEY"].strip().lstrip("\ufeff"))
            form = {"grant_type": "client_credentials", "client_id": key["clientId"], "client_secret": key["clientSecret"]}
        except Exception:
            raise SystemExit("OPENSKY_KEY is missing or is not the whole content of the credentials file") from None
        answer = request(TOKEN, urllib.parse.urlencode(form).encode())
        print("::add-mask::" + answer["access_token"], flush=True)
        token.update(value=answer["access_token"], until=time.time() + answer.get("expires_in", 1800) - 120)
    return token["value"]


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


def upload(body):
    """Replace the file in one step, so that nobody reads half of it."""
    client = paramiko.SSHClient()
    client.get_host_keys().add(HOST, "ssh-ed25519", paramiko.Ed25519Key(data=base64.b64decode(HOST_KEY)))
    client.set_missing_host_key_policy(paramiko.RejectPolicy())
    with tempfile.NamedTemporaryFile() as key:
        key.write(base64.b64decode(os.environ["SSH_PRIVATE_KEY"]))
        key.flush()
        client.connect(HOST, username="moremaps-deploy", key_filename=key.name, allow_agent=False, look_for_keys=False,
                       timeout=20, auth_timeout=20, banner_timeout=20)
    try:
        with client.open_sftp() as sftp:
            sftp.get_channel().settimeout(60)
            temporary = "/web/data/.moremaps-flights-" + uuid.uuid4().hex
            try:
                sftp.putfo(io.BytesIO(body), temporary)
                sftp.chmod(temporary, 0o644)
                sftp.posix_rename(temporary, TARGET)
            except BaseException:
                try:
                    sftp.remove(temporary)
                except OSError:
                    pass
                raise
    finally:
        client.close()


def cycle():
    data = convert(request(STATES, headers={"Authorization": "Bearer " + bearer()}))
    if len(data["rows"]) < 500:
        raise ValueError(f"only {len(data['rows'])} aircraft, the previous file stays")
    upload(gzip.compress(json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode(), 6))
    return data


def main():
    minutes = float(sys.argv[1])
    if not minutes:
        data = cycle()
        with urllib.request.urlopen(urllib.request.Request(PUBLIC + f"?t={int(time.time())}", headers={"User-Agent": AGENT}), timeout=30) as answer:
            seen = json.loads(gzip.decompress(answer.read()))
        if seen["time"] != data["time"]:
            raise SystemExit("The public file is not the new one")
        print("Aircraft on the site:", len(data["rows"]))
        return
    end = time.time() + minutes * 60
    time.sleep(INTERVAL)  # the first picture was made by the step before
    while time.time() < end:
        start, wait = time.time(), INTERVAL
        try:
            print(time.strftime("%H:%M:%S"), len(cycle()["rows"]), flush=True)
        except urllib.error.HTTPError as error:
            if error.code == 401:
                token["until"] = 0
            if error.code == 429:  # no credits left; the server says for how long
                try:
                    wait = max(INTERVAL, int(error.headers.get("X-Rate-Limit-Retry-After-Seconds") or 900))
                except ValueError:
                    wait = 900
            print(f"HTTP {error.code}, next try in {wait} s", flush=True)
        except Exception as error:  # a network problem must not end the run
            print(f"{type(error).__name__}: {error}", flush=True)
        time.sleep(max(5, min(wait - (time.time() - start), end - time.time() + 5)))


if __name__ == "__main__":
    main()
