# Floor 3 · Room 1 · the piano: an old upright piano. Its first key (notes[0]) is the first note of her song.
# Moving parts the game drives: key_0 … key_7 (eight white keys), the lid over the keys is open.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from music import *

DOOR_X = 1.6
PX, PZ = -0.6, BACK + 0.34           # the piano, against the back wall
static = hall(DOOR_X)

# the case: an upright piano in black lacquer, every edge rounded. Lower body with two raised panels, a keybed,
# curved cheeks either side of the keys, the upper case with gilt-beaded panels, a lid with a moulded edge.
static += [
    bbox("piano_body", (1.5, 0.66, 0.56), (PX, 0.37, PZ - 0.02), EBONY, 0.015, 3),
    bbox("piano_plinth", (1.54, 0.06, 0.6), (PX, 0.03, PZ), EBONY, 0.01, 2),
    bbox("piano_keybed", (1.5, 0.07, 0.34), (PX, 0.72, PZ + 0.4), EBONY, 0.012, 3),
    bbox("piano_upper", (1.5, 0.64, 0.34), (PX, 1.08, PZ - 0.06), EBONY, 0.015, 3),
    bbox("piano_top", (1.58, 0.045, 0.42), (PX, 1.42, PZ - 0.06), EBONY, 0.018, 3),
    bbox("piano_top_mould", (1.54, 0.03, 0.38), (PX, 1.385, PZ - 0.06), EBONY, 0.012, 2),
    bbox("piano_fall", (1.42, 0.13, 0.05), (PX, 0.86, PZ + 0.2), EBONY, 0.02, 3),
    bbox("piano_fall_strip", (1.4, 0.012, 0.012), (PX, 0.92, PZ + 0.228), GILT, 0.004, 1),
    bbox("piano_nameplate", (0.16, 0.035, 0.006), (PX, 0.87, PZ + 0.226), GILT, 0.003, 1),
    bbox("piano_hinge", (1.36, 0.012, 0.012), (PX, 1.405, PZ + 0.155), BRASS, 0.004, 1),
]
for side in (-1, 1):
    # the cheek: a rounded block, its front cut to a curve by a big bevel
    static.append(bbox(f"piano_cheek{side}", (0.07, 0.3, 0.4), (PX + side * 0.75, 0.8, PZ + 0.39), EBONY, 0.06, 6))
    # the toes and a turned front leg under each cheek, standing on a small brass castor
    static.append(turned_leg(f"piano_leg{side}", (PX + side * 0.69, 0.03, PZ + 0.5), 0.66, 0.032, EBONY))
    static.append(bbox(f"piano_toe{side}", (0.09, 0.05, 0.36), (PX + side * 0.69, 0.025, PZ + 0.38), EBONY, 0.012, 2))
    static.append(sphere(f"piano_castor{side}", 0.02, (PX + side * 0.69, 0.02, PZ + 0.52), BRASS, 10))
# lower front: two raised panels framed by gilt beading
for k, dx in enumerate((-0.35, 0.35)):
    cx = PX + dx
    static.append(bbox(f"piano_lpan{k}", (0.6, 0.42, 0.025), (cx, 0.36, PZ + 0.27), EBONY, 0.008, 2))
    for (w, h, ox, oy) in ((0.62, 0.008, 0, 0.215), (0.62, 0.008, 0, -0.215), (0.008, 0.43, 0.31, 0), (0.008, 0.43, -0.31, 0)):
        static.append(box(f"piano_lbead{k}_{ox}_{oy}", (w, h, 0.008), (cx + ox, 0.36 + oy, PZ + 0.285), GILT))
# upper front: three panels with beading, a carved gilt rosette in the middle one
for k, dx in enumerate((-0.5, 0.0, 0.5)):
    cx = PX + dx
    static.append(bbox(f"piano_upan{k}", (0.42, 0.36, 0.02), (cx, 1.18, PZ + 0.115), EBONY, 0.006, 2))
    for (w, h, ox, oy) in ((0.43, 0.007, 0, 0.183), (0.43, 0.007, 0, -0.183), (0.007, 0.37, 0.213, 0), (0.007, 0.37, -0.213, 0)):
        static.append(box(f"piano_ubead{k}_{ox}_{oy}", (w, h, 0.008), (cx + ox, 1.18 + oy, PZ + 0.128), GILT))
static.append(torus("piano_rosette", 0.07, 0.008, (PX, 1.25, PZ + 0.13), GILT, facing="z"))
static.append(torus("piano_rosette_in", 0.035, 0.006, (PX, 1.25, PZ + 0.132), GILT, facing="z"))
# three brass pedals on a little rail
static.append(bbox("pedal_rail", (0.42, 0.06, 0.06), (PX, 0.06, PZ + 0.27), EBONY, 0.01, 2))
for k, dx in enumerate((-0.12, 0.0)):
    static.append(bbox(f"pedal_{k}", (0.045, 0.018, 0.15), (PX + dx, 0.06, PZ + 0.36), BRASS, 0.008, 2))
# the sustain pedal (right) moves: it pivots at the back, under the case, and the game presses it while she plays
sustain = empty("pedal_sustain", (PX + 0.12, 0.06, PZ + 0.29))
child(bbox("pedal_sustain_foot", (0.045, 0.018, 0.15), (0, 0, 0), BRASS, 0.008, 2), sustain, (0, 0, 0.07))

# keys: a real 88-key keyboard, A0 to C8, at real size (white 23.5 mm wide, 150 mm showing; black 13.7 mm, 95 mm).
# The eight keys the game plays are middle C to the next C (C4-C5): key_0 ... key_7. Each one pivots like a real key,
# on a balance rail hidden 22 cm behind its front edge, so pressing it dips the front about 10 mm.
WW, WL, BW, BL = 0.0235, 0.15, 0.0137, 0.095
KEY_Y = 0.775                                   # the centre of a white key
FRONT = PZ + 0.555                              # the front edge of the keys
PIVOT = 0.22                                    # balance rail, behind the front edge
x0 = PX - 52 * WW / 2 + WW / 2
LETTERS = "ABCDEFG"
PLAY0 = 23                                      # white key number of middle C (A0 is 0, C1 is 2, C4 is 23)
for w in range(52):
    x = x0 + w * WW
    k = w - PLAY0
    if 0 <= k < 8:
        node = empty(f"key_{k}", (x, KEY_Y, FRONT - PIVOT))
        child(bbox(f"key_{k}_top", (WW - 0.0012, 0.022, WL), (0, 0, 0), IVORY, 0.0025, 2), node, (0, 0, PIVOT - WL / 2))
    else:
        static.append(bbox(f"keyw_{w}", (WW - 0.0012, 0.022, WL), (x, KEY_Y, FRONT - WL / 2), IVORY, 0.0025, 2))
    if LETTERS[w % 7] in "ACDFG" and w < 51:     # a black key after A, C, D, F and G (none after B or E)
        static.append(bbox(f"keyb_{w}", (BW, 0.026, BL), (x + WW / 2, KEY_Y + 0.016, FRONT - WL + BL / 2), EBONY, 0.003, 2))
# the parts around the keys: the red felt strip behind them, the key slip in front, the name board behind the felt
static += [
    bbox("key_felt", (52 * WW, 0.008, 0.012), (PX, KEY_Y + 0.008, FRONT - WL - 0.006), VELVET, 0.002, 1),
    bbox("key_slip", (1.36, 0.035, 0.02), (PX, KEY_Y - 0.022, FRONT + 0.012), EBONY, 0.006, 2),
    bbox("name_board", (1.36, 0.06, 0.17), (PX, KEY_Y + 0.03, FRONT - WL - 0.095), EBONY, 0.008, 2),
]

# the music stand (the game puts her notes on it) and a candelabra on top
static.append(box("piano_stand", (0.8, 0.3, 0.03), (PX, 1.06, PZ + 0.13), EBONY))
static.append(box("piano_stand_lip", (0.8, 0.03, 0.06), (PX, 0.92, PZ + 0.16), GILT))
flames = []
for side in (-1, 1):                     # turned brass candlesticks on the lid
    cx = PX + side * 0.6
    static.append(lathe(f"cand_stick{side}", [(0.06, 0), (0.06, 0.008), (0.03, 0.025), (0.012, 0.05), (0.02, 0.09),
                                              (0.01, 0.12), (0.013, 0.2), (0.03, 0.215), (0.028, 0.23), (0.016, 0.235)],
                        (cx, 1.4425, PZ - 0.06), BRASS, 24))
    static.append(cylinder(f"cand_wax{side}", 0.015, 0.13, (cx, 1.74, PZ - 0.06), WAX, verts=12))
    flames.append((cx, 1.82, PZ - 0.06))

# the room: her portrait, curtains in the corner, sconces and a chandelier
static.append(prop("fancy_picture_frame_01", (-1.75, 1.55, BACK + 0.02), 0.62))
static += curtains("drape", -2.55, 0.8)
s, f = sconce("sconce_a", 0.55, 1.8)
static += s; flames += f
c, f = chandelier(0.0, -1.1)
static += c; flames += f
# a round piano stool: velvet seat, brass rim, three turned legs
static += [lathe("stool_seat", [(0.0, 0), (0.2, 0), (0.205, 0.04), (0.19, 0.075), (0.0, 0.085)], (PX, 0.44, PZ + 0.95), VELVET, 32),
           torus("stool_rim", 0.2, 0.008, (PX, 0.445, PZ + 0.95), BRASS, facing="y")]
for k in range(3):
    a = k * math.tau / 3 + 0.4
    static.append(turned_leg(f"stool_leg{k}", (PX + math.cos(a) * 0.13, 0, PZ + 0.95 + math.sin(a) * 0.13), 0.44, 0.02, EBONY))

static.append(prop("potted_plant_02", (2.55, 0, -3.55), 1.5))     # a palm in the corner past the door
wood_door(DOOR_X)
room_lights((0.0, 2.3, -2.0), DOOR_X)
candle_lights(flames)
finish("room1", static)
