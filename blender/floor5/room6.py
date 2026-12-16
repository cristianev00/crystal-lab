# Floor 5 · Bonus · 后堂 The back hall (keep a pointer to the best record, plus the meta-puzzle).
# 冬至 night, 1936. The family's back hall, a 窑洞 vault: lime-washed barrel vault over brick-floored ground, a dado
# of dark wood. Across it a carved partition with a great round opening (圆光罩). In front of it the altar table with the
# strongbox and its brass letter lock (five rings, eight characters each, a small number 1-8 under each position), a
# tied bundle of letters beside it; the 账房's code book (暗码本) card hangs on the partition's post above. Through the
# round opening: the grandmother's rocking chair, a quilt folded on it, a small table with an oil lamp; beyond, at the
# end of the vault, the back door to the river side (door.river), shut. Outside it the snow runs down to the river,
# where the game lays its line of lanterns (fx.lanterns), always inside the 60 m far plane.
#
# Spec: artifacts/floor5-rooms-spec.md (bonus). Markers: blender/floor5/markers.json (room6).
import math

import kit
import props
from bake5 import shot
from kit import Parts, no_baked_shadow
from lib import atmos
from lib.geo import box, material, world_uvs
from lib.lettering import quad
from lib.markers import marker

LIGHTMAP = 2048
DETAIL_LIGHTMAP = 2048

X0, X1, Z0, Z1 = -2.9, 2.9, -9.0, 2.4
SPRING, RISE = 2.15, 1.55                     # the vault springs at 2.15 m and rises 1.55 m to its crown (3.7 m)
DOOR = dict(xc=0.85, w=1.1, h=2.05)
PART_Z = -4.9
ALTAR = (0.0, -3.75)
CAM = (0.4, 1.42, -1.25)                       # close enough that the strongbox and its lock read in the rest view
CAM_LOOK = (-0.08, 1.0, -5.4)
CAM_FOV = 50.0
HIDE_IN_STILLS = ("display_letter", "figure_father")
HIDE_IN_GLB = ("figure_father",)                # exported at scale 0 (see father())


def vault_y(x):
    u = max(-1.0, min(1.0, x / ((X1 - X0) / 2)))
    return SPRING + RISE * math.sqrt(max(0.0, 1 - u * u))


def shell(K):
    P = Parts()
    holes = {"back": [(DOOR["xc"] - DOOR["w"] / 2, DOOR["xc"] + DOOR["w"] / 2, -0.1, DOOR["h"])]}
    P += kit.interior(K, "vault", X0, X1, Z0, Z1, h=SPRING, holes=holes, dado=0.9, beams=0, ceiling=False)
    # the barrel vault: an elliptical arch swept along z, lime-washed, a little uneven
    nu, nv = 24, 22

    def fn(i, j):
        u = -1 + 2 * i / nu
        x = u * (X1 - X0) / 2
        z = Z0 - 0.02 + (Z1 - Z0 + 0.04) * j / nv
        y = vault_y(x) + 0.02 * math.sin(i * 1.7 + j * 0.9) * (1 - abs(u))
        return (x, y, z)

    v = kit.grid_mesh("vault_ceiling", nu, nv, fn, K.whitewash, uv_fn=lambda i, j: (i / nu * 3.0, j / nv * 6.0))
    kit._fix_toward(v, (0, -1, 0))
    P.static.append(v)
    # the lunettes (the vault's ends above the walls), back and front
    for nm, zz, d in (("lun_back", Z0, 1), ("lun_front", Z1, -1)):
        verts = [((X0 + (X1 - X0) * i / nu), vault_y(X0 + (X1 - X0) * i / nu), zz) for i in range(nu + 1)]
        verts += [((X0 + (X1 - X0) * i / nu), SPRING - 0.02, zz) for i in range(nu + 1)]
        faces = [[i, i + 1, nu + 2 + i, nu + 1 + i] for i in range(nu)]
        ob = kit.mesh(nm, verts, faces, K.whitewash)
        kit._fix_toward(ob, (0, 0, d))
        world_uvs(ob, 1.5)
        P.static.append(ob)
    # a ridge of brick ribs (拱券) every few metres
    for k, zz in enumerate((-6.6, -1.6)):
        for i in range(nu):
            x0_, x1_ = X0 + (X1 - X0) * i / nu, X0 + (X1 - X0) * (i + 1) / nu
            ya, yb = vault_y(x0_), vault_y(x1_)
            seg = kit.bbox(f"rib{k}_{i}", (math.hypot(x1_ - x0_, yb - ya) + 0.01, 0.1, 0.22), ((x0_ + x1_) / 2, (ya + yb) / 2 - 0.04, zz),
                           K.brick, 0.004, 1)
            seg.rotation_euler.y = -math.atan2(yb - ya, x1_ - x0_)
            P.static.append(seg)
    # the back door (shut in the bake), no warm passage behind: the outside is the river bank
    P += kit.wall_door(K, "rdoor", DOOR["xc"], Z0, w=DOOR["w"], h=DOOR["h"], to=None, mid="river", indoor=True, hood=False,
                       lamp=False, passage=False, open_=1.4)
    return P


def outside(K):
    """Beyond the back door: the snow running down to the river, the far bank, the sky (only seen when it opens)."""
    P = Parts()
    t = 0.45
    sg, gh = kit.snow_ground(K, "bank_snow", DOOR["xc"] - 9.0, DOOR["xc"] + 9.0, Z0 - 40.0, Z0 - t, step=1.0,
                             height=-0.05, bump=0.05, seed=17)
    kit.clamp_far(sg, CAM, 56.0)
    P.static.append(sg)
    sky = kit.sky_dome(K, centre=(DOOR["xc"], -2.0, Z0 - 10.0), r=44.0)
    kit.clamp_far(sky, CAM, 57.0)
    P.unbaked.append(sky)
    marker("fx", "lanterns", (DOOR["xc"], 0.0, Z0 - 2.0), look_at=(DOOR["xc"] - 3.0, 0.0, Z0 - 40.0), kind="lantern_line",
           count=24, spacing=1.6, far=[DOOR["xc"] - 3.0, 0.0, Z0 - 40.0], max_dist_from_rest=55.0,
           note="the lanterns go from the threshold out into the snow along look_at; keep every lantern within 55 m of "
                "camera.rest (the far plane is 60 m): squeeze the spacing rather than running past `far`")
    return P, gh


def altar_and_lock(K):
    P = Parts()
    ax, az = ALTAR
    h = 0.88
    P += kit.table(K, "altar", ax, az, w=1.7, d=0.62, h=h)
    P.detail.append(kit.bbox("altar_runner", (0.5, 0.006, 0.64), (ax, h + 0.003, az), kit.mat(K, "runner", color=(0.28, 0.05, 0.035), rough=0.9), 0.002, 1))
    bp, centres, hinge, (pw, ph, py, plate_z) = props.lock_box(K, "lockbox", ax, h + 0.006, az + 0.02)
    P += bp
    for k, c in enumerate(centres):
        marker("ring", f"r{k + 1}", c, node=f"ring_r{k + 1}", slots=8, axis="x", step=round(math.tau / 8, 6), rest=0,
               turn="+k*step",
               note="rotate about local x by +k*step to bring cell k (position k + 1) to the front, over its baked number "
                    "(as kit/lock.ts ringAngle does); cell k is drawn at v = (k + 0.5)/8 of the ring's texture (u across "
                    "the ring); the small number k + 1 is baked under it")
    marker("box", "lid", hinge, node="box_lid", axis="x", open=-1.9, hang="hinge",
           note="the lid's origin is the hinge line at the back top edge; rotate about x by `open` to open it")
    mid = (ax, py, plate_z)
    marker("pickable", "lock", mid, w=pw + 0.1, h=ph + 0.1, d=0.2)
    marker("focus", "lock", (ax + 0.05, py + 0.12, plate_z + 0.55), look_at=mid, focus_fov=28.0)
    lb, top = props.letter_bundle(K, "letters", ax + 0.58, h + 0.006, az + 0.05)
    P += lb
    marker("pickable", "letters", (ax + 0.58, top, az + 0.05), w=0.24, h=0.12, d=0.3)
    marker("focus", "letters", (ax + 0.7, top + 0.5, az + 0.42), look_at=(ax + 0.58, top, az + 0.05), focus_fov=34.0)
    # the unfolded letter: a blank sheet standing over the box, hidden until the finale
    lm = material("display_letter", tex=K._tex("paper"), rough=0.9, drawn=1)
    lq = quad("display_letter", 0.28, 0.38, (ax, h + 0.62, az + 0.42), lm)
    no_baked_shadow(lq)
    P.dynamic.append(lq)
    marker("letter", "last", (ax, h + 0.62, az + 0.42), look_at=(CAM[0], 1.5, CAM[2]), node="display_letter",
           note="where the father's last letter unfolds (close up); display.letter is its sheet, hidden until then")
    marker("display", "letter", (ax, h + 0.62, az + 0.42), node="display_letter", w=0.28, h=0.38, normal=[0.0, 0.0, 1.0],
           writing="vertical", order="right_to_left", uv="0..1 over the sheet, u right, v up", hidden=1)
    P += kit.oil_lamp(K, "altar", ax - 0.62, h + 0.006, az - 0.12, watts=30.0, stand=0.32)
    kit.point_light("lock_fill", (ax + 0.35, h + 0.8, az + 1.1), 18.0, color=(1.0, 0.7, 0.42), radius=0.3)
    return P


def codebook(K):
    """The 暗码本 card on the partition's left post: a stiff card on a nail, its face blank (drawn by the game)."""
    P = Parts()
    w, h = 0.3, 0.42
    x, y, z = -1.62, 1.72, PART_Z + 0.062
    P.detail.append(kit.bbox("codebook_back", (w + 0.03, h + 0.03, 0.008), (x, y, z), kit.mat(K, "card_board", color=(0.3, 0.2, 0.12), rough=0.8), 0.002, 1))
    m = material("display_codebook", tex=K._tex("paper"), rough=0.9, drawn=1)
    q = quad("display_codebook", w, h, (x, y, z + 0.0055), m)
    no_baked_shadow(q)
    P.dynamic.append(q)
    P.detail.append(kit.cylinder("codebook_nail", 0.004, 0.03, (x, y + h / 2 + 0.03, z + 0.01), K.iron, axis="z", verts=5))
    P.detail.append(kit.cylinder("codebook_cord", 0.0018, 0.07, (x, y + h / 2 + 0.008, z + 0.006), K.cord, verts=4))
    c = (x, y, z + 0.0055)
    marker("display", "codebook", c, node="display_codebook", w=w, h=h, normal=[0.0, 0.0, 1.0],
           uv="0..1 over the card, u right, v up",
           note="five rows, six numbers each in 苏州码子 with a ring position 1-8; hints 1 and 2 appear here; baked blank")
    marker("pickable", "codebook", c, node="display_codebook", w=w + 0.05, h=h + 0.05, d=0.06)
    marker("focus", "codebook", (x + 0.15, y - 0.05, z + 0.75), look_at=c, focus_fov=40.0)
    return P


def back_room(K):
    P = Parts()
    ch = props.rocking_chair(K, "rocker", -0.6, -7.5, rot_y=0.55)
    no_baked_shadow(ch)
    P.dynamic.append(ch)
    marker("chair", "rock", (-0.6, 0.0, -7.5), node="rocker", axis="x", amp=0.12,
           note="origin at the middle of the runners' contact line: rock it about its local x")
    P += kit.table(K, "side_table", -1.0, -6.7, w=0.5, d=0.5, h=0.68)
    P += kit.oil_lamp(K, "lamp", -1.0, 0.68, -6.7, watts=18.0, stand=0.3)
    # a footstool, a basket of sewing, a brazier gone cold
    P.detail.append(kit.bbox("stool", (0.36, 0.2, 0.26), (0.5, 0.1, -6.3), K.brown, 0.01, 1))
    P.detail.append(kit.lathe("basket", [(0.0, 0.0), (0.14, 0.0), (0.17, 0.1), (0.16, 0.12), (0.0, 0.08)], (-1.75, 0.0, -7.2),
                              kit.mat(K, "wicker", color=(0.42, 0.32, 0.18), rough=0.9), 12))
    P.detail.append(kit.lathe("brazier", [(0.0, 0.0), (0.2, 0.0), (0.24, 0.16), (0.22, 0.2), (0.0, 0.16)], (1.6, 0.0, -7.6), K.brass, 16))
    # a long table against the right wall with a mirror stand and a photo frame turned down
    P += kit.table(K, "wall_table", 2.35, -6.9, w=1.3, d=0.45, h=0.82, rot_y=math.pi / 2)
    P.detail.append(kit.bbox("frame_down", (0.18, 0.015, 0.24), (2.35, 0.83, -6.6), K.brown, 0.003, 1))
    P.detail.append(kit.cylinder("vase", 0.06, 0.26, (2.35, 0.95, -7.3), kit.mat(K, "celadon", color=(0.45, 0.52, 0.46), rough=0.3), verts=14))
    P += father(K)
    marker("focus", "door", (0.3, 1.6, -5.6), look_at=(DOOR["xc"], 1.1, Z0), focus_fov=46.0)
    return P


def father(K):
    """The father (孟怀远, the generated model, 1.70 m) standing just outside the back door, facing into the hall. Hidden
    by default (HIDE_IN_GLB: exported at scale 0, so the game shows him by setting the node's scale to 1): the room's
    door fright opens the door on him for a few seconds (rooms/room6.scene.ts, fright `father`), and the finale's door
    shot must not have him in it. Baked where he stands, behind the shut door (a dark figure on the bank)."""
    P = Parts()
    at = (DOOR["xc"], -0.03, Z0 - 0.55)
    ob = props.import_model(K, "father", "figure_father", at, rot_y=0.0)
    no_baked_shadow(ob)
    P.dynamic.append(ob)
    marker("figure", "father", at, node="figure_father", look_at=(CAM[0], 0.0, CAM[2]), hidden=1, height=1.7,
           note="the father in the back doorway (outside the door, facing in); exported at scale 0 (hidden): set the "
                "node's scale to 1 to show him, open door.river first")
    return P


def front_dress(K):
    P = Parts()
    # chairs against the walls in front of the partition, a hanging lantern from the vault
    P.detail += props.chair(K, "chair_l", -2.4, 0.0, -2.3, rot_y=math.pi / 2)
    P.detail += props.chair(K, "chair_r", 2.4, 0.0, -2.3, rot_y=-math.pi / 2)
    silk = props.lantern_silk_material(K, "lantern_silk")
    P += kit.hanging_lantern(K, "vault_lantern", (0.0, vault_y(0.0) - 0.55, -2.2), silk, r=0.17, h=0.4, watts=55.0)
    P.detail.append(kit.cylinder("vault_lantern_cord", 0.004, 0.55, (0.0, vault_y(0.0) - 0.275, -2.2), K.cord, verts=5))
    P.detail.append(kit.bbox("rug", (2.2, 0.01, 1.5), (0.0, 0.005, -2.0), kit.mat(K, "rug", color=(0.22, 0.08, 0.06), rough=1.0), 0.003, 1))
    kit.point_light("front_fill", (0.5, 2.5, -1.2), 45.0, color=(1.0, 0.66, 0.38), radius=0.8)
    kit.point_light("back_fill", (0.0, 2.6, -7.2), 18.0, color=(1.0, 0.6, 0.32), radius=0.6)
    return P


def build(K):
    P = Parts()
    P += shell(K)
    op, gh = outside(K)
    P += op
    P += props.moon_partition(K, "partition", 0.0, PART_Z, X1 - X0 - 0.34, 2.35, 1.0, 1.25)
    P += altar_and_lock(K)
    P += codebook(K)
    P += back_room(K)
    P += front_dress(K)

    kit.world(color=(0.03, 0.035, 0.05), strength=1.0)
    kit.moon((0.3, -0.6, 0.74), strength=0.6)
    atmos.configure(bounds=(X0, X1, Z0, Z1), grime=0.6, ao=(0.7, 0.6), bounces=3, cam=CAM)

    marker("camera", "rest", CAM, look_at=CAM_LOOK, fov=CAM_FOV)
    marker("character", "felix", (-1.05, 0.0, -2.85), look_at=(ALTAR[0], 0.0, ALTAR[1]), who="felix", height=1.45,
           note="before the altar table, at its left end (out of the rest view's line to the lock), looking at the strongbox")

    shots = [("camera", "rest", "room6-rest.png"), ("focus", "lock", "room6-focus-lock.png"),
             ("focus", "codebook", "room6-focus-codebook.png"), ("focus", "letters", "room6-focus-letters.png"),
             ("focus", "door", "room6-focus-door.png")]
    ax, az = ALTAR
    shot("rings", (ax, 1.1, az + 0.4), (ax, 1.04, az + 0.25), 22.0)
    shots += [("shot", "rings", "room6-text-rings.png")]
    return P, shots
