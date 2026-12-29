"""Pack the small flag and coat of arms pictures into one sheet per kind.

Reads the PNG files from the live site and writes flags-icons.webp,
coats-icons.webp and icon-sheets.js to the repository root.
"""
import concurrent.futures, hashlib, io, json, math, re, urllib.request
from PIL import Image

SITE = "https://www.moremaps.org"
HEIGHT = 60  # 30 px icons on a 2x screen, the largest size up to zoom 4


def get(path):
    request = urllib.request.Request(SITE + path, headers={"User-Agent": "moremaps-icon-sheets"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=40) as response:
                return response.read()
        except Exception:
            if attempt == 3:
                raise


def names(kind):
    page = open("index.html", encoding="utf-8").read()
    source = re.search(r"data/flags\.js\?v=[^\"']+", page).group(0) if kind == "flags" else "data/coats.js"
    text = get("/" + source).decode("utf-8")
    found = re.findall(r'"s_%s"\s*:\s*"([^"]+)"' % kind, text)
    return sorted({name.lower() for name in found})


sheets = {}
for kind in ("flags", "coats"):
    listed = names(kind)
    assert len(listed) > 200, (kind, len(listed))
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        files = list(pool.map(lambda n: get("/markers/%s/%s.png" % (kind, n)), listed))
    icons = []
    for name, data in zip(listed, files):
        image = Image.open(io.BytesIO(data)).convert("RGBA")
        height = min(HEIGHT, image.height)
        width = max(1, round(image.width * height / image.height))
        # Resize with premultiplied alpha, so that edges get no fringe.
        small = image.convert("RGBa").resize((width, height), Image.Resampling.LANCZOS).convert("RGBA")
        icons.append((name, image.width, image.height, small))
    limit = 1536
    x = y = 2
    places = {}
    for name, w0, h0, small in icons:
        if x + small.width + 2 > limit:
            x, y = 2, y + HEIGHT + 4
        places[name] = [x, y, small.width, small.height, w0, h0]
        x += small.width + 4
    sheet = Image.new("RGBA", (limit, y + HEIGHT + 2), (0, 0, 0, 0))
    for name, _, _, small in icons:
        sheet.paste(small, tuple(places[name][:2]))
    out = io.BytesIO()
    sheet.save(out, "WEBP", quality=88, alpha_quality=95, method=6)
    data = out.getvalue()
    path = kind + "-icons.webp"
    open(path, "wb").write(data)
    print(path, sheet.size, len(icons), "icons", len(data) // 1024, "kB, was", sum(map(len, files)) // 1024, "kB")
    sheets[kind] = {"src": path + "?v=" + hashlib.sha256(data).hexdigest()[:10], "height": HEIGHT, "items": places}

with open("icon-sheets.js", "w", encoding="utf-8", newline="\n") as out:
    out.write("/* Built by .github/icons/build.py. Name: x, y, width, height in the sheet, then the original size. */\n")
    out.write("window.rmIconSheets=" + json.dumps(sheets, separators=(",", ":")) + ";\n")
