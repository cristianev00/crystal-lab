# Floor 4 · Room 3 · 候车室 The waiting room (count one character).
# The real device: the train timetable on the back wall. Its destination column is a strip of backlit letter cells
# (display.tt0 .. tt3, 8 cells each, with a lit bank): when the student's count is right, that letter lights up on
# the timetable, one by one. Train numbers, times and headings are painted (lettering atlas).
# The clue: the letter Felix scratched, with tally marks, into the back of a bench (clue.scratch, a wood face on the
# back of the top back slat of the bench nearest the player on the right, out of the rest view: turn right to see it).
import math

import kit
import props
from kit import FONT_EN, FONT_ZH, Parts
from lib.geo import bbox, box, cylinder, lathe
from lib.lettering import Line, quad
from lib.markers import marker

X0, X1, Z0, Z1 = -6.0, 6.0, -7.0, 2.0
DOOR_X, DOOR_W, DOOR_H = 4.3, 1.1, 2.3
TT_X, TT_Y = -0.7, 2.35                       # the timetable's centre on the back wall
CLUE_BENCH = (3.85, 0.35)                     # x, z of the bench with the scratched letter (faces the timetable)


def timetable(K):
    """The timetable: a green steel case, a cream enamel face with painted columns and four rows; the destination
    column is black glass with 8 backlit letter cells per row."""
    P = Parts()
    w, h, d = 4.1, 1.95, 0.12
    zf = Z0 + d
    P.static.append(bbox("tt_case", (w, h, d), (TT_X, TT_Y, Z0 + d / 2), K.steel, 0.015, 2))
    P.static.append(bbox("tt_hood", (w + 0.06, 0.05, 0.16), (TT_X, TT_Y + h / 2 + 0.02, Z0 + 0.08), K.steel, 0.01, 2))
    fw, fh = w - 0.12, h - 0.12
    # columns, from the face's left edge (metres)
    col_train, col_dest, col_dep, col_pf, col_gate = 0.12, 0.72, 2.12, 2.92, 3.45
    pitch, cell = 0.15, (0.12, 0.19)
    rows = [("K27", "21:40", "1", "2"), ("T15", "22:15", "2", "3"), ("1461", "23:05", "1", "1"), ("2185", "23:59", "1", "1")]
    title_y, head_y, row0, rp = fh / 2 - 0.17, fh / 2 - 0.4, fh / 2 - 0.66, 0.31
    L = lambda x: x - fw / 2  # noqa: E731 - face x from the left edge
    lines = [
        Line("列 车 时 刻 表", FONT_ZH, 0.15, L(0.12), title_y, "LEFT"),
        Line("TRAIN TIMETABLE", FONT_EN, 0.07, L(1.45), title_y - 0.01, "LEFT"),
        Line("钟楼站", FONT_ZH, 0.09, L(fw - 0.15), title_y, "RIGHT"),
        Line("车次 TRAIN", FONT_ZH, 0.055, L(col_train), head_y, "LEFT"),
        Line("开往 TO", FONT_ZH, 0.055, L(col_dest), head_y, "LEFT"),
        Line("开点 DEP", FONT_ZH, 0.055, L(col_dep), head_y, "LEFT"),
        Line("站台 PF", FONT_ZH, 0.055, L(col_pf), head_y, "LEFT"),
        Line("检票 GATE", FONT_ZH, 0.055, L(col_gate), head_y, "LEFT"),
    ]
    for r, (num, dep, pf, gate) in enumerate(rows):
        y = row0 - r * rp
        ink = (0.55, 0.08, 0.06) if r == 3 else None          # the last train in red, as stations painted it
        lines += [Line(num, kit.FONT_BOARD, 0.15, L(col_train), y, "LEFT", ink),
                  Line(dep, kit.FONT_BOARD, 0.15, L(col_dep), y, "LEFT", ink),
                  Line(pf, kit.FONT_BOARD, 0.15, L(col_pf + 0.15), y, "LEFT", ink),
                  Line(gate, kit.FONT_BOARD, 0.15, L(col_gate + 0.15), y, "LEFT", ink)]
    P.detail.append(K.letters.face("tt_face", fw, fh, (TT_X, TT_Y, zf + 0.002), lines, bg=(0.78, 0.77, 0.7),
                                   ink=(0.1, 0.11, 0.12), grime=0.3, tex="paper"))
    # rules between the rows
    for r in range(5):
        y = TT_Y + head_y - 0.1 - r * rp + (0.0 if r else 0.02)
        P.detail.append(box(f"tt_rule{r}", (fw - 0.1, 0.008, 0.003), (TT_X, y, zf + 0.004), K.black))
    # the destination strips (black glass) and their letter cells
    for r in range(len(rows)):
        y = TT_Y + row0 - r * rp
        x_first = TT_X + L(col_dest) + cell[0] / 2 + 0.02
        P.detail.append(bbox(f"tt_glass{r}", (8 * pitch + 0.05, 0.25, 0.02), (x_first + 3.5 * pitch, y, zf + 0.01), K.flap_case, 0.004, 1))
        P += props.display_row(K, f"tt{r}", K.atlas_tt, 8, cell, pitch, (x_first, y, zf + 0.0215), "", lit=1)
    return P, (TT_X, TT_Y, zf)


def boiler(K, x, z):
    """The hot-water boiler on the left wall (开水炉): a white enamel tank on iron legs, two brass taps, a drip
    trough, its painted sign. Detail."""
    P = Parts()
    parts = [
        lathe("boiler_tank", [(0.0, 0.0), (0.3, 0.0), (0.32, 0.03), (0.32, 0.95), (0.29, 1.0), (0.12, 1.06), (0.0, 1.07)],
              (x, 0.55, z), K.enamel_white, 24),
        cylinder("boiler_flue", 0.06, 1.6, (x, 2.4, z), K.iron, verts=10),
    ]
    for k, dz in enumerate((-0.2, 0.2)):
        parts.append(box(f"boiler_leg{k}", (0.04, 0.55, 0.04), (x + 0.2, 0.275, z + dz), K.iron))
        parts.append(box(f"boiler_legb{k}", (0.04, 0.55, 0.04), (x - 0.2, 0.275, z + dz), K.iron))
        parts.append(cylinder(f"boiler_tap{k}", 0.014, 0.12, (x + 0.36, 0.78, z + dz * 0.6), K.brass, axis="x", verts=8))
        parts.append(cylinder(f"boiler_tapv{k}", 0.012, 0.05, (x + 0.41, 0.75, z + dz * 0.6), K.brass, verts=8))
    parts.append(bbox("boiler_trough", (0.16, 0.06, 0.6), (x + 0.42, 0.45, z), K.iron, 0.006, 1))
    P.detail.append(props.merged(parts, "boiler"))
    P += kit.sign(K, "sign_water", X0 + 0.03, 2.15, z, 0.9, 0.3, "开水", "HOT WATER", facing="x")
    return P


def build(K):
    props.materials(K)
    K.atlas_tt = props.timetable_atlas(K)
    P = Parts()
    P += kit.hall(K, X0, X1, Z0, Z1, back_holes=[(DOOR_X - DOOR_W / 2, DOOR_X + DOOR_W / 2, 0.0, DOOR_H)])
    P += kit.pillar(K, "pillar_l", -3.4, -3.3)
    P += kit.pillar(K, "pillar_r", 3.4, -3.3)

    tp, (tx, ty, tz) = timetable(K)
    P += tp
    marker("focus", "timetable", (tx, ty - 0.05, tz + 4.6), look_at=(tx, ty - 0.08, tz), focus_fov=28.0)

    # benches in three rows facing the timetable, and the one near the player on the right, with the scratches
    for row, z in enumerate((-4.7, -2.9, -1.1)):
        for side, x in (("l", -1.75), ("r", 1.75)):
            P += kit.bench(K, f"bench_{row}{side}", x - 0.6 * (row == 1), z, 2.4, rot_y=math.pi)
    bx, bz = CLUE_BENCH
    P += kit.bench(K, "bench_clue", bx, bz, 1.8, rot_y=math.pi)
    # the back face of its top back slat: in the bench's frame (rot pi) the slat's rear face is at z + 0.271
    sc = (bx - 0.35, 0.79, bz + 0.2725)
    P += props.clue(K, "scratch", 0.22, 0.062, sc, kind="wood", nudge_after=60)
    marker("focus", "bench", (sc[0] - 0.25, 1.0, sc[2] + 0.95), look_at=sc, focus_fov=24.0)

    # things left behind: a newspaper on a bench, an enamel spittoon, two bins
    P.detail.append(quad("newspaper", 0.42, 0.3, (-2.1, 0.452, -2.92), K.paper, rot_y=0.3, tilt=-math.pi / 2))
    P.detail.append(quad("newspaper_b", 0.42, 0.3, (-2.06, 0.455, -2.88), K.paper, rot_y=0.5, tilt=-math.pi / 2))
    P.detail.append(lathe("spittoon", [(0.0, 0.0), (0.1, 0.0), (0.13, 0.08), (0.12, 0.16), (0.07, 0.2), (0.11, 0.24),
                                        (0.105, 0.245), (0.06, 0.21), (0.0, 0.2)], (-3.0, 0, -2.6), K.enamel_white, 18))
    P += kit.litter_bin(K, "bin_a", 0.0, -3.9)
    P += kit.litter_bin(K, "bin_b", X0 + 0.4, -6.4)
    P += boiler(K, X0 + 0.45, -4.6)

    # the door to lost property, its sign and the clock, the way-in sign, no smoking on a pillar
    P += kit.doorway(K, DOOR_X, Z0, to=4, w=DOOR_W, h=DOOR_H)
    P += kit.sign(K, "sign_lost", DOOR_X, 2.76, Z0 + 0.03, 1.5, 0.34, "失物招领", "LOST PROPERTY  →")
    P += kit.station_clock(K, DOOR_X, 3.48, Z0, r=0.3, cid="waiting")
    P += kit.sign(K, "sign_room", X1 - 0.03, 3.35, -2.5, 2.4, 0.46, "候车室", "WAITING ROOM", facing="-x")
    P += kit.sign(K, "sign_nosmoke", 3.4, 1.95, -3.3 + 0.3 + 0.045, 0.46, 0.22, "禁止吸烟", "NO SMOKING")

    # light: six fittings; the back-left one is dead, one flickers
    grid = [(-3.0, -5.6), (1.2, -5.6), (-3.0, -2.2), (1.2, -2.2), (-3.0, 0.6), (3.6, 0.6)]
    for k, (x, z) in enumerate(grid):
        lid = f"L{k + 1}"
        P += kit.fluorescent(K, lid, x, z, flicker=lid == "L3", off=lid == "L1", rot_y=math.pi / 2)
    kit.world(0.25)

    marker("camera", "rest", (-0.4, 1.6, 1.4), look_at=(-0.7, 2.0, Z0), fov=55.0)
    return P, [("camera", "rest", "room3-rest.png"), ("focus", "timetable", "room3-focus.png"),
               ("focus", "bench", "room3-bench.png")]
