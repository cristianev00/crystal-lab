# Floor 5 · Room 1 · 门房 The gate house on the river side (structs: read one record's fields).
# 冬至 night, 1936. The 孟 manor's river gate court. On the left, the black-lacquered river gate (水门) in the river
# wall, its near leaf ajar: through it, the stone quay, a lit lantern on a post, a boat frozen in, drift ice on black
# water and the far bank under snow. In the back-left corner, the gatekeeper's lodge (门房) with its front open to the
# court: a narrow desk under an oil lamp, the gate book (门簿) open at tonight. From the gate a flagged path, under
# untouched snow between kerb stones, runs to the double door into the house (door.room2) in the back wall; along it
# stand nine lanterns on posts, all unlit (the game lights qty of them). Over the back wall: the house's roofs and the
# loess cliff. Snow everywhere, no footprints.
#
# Spec: artifacts/floor5-rooms-spec.md (room 1). Markers: blender/floor5/markers.json (room1).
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

X0, X1 = -6.5, 7.0                      # the river wall's yard face (left), the right wall
ZB, ZF = -8.5, 7.5                      # the back wall (house side), the front wall
GATE = dict(zc=-0.3, w=2.2, h=2.6)
DOOR2 = dict(xc=-0.4, w=1.4, h=2.3)
LODGE = dict(x0=X0, x1=-2.7, z0=ZB, z1=-5.3, h=2.75)
QUAY_Y, WATER_Y = -0.45, -1.55
QUAY_X = -12.0                          # the quay's edge over the water
CAM = (3.0, 1.55, 1.6)
CAM_LOOK = (-5.4, 1.5, -5.4)
CAM_FOV = 52.0
PATH = [(-5.7, -0.3), (-2.2, 0.4), (-0.4, -2.6), (-0.4, -7.6)]       # a cubic Bezier from the gate to door.room2


def bez(t):
    (a, b), (c, d), (e, f), (g, h) = PATH
    u = 1 - t
    return (u ** 3 * a + 3 * u * u * t * c + 3 * u * t * t * e + t ** 3 * g,
            u ** 3 * b + 3 * u * u * t * d + 3 * u * t * t * f + t ** 3 * h)


def path_points(n=80):
    return [bez(k / n) for k in range(n + 1)]


def path_dist(x, z, pts=None):
    pts = pts or _PTS
    best = 1e9
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        dx, dz = bx - ax, bz - az
        L2 = dx * dx + dz * dz
        t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / L2)) if L2 > 0 else 0.0
        best = min(best, math.hypot(x - ax - t * dx, z - az - t * dz))
    return best


_PTS = path_points()


def carve(x, z):
    """The path: the snow lies a little lower and flatter between the kerbs (nobody has walked it)."""
    d = path_dist(x, z)
    return -0.05 * math.exp(-(d / 0.75) ** 4)


def walls(K):
    P = Parts()
    g = GATE
    P += kit.brick_wall(K, "wall_l", "left", X0, (ZB - 0.45, ZF), top=2.6,
                        holes=[(g["zc"] - g["w"] / 2, g["zc"] + g["w"] / 2, -0.2, g["h"])])
    P += kit.brick_wall(K, "wall_b", "back", ZB, (X0 - 0.45, X1 + 0.45), top=3.0,
                        holes=[(DOOR2["xc"] - DOOR2["w"] / 2, DOOR2["xc"] + DOOR2["w"] / 2, -0.2, DOOR2["h"])])
    P += kit.brick_wall(K, "wall_r", "right", X1, (ZB - 0.45, ZF), top=3.0)
    P += kit.brick_wall(K, "wall_f", "front", ZF, (X0 - 0.45, X1 + 0.45), top=2.6)
    # the house behind the back wall: a hall's roof along x, a taller one further back, and the cliff
    P += kit.gable_roof(K, "hall_roof", -9.5, 9.5, ZB - 7.2, ZB - 0.8, 3.6, 6.0, along="x", soffit=K.wood)
    P += kit.gable_roof(K, "hall2_roof", -4.5, 11.0, ZB - 13.5, ZB - 8.6, 4.6, 7.4, along="x")
    # the side hall (厢房) along the right wall: its roof leaning on the wall, two lit windows into the court
    P += kit.tile_roof(K, "side_eave", (X1 - 1.15, 2.85, ZB + 0.2), 9.0, 1.3, 0.75, yaw=-math.pi / 2, soffit=K.wood)
    for k, z in enumerate((-6.6, -3.6)):
        win = kit.quad(f"side_win{k}", 1.1, 1.0, (X1 - 0.005, 1.55, z), K.window, rot_y=-math.pi / 2)
        P.unbaked.append(win)
        P.static.append(kit.bbox(f"side_winframe{k}", (0.06, 1.12, 1.24), (X1 + 0.0, 1.55, z), K.brown, 0.006, 1))
        P.static.append(kit.bbox(f"side_winsill{k}", (0.22, 0.05, 1.3), (X1 - 0.08, 1.03, z), K.brown, 0.006, 1))
        P.static.append(kit.bbox(f"side_winsnow{k}", (0.16, 0.025, 1.22), (X1 - 0.1, 1.07, z), K.snow, 0.01, 2))
        kit.window_light(f"side_light{k}", X1 - 0.15, 1.55, z, 1.0, 0.9, 12.0).rotation_euler = (0, math.pi / 2, 0)  # game -x
    return P


def lodge(K):
    """门房: a small brick lodge in the back-left corner (it shares the river and back walls), its front open to the
    court under a lean-to roof: a narrow desk with the gate book and an oil lamp, a chair, a stove, a bed board."""
    P = Parts()
    L = LODGE
    x0, x1, z0, z1, h = L["x0"], L["x1"], L["z0"], L["z1"], L["h"]
    rw = box("lodge_wall_r", (0.3, h, z1 - z0), (x1 + 0.15, h / 2, (z0 + z1) / 2), K.brick)
    world_uvs(rw, 1.0)
    P.static.append(rw)
    # the front: two short wall returns and a beam, the rest open
    for k, (a0, a1) in enumerate(((x0, x0 + 0.5), (x1 - 0.45, x1 + 0.3))):
        fw = box(f"lodge_front{k}", (a1 - a0, h, 0.3), ((a0 + a1) / 2, h / 2, z1 - 0.15), K.brick)
        world_uvs(fw, 1.0)
        P.static.append(fw)
    P.static.append(kit.bbox("lodge_beam", (x1 - x0 - 0.9, 0.22, 0.24), ((x0 + x1) / 2, h - 0.11, z1 - 0.15), K.brown, 0.01, 1))
    P.static.append(kit.bbox("lodge_sill", (x1 - x0 + 0.3, 0.14, 0.4), ((x0 + x1) / 2, 0.07, z1 - 0.1), K.stone, 0.01, 2))
    fl = box("lodge_floor", (x1 - x0, 0.06, z1 - z0), ((x0 + x1) / 2, 0.11, (z0 + z1) / 2), K.stone)
    world_uvs(fl, 1.2)
    P.static.append(fl)
    # inside: lime-washed walls in front of the brick
    for k, (sz, at) in enumerate((((x1 - x0, h, 0.02), ((x0 + x1) / 2, h / 2, z0 + 0.01)),
                                  ((0.02, h, z1 - z0), (x0 + 0.01, h / 2, (z0 + z1) / 2)),
                                  ((0.02, h, z1 - z0), (x1 - 0.01, h / 2, (z0 + z1) / 2)))):
        ww = box(f"lodge_wash{k}", sz, at, K.whitewash)
        world_uvs(ww, 1.5)
        P.static.append(ww)
    ceil = box("lodge_ceiling", (x1 - x0, 0.04, z1 - z0), ((x0 + x1) / 2, h + 0.02, (z0 + z1) / 2), K.wood)
    world_uvs(ceil, 1.0)
    P.static.append(ceil)
    P += kit.tile_roof(K, "lodge_roof", (x0 - 0.3, h + 0.05, z1 + 0.55), x1 - x0 + 0.65, z1 - z0 + 0.6, 0.7,
                       soffit=K.wood, tile_cap=0.0)
    # furniture: the desk across the front, the gate book and the lamp, a chair behind, a bed board at the back
    dx, dz = (x0 + x1) / 2 + 0.25, z1 - 0.75
    yf = 0.14
    P += kit.table(K, "desk", dx, dz, w=1.25, d=0.55, h=0.8, y=yf)
    top = yf + 0.8
    bp, binfo = props.register(K, "book", dx + 0.12, top, dz + 0.02, rot_y=0.0, title="門簿", sub="民國廿五年冬月",
                               seal="孟")
    P += bp
    P += kit.oil_lamp(K, "lamp", dx - 0.42, top, dz - 0.12, watts=9.0, stand=0.34)
    P += props.brush_and_ink(K, "ink", dx + 0.42, top, dz - 0.1)
    P.detail += props.chair(K, "lodge_chair", dx + 0.1, yf, dz - 0.7, rot_y=0.0)
    P.detail.append(kit.bbox("lodge_bed", (1.8, 0.45, 0.8), (x0 + 1.15, yf + 0.225, z0 + 0.45), K.wood, 0.01, 1))
    P.detail.append(kit.bbox("lodge_quilt", (1.0, 0.12, 0.6), (x0 + 0.9, yf + 0.51, z0 + 0.45), K.quilt, 0.03, 2))
    P.detail.append(kit.bbox("lodge_stove", (0.5, 0.55, 0.5), (x1 - 0.45, yf + 0.275, z0 + 0.5), K.brick, 0.02, 2))
    P.detail.append(kit.cylinder("lodge_kettle", 0.12, 0.16, (x1 - 0.45, yf + 0.63, z0 + 0.5), K.iron, verts=12))
    # a lantern-hook rack on the wall and a coat (the gatekeeper went too)
    P.detail.append(kit.bbox("lodge_coat", (0.5, 0.8, 0.12), (x1 - 0.12, 1.5, z0 + 1.5), K.quilt, 0.03, 2))
    P.detail[-1].rotation_euler.z = math.pi / 2
    kit.point_light("lodge_fill", ((x0 + x1) / 2, 2.2, (z0 + z1) / 2), 22.0, color=(1.0, 0.6, 0.3), radius=0.4)
    rc = binfo["right_page"]
    marker("display", "book", rc, node="display_book", w=binfo["w"], h=binfo["h"], writing="vertical",
           order="right_to_left", normal=[0.0, 1.0, 0.0], up=[round(v, 4) for v in binfo["up"]],
           right=[round(v, 4) for v in binfo["right"]],
           uv="0..1 over the page: u along `right` (the reader's left to right), v along `up` (towards the book's top)",
           note="the gate book's right-hand page: tonight's entry (灯笼 x qty, price 大洋) is drawn here; baked blank")
    marker("pickable", "book", (dx + 0.12, top + 0.05, dz + 0.02), node="display_book", w=0.5, h=0.2, d=0.4)
    marker("focus", "book", (dx + 0.25, top + 0.62, dz + 0.62), look_at=(rc[0] - 0.08, top, rc[2] - 0.02), focus_fov=34.0)
    return P, (dx, top, dz)


def path_and_lanterns(K, gh):
    P = Parts()
    pts = path_points(60)
    # kerb stones along both edges, every ~0.55 m
    for side in (-1, 1):
        prev = None
        k = 0
        acc = 0.0
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            dx, dz = bx - ax, bz - az
            L = math.hypot(dx, dz)
            nx, nz = -dz / L, dx / L
            acc += L
            if acc < 0.55 and prev is not None:
                continue
            acc = 0.0
            cx, cz = (ax + bx) / 2 + side * nx * 0.78, (az + bz) / 2 + side * nz * 0.78
            kb = box(f"kerb{side}_{k}", (0.13, 0.12, 0.6), (cx, gh(cx, cz) - 0.02, cz), K.stone, math.atan2(dx, dz))
            P.detail.append(kb)
            prev = (cx, cz)
            k += 1
    # nine lantern posts, alternately right and left of the path, from the gate (p1) to the house door (p9)
    n = 9
    L_total = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
    marks = [L_total * (0.06 + 0.9 * k / (n - 1)) for k in range(n)]
    acc, i = 0.0, 0
    for k, m in enumerate(marks):
        while i < len(pts) - 2 and acc + math.dist(pts[i], pts[i + 1]) < m:
            acc += math.dist(pts[i], pts[i + 1])
            i += 1
        (ax, az), (bx, bz) = pts[i], pts[i + 1]
        t = (m - acc) / max(1e-6, math.dist(pts[i], pts[i + 1]))
        px, pz = ax + (bx - ax) * t, az + (bz - az) * t
        dx, dz = bx - ax, bz - az
        L = math.hypot(dx, dz)
        nx, nz = -dz / L, dx / L
        side = 1 if k % 2 == 0 else -1
        x, z = px + side * nx * 1.05, pz + side * nz * 1.05
        lp, _ = kit.post_lantern(K, f"p{k + 1}", x, z, gh, face=(-side * nx, -side * nz), lit=False)
        P += lp
    return P


def river(K):
    """Outside the gate: the apron and steps down to the quay, the quay with bollards and a lit lantern on a post, a
    boat frozen in, black water with drift ice, the far bank under snow with bare trees."""
    P = Parts()
    g = GATE
    xo = X0 - 0.5                                     # the river wall's outer face
    ap = box("apron", (1.1, 0.1, g["w"] + 1.4), (xo - 0.55, -0.05, g["zc"]), K.stone)
    world_uvs(ap, 1.2)
    P.static.append(ap)
    for k in range(2):
        top = -0.15 * (k + 1)
        st = kit.bbox(f"riverstep{k}", (0.36, 0.15, g["w"] + 1.0), (xo - 1.28 - 0.36 * k, top - 0.075, g["zc"]), K.stone, 0.01, 2)
        world_uvs(st, 1.2)
        P.static.append(st)
    quay = box("quay", (xo - QUAY_X, 1.6, 26.0), ((xo + QUAY_X) / 2, QUAY_Y - 0.8, -1.0), K.stone)
    world_uvs(quay, 1.2)
    P.static.append(quay)
    qsnow, qh = kit.snow_ground(K, "quay_snow", QUAY_X + 0.15, xo - 0.02, -14.0, 12.0, step=0.5, height=QUAY_Y + 0.03,
                                drift=[("x", xo, -14.0, 12.0, 0.16, 0.6)], bump=0.025, seed=9)
    P.static.append(qsnow)
    # the river wall's outer face down to the quay (the yard is higher than the quay)
    rw = box("riverwall_base", (0.5, 0.6, 26.0), (xo + 0.25, -0.3, -1.0), K.stone)
    world_uvs(rw, 1.2)
    P.static.append(rw)
    for k, z in enumerate((-6.5, -3.0, 2.6, 6.0)):
        P.detail.append(kit.lathe(f"bollard{k}", [(0.0, 0.0), (0.13, 0.0), (0.12, 0.35), (0.16, 0.42), (0.15, 0.5), (0.0, 0.52)],
                                  (QUAY_X + 0.35, QUAY_Y, z), K.stone, 10))
        P.detail.append(kit.lathe(f"bollard{k}_snow", [(0.0, 0.07), (0.1, 0.06), (0.15, 0.0), (0.0, 0.0)],
                                  (QUAY_X + 0.35, QUAY_Y + 0.52, z), K.snow, 10))
    lp, _ = kit.post_lantern(K, "dock", QUAY_X + 1.3, GATE["zc"] - 0.5, lambda x, z: QUAY_Y + 0.02, face=(-1, 0), lit=True,
                             height=2.3, r=0.16, h=0.38, glow=2.4, watts=28.0)
    P += lp
    # the boat, frozen in beside the quay
    P.detail += boat(K, "boat", QUAY_X - 1.6, WATER_Y, 3.6)
    # water and ice, the far bank
    wat = kit.water(K, "river_water", -52.0, QUAY_X, -40.0, 34.0, WATER_Y)
    kit.clamp_far(wat, CAM, 57.0)
    P.static.append(wat)
    ice = kit.ice_plates(K, "river_ice", -46.0, QUAY_X - 0.2, -30.0, 26.0, WATER_Y, n=170, seed=4,
                         density=lambda x, z: 0.95 if x > QUAY_X - 7 else (0.75 if x < -36 else 0.35))
    kit.clamp_far(ice, CAM, 57.0)
    P.static.append(ice)
    bank = kit.grid_mesh("far_bank", 30, 4, lambda i, j: (-41.0 - 9.0 * j / 4 + 0.6 * math.sin(i * 0.9),
                                                          WATER_Y + (0.0, 0.7, 2.2, 4.0, 5.0)[j] + 0.5 * math.sin(i * 0.5 + j),
                                                          -40.0 + 74.0 * i / 30), K.snow)
    kit._fix_toward(bank, (1, 0.5, 0))
    world_uvs(bank, 3.0)
    kit.clamp_far(bank, CAM, 57.0)
    P.static.append(bank)
    for k, (z, hh, sd) in enumerate(((-18.0, 5.0, 21), (-8.0, 6.0, 22), (3.0, 4.6, 23), (14.0, 5.5, 24))):
        P.detail.append(kit.bare_tree(K, f"bank_tree{k}", (-44.0, WATER_Y + 3.2, z), height=hh, seed=sd))
    marker("fx", "river", (QUAY_X - 3.0, WATER_Y + 0.1, -1.0), kind="mist", radius=6.0, w=14.0, d=20.0,
           note="low mist over the ice and the black water beyond the quay")
    return P


def boat(K, name, x, y, z, L=4.2, W=1.1, D=0.45):
    """A small wooden river boat (舢板), its hull lofted from sections, frozen in up to its waterline, snow inside."""
    secs = 10
    verts, faces = [], []
    for i in range(secs + 1):
        t = i / secs
        zz = z - L / 2 + L * t
        hw = W / 2 * math.sin(math.pi * (0.08 + 0.84 * t)) ** 0.7
        lift = 0.18 * (abs(t - 0.5) * 2) ** 3
        for (u, v) in ((-1.0, 1.0), (-0.85, 0.35), (-0.4, 0.0), (0.4, 0.0), (0.85, 0.35), (1.0, 1.0)):
            verts.append((x + u * hw, y - 0.12 + v * D + lift, zz))
    m = 6
    for i in range(secs):
        for j in range(m - 1):
            a = i * m + j
            faces.append([a, a + 1, a + m + 1, a + m])
    hull = kit.mesh(f"{name}_hull", verts, faces, K.wood)
    kit._fix_normals(hull)
    world_uvs(hull, 1.0)
    snow = kit.box(f"{name}_snow", (W * 0.7, 0.05, L * 0.62), (x, y + 0.1, z), K.snow)
    seat = kit.box(f"{name}_thwart", (W * 0.85, 0.04, 0.18), (x, y + 0.22, z + 0.4), K.wood)
    return [hull, snow, seat]


def dress(K):
    P = Parts()
    P += props.water_vat(K, "vat", 5.9, -6.9)
    P += props.firewood(K, "firewood", 6.6, -1.6, rows=4, along="x")
    P += props.stone_mill(K, "mill", 1.5, -1.3)
    P.detail.append(kit.bare_tree(K, "yard_tree", (-5.2, 0.0, 6.2), height=6.5, seed=31))
    return P


def backdrop(K):
    P = Parts()
    cl, _fn = kit.loess_cliff(K, "cliff", -34.0, 20.0, 3.0, 11.5, ZB - 15.0, lean=0.3, ledges=((6.2, 0.6), (8.6, 0.5)),
                              top_back=5.0, step=0.6)
    P.static += cl
    for k, (x, z, h, seed) in enumerate(((-24.0, -28.4, 5.5, 3), (-12.0, -28.8, 6.2, 7), (-2.0, -28.6, 5.0, 11), (9.0, -29.0, 6.0, 13))):
        P.detail.append(kit.bare_tree(K, f"tree{k}", (x, 11.7, z), height=h, seed=seed))
    sky = kit.sky_dome(K, centre=(CAM[0], -2.0, CAM[2] - 4.0), r=50.0)
    P.unbaked.append(sky)
    return P


def build(K):
    P = Parts()
    drift = [("x", X0, ZB, ZF, 0.12, 0.5), ("x", X1, ZB, ZF, 0.14, 0.5), ("z", ZB, X0, X1, 0.12, 0.5), ("z", ZF, X0, X1, 0.15, 0.6)]
    ground, gh = kit.snow_ground(K, "snow", X0, X1, ZB, ZF, step=0.3, drift=drift, carve=carve)
    P.static.append(ground)
    P += walls(K)
    gp, gi = kit.river_gate(K, "rgate", X0, GATE["zc"], w=GATE["w"], h=GATE["h"], ajar=1.1)
    P += gp
    P += kit.wall_door(K, "door2", DOOR2["xc"], ZB, w=DOOR2["w"], h=DOOR2["h"], to=2)
    silk = props.lantern_silk_material(K, "lantern_silk")
    for k, dxx in enumerate((-1.0, 1.0)):
        P += kit.hanging_lantern(K, f"door2_lantern{k}", (DOOR2["xc"] + dxx * (DOOR2["w"] / 2 + 0.45), DOOR2["h"] + 0.5, ZB + 0.45),
                                 silk, watts=22.0)
    lp, desk = lodge(K)
    P += lp
    P += path_and_lanterns(K, gh)
    P += river(K)
    P += dress(K)
    P += backdrop(K)

    kit.world(color=(0.05, 0.062, 0.1), strength=1.0)
    kit.moon((0.5, -0.6, -0.62), strength=1.0)
    atmos.configure(bounds=(X0, X1, ZB, ZF), grime=0.7, ao=(0.8, 0.5), bounces=3, cam=CAM)

    marker("camera", "rest", CAM, look_at=CAM_LOOK, fov=CAM_FOV)
    marker("character", "felix", (-4.2, 0.0, 0.25), look_at=(-0.4, 0.0, -6.0), who="felix", height=1.45,
           note="just inside the river gate, on the path, looking along the lanterns towards the house door")
    marker("fx", "prints", (X0 + 0.5, 0.0, GATE["zc"]), look_at=(CAM[0], 0.0, CAM[2]), kind="footprints",
           end=[CAM[0], 0.0, CAM[2] - 0.6], stride=0.42,
           note="the small footprints start at the gate's threshold and come across the snow to the camera's feet")

    shots = [("camera", "rest", "room1-rest.png"), ("focus", "book", "room1-focus-book.png")]
    dx, top, dz = desk
    shot("page", (dx - 0.05, top + 0.42, dz + 0.02), (dx - 0.03, top, dz + 0.02), 32.0)
    shot("gate", (X0 + 5.5, 1.6, GATE["zc"] + 2.6), (X0 - 3.0, 0.6, GATE["zc"] - 0.6), 50.0)
    shot("lanterns", (3.4, 1.7, 1.2), (-2.5, 1.2, -3.5), 55.0)
    shots += [("shot", "page", "room1-text-book.png"), ("shot", "gate", "room1-gate.png"),
              ("shot", "lanterns", "room1-lanterns.png")]
    return P, shots
