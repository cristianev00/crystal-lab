# Floor 4 · Room 3 · 候车室 The waiting room (count one character).
# The real device: the train timetable on the back wall. Its destination column is a strip of backlit letter cells
# (display.tt0 .. tt3, 8 cells each, with a lit bank): when the student's count is right, that letter lights up on
# the timetable, one by one. Train numbers, times and headings are painted (lettering atlas).
# The clue: the letter Felix scratched, with tally marks, into the back of a bench (clue.scratch, a wood face on the
# back of the top back slat of the bench nearest the player on the right, out of the rest view: turn right to see it).
import math

import dressing
import kit
import props
from kit import FONT_EN, FONT_ZH, Parts
from lib import atmos
from lib.geo import bbox, box, cylinder, lathe
from lib.lettering import Line, quad
from lib.markers import marker

LIGHTMAP = 2048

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
        Line("郑州站", FONT_ZH, 0.09, L(fw - 0.15), title_y, "RIGHT"),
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


def dress(K):
    """The waiting room at midnight: an umbrella hooked on a bench, a child's shoe and satchel, a wet-floor sign by the
    leaking boiler, litter, notices, a dead ceiling fan, pipes and speakers."""
    dressing.materials(K)
    P = Parts()
    bx, bz = CLUE_BENCH
    # left behind
    P += dressing.umbrella(K, "umbrella", 2.3, -1.1 + 0.28, lean=(0.0, 0.0), y=0.0, length=0.85, mat=K.red_paint)
    P += dressing.child_shoe(K, "shoe", -0.35, -1.95, rot_y=0.8)
    P += dressing.child_shoe(K, "shoe_b", -1.55, -4.68, rot_y=-2.3)
    P += dressing.satchel(K, "satchel", bx + 1.45, bz - 0.15, rot_y=2.6)
    P += dressing.thermos_on(K, "thermos", 1.6, 0.45, -2.88, K.cloth)
    P += dressing.newspaper(K, "news_a", 1.9, 0.452, -4.75, rot_y=0.4, w=0.34, d=0.24)
    P += dressing.wet_sign(K, "wetsign", -4.35, -3.55, rot_y=0.55)
    P += dressing.mop_bucket(K, "mop", -5.3, -1.7, rot_y=0.9)
    P += dressing.cable_run(K, "cable_floor", [(X0 + 0.2, 0.008, -2.4), (X0 + 0.9, 0.008, -2.5), (X0 + 1.5, 0.008, -3.1), (X0 + 1.6, 0.008, -3.9)], 0.01)
    avoid = [(-5.1, -4.4, 0.8), (-3.4, -3.3, 0.5), (3.4, -3.3, 0.5), (0.0, -3.9, 0.3), (-5.6, -6.4, 0.3), (-3.0, -2.6, 0.2)]
    P += dressing.litter(K, "litter", 8, 44, (X0 + 0.4, X1 - 0.4, Z0 + 0.4, Z1 - 0.5), avoid)
    P += dressing.litter(K, "litter_bin", 9, 9, (-0.9, 0.9, -4.5, -3.3))
    P += dressing.litter(K, "litter_door", 10, 7, (3.4, 5.0, -6.6, -5.3))
    # walls
    P += dressing.board_with_notes(K, "board_door", 2.6, 1.9, Z0 + 0.025, 0.8, 0.9, [
        (0.36, 0.5, -0.17, 0.06, 0.03, [Line("候车须知", FONT_ZH, 0.06, 0, 0.19), Line("PASSENGER NOTICE", FONT_EN, 0.02, 0, 0.12),
                                         Line("请保持安静", FONT_ZH, 0.03, 0, 0.04), Line("照看好随身物品", FONT_ZH, 0.03, 0, -0.03),
                                         Line("末班车进站时间", FONT_ZH, 0.025, 0, -0.1), Line("以广播为准", FONT_ZH, 0.025, 0, -0.15)]),
        (0.26, 0.3, 0.22, 0.2, -0.05, [Line("停止检票", FONT_ZH, 0.05, 0, 0.04), Line("GATE CLOSED", FONT_EN, 0.025, 0, -0.05)]),
        (0.22, 0.28, 0.2, -0.2, 0.08, [Line("寻人启事", FONT_ZH, 0.04, 0, 0.06), Line("男孩 · 九岁", FONT_ZH, 0.025, 0, -0.02)]),
    ])
    P.detail.append(K.letters.face("poster_safe", 0.8, 1.05, (-4.4, 1.9, Z0 + 0.008), [
        Line("文明候车", FONT_ZH, 0.13, 0, 0.3), Line("WAIT WITH CARE", FONT_EN, 0.045, 0, 0.12),
        Line("请勿躺卧", FONT_ZH, 0.08, 0, -0.06), Line("爱护公物", FONT_ZH, 0.08, 0, -0.2),
        Line("郑州站 · 1996", FONT_ZH, 0.04, 0, -0.4)], bg=(0.12, 0.3, 0.36), ink=(0.9, 0.86, 0.74), grime=0.6, tex="paper"))
    P += dressing.fuse_box(K, "fuse", -5.4, 1.15, Z0 + 0.0, rot_y=0.0, open_door=0.5)
    P += dressing.board_with_notes(K, "board_pillar", -3.4, 1.75, -3.0 + 0.025, 0.4, 0.55, [
        (0.3, 0.2, 0.0, 0.14, 0.02, [Line("请勿倚靠", FONT_ZH, 0.05, 0, 0.0)]),
        (0.26, 0.2, 0.02, -0.12, -0.05, [Line("寻物启事", FONT_ZH, 0.05, 0, 0.0)]),
    ])
    P += dressing.board_with_notes(K, "board_side", X1 - 0.025, 1.8, -4.9, 0.8, 0.6, [
        (0.3, 0.42, -0.18, 0.0, -0.03, [Line("卫生公约", FONT_ZH, 0.05, 0, 0.14), Line("不随地吐痰", FONT_ZH, 0.03, 0, 0.05),
                                        Line("不乱扔果皮", FONT_ZH, 0.03, 0, -0.01), Line("保持车站整洁", FONT_ZH, 0.03, 0, -0.07)]),
        (0.22, 0.3, 0.22, 0.05, 0.06, [Line("遗失", FONT_ZH, 0.07, 0, 0.04), Line("红色皮鞋一只", FONT_ZH, 0.02, 0, -0.06)]),
    ], rot_y=-math.pi / 2)
    P += dressing.extinguisher(K, "ext", X1 - 0.07, 0.85, -1.0, rot_y=-math.pi / 2)
    # overhead
    P += dressing.ceiling_fan(K, "fan", -0.7, -4.3, rod=0.55, blade=0.62)
    P += dressing.horn_speaker(K, "horn_a", -5.0, 3.65, Z0 + 0.1, aim=(0.25, -0.25, 1.0))
    P += dressing.horn_speaker(K, "horn_b", 5.2, 3.65, Z0 + 0.1, aim=(-0.25, -0.25, 1.0))
    P += dressing.horn_speaker(K, "horn_c", X1 - 0.1, 3.6, 0.3, aim=(-1.0, -0.25, 0.1))
    P += dressing.cctv(K, "cctv_a", 5.75, 3.5, Z0 + 0.25, aim=(-0.7, -0.35, 1.0))
    P += dressing.cctv(K, "cctv_b", -5.75, 3.5, 1.7, aim=(0.7, -0.4, -1.0))
    P += dressing.pipes_along(K, "pipe_back", [(-5.95, 3.88, Z0 + 0.12), (5.95, 3.88, Z0 + 0.12)], 0.035)
    P += dressing.pipes_along(K, "pipe_right", [(X1 - 0.12, 3.85, Z0 + 0.12), (X1 - 0.12, 3.85, 1.9)], 0.03)
    P += dressing.cable_run(K, "cable_sag", [(-4.4, 3.72, -4.0), (-3.2, 3.52, -4.0), (-1.8, 3.46, -4.1), (-0.4, 3.52, -4.0), (1.0, 3.72, -4.0)], 0.008)
    return dressing.consolidate(K, P)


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
        P += kit.fluorescent(K, lid, x, z, flicker=lid == "L3", off=lid == "L1", rot_y=math.pi / 2, watts=66.0, spread=100.0)
    kit.world(0.25)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=1.2, wet=0.6, bounces=2,
                    paths=[(0.0, 1.8, -0.3, -3.2, 0.9), (-0.3, -3.2, 0.0, -6.0, 0.9), (0.0, -6.0, DOOR_X, -6.4, 0.7)],
                    puddles=[(X0 + 1.0, -4.45, 0.55, 0.95), (0.5, -3.95, 0.3, 0.8), (-1.2, 0.2, 0.4, 0.6)],
                    drips=[("z", Z0, TT_X - 1.5, TT_Y - 0.98, 1.2, 0.06, 0.55), ("z", Z0, TT_X + 1.6, TT_Y - 0.98, 1.0, 0.06, 0.5),
                           ("z", Z0, 2.5, 2.4, 1.0, 0.05, 0.4), ("z", Z0, -5.0, 3.0, 1.5, 0.06, 0.4),
                           ("x", X0, -4.6, 2.2, 1.6, 0.08, 0.55), ("x", X1, -2.5, 3.0, 1.4, 0.06, 0.4)])
    P += dress(K)

    marker("camera", "rest", (-0.4, 1.6, 1.4), look_at=(-0.7, 2.0, Z0), fov=55.0)
    # where Felix may stand when nobody looks: the dark back-left corner under the dead tube, between the benches
    # facing the timetable, and beside the lost-property door
    marker("scare", "corner", (-5.0, 0.0, -6.5), look_at=(-0.7, 0.0, Z0), note="the dead tube's corner, back left, beside the bin")
    marker("scare", "aisle", (0.0, 0.0, -2.0), look_at=(-0.7, 0.0, Z0), note="the aisle between the bench rows, facing the timetable")
    marker("scare", "door", (3.75, 0.0, -6.45), look_at=(DOOR_X, 0.0, Z0), note="beside the lost-property door")
    marker("fx", "boiler_drip", (X0 + 0.45 + 0.41, 0.72, -4.72), kind="drip", radius=0.05, note="water from the boiler's tap into the trough")
    marker("fx", "dust_pool", (1.2, 2.6, -2.2), kind="dust", radius=1.1, note="dust turning in the light of tube L4")
    return P, [("camera", "rest", "room3-rest.png"), ("focus", "timetable", "room3-focus.png"),
               ("focus", "bench", "room3-bench.png")]
