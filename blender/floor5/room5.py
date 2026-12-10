# Floor 5 · Room 5 · 戏台院 The opera-stage courtyard (count and total records by a field, return a struct).
# 冬至 night, 1936. A wide courtyard under snow. Across it, the family's opera stage (戏台) on a stone platform under a
# snow-laden roof: red columns, a carved valance, the back screen with its two doors (出將 / 入相), the front curtain
# half drawn, the instruments set down (a drum, a gong). Here, in 1924, Clara married 孟怀远. Before the stage, on its
# own table, the red-covered 礼单 lies open, a slip pasted inside its cover (the hidden clue). Beside the stage, in a
# row, stand six paper figures (纸扎) made for the 冬至 rites, their eyes left undotted. Lanterns on posts around the
# court, lit. The European mantel clock stands on the empty stage, hidden until the room is solved (23:59).
# The way on (door.room6) is the door in the back wall, right of the stage.
#
# Spec: artifacts/floor5-rooms-spec.md (room 5). Markers: blender/floor5/markers.json (room5).
import math

import kit
import props
import tex5
from bake5 import shot
from kit import Parts, hang_from, no_baked_shadow
from lib import atmos
from lib.geo import box, join, material, world_uvs
from lib.markers import marker

LIGHTMAP = 2048
DETAIL_LIGHTMAP = 2048

X0, X1, ZB, ZF = -7.0, 7.0, -10.0, 4.5
STAGE = dict(x0=-4.0, x1=4.0, z0=-9.4, z1=-5.6, y=1.15, roof=5.1)
DOOR6 = dict(xc=5.5, w=1.3, h=2.25)
TABLE = (0.0, -4.55)
CAM = (-1.4, 1.55, 1.4)
CAM_LOOK = (0.9, 1.7, -7.0)
CAM_FOV = 55.0
HIDE_IN_STILLS = ("clock", "hand_hour", "hand_min")


def walls(K):
    P = Parts()
    P += kit.brick_wall(K, "wall_l", "left", X0, (ZB - 0.45, ZF), top=3.0)
    P += kit.brick_wall(K, "wall_r", "right", X1, (ZB - 0.45, ZF), top=3.0)
    P += kit.brick_wall(K, "wall_b", "back", ZB, (X0 - 0.45, X1 + 0.45), top=3.2,
                        holes=[(DOOR6["xc"] - DOOR6["w"] / 2, DOOR6["xc"] + DOOR6["w"] / 2, -0.2, DOOR6["h"])])
    P += kit.brick_wall(K, "wall_f", "front", ZF, (X0 - 0.45, X1 + 0.45), top=3.0)
    P += kit.wall_door(K, "door6", DOOR6["xc"], ZB, w=DOOR6["w"], h=DOOR6["h"], to=6)
    # the back hall's roof over the back wall, and the side halls' eaves
    P += kit.gable_roof(K, "hall_roof", -9.0, 9.0, ZB - 6.8, ZB - 0.7, 3.7, 6.1, along="x", soffit=K.wood)
    P += kit.tile_roof(K, "side_eave_l", (X0 + 1.15, 2.85, ZF - 0.2), ZF - ZB - 0.4, 1.3, 0.75, yaw=math.pi / 2, soffit=K.wood)
    return P


def stage(K):
    """The stage: a stone platform, a plank floor, red columns, a back screen with two doors under plaques, a carved
    valance across the front, a roof; the curtain in two halves; the drum and gong set down stage left."""
    P = Parts()
    s = STAGE
    x0, x1, z0, z1, y, ry = s["x0"], s["x1"], s["z0"], s["z1"], s["y"], s["roof"]
    cx = (x0 + x1) / 2
    base = box("stage_base", (x1 - x0, y - 0.08, z1 - z0), (cx, (y - 0.08) / 2, (z0 + z1) / 2), K.stone)
    world_uvs(base, 1.0)
    P.static.append(base)
    fl = box("stage_floor", (x1 - x0 + 0.1, 0.08, z1 - z0 + 0.1), (cx, y - 0.04, (z0 + z1) / 2), K.wood)
    world_uvs(fl, 1.0)
    P.static.append(fl)
    P.static.append(kit.bbox("stage_lip_snow", (x1 - x0 + 0.1, 0.03, 0.22), (cx, y + 0.012, z1 - 0.06), K.snow, 0.01, 2))
    # steps up at stage right (the side away from the drum)
    for k in range(4):
        st = kit.bbox(f"stage_step{k}", (0.9, y / 4 * (k + 1), 0.3), (x1 + 0.5, y / 8 * (k + 1), z1 - 1.4 - 0.3 * (3 - k)), K.stone, 0.01, 2)
        P.static.append(st)
    # the back screen (守旧) with two doors, plaques over them
    P.static.append(kit.bbox("stage_back", (x1 - x0, ry - y, 0.12), (cx, y + (ry - y) / 2, z0 + 0.06), K.oxblood, 0.01, 1))
    for k, (dx, word) in enumerate(((-2.2, "出將"), (2.2, "入相"))):
        P.detail.append(kit.bbox(f"stage_door{k}", (0.95, 2.1, 0.04), (cx + dx, y + 1.05, z0 + 0.14), K.brown, 0.006, 1))
        P.detail.append(kit.bbox(f"stage_doorcurtain{k}", (0.85, 1.9, 0.02), (cx + dx, y + 1.0, z0 + 0.165),
                                 kit.mat(K, "door_silk", color=(0.22, 0.12, 0.05), rough=0.8), 0.004, 1))
        P += kit.plaque(K, f"stage_plaque{k}", word, (cx + dx, y + 2.45, z0 + 0.13), cell=0.24)
    # a painted panel between the doors: a dark lacquered ground with a faded gold border (no figures)
    P.detail.append(kit.bbox("stage_panel", (2.6, 2.3, 0.03), (cx, y + 1.4, z0 + 0.14),
                             kit.mat(K, "panel_lacquer", color=(0.12, 0.05, 0.035), rough=0.45), 0.004, 1))
    P.detail.append(kit.bbox("stage_panel_frame", (2.7, 2.4, 0.02), (cx, y + 1.4, z0 + 0.128), K.brass, 0.004, 1))
    # columns: four at the front, two at the back corners
    for k, (x, z) in enumerate(((x0 + 0.2, z1 - 0.2), (cx - 1.6, z1 - 0.2), (cx + 1.6, z1 - 0.2), (x1 - 0.2, z1 - 0.2),
                                (x0 + 0.2, z0 + 0.25), (x1 - 0.2, z0 + 0.25))):
        P.static.append(kit.cylinder(f"stage_col{k}", 0.14, ry - y, (x, y + (ry - y) / 2, z), K.oxblood, verts=14))
        P.static.append(kit.lathe(f"stage_colbase{k}", [(0.0, 0.0), (0.22, 0.0), (0.22, 0.07), (0.17, 0.14), (0.0, 0.14)],
                                  (x, y, z), K.stone, 14))
    # the beam and the carved valance (挂落) across the front
    P.static.append(kit.bbox("stage_beam", (x1 - x0 + 0.3, 0.3, 0.26), (cx, ry - 0.15, z1 - 0.2), K.oxblood, 0.01, 1))
    for k in range(17):
        xx = x0 + 0.45 + k * (x1 - x0 - 0.9) / 16
        P.detail.append(kit.bbox(f"valance_v{k}", (0.035, 0.36, 0.04), (xx, ry - 0.48, z1 - 0.12), K.brass, 0.003, 1))
    P.detail.append(kit.bbox("valance_bar", (x1 - x0 - 0.6, 0.04, 0.045), (cx, ry - 0.66, z1 - 0.12), K.brass, 0.003, 1))
    P += kit.plaque(K, "stage_name", "和聲雅奏", (cx, ry + 0.45, z1 + 0.06), cell=0.3)
    # the side walls of the stage house (brick, the back half)
    for k, xx in enumerate((x0 + 0.06, x1 - 0.06)):
        sw = box(f"stage_side{k}", (0.12, ry - y, 1.6), (xx, y + (ry - y) / 2, z0 + 0.8), K.brick)
        world_uvs(sw, 1.0)
        P.static.append(sw)
    P += kit.gable_roof(K, "stage_roof", x0 - 0.8, x1 + 0.8, z0 - 0.6, z1 + 0.9, ry + 0.05, ry + 1.9, along="x", soffit=K.wood)
    # the ceiling of the stage
    ce = box("stage_ceiling", (x1 - x0, 0.05, z1 - z0), (cx, ry + 0.02, (z0 + z1) / 2), K.wood)
    world_uvs(ce, 1.0)
    P.static.append(ce)
    # the curtain: two halves of faded red cloth on a rod under the beam, half drawn
    cm = kit.mat(K, "stage_curtain", color=(0.33, 0.05, 0.035), rough=0.85)
    rod_y = ry - 0.32
    inner_l, inner_r = cx - 1.6 + 0.14, cx + 1.6 - 0.14          # the curtain hangs between the inner columns' line
    open_w = (x1 - 0.34) - (x0 + 0.34)
    half = open_w / 2
    P.detail.append(kit.cylinder("curtain_rod", 0.02, open_w + 0.2, (cx, rod_y + 0.04, z1 - 0.32), K.iron, axis="x", verts=6))
    for side, cid, outer in ((-1, "stageL", x0 + 0.34), (1, "stageR", x1 - 0.34)):
        drawn = 0.62                                                # how much of its half each covers now
        w = half * drawn
        ob = props.stage_curtain_half(K, f"curtain_{cid}", w, rod_y - y - 0.02, side, cm, folds=int(9 * drawn) + 2)
        ob.location = kit.T(outer, rod_y, z1 - 0.32)
        no_baked_shadow(ob)
        P.dynamic.append(ob)
        marker("curtain", cid, (outer, rod_y, z1 - 0.32), node=f"curtain_{cid}", w=round(w, 3), h=round(rod_y - y, 3),
               full_w=round(half, 3), side=side, hang="top",
               note="origin at the top outer corner; scale x to open (0.15 = drawn right back) or to full_w / w to close")
    del inner_l, inner_r
    # instruments, stage left
    P += props.drum_and_gong(K, "band", x0 + 0.9, y, z0 + 1.9)
    P.detail.append(kit.bbox("band_bench", (1.0, 0.42, 0.3), (x0 + 1.4, y + 0.21, z0 + 1.0), K.brown, 0.006, 1))
    # the stage's own lamps: two hanging lanterns under the beam, lit (baked)
    silk = props.lantern_silk_material(K, "lantern_silk")
    for k, dx in enumerate((-2.8, 2.8)):
        P += kit.hanging_lantern(K, f"stage_lantern{k}", (cx + dx, ry - 0.3, z1 - 0.5), silk, r=0.17, h=0.4, watts=26.0)
    kit.point_light("stage_fill", (cx, ry - 0.8, z1 - 1.8), 40.0, color=(1.0, 0.62, 0.32), radius=0.8)
    return P


def clock(K):
    """The clock on the empty stage (hidden in the stills; the game shows it when solved), on a small stand."""
    P = Parts()
    s = STAGE
    cx, y, cz = (s["x0"] + s["x1"]) / 2, s["y"], (s["z0"] + s["z1"]) / 2 - 0.2
    P += kit.table(K, "clock_stand", cx, cz, w=0.6, d=0.45, h=0.85, y=y)
    top = y + 0.85
    parts, hh, hm, dial_c = props.mantel_clock(K, "clock", (cx, top, cz), hour=23, minute=59)
    import bpy
    bpy.context.view_layer.update()
    body = join(parts, "clock")
    for o in (body, hh, hm):
        no_baked_shadow(o)
    P.dynamic += [body, hh, hm]
    hang_from(hh, body)
    hang_from(hm, body)
    pm = marker("prop", "clock", (cx, top, cz), node="clock", hidden=1,
                note="hidden until the room is solved; the hands are its children hand_hour / hand_min (23:59)")
    marker("hand", "hour", dial_c, parent=pm, node="hand_hour", axis="z", time="23:59",
           note="rotates about the dial's normal (game +z); 0 = pointing at XII, clockwise is negative")
    marker("hand", "min", dial_c, parent=pm, node="hand_min", axis="z", time="23:59")
    return P


def gift_table(K):
    P = Parts()
    x, z = TABLE
    h = 0.84
    P += kit.table(K, "gift_table", x, z, w=1.1, d=0.7, h=h)
    cloth = kit.mat(K, "table_cloth", color=(0.3, 0.045, 0.03), rough=0.9)
    P.detail.append(kit.bbox("gift_cloth", (1.14, 0.008, 0.74), (x, h + 0.004, z), cloth, 0.002, 1))
    P.detail.append(kit.bbox("gift_skirt", (1.12, 0.42, 0.006), (x, h - 0.2, z + 0.368), cloth, 0.002, 1))
    lp, li = props.lidan(K, "lidan", x + 0.05, h + 0.008, z + 0.03, rot_y=0.0)
    P += lp
    P += kit.oil_lamp(K, "table", x - 0.42, h + 0.012, z - 0.15, watts=14.0, stand=0.3)
    up = [round(v, 4) for v in li["up"]]
    right = [round(v, 4) for v in li["right"]]
    uv = "0..1 over the face: u along `right` (the reader's left to right), v along `up` (towards the book's top)"
    marker("display", "lidan", li["page"], node="display_lidan", w=li["w"], h=li["h"], writing="vertical",
           order="right_to_left", normal=[0.0, 1.0, 0.0], up=up, right=right, uv=uv,
           note="the gift list's page (red paper): giver, gift, value in columns; the bride's lines light red to gold")
    marker("display", "cover", li["slip"], node="display_cover", w=li["sw"], h=li["sh"], normal=[0.0, 1.0, 0.0], up=up,
           right=right, uv=uv, note="the slip pasted inside the front cover: 男方亲友 记作 a · 女方亲友 记作 b · 商号宾客 记作 c")
    marker("clue", "cover", li["slip"], node="display_cover", w=li["sw"], h=li["sh"], normal=[0.0, 1.0, 0.0], up=up,
           right=right, uv=uv, nudge_after=120)
    marker("pickable", "lidan", li["page"], node="display_lidan", w=0.24, h=0.1, d=0.34)
    marker("pickable", "cover", li["slip"], node="display_cover", w=0.16, h=0.1, d=0.22)
    pc = li["page"]
    marker("focus", "lidan", (pc[0] + 0.05, h + 0.6, pc[2] + 0.5), look_at=(pc[0], h, pc[2] - 0.02), focus_fov=34.0)
    sc = li["slip"]
    marker("focus", "cover", (sc[0] - 0.02, h + 0.42, sc[2] + 0.28), look_at=(sc[0], h, sc[2]), focus_fov=30.0)
    return P, (x, h, z), li


def figures(K):
    """Six paper figures in a row beside the stage, stage right, facing into the court; each its own object."""
    P = Parts()
    path = K._tex("zhizha_atlas")
    tex5.zhizha_atlas(path, 512)
    atlas = material("zhizha", tex=path, rough=0.95)
    cells = [(0.5, 1.0), (0.0, 0.5), (0.5, 0.5)]
    for k in range(6):
        x = STAGE["x1"] + 0.85 + (k % 3) * 0.62
        z = -4.6 - (k // 3) * 0.75 + (k % 3) * 0.12
        u0, v0 = cells[k % 3]
        ob = props.paper_figure(K, f"paper_f{k + 1}", x, z, rot_y=-0.35 - 0.05 * (k % 3), h=1.3 + 0.04 * ((k * 7) % 3),
                                robe=(u0, v0 - 0.5), seed=k + 3, atlas=atlas)
        no_baked_shadow(ob)
        P.dynamic.append(ob)
        marker("paper", f"f{k + 1}", (x, 0.0, z), node=f"paper_f{k + 1}", look_at=(x - 0.35 * 3, 0.0, z + 3.0),
               note="origin at its feet; the game moves it along the ground (one row nearer at each dark step)")
        base = kit.bbox(f"paper_base{k + 1}", (0.36, 0.04, 0.36), (x, 0.02, z), K.wood, 0.004, 1)
        P.detail.append(base)
    return P


def lanterns(K, gh):
    P = Parts()
    spots = [(-5.9, -6.8, (1, 0)), (-5.9, -3.6, (1, 0)), (-5.9, -0.4, (1, 0)), (-5.9, 2.8, (1, 0)),
             (-2.1, -4.9, (0, 1)), (2.3, -4.9, (0, 1)), (5.9, -0.4, (-1, 0)), (5.9, 2.8, (-1, 0))]
    for k, (x, z, f) in enumerate(spots):
        lp, _ = kit.post_lantern(K, f"l{k + 1}", x, z, gh, face=f, lit=True, watts=20.0, glow=2.0)
        P += lp
    return P


def backdrop(K):
    P = Parts()
    cl, _fn = kit.loess_cliff(K, "cliff", -30.0, 24.0, 3.5, 12.5, ZB - 16.0, lean=0.3, ledges=((6.6, 0.6), (9.2, 0.5)),
                              top_back=5.0, step=0.6)
    P.static += cl
    for k, (x, z, h, seed) in enumerate(((-18.0, -29.5, 5.5, 41), (-6.0, -30.0, 6.0, 43), (7.0, -29.8, 5.2, 47), (17.0, -30.2, 6.1, 53))):
        P.detail.append(kit.bare_tree(K, f"tree{k}", (x, 12.7, z), height=h, seed=seed))
    sky = kit.sky_dome(K, centre=(CAM[0], -2.0, CAM[2] - 6.0), r=50.0)
    P.unbaked.append(sky)
    return P


def dress(K, gh):
    P = Parts()
    # benches for the audience, set out in the snow, snow on their seats
    for k, (x, z) in enumerate(((-2.7, -2.1), (2.4, -2.1), (2.6, -0.3))):
        P += kit.bench(K, f"bench{k}", x, z, length=1.8)
        P.detail.append(kit.bbox(f"bench{k}_snow", (1.75, 0.04, 0.24), (x, 0.48, z), K.snow, 0.015, 2))
    P += props.water_vat(K, "vat", -6.0, -8.9)
    P.detail.append(kit.bare_tree(K, "yard_tree", (-5.8, 0.0, 3.6), height=6.5, seed=37))
    return P


def build(K):
    P = Parts()
    drift = [("x", X0, ZB, ZF, 0.12, 0.5), ("x", X1, ZB, ZF, 0.14, 0.5), ("z", ZB, X0, X1, 0.12, 0.5), ("z", ZF, X0, X1, 0.15, 0.6),
             ("z", STAGE["z1"], STAGE["x0"], STAGE["x1"], 0.14, 0.5)]
    ground, gh = kit.snow_ground(K, "snow", X0, X1, ZB, ZF, step=0.3, drift=drift)
    P.static.append(ground)
    P += walls(K)
    P += stage(K)
    P += clock(K)
    gp, gt, li = gift_table(K)
    P += gp
    P += figures(K)
    P += lanterns(K, gh)
    P += dress(K, gh)
    P += backdrop(K)

    kit.world(color=(0.05, 0.062, 0.1), strength=1.0)
    kit.moon((-0.45, -0.6, -0.66), strength=0.9)
    atmos.configure(bounds=(X0, X1, ZB, ZF), grime=0.7, ao=(0.8, 0.5), bounces=3, cam=CAM)

    marker("camera", "rest", CAM, look_at=CAM_LOOK, fov=CAM_FOV)
    marker("character", "felix", (-0.9, 0.0, -3.2), look_at=(TABLE[0], 0.0, TABLE[1]), who="felix", height=1.45,
           note="before the gift table, a little to its left, looking at the 礼单")
    s = STAGE
    marker("focus", "stage", (0.0, 1.9, -1.2), look_at=(0.0, s["y"] + 1.2, (s["z0"] + s["z1"]) / 2), focus_fov=48.0)

    shots = [("camera", "rest", "room5-rest.png"), ("focus", "lidan", "room5-focus-lidan.png"),
             ("focus", "cover", "room5-focus-cover.png"), ("focus", "stage", "room5-focus-stage.png")]
    shot("figs", (STAGE["x1"] - 0.4, 1.45, -2.4), (STAGE["x1"] + 1.4, 1.35, -5.0), 40.0)
    shot("plaques", (0.0, 2.6, -2.2), (0.0, s["y"] + 2.6, s["z0"]), 45.0)
    shot("name", (0.0, 4.6, -1.2), (0.0, s["roof"] + 0.45, s["z1"]), 30.0)
    shots += [("shot", "figs", "room5-figures.png"), ("shot", "plaques", "room5-text-plaques.png"),
              ("shot", "name", "room5-text-stagename.png")]
    return P, shots
