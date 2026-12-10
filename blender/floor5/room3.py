# Floor 5 · Room 3 · 祠堂 The ancestral hall (structs: find a record by a field, return &list[i] or NULL).
# 冬至 night, 1936. The 孟 family's ancestral hall seen down its axis: red-lacquered columns, a floor of square grey
# bricks, beams overhead. At the back, the shrine (神龛) under the plaque 慎終追遠, couplets on its posts; inside it the
# tablets (牌位) stand in three tiers, their gilt worn to brown; on the top tier one tablet is blank and turned to
# face the wall. Before the shrine the long altar table: the bronze burner with three sticks of incense, two red
# candles, plates of fruit and buns set out neatly. In front, on its own table, the family register (孟氏族譜) lies
# open. On the left wall hangs the long 世系图 scroll (drawn in code, with the clue). One shaft of moonlight falls
# through a high window on the right. The way on (door.room4) is the small door at the back right.
# Respectful: no talismans, no faces, nothing desecrated.
#
# Spec: artifacts/floor5-rooms-spec.md (room 3). Markers: blender/floor5/markers.json (room3).
import math

import bpy

import kit
import props
from bake5 import shot
from kit import FONT_ZH, INK, RED_PAPER, Parts, hang_from, no_baked_shadow
from lib import atmos
from lib.geo import T, link
from lib.lettering import Line
from lib.markers import marker

LIGHTMAP = 2048
DETAIL_LIGHTMAP = 2048

X0, X1, Z0, Z1, H = -4.4, 4.4, -5.4, 3.2, 4.3
DOOR4 = dict(xc=3.15, w=1.0, h=2.1)
SHRINE = dict(x0=-1.7, x1=1.7, z0=Z0, z1=Z0 + 1.05, h=3.05)
ALTAR = (0.0, Z0 + 1.75)
ZUPU = (-0.95, -2.15)
SCROLL = dict(z=-1.5, y=2.0, w=0.95, h=2.3)
HIGH_WIN = dict(z=-0.8, y=3.35, w=1.1, h=0.8)
CAM = (1.6, 1.55, 2.75)                         # back and to the right: the 世系图 on the left wall comes into the frame
CAM_LOOK = (-1.45, 1.35, -5.4)
CAM_FOV = 56.0


def shell(K):
    P = Parts()
    holes = {"back": [(DOOR4["xc"] - DOOR4["w"] / 2, DOOR4["xc"] + DOOR4["w"] / 2, -0.1, DOOR4["h"])],
             "right": [(HIGH_WIN["z"] - HIGH_WIN["w"] / 2, HIGH_WIN["z"] + HIGH_WIN["w"] / 2,
                        HIGH_WIN["y"] - HIGH_WIN["h"] / 2, HIGH_WIN["y"] + HIGH_WIN["h"] / 2)]}
    P += kit.interior(K, "hall", X0, X1, Z0, Z1, h=H, holes=holes, dado=0.9, beams=5)
    P += kit.paper_window(K, "hiwin", "right", HIGH_WIN["z"], HIGH_WIN["y"], HIGH_WIN["w"], HIGH_WIN["h"], X1, watts=15.0)
    # the shaft: a narrow spot through the high window onto the floor before the register's table
    ld = bpy.data.lights.new("moon_shaft", "SPOT")
    ld.energy = 2600.0
    ld.color = (0.6, 0.7, 1.0)
    ld.spot_size = math.radians(16)
    ld.spot_blend = 0.35
    ld.shadow_soft_size = 0.15
    ob = bpy.data.objects.new("moon_shaft", ld)
    src = (X1 + 2.6, HIGH_WIN["y"] + 1.7, HIGH_WIN["z"] - 0.6)
    ob.location = T(*src)
    tgt = (ZUPU[0] + 0.6, 0.0, ZUPU[1] + 0.2)
    d = T(*tgt) - T(*src)
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = d.to_track_quat("-Z", "Y")
    link(ob)
    P += kit.wall_door(K, "door4", DOOR4["xc"], Z0, w=DOOR4["w"], h=DOOR4["h"], to=4, indoor=True, hood=False)
    # red-lacquered columns on stone bases, two rows along the axis
    for k, (x, z) in enumerate(((-2.9, -3.4), (2.9, -3.4), (-2.9, 0.6), (2.9, 0.6))):
        P.static.append(kit.cylinder(f"col{k}", 0.15, H, (x, H / 2, z), K.oxblood, verts=16))
        P.static.append(kit.lathe(f"colbase{k}", [(0.0, 0.0), (0.26, 0.0), (0.26, 0.08), (0.2, 0.18), (0.16, 0.22), (0.0, 0.22)],
                                  (x, 0.0, z), K.stone, 16))
    return P


def shrine(K, tabs):
    """神龛: a lacquered cabinet against the back wall, open at the front, three tiers inside, carved posts and a
    canopy; the plaque over it and couplets on its posts."""
    P = Parts()
    s = SHRINE
    x0, x1, z0, z1, h = s["x0"], s["x1"], s["z0"], s["z1"], s["h"]
    cx = (x0 + x1) / 2
    P.detail.append(kit.bbox("shrine_back", (x1 - x0, h, 0.06), (cx, h / 2, z0 + 0.03), K.brown, 0.006, 1))
    for k, xx in enumerate((x0 + 0.06, x1 - 0.06)):
        P.detail.append(kit.bbox(f"shrine_post{k}", (0.12, h, 0.12), (xx, h / 2, z1 - 0.06), K.oxblood, 0.01, 1))
        P.detail.append(kit.bbox(f"shrine_side{k}", (0.05, h, z1 - z0), (xx + (-0.03 if k == 0 else 0.03), h / 2, (z0 + z1) / 2), K.brown, 0.006, 1))
    P.detail.append(kit.bbox("shrine_canopy", (x1 - x0 + 0.3, 0.2, z1 - z0 + 0.25), (cx, h + 0.1, (z0 + z1) / 2 + 0.06), K.brown, 0.02, 2))
    P.detail.append(kit.bbox("shrine_valance", (x1 - x0 - 0.1, 0.22, 0.05), (cx, h - 0.15, z1 - 0.03), K.oxblood, 0.008, 1))
    # three tiers (steps) inside, front to back rising
    tiers = []
    for k in range(3):
        top = 0.95 + 0.38 * k
        zz = z1 - 0.22 - 0.27 * k
        P.detail.append(kit.bbox(f"shrine_tier{k}", (x1 - x0 - 0.2, top, 0.27), (cx, top / 2, zz), K.brown, 0.006, 1))
        tiers.append((top, zz))
    P.detail.append(kit.bbox("shrine_cloth", (x1 - x0 - 0.18, 0.25, 0.02), (cx, 0.95 - 0.13, z1 - 0.08), K.oxblood, 0.004, 1))
    # tablets: 7 / 5 / 4 from the front tier up; the top tier's third tablet is blank and faces the wall
    counts = (7, 5, 4)
    for k, (top, zz) in enumerate(tiers):
        n = counts[k]
        pitch = (x1 - x0 - 0.5) / n
        for i in range(n):
            x = cx - (n - 1) / 2 * pitch + i * pitch
            if k == 2 and i == 2:
                obs = props.tablet(K, "tablet_blank_part", 0, 0, 0, w=0.085, h=0.3)
                from lib.geo import join as gjoin
                bpy.context.view_layer.update()
                tb = gjoin(obs, "tablet_blank")
                tb.location = T(x, top, zz)
                tb.rotation_euler.z = math.pi                     # turned to face the wall
                mk = marker("tablet", "blank", (x, top, zz), node="tablet_blank", turn=math.pi, axis="y",
                            note="the blank tablet, turned to face the wall; its origin is its base centre: rotate it "
                                 "about y by -turn (to 0) to make it face the hall, still blank")
                mk.rotation_euler.z = math.pi
                hang_from(tb, mk)
                no_baked_shadow(tb)
                P.dynamic.append(tb)
                continue
            key = "kao" if (i + k) % 2 == 0 else "bi"
            P.detail += props.tablet(K, f"tablet{k}_{i}", x, top, zz, w=0.08, h=0.26 + 0.03 * k, face_mat=tabs[key])
    # the great tablet of all the ancestors, on a pedestal behind the top tier
    P.detail += props.tablet(K, "tablet_zong", cx, tiers[2][0] + 0.1, z0 + 0.14, w=0.15, h=0.5, face_mat=tabs["zong"], big=True)
    P.detail.append(kit.bbox("tablet_zong_ped", (0.3, 0.1, 0.16), (cx, tiers[2][0] + 0.05, z0 + 0.14), K.brown, 0.006, 1))
    # the ever-burning lamp (长明灯) hung inside the shrine: warm light on the tiers, and a soft fill under the canopy
    kit.point_light("shrine_lamp", (cx, h - 0.45, z1 - 0.35), 14.0, color=(1.0, 0.62, 0.3), radius=0.05)
    kit.point_light("shrine_fill", (cx, 2.2, z1 + 1.2), 18.0, color=(1.0, 0.66, 0.36), radius=0.6)
    P.detail.append(kit.lathe("shrine_lamp_cup", [(0.0, -0.03), (0.05, -0.02), (0.06, 0.02), (0.0, 0.0)], (cx, h - 0.5, z1 - 0.35), K.brass, 12))
    P.detail.append(kit.cylinder("shrine_lamp_cord", 0.003, 0.4, (cx, h - 0.28, z1 - 0.35), K.cord, verts=4))
    # plaque and couplets
    P += kit.plaque(K, "plaque", "慎終追遠", (cx, h + 0.75, z0 + 0.05), cell=0.34, ink=(0.6, 0.44, 0.17))
    P.detail.append(props.couplet(K, "couplet_r", "祖德流芳遠", (x1 + 0.28, 1.75, z0 + 0.03), cell=0.17, w=0.24, bg=(0.08, 0.035, 0.025), ink=(0.62, 0.45, 0.18)))
    P.detail.append(props.couplet(K, "couplet_l", "宗功世澤長", (x0 - 0.28, 1.75, z0 + 0.03), cell=0.17, w=0.24, bg=(0.08, 0.035, 0.025), ink=(0.62, 0.45, 0.18)))
    return P


def altar(K):
    """供桌 before the shrine: the burner in the middle with three incense sticks, a candle on each side, offerings."""
    P = Parts()
    ax, az = ALTAR
    h = 1.0
    P += kit.table(K, "altar", ax, az, w=2.3, d=0.7, h=h)
    P.detail.append(kit.bbox("altar_cloth", (2.0, 0.42, 0.012), (ax, h - 0.2, az + 0.356), K.oxblood, 0.003, 1))
    bp, tips, feet = props.incense_burner(K, "burner", ax, h, az + 0.02)
    P += bp
    for k, (tip, foot) in enumerate(zip(tips, feet)):
        marker("incense", f"i{k + 1}", tip, stick=f"incense_stick{k + 1}", tip=f"incense_tip{k + 1}", foot=list(foot),
               length=0.3, note="the stick's origin is its foot: scale it in y to burn it down, and move the tip with it")
    P += props.candlestick(K, "candle1", "c1", ax - 0.78, h, az + 0.05, watts=22.0)
    P += props.candlestick(K, "candle2", "c2", ax + 0.78, h, az + 0.05, watts=22.0)
    for k, (dx, kind) in enumerate(((-0.42, "fruit"), (0.42, "bun"), (-1.0, "bun"), (1.0, "fruit"))):
        P += props.offering_plate(K, f"offer{k}", ax + dx, h, az - 0.15, kind=kind)
    # kneeling cushions (蒲团) before the altar
    for k, dx in enumerate((-0.5, 0.5)):
        P.detail.append(kit.lathe(f"cushion{k}", [(0.0, 0.0), (0.24, 0.0), (0.27, 0.06), (0.24, 0.11), (0.0, 0.12)],
                                  (ax + dx, 0.0, az + 0.95), K.quilt_red, 16))
    return P


def zupu_table(K):
    P = Parts()
    x, z = ZUPU
    h = 0.84
    P += kit.table(K, "zupu_table", x, z, w=0.95, d=0.62, h=h)
    zp, zi = props.register(K, "zupu", x, h, z + 0.02, rot_y=0.0, page_w=0.21, page_h=0.3, title="孟氏族譜", sub="卷三 世系",
                            seal="孟", cover=kit.mat(K, "zupu_cover", color=(0.09, 0.12, 0.2), rough=0.8))
    P += zp
    rc = zi["right_page"]
    marker("display", "zupu", rc, node="display_zupu", w=zi["w"], h=zi["h"], writing="vertical", order="right_to_left",
           normal=[0.0, 1.0, 0.0], up=[round(v, 4) for v in zi["up"]], right=[round(v, 4) for v in zi["right"]],
           uv="0..1 over the page: u along `right` (the reader's left to right), v along `up` (towards the book's top)",
           note="the 族谱 page: this PC's people (id, name, born) drawn here; the father's line gets its tick; baked blank")
    marker("pickable", "zupu", (x, h + 0.04, z + 0.02), node="display_zupu", w=0.5, h=0.12, d=0.4)
    marker("focus", "zupu", (x + 0.1, h + 0.66, z + 0.6), look_at=(rc[0] - 0.1, h, rc[2] - 0.02), focus_fov=34.0)
    return P, (x, h, z)


def scroll(K):
    P = Parts()
    s = SCROLL
    at = (X0 + 0.02, s["y"], s["z"])
    sp, face = props.hanging_scroll(K, "scroll", at, s["w"], s["h"], rot_y=math.pi / 2)
    P += sp
    normal = [1.0, 0.0, 0.0]
    c = (at[0] + 0.0075, at[1], at[2])
    marker("display", "scroll", c, node="display_scroll", w=s["w"], h=s["h"], normal=normal,
           uv="0..1 over the face, u right (towards -z as one faces the wall), v up",
           note="the 世系图: the generations as names joined by lines, 孟乐安 near the bottom in fresh ink with the note "
                "父 · 第 X 号 (the clue), all drawn per PC; the red thread is drawn here too")
    marker("clue", "scroll", c, node="display_scroll", w=s["w"], h=s["h"], normal=normal, nudge_after=120,
           uv="0..1 over the face, u right (towards -z as one faces the wall), v up")
    marker("pickable", "scroll", c, node="display_scroll", w=0.3, h=s["h"], d=s["w"])
    marker("focus", "scroll", (X0 + 3.3, 1.7, s["z"] + 0.15), look_at=(c[0], 1.95, c[2]), focus_fov=50.0)
    return P


def floor_dress(K):
    """The floor of the hall before the altar (the rest view's lower third): a long runner from the door to the
    cushions, the iron basin where the 冬至 paper money is burnt (a few coals still in the ash), the yellow paper waiting
    in stacks beside it, a basket of it."""
    P = Parts()
    P.detail.append(kit.bbox("runner", (1.1, 0.01, 3.4), (ALTAR[0], 0.005, ALTAR[1] + 2.4),
                             kit.mat(K, "runner", color=(0.24, 0.06, 0.04), rough=1.0), 0.003, 1))
    P += props.brazier(K, "paper_basin", 0.95, -0.55, r=0.27, watts=4.0)
    P += props.joss_paper(K, "joss", 0.2, -0.1, rot_y=0.3)
    P += props.paper_basket(K, "joss_basket", 1.55, -1.15, r=0.18, h=0.32)
    return P


def build(K):
    P = Parts()
    tabs = props.tablet_textures(K)
    P += shell(K)
    P += shrine(K, tabs)
    P += altar(K)
    zp, zt = zupu_table(K)
    P += zp
    P += scroll(K)
    silk = props.lantern_silk_material(K, "lantern_silk")
    for k, x in enumerate((-2.0, 2.0)):
        P += kit.hanging_lantern(K, f"hall_lantern{k}", (x, H - 0.75, -2.2), silk, r=0.16, h=0.38, watts=34.0)
        P.detail.append(kit.cylinder(f"hall_lantern{k}_cord", 0.004, 0.75, (x, H - 0.375, -2.2), K.cord, verts=5))
    P += floor_dress(K)

    kit.world(color=(0.03, 0.035, 0.05), strength=1.0)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=0.6, ao=(0.7, 0.6), bounces=3, cam=CAM)

    marker("camera", "rest", CAM, look_at=CAM_LOOK, fov=CAM_FOV)
    marker("character", "felix", (0.9, 0.0, -1.3), look_at=(ZUPU[0], 0.0, ZUPU[1]), who="felix", height=1.45,
           note="on the axis of the hall, half a step from the register's table, looking at it")
    marker("focus", "tablets", (0.0, 1.75, Z0 + 2.9), look_at=(0.0, 1.55, Z0 + 0.5), focus_fov=40.0)
    marker("fx", "smoke", (ALTAR[0], 1.15, ALTAR[1] + 0.02), kind="incense_smoke", radius=0.15, rise=1.8,
           shaft=[[X1 + 2.6, HIGH_WIN["y"] + 1.7, HIGH_WIN["z"] - 0.6], [ZUPU[0] + 0.6, 0.0, ZUPU[1] + 0.2]],
           note="incense smoke rising from the burner; the moon shaft runs from the high window to the floor")

    shots = [("camera", "rest", "room3-rest.png"), ("focus", "zupu", "room3-focus-zupu.png"),
             ("focus", "scroll", "room3-focus-scroll.png"), ("focus", "tablets", "room3-focus-tablets.png")]
    x, h, z = zt
    shot("page", (x - 0.12, h + 0.45, z + 0.04), (x - 0.12, h, z + 0.02), 32.0)
    shot("tabclose", (-0.3, 1.75, Z0 + 1.35), (-0.3, 1.55, Z0 + 0.4), 30.0)
    shot("plaque", (0.0, 2.6, Z0 + 3.6), (0.0, SHRINE["h"] + 0.6, Z0), 38.0)
    shot("couplet", (2.1, 1.7, Z0 + 2.0), (SHRINE["x1"] + 0.28, 1.75, Z0), 40.0)
    shots += [("shot", "page", "room3-text-zupu.png"), ("shot", "tabclose", "room3-text-tablets.png"),
              ("shot", "plaque", "room3-text-plaque.png"), ("shot", "couplet", "room3-text-couplets.png")]
    return P, shots
