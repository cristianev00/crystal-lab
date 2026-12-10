# Floor 5 · Room 4 · 下人院 The servants' courtyard (structs: change a record through a pointer). The pilot room.
# 冬至 night, 1936. A small courtyard at the back of the 孟 manor, dug into the loess cliff: five servants' cave rooms
# (窑洞) in a row behind brick arches, each with a black-lacquered door under a padded indigo curtain, a lit paper window
# with red paper-cuts, a small red lantern on an iron bracket, and a blank name board over the door. The fourth door
# stands open: the 炕 inside is still warm. On the left, under a lean-to porch, the steward's square table with the open
# servants' register (下人名册) and an oil lamp; a row of five call bells with wooden name tags hangs from the porch beam.
# On the right, the gate to the courtyard before, its padded curtain pushed half aside; on the far reveal of the gate
# hangs the 水牌, half behind the curtain (the hidden clue: the hour they left). At the back left, a side door to the
# next courtyard (room 5). Snow everywhere, no footprints, every lamp lit, nobody here.
#
# Spec: artifacts/floor5-room4-spec.md. Markers: blender/floor5/markers.json (room4).
# The rest camera stands near the courtyard's front wall, on the gate side of the middle, at a person's eye height.
import math

import kit
import props
from bake5 import shot
from kit import Parts
from lib import atmos
from lib.geo import box, world_uvs
from lib.markers import marker

LIGHTMAP = 2048
DETAIL_LIGHTMAP = 2048

X0, X1 = -7.0, 7.0                     # the side walls' inner faces
ZF = -6.0                              # the cave fronts' face
Z_FRONT = 8.2                          # the front wall (behind the rest camera)
DEPTH = 0.42                           # the arch reveal: the timber fronts sit this far back
CAVES = [("d1", -5.2), ("d2", -2.6), ("d3", 0.0), ("d4", 2.6), ("d5", 5.2)]
ARCH_W, ARCH_YS = 2.1, 1.95            # opening width, springing height (crown at 3.0 m)
OPEN = "d4"                            # the door that stands open (steam from its 炕)
FACADE_TOP = 4.4
PORCH = dict(x_wall=X0, x_eave=-5.15, z0=-4.3, z1=1.5, y_floor=0.28, y_eave=2.72, y_wall=3.5, posts=(-4.15, -1.4, 1.35))
GATE = dict(x_face=X1, z0=-3.8, z1=-2.2, h=2.35, t=0.45, pier=0.28)
EXIT = dict(zc=-5.05, w=1.0, h=2.1)
TABLE = (-6.3, -2.3)
CAM = (0.6, 1.55, 6.8)
CAM_LOOK = (-0.3, 2.0, -6.0)
CAM_FOV = 58.0


def walls(K, ground_h):
    P = Parts()
    g = GATE
    ex = EXIT
    # the left wall is the back wall of the neighbour's hall (taller; the porch leans on it); the right and front walls
    # are courtyard walls with a tiled coping
    P += kit.brick_wall(K, "wall_l", "left", X0, (ZF - 0.45, Z_FRONT), top=3.8, coping=False,
                        holes=[(ex["zc"] - ex["w"] / 2, ex["zc"] + ex["w"] / 2, -0.2, ex["h"])])
    P += kit.brick_wall(K, "wall_r", "right", X1, (ZF - 0.45, Z_FRONT), top=3.0,
                        holes=[(g["z0"], g["z1"], -0.2, g["h"])])
    P += kit.brick_wall(K, "wall_f", "front", Z_FRONT, (X0 - 0.45, X1 + 0.45), top=3.0)
    # the neighbours' roofs over the side walls
    P += kit.gable_roof(K, "nroof_l", -11.6, X0 + 0.28, ZF - 0.5, Z_FRONT + 0.5, 3.8, 5.7, along="z", soffit=K.wood)
    P += kit.gable_roof(K, "nroof_r", 9.7, 14.2, ZF - 0.5, Z_FRONT + 0.6, 3.6, 5.4, along="z")
    return P


def cave_row(K, ground_h):
    P = Parts()
    arches = [(cx, ARCH_W, ARCH_YS) for _, cx in CAVES]
    P += kit.cave_front(K, "front", X0 - 0.45, X1 + 0.45, ZF, arches, top=FACADE_TOP, depth=DEPTH)
    # the eave along the cave fronts (窑檐), on brick corbels; a parapet above it; the cliff top behind
    P += kit.tile_roof(K, "cave_eave", (X0 - 0.45, 4.05, ZF + 0.62), X1 - X0 + 0.9, 0.82, 0.38, soffit=K.wood, tile_cap=0.0)
    for k in range(15):
        x = X0 + 0.5 + k * (X1 - X0 - 1.0) / 14
        P.static.append(kit.bbox(f"corbel{k}", (0.14, 0.12, 0.36), (x, 3.95, ZF + 0.16), K.brick, 0.01, 1))
    par = box("parapet", (X1 - X0 + 0.9, 0.6, 0.36), (0.0, FACADE_TOP + 0.3, ZF - 0.2), K.brick)
    world_uvs(par, 1.0)
    P.static.append(par)
    P += kit.wall_coping(K, "parapet_cope", "back", ZF - 0.02, (X0 - 0.45, X1 + 0.45), FACADE_TOP + 0.6, 0.36)
    top = box("cave_top_snow", (X1 - X0 + 0.9, 0.12, 1.4), (0.0, 4.9, ZF - 1.05), K.snow)
    world_uvs(top, 2.0)
    P.static.append(top)
    units = {}
    for cid, cx in CAVES:
        up, info = kit.cave_unit(K, cid, cx, ARCH_W, ARCH_YS, ZF, DEPTH, ground_h,
                                 door_open=1.25 if cid == OPEN else 0.0, gather=0.55 if cid == OPEN else 0.0)
        P += up
        units[cid] = info
    return P, units


def porch_and_table(K):
    P = Parts()
    pp, (bx, by) = kit.porch(K, "porch", **PORCH)
    P += pp
    # a step up onto the porch
    st = kit.bbox("porch_step", (0.4, 0.14, 0.9), (PORCH["x_eave"] + 0.42, 0.07, -0.05), K.stone, 0.01, 2)
    world_uvs(st, 1.2)
    P.static.append(st)
    P.static.append(kit.bbox("porch_stepsnow", (0.34, 0.025, 0.84), (PORCH["x_eave"] + 0.45, 0.145, -0.05), K.snow, 0.01, 2))
    yf = PORCH["y_floor"]
    tx, tz = TABLE
    P += kit.table(K, "table", tx, tz, y=yf)
    top = yf + 0.82
    P += kit.bench(K, "bench", tx + 0.72, tz, length=1.1, y=yf, rot_y=math.pi / 2)
    rp, rinfo = props.register(K, "register", tx + 0.02, top, tz + 0.05, rot_y=math.pi / 2)
    P += rp
    P += kit.oil_lamp(K, "lamp", tx - 0.28, top, tz - 0.3, watts=7.0)
    P += props.brush_and_ink(K, "ink", tx + 0.18, top, tz - 0.32, rot_y=math.pi / 2)
    rc = rinfo["right_page"]
    marker("display", "register", rc, node="display_register", w=rinfo["w"], h=rinfo["h"], cols=5, writing="vertical",
           order="right_to_left", normal=[0.0, 1.0, 0.0], up=[round(v, 4) for v in rinfo["up"]],
           right=[round(v, 4) for v in rinfo["right"]],
           uv="0..1 over the page: u along `right` (the reader's left to right), v along `up` (towards the book's top)",
           note="the register's right-hand page: names and ticks are drawn here; the baked page is blank")
    marker("pickable", "register", (tx, top + 0.08, tz), node="display_register", w=0.7, h=0.45, d=0.6)
    marker("focus", "register", (tx + 0.9, top + 0.66, tz + 0.2), look_at=(rc[0] - 0.03, top, rc[2] - 0.05), focus_fov=32.0)
    # the call bells on the porch's lower beam, and two big lanterns that stay lit
    ids = ["b1", "b2", "b3", "b4", "b5"]
    bp, (cx_, cy_, cz_) = kit.call_bells(K, ids, bx, by - 0.28, -3.35, 0.38, cord=0.3)
    P += bp
    marker("pickable", "bells", (cx_, cy_, cz_), nodes=[f"bell_{b}" for b in ids], w=1.95, h=0.9, d=0.5)
    marker("focus", "bells", (cx_ + 1.75, 1.72, cz_ + 1.15), look_at=(cx_, cy_ + 0.05, cz_), focus_fov=30.0)
    silk = props.lantern_silk_material(K, "lantern_silk")
    for k, z in enumerate((-4.0, 0.95)):
        P += kit.hanging_lantern(K, f"porch_lantern{k}", (bx, by - 0.3, z), silk, watts=20.0)
    return P, silk


def gate_side(K, silk):
    P = Parts()
    g = GATE
    gp, gi = kit.gate(K, "gate", g["x_face"], g["z0"], g["z1"], h=g["h"], t=g["t"], pier=g["pier"])
    P += gp
    xp = gi["xp"]
    # couplets on the piers' yard faces (上联 on the right as one faces the gate, i.e. the near pier), 横批 over it
    P.detail.append(props.couplet(K, "couplet_r", "忠厚傳家久", (xp - 0.004, 1.55, g["z1"] + 0.24), rot_y=-math.pi / 2))
    P.detail.append(props.couplet(K, "couplet_l", "詩書繼世長", (xp - 0.004, 1.55, g["z0"] - 0.24), rot_y=-math.pi / 2))
    P.detail.append(props.lintel_text(K, "hengpi", "留有餘地", (xp - 0.004, (g["h"] + 0.12 + gi["ph"]) / 2, (g["z0"] + g["z1"]) / 2),
                                      rot_y=-math.pi / 2))
    # the 水牌 on the far reveal, facing the opening (+z), half behind the curtain as seen from the yard
    board_at = (g["x_face"] + 0.08, 1.48, g["z0"])
    sp, fc = props.shuipai(K, "board", board_at, rot_y=0.0, nudge_after=120)
    P += sp
    marker("pickable", "board", fc, node="display_board", w=0.7, h=0.95, d=0.5)
    marker("focus", "board", (g["x_face"] + 0.22, 1.5, g["z0"] + 1.32), look_at=fc, focus_fov=28.0)
    P += kit.hanging_lantern(K, "gate_lantern", (xp - 0.42, g["h"] + 0.42, (g["z0"] + g["z1"]) / 2 + 0.55), silk, watts=18.0)
    return P, fc


def exit_door(K):
    P = Parts()
    P += kit.side_door(K, "door_room5", X0, EXIT["zc"], w=EXIT["w"], h=EXIT["h"], to=5)
    return P


def backdrop(K):
    """The loess cliff above the caves, its snowy top with bare trees, and the night sky (all within 60 m of the rest
    camera: the engine's far plane)."""
    P = Parts()
    cl, _fn = kit.loess_cliff(K, "cliff", -17.0, 17.0, 2.6, 8.7, -6.75, lean=0.28, ledges=((6.1, 0.5), (7.6, 0.4)),
                              top_back=5.5, patchy=1.0)
    P.static += cl
    for k, (x, z, h, seed) in enumerate(((-10.5, -10.2, 5.5, 3), (-5.0, -11.0, 6.2, 7), (1.8, -10.6, 5.0, 11),
                                         (7.2, -11.3, 6.5, 13), (12.0, -10.4, 4.8, 17))):
        P.detail.append(kit.bare_tree(K, f"tree{k}", (x, 8.9, z), height=h, seed=seed))
    P.unbaked.append(kit.sky_dome(K, centre=(0.0, -2.0, -1.0), r=46.0))
    return P


def dress(K, ground_h):
    P = Parts()
    P += props.water_vat(K, "vat", 5.9, -1.15)
    P += props.firewood(K, "firewood", 6.72, -5.1, rows=4, along="x")
    P += props.broom(K, "broom", PORCH["x_eave"] + 0.22, -1.25, lean_to=(0.0, 0.12), y=0.0)
    return P


def build(K):
    P = Parts()
    drift = [("z", ZF, X0, X1, 0.1, 0.45), ("x", X1, ZF, GATE["z0"], 0.14, 0.5), ("x", X1, GATE["z1"], Z_FRONT, 0.14, 0.5),
             ("x", X0, ZF, PORCH["z0"], 0.12, 0.45), ("x", X0, PORCH["z1"], Z_FRONT, 0.14, 0.5), ("z", Z_FRONT, X0, X1, 0.15, 0.6)]
    ground, gh = kit.snow_ground(K, "snow", X0, X1, ZF, Z_FRONT, step=0.3, drift=drift)
    P.static.append(ground)
    P += walls(K, gh)
    cp, units = cave_row(K, gh)
    P += cp
    pt, silk = porch_and_table(K)
    P += pt
    gs, _fc = gate_side(K, silk)
    P += gs
    P += exit_door(K)
    # the open cave: its inside, and the steam
    cx = dict(CAVES)[OPEN]
    ip, kang = props.cave_interior(K, OPEN, cx, ARCH_W, ARCH_YS, ZF - DEPTH)
    P += ip
    u = units[OPEN]
    marker("fx", "steam", (u["dcx"], 0.95, ZF - DEPTH - 0.25), kind="steam", radius=0.35, source=[round(v, 3) for v in kang],
           note="breath of warm air from the still-warm 炕 of the open cave room, rising out of its door")
    P += backdrop(K)
    P += dress(K, gh)

    # light: moonlight through thin cloud from the front left, the sky, and the warm lamps (baked in the kit builders)
    kit.world(color=(0.03, 0.038, 0.062), strength=1.0)
    kit.moon((0.36, -0.62, -0.7), strength=0.38)
    atmos.configure(bounds=(X0, X1, ZF, Z_FRONT), grime=0.8, ao=(0.8, 0.55), bounces=3, cam=CAM)

    marker("camera", "rest", CAM, look_at=CAM_LOOK, fov=CAM_FOV)
    marker("character", "felix", (5.0, 0.0, -0.55), look_at=(1.6, 0.0, -6.0), who="felix", height=1.45,
           note="in the snow inside the gate, seen from behind, small, looking at the doors")

    # stills: the rest view, every focus shot, and close-ups of every baked Chinese text (shot.* are not markers)
    g = GATE
    d1 = units["d1"]
    shots = [("camera", "rest", "room4-rest.png"), ("focus", "register", "room4-focus-register.png"),
             ("focus", "bells", "room4-focus-bells.png"), ("focus", "board", "room4-focus-board.png")]
    shot("couplets", (g["x_face"] - 2.6, 1.75, (g["z0"] + g["z1"]) / 2 + 0.3), (g["x_face"] - 0.3, 1.85, (g["z0"] + g["z1"]) / 2), 40.0)
    shot("fu", ((d1["wl"] + d1["wr"]) / 2 + 0.1, 0.75, ZF + 0.9), ((d1["wl"] + d1["wr"]) / 2, 0.42, ZF - DEPTH + 0.19), 32.0)
    shot("page", (TABLE[0] + 0.45, 1.55, TABLE[1] + 0.05), (TABLE[0] - 0.08, 1.1, TABLE[1] + 0.05), 30.0)
    shot("doors", (0.0, 1.6, 1.0), (0.0, 1.7, ZF), 55.0)
    shot("open", (u["dcx"] + 0.2, 1.5, ZF + 2.2), (u["dcx"], 0.9, ZF - 2.5), 45.0)
    shot("lantern", (units["d3"]["lx"] + 0.9, 1.9, ZF + 2.4), (units["d3"]["lx"], 1.6, ZF), 45.0)
    shot("cliff", (-1.0, 3.2, 1.0), (1.5, 6.6, -7.2), 50.0)
    shots += [("shot", "cliff", "room4-cliff.png")]
    shots += [("shot", "couplets", "room4-text-couplets.png"), ("shot", "fu", "room4-text-fu.png"),
              ("shot", "page", "room4-text-register.png"), ("shot", "doors", "room4-doors.png"),
              ("shot", "open", "room4-open-door.png"), ("shot", "lantern", "room4-lantern.png")]
    return P, shots
