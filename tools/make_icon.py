"""The home-screen icon (apple-touch-icon): Y2 / S2 in ink on bone with the vermilion rule, 180 px.
Run once after a change; build_app.py inlines app/icon-180.png as a data URL."""
import pathlib
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
S = 180
im = Image.new("RGB", (S, S), "#f1ede4")
d = ImageDraw.Draw(im)
f = ImageFont.truetype("/usr/share/fonts/truetype/freefont/FreeSansBold.ttf", 74)
for y, t in ((22, "Y2"), (92, "S2")):
    d.text((26, y), t, font=f, fill="#111111")
d.rectangle((26, 160, 154, 166), fill="#b82a10")
im.save(ROOT / "app/icon-180.png", optimize=True)
print("wrote app/icon-180.png")
