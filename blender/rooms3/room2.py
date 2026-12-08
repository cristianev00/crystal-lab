# Floor 3 · Room 2 · the music box: a big wooden music box on a table. Its drum turns and its pins pluck a comb.
# Moving parts: lid (clip lid_open), drum (turns about x), box_key (the key inside, raised when solved), wind_key.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from music import *

DOOR_X = -1.6
TX, TZ = 0.5, BACK + 0.75           # the table
static = hall(DOOR_X)
static.append(prop("ClassicConsole_01", (TX, 0, TZ), 0.78))
static.append(prop("GothicCabinet_01", (2.47, 0, -1.7), 2.05, rot_y=-math.pi / 2))
TOP = 0.78

# the box: a Swiss cylinder music box. Inlaid case; inside under a glass lid: the cast-iron bedplate, the brass
# cylinder with its pins, the steel comb with graduated teeth, the spring barrel on the left, the governor (an air-brake
# fan on a worm) on the right, a start lever. Moving parts the game drives:
#   drum (the cylinder: turns about x while it plays), tooth_0 ... tooth_7 (the eight teeth that play the notes:
#   each flicks up and rings), governor (the fan: whirls while it plays), lid (clip lid_open), box_key, wind_key.
BW, BH, BD = 0.62, 0.17, 0.36
by = TOP + BH / 2
STEEL = material("steel", color=(0.55, 0.56, 0.58), rough=0.22, metal=1.0)
IRONC = material("cast_iron", color=(0.08, 0.075, 0.07), rough=0.6, metal=0.6)
static += [
    bbox("mbox_floor", (BW, 0.02, BD), (TX, TOP + 0.01, TZ), PANEL, 0.004, 1),
    bbox("mbox_front", (BW, BH, 0.022), (TX, by, TZ + BD / 2), OAK, 0.006, 2),
    bbox("mbox_back", (BW, BH, 0.022), (TX, by, TZ - BD / 2), OAK, 0.006, 2),
    bbox("mbox_left", (0.022, BH, BD), (TX - BW / 2, by, TZ), OAK, 0.006, 2),
    bbox("mbox_right", (0.022, BH, BD), (TX + BW / 2, by, TZ), OAK, 0.006, 2),

    bbox("mbox_inlay_front", (BW * 0.6, 0.07, 0.004), (TX, by, TZ + BD / 2 + 0.012), GILT, 0.002, 1),
    bbox("bedplate", (BW - 0.06, 0.016, BD - 0.06), (TX, TOP + 0.03, TZ), IRONC, 0.004, 2),
]
def rim(name, y, h, t, out):
    """A gilt moulding round the case at height y: four thin rails, not a plate (the works stay visible)."""
    w, d = BW + out, BD + out
    return [bbox(f"{name}_f", (w, h, t), (TX, y, TZ + d / 2 - t / 2), GILT, 0.003, 2),
            bbox(f"{name}_b", (w, h, t), (TX, y, TZ - d / 2 + t / 2), GILT, 0.003, 2),
            bbox(f"{name}_l", (t, h, d), (TX - w / 2 + t / 2, y, TZ), GILT, 0.003, 2),
            bbox(f"{name}_r", (t, h, d), (TX + w / 2 - t / 2, y, TZ), GILT, 0.003, 2)]


static += rim("mbox_trim", TOP + BH, 0.012, 0.026, 0.02)
static += rim("mbox_band", TOP + 0.03, 0.018, 0.012, 0.024)
for sx in (-1, 1):
    for sz in (-1, 1):
        static.append(sphere(f"mfoot_{sx}_{sz}", 0.018, (TX + sx * (BW / 2 - 0.03), TOP + 0.004, TZ + sz * (BD / 2 - 0.03)), BRASS, 10))
# the cylinder on two bearing blocks
CY, CZ, CL, CR = TOP + 0.085, TZ - 0.04, 0.34, 0.03
for sx in (-1, 1):
    static.append(bbox(f"bearing{sx}", (0.03, 0.06, 0.05), (TX + sx * (CL / 2 + 0.03), TOP + 0.065, CZ), IRONC, 0.004, 2))
drum = empty("drum", (TX, CY, CZ))
child(lathe("drum_body", [(0, -CL / 2), (CR, -CL / 2), (CR + 0.002, -CL / 2 + 0.004), (CR + 0.002, CL / 2 - 0.004), (CR, CL / 2), (0, CL / 2)], (0, 0, 0), BRASS, 40), drum, (0, 0, 0))
drum.children[0].rotation_euler.y = math.pi / 2          # lay the lathe along x
child(cylinder("drum_axle", 0.005, CL + 0.09, (0, 0, 0), STEEL, axis="x", verts=10), drum, (0, 0, 0))
import random
random.seed(3)
for k in range(140):                                      # pins: rows of tiny steel pins round the cylinder
    a = random.random() * math.tau
    px = -CL / 2 + 0.01 + (k % 28) * (CL - 0.02) / 27
    child(cylinder(f"pin_{k}", 0.0009, 0.004, (0, 0, 0), STEEL, verts=4), drum,
          (px, math.sin(a) * (CR + 0.003), math.cos(a) * (CR + 0.003))).rotation_euler.x = -a
# the comb: a steel plate screwed to a block, its teeth pointing at the cylinder, longest (lowest) on the left
CB_Z = CZ + 0.075
static.append(bbox("comb_block", (CL, 0.022, 0.03), (TX, TOP + 0.05, CB_Z + 0.03), IRONC, 0.004, 2))
static.append(bbox("comb_plate", (CL, 0.004, 0.03), (TX, TOP + 0.063, CB_Z + 0.02), STEEL, 0.001, 1))
for k in range(4):
    static.append(cylinder(f"comb_screw{k}", 0.004, 0.006, (TX - CL / 2 + 0.04 + k * (CL - 0.08) / 3, TOP + 0.067, CB_Z + 0.03), STEEL, verts=10))
TEETH = 28
for k in range(TEETH):
    x = TX - CL / 2 + 0.01 + k * (CL - 0.02) / (TEETH - 1)
    length = 0.05 - k * 0.0006
    if k % 3 == 1 and k // 3 < 8:                         # every third tooth is one the game plays: tooth_0 ... tooth_7
        node = empty(f"tooth_{k // 3}", (x, TOP + 0.064, CB_Z + 0.005))   # the root of the tooth, where it bends
        child(bbox(f"tooth_{k // 3}_blade", (0.0085, 0.0022, length), (0, 0, 0), STEEL, 0.0006, 1), node, (0, 0, -length / 2))
    else:
        static.append(bbox(f"tooth_s{k}", (0.0085, 0.0022, length), (x, TOP + 0.064, CB_Z + 0.005 - length / 2), STEEL, 0.0006, 1))
# the spring barrel (left) and the governor with its fan (right)
static.append(lathe("barrel", [(0.032, -0.02), (0.034, -0.017), (0.034, 0.017), (0.032, 0.02)], (TX - BW / 2 + 0.07, TOP + 0.07, TZ + 0.08), BRASS, 32))
static[-1].rotation_euler.y = math.pi / 2
static.append(torus("barrel_ratchet", 0.03, 0.004, (TX - BW / 2 + 0.095, TOP + 0.07, TZ + 0.08), BRASS, facing="x"))
static.append(bbox("governor_bridge", (0.05, 0.05, 0.012), (TX + BW / 2 - 0.07, TOP + 0.065, TZ + 0.1), BRASS, 0.003, 2))
gov = empty("governor", (TX + BW / 2 - 0.07, TOP + 0.1, TZ + 0.1))
child(cylinder("gov_shaft", 0.003, 0.05, (0, 0, 0), STEEL, verts=8), gov, (0, 0, 0))
for k in range(2):                                      # two thin vanes: the air brake that keeps the tempo even
    v = child(bbox(f"gov_vane{k}", (0.035, 0.022, 0.0012), (0, 0, 0), STEEL, 0.0005, 1), gov, (0, 0.012, 0))
    v.rotation_euler.z = k * math.pi / 2
# the start lever
static.append(bbox("start_lever", (0.006, 0.04, 0.006), (TX + BW / 2 - 0.04, TOP + BH - 0.01, TZ + BD / 2 - 0.04), BRASS, 0.002, 1))
lid = empty("lid", (TX, TOP + BH, TZ - BD / 2))
child(bbox("lid_board", (BW + 0.02, 0.025, BD + 0.02), (0, 0, 0), OAK, 0.008, 3), lid, (0, 0.012, BD / 2))
child(bbox("lid_inlay", (BW - 0.12, 0.006, BD - 0.12), (0, 0, 0), GILT, 0.002, 1), lid, (0, 0.026, BD / 2))
clip("lid_open", [(lid, "rotation_euler", 0, [(1, 0.0), (30, 1.75)])])
key = empty("box_key", (TX + 0.14, TOP + 0.04, TZ + 0.12))
child(torus("bkey_ring", 0.022, 0.006, (0, 0, 0), BRASS, facing="y"), key, (-0.06, 0, 0))
child(box("bkey_shaft", (0.1, 0.008, 0.008), (0, 0, 0), BRASS), key, (0.0, 0, 0))
child(box("bkey_bit", (0.012, 0.008, 0.025), (0, 0, 0), BRASS), key, (0.045, 0, 0.012))
wind = empty("wind_key", (TX + BW / 2 + 0.03, by, TZ))
child(cylinder("wind_shaft", 0.008, 0.05, (0, 0, 0), BRASS, axis="x", verts=8), wind, (0.02, 0, 0))
child(bbox("wind_wing", (0.012, 0.07, 0.04), (0, 0, 0), BRASS, 0.004, 2), wind, (0.05, 0, 0))

# the wall: a large gilt frame where the game shows the row of pins as numbers
static += frame("pinchart", TX, 1.72, 1.5, 0.42, mat=PAPER)
static += curtains("drape", 2.55, 0.8)
s, flames = sconce("sconce_a", -0.55, 1.8)
static += s
c, f = chandelier(0.3, -1.1)
static += c; flames += f
static += frame("portrait", 2.0, 1.9, 0.44, 0.56)

static.append(prop("brass_vase_01", (2.45, 2.05, -1.7), 0.32))     # on top of the gothic cabinet
wood_door(DOOR_X)
room_lights((0.3, 2.3, -2.1), DOOR_X)
candle_lights(flames)
finish("room2", static)
