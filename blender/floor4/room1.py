# Floor 4 · Room 1 · 翻牌显示屏 The departure hall and its split-flap board (string ends at '\0').
# The real device: a mechanical split-flap departure board on the back wall, two rows of 8 destination flaps and
# 4 time flaps each. Row r0 shows the old name over the new one (YANANNG); row r1 shows Felix's half-spelled name.
# The game flips flap_r0_c<k>_top/_bot to spell what the student's end_tape() leaves in the array.
# Around it: the shared hall from kit.py, benches facing the board, a dead tube in the back-left corner where
# Felix stands, the clock over the door to the ticket hall (room 2) stopped at 23:59.
import math

import dressing
import kit
from kit import FONT_EN, FONT_ZH, Parts
from lib import atmos
from lib.geo import box, world_uvs
from lib.lettering import Line
from lib.markers import marker

LIGHTMAP = 2048

X0, X1, Z0, Z1 = -6.0, 6.0, -7.0, 2.5         # hall: 12 m wide, 9.5 m deep, 4.2 m high
DOOR_X, DOOR_W, DOOR_H = 4.2, 1.1, 2.3
ENTRY_X, ENTRY_W, ENTRY_H = 0.0, 1.6, 2.4    # the stair down from Floor 3's roof door, behind the player
BOARD_X, BOARD_Y = -0.9, 3.05


def dress(K):
    """What is left in the hall: litter, a wet-floor sign, an umbrella, a child's shoe, notices, pipes and cables."""
    dressing.materials(K)
    P = Parts()
    # the floor
    P += dressing.umbrella(K, "umbrella", -3.2, -3.17, lean=(0.04, -0.11))
    P += dressing.child_shoe(K, "shoe", 1.15, -1.42, rot_y=0.8)
    P += dressing.child_shoe(K, "shoe_b", 1.34, -1.5, rot_y=-2.2)
    P += dressing.wet_sign(K, "wetsign", -0.35, -3.9, rot_y=0.35)
    P += dressing.mop_bucket(K, "mop", 3.1, -5.2, rot_y=-0.5)
    P += dressing.cable_run(K, "cable_floor", [(-3.2, 0.008, -6.9), (-3.0, 0.008, -5.8), (-2.2, 0.008, -5.2), (-1.4, 0.008, -5.5), (-0.6, 0.008, -6.3), (0.4, 0.008, -6.9)], 0.01)
    avoid = [(-3.4, -3.6, 0.7), (3.4, -3.6, 0.7), (-1.75, -3.0, 1.6), (1.75, -3.0, 1.6), (-1.75, -1.3, 1.6), (1.75, -1.3, 1.6),
             (-5.4, -5.0, 1.5), (-3.0, -6.4, 0.9)]
    P += dressing.litter(K, "litter", 4, 46, (-5.6, 5.6, -6.6, 1.8), avoid)
    P += dressing.litter(K, "litter_bin", 5, 8, (-3.5, -2.6, -2.7, -2.0))
    # on the benches
    P += dressing.newspaper(K, "news", 1.2, 0.447, -2.95, rot_y=0.15)
    P += dressing.thermos_on(K, "thermos", -2.4, 0.45, -1.35, K.cloth)
    # the walls
    P += dressing.extinguisher(K, "ext", -5.92, 0.85, -1.2, rot_y=math.pi / 2)
    P += dressing.boiler(K, "boiler", 5.45, -0.7, rot_y=-math.pi / 2)
    P += kit.sign(K, "sign_water", X1 - 0.03, 1.75, -0.7, 0.9, 0.3, "开水", "HOT WATER", facing="-x")
    P += dressing.fuse_box(K, "fuse", -2.3, 1.2, Z1 - 0.2 - 0.0, rot_y=math.pi)
    P += dressing.board_with_notes(K, "board_rules", -4.5, 1.95, Z0 + 0.025, 1.1, 0.8, [
        (0.38, 0.5, -0.27, 0.06, 0.03, [Line("旅客须知", FONT_ZH, 0.05, 0, 0.19), Line("NOTICE", FONT_EN, 0.025, 0, 0.13),
                                          Line("请勿携带易燃易爆物品", FONT_ZH, 0.022, 0, 0.04), Line("请勿倚靠车门", FONT_ZH, 0.022, 0, -0.02),
                                          Line("遗失物品请到失物招领处", FONT_ZH, 0.02, 0, -0.1)]),
        (0.3, 0.38, 0.2, 0.1, -0.06, [Line("临时停运", FONT_ZH, 0.05, 0, 0.1), Line("TEMPORARILY", FONT_EN, 0.025, 0, 0.0),
                                      Line("CLOSED", FONT_EN, 0.025, 0, -0.04)]),
        (0.2, 0.26, 0.36, -0.21, 0.1, [Line("寻人启事", FONT_ZH, 0.04, 0, 0.06)]),
    ])
    P += dressing.board_with_notes(K, "board_pillar", 3.4, 1.75, -3.3 + 0.025, 0.46, 0.62, [
        (0.34, 0.2, 0.0, 0.17, 0.02, [Line("请排队候车", FONT_ZH, 0.055, 0, 0.0)]),
        (0.3, 0.22, 0.02, -0.12, -0.04, [Line("郑州站", FONT_ZH, 0.05, 0, 0.03), Line("ZHENGZHOU", FONT_EN, 0.02, 0, -0.04)]),
    ])
    P.detail.append(K.letters.face("poster_safe", 0.8, 1.05, (2.15, 2.0, Z0 + 0.008), [
        Line("安全第一", FONT_ZH, 0.14, 0, 0.3), Line("SAFETY FIRST", FONT_EN, 0.05, 0, 0.12),
        Line("预防为主", FONT_ZH, 0.09, 0, -0.08), Line("ALWAYS CAREFUL", FONT_EN, 0.035, 0, -0.22),
        Line("郑州站 · 1996", FONT_ZH, 0.04, 0, -0.4)], bg=(0.6, 0.12, 0.1), ink=(0.9, 0.86, 0.74), grime=0.6, tex="paper"))
    P += dressing.horn_speaker(K, "horn_a", -5.3, 3.65, Z0 + 0.1, aim=(0.25, -0.25, 1.0))
    P += dressing.horn_speaker(K, "horn_b", 5.5, 3.65, Z0 + 0.1, aim=(-0.25, -0.25, 1.0))
    P += dressing.horn_speaker(K, "horn_c", X0 + 0.1, 3.6, 0.2, aim=(1.0, -0.25, 0.2))
    P += dressing.cctv(K, "cctv_a", 5.75, 3.5, Z0 + 0.25, aim=(-0.7, -0.35, 1.0))
    P += dressing.cctv(K, "cctv_b", -5.75, 3.5, 2.2, aim=(0.7, -0.4, -1.0))
    # pipes and cables under the ceiling
    P += dressing.pipes_along(K, "pipe_back", [(-5.95, 3.88, Z0 + 0.12), (5.95, 3.88, Z0 + 0.12)], 0.035)
    P += dressing.pipes_along(K, "pipe_left", [(X0 + 0.12, 3.88, Z0 + 0.12), (X0 + 0.12, 3.88, 2.4)], 0.035)
    sag = [(-3.6, 3.7, -5.6), (-2.7, 3.55, -5.6), (-1.8, 3.5, -5.6), (-0.9, 3.55, -5.6), (0.0, 3.7, -5.6)]
    P += dressing.cable_run(K, "cable_sag", sag, 0.008)
    P += dressing.cable_run(K, "cable_sag2", [(0.0, 3.7, -3.0), (1.1, 3.52, -3.0), (2.4, 3.46, -3.1), (3.6, 3.7, -3.0)], 0.008)
    return dressing.consolidate(K, P)


def build(K):
    P = Parts()
    P += kit.hall(K, X0, X1, Z0, Z1,
                  back_holes=[(DOOR_X - DOOR_W / 2, DOOR_X + DOOR_W / 2, 0.0, DOOR_H)],
                  front_holes=[(ENTRY_X - ENTRY_W / 2, ENTRY_X + ENTRY_W / 2, 0.0, ENTRY_H)])
    P += kit.pillar(K, "pillar_l", -3.4, -3.6)
    P += kit.pillar(K, "pillar_r", 3.4, -3.6)

    # the departure board, its focus shot and the two flap rows (markers made inside)
    bp, (bx, by, bz) = kit.departure_board(K, BOARD_X, BOARD_Y, Z0, [("r0", "YANANNG", "2359"), ("r1", "FEL", "2359")])
    P += bp
    marker("focus", "board", (bx, by - 0.12, bz + 4.3), look_at=(bx, by - 0.05, bz), focus_fov=30.0)

    # the door to the ticket hall, its sign and the station clock above it
    P += kit.doorway(K, DOOR_X, Z0, to=2, w=DOOR_W, h=DOOR_H)
    P += kit.sign(K, "sign_tickets", DOOR_X, 2.76, Z0 + 0.03, 1.5, 0.36, "售票处", "TICKETS  →")
    P += kit.station_clock(K, DOOR_X, 3.48, Z0, r=0.3)

    # signs on the side walls and a no-smoking plaque on the left pillar
    P += kit.sign(K, "sign_waiting", X0 + 0.03, 3.35, -3.4, 2.6, 0.46, "候车室", "WAITING HALL", facing="x")
    P += kit.sign(K, "sign_exit", X1 - 0.03, 3.35, -1.6, 1.8, 0.4, "出站口", "WAY OUT", facing="-x")
    P += kit.sign(K, "sign_nosmoke", -3.4, 1.95, -3.6 + 0.3 + 0.045, 0.46, 0.22, "禁止吸烟", "NO SMOKING")
    P += kit.sign(K, "sign_entry", ENTRY_X, 2.75, Z1 - 0.03, 1.6, 0.36, "进站口", "ENTRANCE", facing="-z")

    # benches: two rows facing the board, one along the left wall
    for row, z in enumerate((-3.0, -1.3)):
        for side, x in (("l", -1.75), ("r", 1.75)):
            P += kit.bench(K, f"bench_{row}{side}", x, z, 2.4, rot_y=math.pi)
    P += kit.bench(K, "bench_wall", X0 + 0.42, -5.0, 2.4, rot_y=math.pi / 2)
    P += kit.litter_bin(K, "bin_a", -3.05, -2.35)
    P += kit.litter_bin(K, "bin_b", 5.55, -4.2)

    # the stair up to Floor 3 behind the entrance: a dark well with a few steps
    for k in range(7):
        st = box(f"stair_{k}", (ENTRY_W, 0.17, 0.3), (ENTRY_X, 0.085 + k * 0.17, Z1 + 0.25 + k * 0.28), K.terrazzo)
        world_uvs(st, 1.0)
        P.static.append(st)
    P.static += [box("stair_l", (0.1, 3.0, 2.2), (ENTRY_X - ENTRY_W / 2 - 0.05, 1.5, Z1 + 1.1), K.tile_white),
                 box("stair_r", (0.1, 3.0, 2.2), (ENTRY_X + ENTRY_W / 2 + 0.05, 1.5, Z1 + 1.1), K.tile_white),
                 box("stair_top", (ENTRY_W + 0.2, 0.1, 2.2), (ENTRY_X, ENTRY_H + 0.05, Z1 + 1.1), K.paint),
                 box("stair_end", (ENTRY_W + 0.2, 3.0, 0.1), (ENTRY_X, 1.5, Z1 + 2.2), K.dark)]
    for ob in P.static[-4:-1]:
        world_uvs(ob, kit.TILE_REPEAT)

    # light: nine twin-tube fittings in three lines down the hall; the back-left one is dead, two flicker
    grid = [(-3.6, -5.6), (0.0, -5.6), (3.6, -5.6), (-3.6, -3.0), (0.0, -3.0), (3.6, -3.0), (-3.6, -0.4), (0.0, -0.4), (3.6, -0.4)]
    for k, (x, z) in enumerate(grid):
        lid = f"L{k + 1}"
        P += kit.fluorescent(K, lid, x, z, flicker=lid in ("L6", "L8"), off=lid == "L1", rot_y=math.pi / 2, watts=60.0,
                             spread=100.0)
    kit.world(0.25)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=1.15, wet=0.6, bounces=2,
                    paths=[(0.0, 2.0, 0.0, -6.0, 0.9), (0.0, -5.5, DOOR_X, -6.3, 0.7)],
                    drips=[("z", Z0, -2.1, 2.44, 1.0, 0.06, 0.55), ("z", Z0, 0.5, 2.44, 1.2, 0.05, 0.5),
                           ("z", Z0, 2.3, 1.5, 0.9, 0.05, 0.4), ("z", Z0, -4.6, 1.5, 1.0, 0.05, 0.4),
                           ("x", X0, -3.4, 3.1, 1.6, 0.07, 0.5), ("x", X1, -1.6, 3.1, 1.6, 0.07, 0.5)])
    P += dress(K)

    # where things are for the game
    marker("camera", "rest", (0.0, 1.6, 1.4), look_at=(-0.55, 2.25, Z0), fov=55.0)
    # Felix on the green tiles left of the board, under the dead tube, clear of the left pillar from the rest view
    marker("character", "felix", (-3.0, 0.0, -6.45), look_at=(BOARD_X, 0.0, Z0), who="felix", height=1.45)
    # where Felix may stand when nobody looks: half hidden behind the right pillar, at the end of the wall bench, at the door
    # to the ticket hall
    marker("scare", "pillar", (4.15, 0.0, -4.3), look_at=(4.15, 0.0, Z0), note="half behind the right pillar, his back to the hall")
    marker("scare", "wall_bench", (-5.2, 0.0, -3.3), look_at=(0.0, 0.0, -3.3), note="at the end of the bench along the left wall, facing the hall")
    marker("scare", "door", (DOOR_X - 0.5, 0.0, -6.45), look_at=(DOOR_X, 0.0, Z0), note="beside the door to the ticket hall, facing it")
    marker("fx", "dust_hall", (0.0, 2.8, -3.0), kind="dust", radius=1.2, note="dust turning in the light of the middle tubes")
    marker("fx", "drip", (-2.1, 1.44, Z0 + 0.06), kind="drip", radius=0.05, note="water running off the stain on the back wall")
    return P, [("camera", "rest", "room1-rest.png"), ("focus", "board", "room1-focus.png")]


