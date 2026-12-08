# Floor 4 · Room 1 · 翻牌显示屏 The departure hall and its split-flap board (string ends at '\0').
# The real device: a mechanical split-flap departure board on the back wall, two rows of 8 destination flaps and
# 4 time flaps each. Row r0 shows the old name over the new one (YANANNG); row r1 shows Felix's half-spelled name.
# The game flips flap_r0_c<k>_top/_bot to spell what the student's end_tape() leaves in the array.
# Around it: the shared hall from kit.py, benches facing the board, a dead tube in the back-left corner where
# Felix stands, the clock over the door to the ticket hall (room 2) stopped at 23:59.
import math

import kit
from kit import Parts
from lib.geo import box, world_uvs
from lib.markers import marker

X0, X1, Z0, Z1 = -6.0, 6.0, -7.0, 2.5         # hall: 12 m wide, 9.5 m deep, 4.2 m high
DOOR_X, DOOR_W, DOOR_H = 4.2, 1.1, 2.3
ENTRY_X, ENTRY_W, ENTRY_H = 0.0, 1.6, 2.4    # the stair down from Floor 3's roof door, behind the player
BOARD_X, BOARD_Y = -0.9, 3.05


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
        P += kit.fluorescent(K, lid, x, z, flicker=lid in ("L6", "L8"), off=lid == "L1", rot_y=math.pi / 2)
    kit.world(0.25)

    # where things are for the game
    marker("camera", "rest", (0.0, 1.6, 1.4), look_at=(-0.55, 2.25, Z0), fov=55.0)
    # Felix on the green tiles left of the board, under the dead tube, clear of the left pillar from the rest view
    marker("character", "felix", (-3.0, 0.0, -6.45), look_at=(BOARD_X, 0.0, Z0), who="felix", height=1.45)
    return P, [("camera", "rest", "room1-rest.png"), ("focus", "board", "room1-focus.png")]


