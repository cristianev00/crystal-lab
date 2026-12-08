# Floor 3 · Bonus · the stage: the singer's own stage, velvet curtains, footlights and her music stand.
# The game adds her: a column of warm light and drifting pages, and plays her song.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from music import *

DOOR_X = 2.4
SX0, SX1 = -3.0, 1.75               # the stage runs from the left wall to just before the door
SZ0, SZ1 = BACK, BACK + 1.7          # from the back wall forwards
SH = 0.36                            # stage height
static = hall(DOOR_X)

sx, sw = (SX0 + SX1) / 2, SX1 - SX0
static += [
    box("stage_floor", (sw, SH, SZ1 - SZ0), (sx, SH / 2, (SZ0 + SZ1) / 2), FLOOR),
    box("stage_lip", (sw, 0.06, 0.06), (sx, SH, SZ1), GILT),
    box("stage_front", (sw, SH - 0.02, 0.02), (sx, SH / 2, SZ1 + 0.01), PANEL),
]
for k in range(3):                                          # steps up at the right
    static.append(box(f"step_{k}", (0.5, SH * (k + 1) / 3, 0.22), (SX1 - 0.3, SH * (k + 1) / 6, SZ1 + 0.33 - k * 0.22), OAK))
# the backdrop: velvet folds across the back of the stage, a big valance, side curtains pulled open
static += curtains("backdrop", sx, sw - 0.1, z=BACK + 0.1, folds=14)
static.append(box("valance", (W, 0.45, 0.12), (0, H - 0.28, SZ1 - 0.1), VELVET))
static.append(box("valance_trim", (W, 0.05, 0.13), (0, H - 0.52, SZ1 - 0.1), GILT))
for side, x in ((-1, SX0 + 0.35), (1, SX1 - 0.3)):
    for k in range(4):
        static.append(cylinder(f"side_drape{side}_{k}", 0.09, H - SH - 0.5, (x + side * (k * 0.1 - 0.15), SH + (H - SH - 0.5) / 2, SZ1 - 0.15 - k * 0.04), VELVET, verts=10))
# footlights along the lip: little brass hoods
for k in range(9):
    x = SX0 + 0.3 + k * (sw - 0.6) / 8
    static.append(box(f"foot_{k}", (0.16, 0.06, 0.08), (x, SH + 0.03, SZ1 - 0.06), BRASS))
# her music stand in the middle of the stage
MX, MZ = sx, BACK + 0.9
static += [cylinder("mstand_pole", 0.012, 1.0, (MX, SH + 0.5, MZ), BRASS, verts=8),
           box("mstand_desk", (0.5, 0.36, 0.02), (MX, SH + 1.05, MZ + 0.02), BRASS),
           box("mstand_sheet", (0.44, 0.3, 0.005), (MX, SH + 1.06, MZ + 0.035), PAPER)]
for k in range(3):
    a = k * math.tau / 3 + 0.5
    static.append(cylinder(f"mstand_leg{k}", 0.008, 0.3, (MX + math.cos(a) * 0.1, SH + 0.09, MZ + math.sin(a) * 0.1), BRASS, verts=6))

flames = []
c, f = chandelier(0.0, -1.1)
static += c; flames += f

wood_door(DOOR_X)
room_lights((sx, 2.4, -2.2), DOOR_X, key_watts=180)
point("spot", (MX, 2.8, MZ + 1.5), 30, (1.0, 0.85, 0.6), 0.4)
candle_lights(flames)
finish("room6", static)
