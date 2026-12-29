"""Make the small Milky Way picture that is shown until the full one arrives.

Reads images/milkyway.webp from the live site, writes milkyway-preview.webp to
the repository root. Run again (branch picture-previews) if the picture changes.
"""
import io, urllib.request
from PIL import Image

request = urllib.request.Request("https://www.moremaps.org/images/milkyway.webp", headers={"User-Agent": "moremaps-previews"})
picture = Image.open(io.BytesIO(urllib.request.urlopen(request, timeout=60).read()))
print("full", picture.size, picture.mode)
picture.convert("RGBA" if "A" in picture.mode else "RGB").resize((1024, 1024 * picture.height // picture.width), Image.LANCZOS).save("milkyway-preview.webp", quality=72, method=6)
import os; print("preview", os.path.getsize("milkyway-preview.webp"))
