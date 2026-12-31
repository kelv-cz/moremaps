"""Pack the map crops of the plant close-ups into one small image.

Run after adding or replacing a plant-*-261231.png used in index.html:
    python3 scripts/build-plant-sheet.py
Then paste the printed keys into plantSheet in index.html and bump its version.
"""
import re
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
CELL, COLUMNS = 320, 13
# Zoom and centre of the subjects that do not use the plain central square.
FRAMES = {'cn-v2': (1.1, .54, .605), 'ru-v2': (2 / 3, .5, .445)}

html = (ROOT / 'index.html').read_text(encoding='utf-8')
block = html.split('const closeups=new Map(', 1)[1].split('}));', 1)[0]
keys = list(dict.fromkeys(re.findall(r":'([a-z0-9-]+)'", block)))


def square(key):
    image = Image.open(ROOT / f'plant-{key}-261231.png').convert('RGB')
    size = min(image.size)
    if key not in FRAMES:
        return ImageOps.fit(image, (size, size))
    zoom, cx, cy = FRAMES[key]
    w, h = round(image.width * zoom), round(image.height * zoom)
    left, top = round(size * cx - w / 2), round(size * cy - h / 2)
    image = image.resize((w, h), Image.LANCZOS)
    out = Image.new('RGB', (size, size))
    # Mirror only the outer margins for island polygons that use the full square.
    out.paste(ImageOps.flip(image), (left, top - h))
    out.paste(ImageOps.flip(image), (left, top + h))
    out.paste(image, (left, top))
    return out


sheet = Image.new('RGB', (COLUMNS * CELL, -(-len(keys) // COLUMNS) * CELL))
for i, key in enumerate(keys):
    sheet.paste(square(key).resize((CELL, CELL), Image.LANCZOS), (i % COLUMNS * CELL, i // COLUMNS * CELL))
sheet.save(ROOT / 'plants-sheet.webp', quality=70, method=6)
print(sheet.size, len(keys), (ROOT / 'plants-sheet.webp').stat().st_size)
print(' '.join(keys))
