# Floor 3 · Room 4 · the organ: a chapel organ with a row of seven pipes above its console.
# Moving parts: pipe_0 … pipe_6 (each grows from its foot: the game sets its height from the array).
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from music import *
from mathutils import Vector

DOOR_X = 2.1
OX, OZ = -0.55, BACK + 0.3           # the organ, against the back wall
static = hall(DOOR_X)

# the case: a tall gilt-edged screen behind the pipes, the pipe shelf, the console with two keyboards, the bench
static += [
    bbox("organ_screen", (2.5, 1.7, 0.06), (OX, 2.05, OZ - 0.22), PANEL, 0.01),
    bbox("organ_crown", (2.7, 0.14, 0.2), (OX, 2.92, OZ - 0.16), GILT, 0.03, 3),
    bbox("organ_crown_mould", (2.6, 0.05, 0.16), (OX, 2.83, OZ - 0.16), OAK, 0.015, 2),
    bbox("organ_shelf", (2.4, 0.08, 0.36), (OX, 1.2, OZ - 0.06), OAK, 0.015, 2),
    bbox("organ_shelf_trim", (2.42, 0.03, 0.37), (OX, 1.245, OZ - 0.06), GILT, 0.008, 2),
    bbox("console", (1.7, 1.16, 0.46), (OX, 0.58, OZ + 0.03), OAK, 0.02, 3),
    bbox("console_desk", (1.6, 0.05, 0.4), (OX, 0.82, OZ + 0.42), OAK, 0.012, 2),
    bbox("console_music", (0.9, 0.24, 0.03), (OX, 1.08, OZ + 0.27), OAK, 0.008, 2),
    bbox("bench_seat", (1.1, 0.06, 0.34), (OX, 0.5, OZ + 1.05), OAK, 0.015, 3),
]
for side in (-1, 1):
    static.append(bbox(f"organ_side{side}", (0.12, 2.75, 0.5), (OX + side * 1.31, 1.375, OZ - 0.02), OAK, 0.02, 3))
    static.append(bbox(f"organ_finial{side}", (0.16, 0.1, 0.54), (OX + side * 1.31, 2.79, OZ - 0.02), GILT, 0.03, 3))
    static.append(bbox(f"bench_leg{side}", (0.05, 0.47, 0.3), (OX + side * 0.5, 0.235, OZ + 1.05), OAK, 0.012, 2))
    static.append(bbox(f"console_cheek{side}", (0.06, 0.3, 0.5), (OX + side * 0.82, 1.0, OZ + 0.3), OAK, 0.05, 5))
# the pedalboard: wooden pedals on the floor under the bench, sharps raised
static.append(bbox("pedal_frame", (1.3, 0.05, 0.55), (OX, 0.025, OZ + 0.72), OAK, 0.01, 2))
for k in range(13):
    x = OX - 0.6 + k * 0.1
    static.append(bbox(f"opedal_{k}", (0.055, 0.035, 0.5), (x, 0.07, OZ + 0.72), OAK, 0.008, 2))
    if k % 7 not in (2, 6) and k < 12:
        static.append(bbox(f"opedal_s{k}", (0.045, 0.04, 0.18), (x + 0.05, 0.11, OZ + 0.55), EBONY, 0.008, 2))
# display pipes (silent) behind the seven speaking pipes: a classic V-shaped facade, tallest at the edges
for k in range(19):
    t = abs(k - 9) / 9
    h = 0.65 + 0.95 * t
    x = OX - 1.08 + k * 0.12
    static.append(lathe(f"dpipe_{k}", [(0.004, 0), (0.035, 0.16), (0.036, 0.17), (0.036, h)], (x, 1.25, OZ - 0.17), GILT, 16))
# two manuals (keyboards) of 49 keys, C2 to C6, at real size. The lower one plays: okey_0 ... okey_6 are the white keys
# C4 to B4, one for each of the seven pipes. The upper manual sits higher and further back.
static += keyboard("man_low", OX, 0.87, OZ + 0.545, 29, play=(14, 7, "okey_"))
static += keyboard("man_high", OX, 0.955, OZ + 0.43, 29)
static.append(bbox("man_high_bed", (0.7, 0.03, 0.2), (OX, 0.93, OZ + 0.34), OAK, 0.006, 2))
static.append(bbox("manual_cheek_l", (0.04, 0.12, 0.3), (OX - 0.36, 0.92, OZ + 0.42), OAK, 0.01, 2))
static.append(bbox("manual_cheek_r", (0.04, 0.12, 0.3), (OX + 0.36, 0.92, OZ + 0.42), OAK, 0.01, 2))
for k in range(6):                                       # stop knobs either side of the manuals: turned ivory heads
    for side in (-1, 1):
        at = (OX + side * 0.48, 0.92 + (k % 3) * 0.075, OZ + 0.33 + (k // 3) * 0.035)
        if k == 1 and side == -1:                         # 'Open Diapason': the stop the game pulls before she plays
            stop = empty("stop_main", at)
            child(cylinder("stop_main_shank", 0.008, 0.06, (0, 0, 0), EBONY, axis="z", verts=10), stop, (0, 0, 0.0))
            child(sphere("stop_main_head", 0.018, (0, 0, 0), IVORY, 14), stop, (0, 0, 0.035))
        else:
            static.append(cylinder(f"stop_{k}_{side}", 0.008, 0.06, at, EBONY, axis="z", verts=10))
            static.append(sphere(f"stop_{k}_{side}_head", 0.018, (at[0], at[1], at[2] + 0.035), IVORY, 14))
# the bellows pump handle on the right of the case: an organ needs wind. The game moves it up and down while it plays.
bel = empty("bellows", (OX + 1.39, 0.9, OZ + 0.05))
child(bbox("bellows_arm", (0.03, 0.03, 0.55), (0, 0, 0), OAK, 0.008, 2), bel, (0.02, 0, 0.27))
child(lathe("bellows_grip", [(0.018, 0), (0.022, 0.04), (0.018, 0.1), (0.003, 0.105)], (0, 0, 0), EBONY, 16), bel, (0.02, 0.015, 0.52))
static.append(bbox("bellows_box", (0.12, 0.5, 0.4), (OX + 1.43, 0.25, OZ + 0.05), OAK, 0.015, 3))

# the seven speaking pipes: each pipe's node sits at its foot, so scaling it in y makes it taller
def flue_pipe(name):
    """An organ flue pipe 1 m tall standing on its foot at y = 0: a cone foot, a flattened mouth with an upper lip,
    the round body, a tuning band at the top."""
    r = 0.07
    parts = [lathe(f"{name}_foot", [(0.012, 0), (0.016, 0.01), (r, 0.2)], (0, 0, 0), BRASS, 24),
             lathe(f"{name}_body", [(r, 0.2), (r, 1.0), (r * 0.94, 1.0)], (0, 0, 0), BRASS, 24),
             lathe(f"{name}_band", [(r + 0.004, 0.93), (r + 0.006, 0.935), (r + 0.006, 0.955), (r + 0.004, 0.96)], (0, 0, 0), BRASS, 24),
             bbox(f"{name}_mouth", (0.075, 0.045, 0.02), (0, 0.225, r - 0.006), DARK, 0.004, 1),
             bbox(f"{name}_lip", (0.08, 0.06, 0.012), (0, 0.275, r + 0.002), BRASS, 0.006, 2)]
    return parts


# the seven speaking pipes: each pipe's node sits at its foot, so scaling it in y makes it taller
for k in range(7):
    x = OX + (k - 3) * 0.31
    node = empty(f"pipe_{k}", (x, 1.24, OZ - 0.06))
    for ob in flue_pipe(f"pipe_{k}"):
        loc = Vector((ob.location.x, -ob.location.y, ob.location.z))   # back to game axes: (x, y up, z)
        child(ob, node, (loc.x, loc.z, loc.y))

static += curtains("drape", -2.6, 0.7)
s, flames = sconce("sconce_a", 1.2, 1.85)
static += s
c, f = chandelier(-0.3, -1.1)
static += c; flames += f
for side in (-1, 1):                                    # candles on the console
    cx = OX + side * 0.72
    static += [cylinder(f"ccand_base{side}", 0.05, 0.03, (cx, 1.175, OZ + 0.2), BRASS, verts=12),
               cylinder(f"ccand_wax{side}", 0.015, 0.16, (cx, 1.27, OZ + 0.2), WAX, verts=10)]
    flames.append((cx, 1.37, OZ + 0.2))

wood_door(DOOR_X)
room_lights((-0.3, 2.3, -2.0), DOOR_X)
candle_lights(flames)
finish("room4", static)
