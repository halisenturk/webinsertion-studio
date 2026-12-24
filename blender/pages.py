"""Draws the two invented pages used by example.py (needs Pillow):  python3 blender/pages.py"""
import pathlib

from PIL import Image, ImageDraw

W, H = 1050, 1485                                       # A4 at about 127 dpi
OUT = pathlib.Path(__file__).parent / "pages"
OUT.mkdir(exist_ok=True)

left = Image.new("RGB", (W, H), "#1f3a5f")
draw = ImageDraw.Draw(left)
for i, tone in enumerate(("#f3a712", "#e4572e", "#2f9c95", "#f4efe6")):
    r = 380 - i * 92
    draw.ellipse((W / 2 - r, 560 - r, W / 2 + r, 560 + r), fill=tone)
draw.rectangle((110, 1130, 700, 1178), fill="#f4efe6")
draw.rectangle((110, 1210, 480, 1236), fill="#f3a712")
left.save(OUT / "left.png")

right = Image.new("RGB", (W, H), "#f7f4ee")
draw = ImageDraw.Draw(right)
draw.rectangle((110, 130, 640, 182), fill="#1f3a5f")
draw.rectangle((110, 850, 940, 1330), fill="#2f9c95")
draw.polygon([(110, 1330), (420, 1000), (610, 1190), (760, 1060), (940, 1330)], fill="#1f3a5f")
draw.ellipse((730, 910, 830, 1010), fill="#f3a712")
for column in (110, 550):                               # lines of "text"
    for row in range(17):
        end = column + (390 if row % 6 != 5 else 210)
        draw.rectangle((column, 260 + row * 32, end, 268 + row * 32), fill="#a9a59b")
right.save(OUT / "right.png")
