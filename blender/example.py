"""An open A4 booklet and three business cards, checked and rendered.

    blender -b -P blender/example.py                      → docs/mockup.png
    blender -b -P blender/example.py -- --broken          a card is pushed into the booklet: the check must refuse
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mockup as m
import scene_check

m.reset(1280, 800)
pages = os.path.join(HERE, "pages")
m.open_booklet(m.print_of(os.path.join(pages, "left.png")), m.print_of(os.path.join(pages, "right.png")), turn=6)
cards = [("#e4572e", (2.75, -0.95, 0), 14), ("#f3a712", (2.95, -0.1, 0), -8), ("#2f9c95", (2.7, 0.8, 0), 5)]
if "--broken" in sys.argv:
    cards[0] = ("#e4572e", (1.2, -0.6, 0.06), 14)   # half in the paper, half above it
for hex_colour, location, turn in cards:
    m.card(m.colour(hex_colour, 0.5), location=location, turn=turn)
m.studio()
m.camera()
m.fit()

result = scene_check.check()
print("frame", result["frame"])
if found := scene_check.problems(result):
    print("NOT RENDERED:", *found, sep="\n  ")
    sys.exit(1)
m.render(os.path.join(HERE, "..", "docs", "mockup.png"), samples=48)
print("rendered")
