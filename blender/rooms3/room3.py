# Floor 3 · Room 3 · the ticket box: the theatre's box office. A row of ticket stubs, one per night of her last week.
# Moving parts: shutter (the window blind, clip shutter_open lifts it).
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from music import *

DOOR_X = 1.6
BX, BZ = -1.0, BACK + 0.32           # the booth, built against the back wall
static = hall(DOOR_X)

# the booth: a panelled counter, columns, an arched window and a little roof
static += [
    bbox("booth_counter", (1.7, 1.05, 0.5), (BX, 0.525, BZ + 0.1), PANEL, 0.012, 2),
    bbox("booth_top", (1.8, 0.05, 0.6), (BX, 1.075, BZ + 0.12), OAK, 0.012, 2),
    bbox("booth_kick", (1.72, 0.12, 0.52), (BX, 0.06, BZ + 0.1), OAK, 0.012, 2),
    box("booth_inner", (1.4, 0.9, 0.02), (BX, 1.55, BZ - 0.26), DARK),
    bbox("booth_head", (1.8, 0.22, 0.2), (BX, 2.15, BZ - 0.06), GILT, 0.012, 2),
    bbox("booth_roof", (1.9, 0.06, 0.4), (BX, 2.29, BZ), OAK, 0.012, 2),
]
for side in (-1, 1):
    static.append(cylinder(f"booth_col{side}", 0.05, 1.0, (BX + side * 0.82, 1.6, BZ - 0.02), GILT, verts=14))
for k in range(3):                                          # raised panels on the counter front
    static.append(bbox(f"booth_pan{k}", (0.45, 0.6, 0.02), (BX - 0.52 + k * 0.52, 0.55, BZ + 0.36), OAK, 0.012, 2))
# the ticket counter on the booth top: a brass tally counter with a window for three number wheels (the game turns
# them, like an odometer) and a crank on its right side that turns once for every ticket counted
CX, CY, CZ = BX, 1.1 + 0.07, BZ + 0.3
static += [bbox("counter_body", (0.34, 0.14, 0.13), (CX, CY, CZ), BRASS, 0.02, 3),
           bbox("counter_window", (0.22, 0.075, 0.01), (CX, CY + 0.005, CZ + 0.066), DARK, 0.004, 2),
           bbox("counter_bezel", (0.25, 0.1, 0.006), (CX, CY + 0.005, CZ + 0.063), GILT, 0.004, 2),
           bbox("counter_base", (0.38, 0.02, 0.16), (CX, 1.11, CZ), EBONY, 0.006, 2)]
crank = empty("counter_crank", (CX + 0.18, CY, CZ))
child(cylinder("crank_hub", 0.022, 0.025, (0, 0, 0), BRASS, axis="x", verts=16), crank, (0.0, 0, 0))
child(bbox("crank_arm", (0.012, 0.09, 0.016), (0, 0, 0), BRASS, 0.004, 2), crank, (0.015, 0.04, 0))
child(lathe("crank_knob", [(0.01, 0), (0.014, 0.015), (0.012, 0.035), (0.002, 0.038)], (0, 0, 0), EBONY, 14), crank, (0.021, 0.08, 0)).rotation_euler.y = math.pi / 2
static.append(box("booth_grille", (1.4, 0.04, 0.02), (BX, 1.12, BZ - 0.06), BRASS))
shutter = empty("shutter", (BX, 1.12, BZ - 0.08))
child(box("shutter_board", (1.4, 0.9, 0.03), (0, 0, 0), OAK), shutter, (0, 0.45, 0))
for k in range(5):
    child(box(f"shutter_slat{k}", (1.4, 0.012, 0.035), (0, 0, 0), PANEL), shutter, (0, 0.1 + k * 0.18, 0.005))
clip("shutter_open", [(shutter, "location", 2, [(1, 1.12), (24, 1.82)])])

# the cork board on the wall where the game pins the ticket stubs, and velvet ropes in front of the booth
static += [box("board_frame", (1.06, 0.5, 0.04), (0.44, 1.75, BACK + 0.03), GILT),     # fits between the booth and the door
           box("board_cork", (0.98, 0.42, 0.01), (0.44, 1.75, BACK + 0.055), material("cork", color=(0.42, 0.28, 0.16), rough=0.95))]
for k, x in enumerate((-1.9, -1.0, -0.1)):
    static += [cylinder(f"post_{k}", 0.025, 0.9, (x, 0.45, BZ + 0.85), BRASS, verts=12),
               sphere(f"post_top{k}", 0.04, (x, 0.92, BZ + 0.85), BRASS, 10),
               cylinder(f"post_base{k}", 0.12, 0.03, (x, 0.015, BZ + 0.85), BRASS, verts=16)]
for k, (x0, x1) in enumerate(((-1.9, -1.0), (-1.0, -0.1))):
    rope = cylinder(f"rope_{k}", 0.018, x1 - x0, ((x0 + x1) / 2, 0.8, BZ + 0.85), VELVET, axis="x", verts=8)
    static.append(rope)

static += curtains("drape", 2.55, 0.8)
static.append(prop("sofa_03", (2.6, 0, -1.4), 0.82, rot_y=-math.pi / 2))
s, flames = sconce("sconce_a", -2.4, 1.9)
static += s
s, f = sconce("sconce_b", 0.45, 2.35)
static += s; flames += f
c, f = chandelier(0.2, -1.1)
static += c; flames += f

static.append(prop("antique_ceramic_vase_01", (BX - 0.65, 1.1, BZ + 0.3), 0.3))   # on the booth counter
wood_door(DOOR_X)
room_lights((0.2, 2.3, -2.0), DOOR_X)
candle_lights(flames)
finish("room3", static)
