"""Pack the 3:2 animal portraits into one small image for the map.

Run after adding or replacing an animal-*-261231.png used in index.html:
    python3 scripts/build-animal-sheet.py
Then paste the printed keys into sheetKeys (Animals) in index.html and bump
the version in animalSheet.
"""
import re
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
W, H, COLUMNS = 432, 288, 10

html = (ROOT / 'index.html').read_text(encoding='utf-8')
block = html.split(' const frames={', 1)[1].split('};', 1)[0]
keys = re.findall(r'^\s*([a-z]{2}):\[', block, re.M)
sheet = Image.new('RGB', (COLUMNS * W, -(-len(keys) // COLUMNS) * H))
for i, key in enumerate(keys):
    image = Image.open(ROOT / f'animal-{key}-261231.png').convert('RGB')
    sheet.paste(image.resize((W, H), Image.LANCZOS), (i % COLUMNS * W, i // COLUMNS * H))
sheet.save(ROOT / 'animals-sheet.webp', quality=70, method=6)
print(sheet.size, len(keys), (ROOT / 'animals-sheet.webp').stat().st_size)
print(' '.join(keys))
