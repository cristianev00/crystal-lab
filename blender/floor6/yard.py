# yard.py  -  Floor 6, the hunt, part 4: the courtyard in the snow, with two doors that are the same.
# Run by scripts/assets/floor6-yard.sh. Quick pictures: ... -- --out blender/out/floor6 --look front,left,right,near
#
# Fixed places (act2.js): you walk from z 1.6 to -1.8 along x 0, eye 1.55, and may turn 1.2 to each side; the far wall is at
# z -7.5, the side walls at x -6 and 6; doors at x -2.6 and 2.6 (z -7.4, 1.25 x 2.4), hinges on the outer side; four red
# lanterns at x -3.75, -1.45, 1.45, 3.75 (y 2.45, z -7.0). The snow that falls is the game's.
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import booth  # noqa: E402,F401
import lobby  # noqa: E402
import roomkit  # noqa: E402
import station  # noqa: E402
from lib import textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material  # noqa: E402
from lobby import put, sheet  # noqa: E402
from roomkit import light  # noqa: E402
from store import M, group, slab  # noqa: E402
from trains import tube  # noqa: E402

rnd = random.Random(2359)
BZ, SX, NZ, WH = -7.5, 6.0, 5.0, 4.2
DX, DW, DH = 2.6, 1.25, 2.4
LX = (-3.75, -1.45, 1.45, 3.75)


def snow_tex(path, px=1024):
    rng = np.random.default_rng(9)
    n = tx.noise(px, 3, rng) * 0.03 + tx.noise(px, 40, rng) * 0.03 + tx.noise(px, 200, rng) * 0.03
    col = np.array((0.77, 0.82, 0.9)) * (1 + n[..., None])
    col[rng.random((px, px)) > 0.9985] = (0.97, 0.98, 1.0)
    return tx.save(np.clip(col, 0, 1), path)


def materials(tex):
    lobby.materials(tex)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    a = os.path.join(roomkit.BLENDER, "assets")
    station.brick_tex(p("brick"))
    snow_tex(p("snow"))
    tx.tinted(os.path.join(a, "dark_wooden_planks_Diffuse.jpg"), p("oak"), (0.95, 0.72, 0.55), px=1024)
    tx.tinted(os.path.join(a, "dark_wooden_planks_Diffuse.jpg"), p("grey"), (1.15, 1.15, 1.1), px=1024)
    tx.plaster(p("stone"), px=1024, seed=31, base=(0.36, 0.36, 0.35), stains=0.8)
    M.brick = material("yard_brick", tex=p("brick"), gloss=0.95)
    M.snow = material("yard_snow", tex=p("snow"), gloss=0.9)
    M.stone = material("yard_stone", tex=p("stone"), gloss=0.9)
    M.oak = material("yard_wood", tex=p("oak"), gloss=0.6)
    M.old = material("yard_easel", tex=p("grey"), gloss=0.9)
    M.slate = material("yard_slate", (0.05, 0.055, 0.065), gloss=0.5)
    M.cast = material("yard_iron", (0.025, 0.026, 0.028), gloss=0.5)
    M.bark = material("yard_bark", (0.055, 0.045, 0.038), gloss=0.95)
    M.ice = material("yard_ice", (0.5, 0.62, 0.74), gloss=0.12)
    M.coal = material("yard_coal", (0.01, 0.01, 0.012), gloss=0.5)
    M.carrot = material("yard_carrot", (0.42, 0.13, 0.03), gloss=0.8)
    M.scarf = material("yard_scarf", (0.28, 0.03, 0.03), gloss=0.95)
    M.pane = material("yard_window", (0.012, 0.018, 0.03), gloss=0.08)
    M.lantern = material("yard_lantern", (1, 0.15, 0.05), emit=((1, 0.15, 0.04), 3.0), unbaked=1, emissive=1)


TRACKS = []


def track(path, step=0.46, size=1.0):
    """The prints of somebody small along a path."""
    s, side = 0.0, 1
    for (x0, z0), (x1, z1) in zip(path, path[1:]):
        d = math.hypot(x1 - x0, z1 - z0)
        while s < d:
            q = s / d
            a = math.atan2(x1 - x0, -(z1 - z0))
            x, z = x0 + (x1 - x0) * q, z0 + (z1 - z0) * q
            TRACKS.append((x + math.cos(a) * 0.085 * side, z + math.sin(a) * 0.085 * side, a + side * 0.12, size))
            side = -side
            s += step
        s -= d


def height(x, z):
    """How deep the snow lies."""
    h = 0.05 * np.sin(x * 0.9 + 1.3) * np.sin(z * 0.7) + 0.03 * np.sin(x * 2.3 + z * 1.7) + 0.02 * np.sin(z * 3.1 - x * 1.3)
    e = np.minimum(np.minimum(SX - np.abs(x), NZ - z), z - BZ)
    for s in (-1, 1):                               # it was swept from the two doors, long ago
        e = np.where(np.abs(x - s * DX) < 1.0, np.maximum(e, 1.2 - 1.4 * np.clip(1 - np.abs(x - s * DX) / 1.0, 0, 1)), e)
    h = h + 0.32 * np.exp(-np.clip(e, 0, 9) / 0.45) * (0.8 + 0.3 * np.sin(x * 2.1) * np.cos(z * 1.7))
    path = np.exp(-(x / 0.5) ** 2) * (z > -3.2)     # the way you came
    h = h - 0.05 * path
    for s in (-1, 1):
        near = np.clip((-z - 2.4) / 4.6, 0, 1)
        h = h - 0.05 * np.exp(-((x - s * DX * near) / 0.42) ** 2) * (z < -2.4)
        flat = np.clip(1 - np.abs(x - s * DX) / 0.95, 0, 1) * np.clip((-6.1 - z) / 0.5, 0, 1)
        h = h * (1 - np.clip(flat * 2, 0, 1)) - 0.02 * np.clip(flat * 2, 0, 1)
    for tx_, tz, a, size in TRACKS:
        u = (x - tx_) * math.cos(a) + (z - tz) * math.sin(a)
        v = (x - tx_) * math.sin(a) - (z - tz) * math.cos(a)
        r = np.hypot(u / (0.055 * size), v / (0.13 * size))
        h = h - 0.055 * np.exp(-(r ** 4)) + 0.014 * np.exp(-((r - 1.45) / 0.3) ** 2)
    return h


def ground():
    track([(0.0, 3.6), (0.02, -2.2), (-0.9, -4.0), (-DX, -6.6)])
    track([(0.3, -2.4), (1.2, -4.2), (DX, -6.6)])
    track([(0.6, -5.6), (1.6, -5.2), (DX, -6.5)], 0.4)
    nx, nz = 264, 270
    xs, zs = np.linspace(-SX - 0.05, SX + 0.05, nx), np.linspace(BZ - 0.05, NZ + 0.05, nz)
    X, Z = np.meshgrid(xs, zs)
    Y = height(X, Z)
    v = [(float(a), float(b), float(c)) for a, b, c in zip(X.ravel(), Y.ravel(), Z.ravel())]
    f = [(j * nx + i, (j + 1) * nx + i, (j + 1) * nx + i + 1, j * nx + i + 1) for j in range(nz - 1) for i in range(nx - 1)]
    g = sheet("ground", v, f, M.snow, [(a / 1.7, c / 1.7) for a, _, c in v])
    g.data.polygons.foreach_set("use_smooth", [True] * len(g.data.polygons))
    return g


def drift(name, pts, w, h, mat=None, seed=0):
    """Snow that lies along a line of points: round on top, thicker and thinner."""
    v, f, uv, n = [], [], [], 7
    for k, (x, y, z) in enumerate(pts):
        a, b = pts[max(0, k - 1)], pts[min(len(pts) - 1, k + 1)]
        dx, dz = b[0] - a[0], b[2] - a[2]
        d = math.hypot(dx, dz) or 1
        sx, sz = -dz / d, dx / d
        hh = h * (0.75 + 0.35 * math.sin(k * 1.7 + seed) * math.cos(k * 0.6)) * (0.35 if k in (0, len(pts) - 1) else 1)
        for i in range(n):
            q = math.pi * i / (n - 1)
            v.append((x + sx * math.cos(q) * w / 2, y + math.sin(q) ** 0.7 * hh, z + sz * math.cos(q) * w / 2))
            uv.append((k * 0.1, i * 0.05))
    for k in range(len(pts) - 1):
        for i in range(n - 1):
            a = k * n + i
            f.append((a, a + 1, a + n + 1, a + n))
    o = sheet(name, v, f, mat or M.snow, uv)
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    import bmesh                                    # make it look outwards whichever way the line runs
    bm = bmesh.new()
    bm.from_mesh(o.data)
    up = sum(q.normal.z * q.calc_area() for q in bm.faces)
    if up < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data)
    bm.free()
    return o


def line(a, b, n):
    return [tuple(p + (q - p) * k / n for p, q in zip(a, b)) for k in range(n + 1)]


def icicles(a, b, n, most):
    P = []
    for k in range(n):
        q = (k + rnd.uniform(0.1, 0.9)) / n
        x, y, z = (p + (r - p) * q for p, r in zip(a, b))
        h = most * rnd.uniform(0.15, 1) ** 2 + 0.03
        P.append(lathe("icicle", [(0, -h), (0.003, -h * 0.8), (0.008, -h * 0.35), (0.014, 0.0), (0, 0.004)], (x, y, z), M.ice, 7))
    return P


def window(x, y, w, h, z, shutters=True):
    P = [box("win", (w, h, 0.02), (x, y, z - 0.02), M.pane)]
    for s in (-1, 1):
        P += [put(bbox("w_post", (0.07, h + 0.1, 0.1), (x + s * (w / 2 + 0.02), y, z - 0.02), M.old, 0.006, 1), 1.0), put(bbox("w_rail", (w + 0.12, 0.07, 0.1), (x, y + s * (h / 2 + 0.02), z - 0.02), M.old, 0.006, 1), 1.0)]
        if shutters:
            g = [put(bbox("sh", (w / 2, h + 0.06, 0.025), (s * w / 4, 0, 0), M.oak, 0.005, 1), 1.0, (s, x))] + [put(bbox("sh_r", (w / 2 - 0.02, 0.07, 0.02), (s * w / 4, q * h * 0.34, 0.02), M.oak, 0.004, 1), 1.0) for q in (-1, 1)]
            P.append(group(g, (x + s * (w / 2 + 0.06), y, z + 0.035), yaw=-s * rnd.uniform(0.05, 0.3), name="shutter"))
    P += [put(bbox("w_mid", (0.035, h, 0.04), (x, y, z + 0.004), M.old, 0.004, 1), 1.0)] + [put(bbox("w_bar", (w, 0.028, 0.035), (x, y + q * h, z + 0.002), M.old, 0.004, 1), 1.0) for q in (-0.18, 0.16)]
    P += [put(bbox("sill", (w + 0.3, 0.08, 0.2), (x, y - h / 2 - 0.08, z + 0.05), M.stone, 0.012, 2), 1.0), drift("w_snow", line((x - w / 2 - 0.12, y - h / 2 - 0.045, z + 0.06), (x + w / 2 + 0.12, y - h / 2 - 0.045, z + 0.06), 9), 0.17, 0.075, seed=x)]
    P += icicles((x - w / 2 - 0.1, y - h / 2 - 0.12, z + 0.14), (x + w / 2 + 0.1, y - h / 2 - 0.12, z + 0.14), 7, 0.14)
    return P


def leaf(side):
    """One plank door at its hinge: boards, three iron straps, a ring, a small window with bars would show too much: none."""
    P, w = [], DW - 0.016
    cx = -side * DW / 2
    n = 7
    for k in range(n):
        x = cx - w / 2 + w * (k + 0.5) / n
        P.append(put(bbox("board", (w / n - 0.004, DH - 0.02, 0.05), (x, DH / 2, 0), M.oak, 0.005, 1), 1.0, (0.37 * k, 0.1 * k)))
    for y in (0.35, 1.2, 2.05):
        pts = [(0.0, -0.032), (0.86 * w, -0.02), (0.93 * w, -0.04), (0.985 * w, 0), (0.93 * w, 0.04), (0.86 * w, 0.02), (0.0, 0.032)]
        pts = [(-side * a, b) for a, b in pts]
        o = slab("strap", pts if side < 0 else pts[::-1], 0.025, 0.034, M.cast)
        o.location = T(0, y, 0)
        P += [o, put(bbox("ledge", (w - 0.06, 0.12, 0.03), (cx, y, -0.04), M.oak, 0.005, 1), 1.0), cylinder("pin", 0.016, 0.13, (0, y, 0.03), M.cast, verts=12)]
        for k in range(5):
            P.append(lathe("nail", [(0.011, 0), (0.008, 0.006), (0, 0.008)], (-side * (0.1 + k * 0.2), y, 0.034), M.cast, 10, axis="z"))
    kx = -side * (DW - 0.14)
    P += [bbox("r_plate", (0.07, 0.18, 0.006), (kx, 1.04, 0.028), M.cast, 0.003, 1), tube("ring", [(kx + math.sin(a) * 0.055, 1.03 + math.cos(a) * 0.055, 0.045) for a in [math.tau * k / 20 for k in range(21)]], 0.0075, M.cast, 8), cylinder("r_eye", 0.014, 0.03, (kx, 1.085, 0.042), M.cast, axis="z", verts=12), box("keyslot", (0.007, 0.028, 0.001), (kx, 0.975, 0.032), M.coal)]
    for k in range(22):                             # snow blown into the lower boards
        x = cx - w / 2 + w * (k + 0.5) / 22
        P.append(bbox("rime", (0.055, 0.02 + 0.05 * abs(math.sin(k * 1.9)), 0.012), (x, 0.02, 0.028), M.snow, 0.005, 1))
    return P


def lantern(x, U, D):
    y, z = 2.45, -7.0
    U.append(lathe("lantern", [(0.085, -0.165), (0.14, -0.14), (0.19, -0.08), (0.205, 0.0), (0.19, 0.08), (0.14, 0.14), (0.085, 0.165)], (x, y, z), M.lantern, 26))
    for k in range(13):                             # its ribs
        a = math.tau * k / 13
        D.append(tube("rib", [(x + math.cos(a) * r, y + h, z + math.sin(a) * r) for r, h in ((0.087, -0.165), (0.143, -0.14), (0.194, -0.08), (0.209, 0), (0.194, 0.08), (0.143, 0.14), (0.087, 0.165))], 0.0028, M.scarf, 5))
    for s in (-1, 1):
        D.append(lathe("cap", [(0, -0.02), (0.095, -0.02), (0.1, 0), (0.095, 0.02), (0, 0.02)], (x, y + s * 0.18, z), M.gilt, 24))
    D.append(lathe("hat", [(0.1, 0), (0.098, 0.02), (0.06, 0.05), (0, 0.06)], (x, y + 0.2, z), M.snow, 20))
    D += [cylinder("hook", 0.004, 0.2, (x, y + 0.32, z), M.cast, verts=6), tube("arm", [(x, y + 0.42, BZ), (x, y + 0.44, BZ + 0.25), (x, y + 0.42, z)], 0.013, M.cast, 8), tube("arm2", [(x, y + 0.12, BZ), (x, y + 0.26, BZ + 0.12), (x, y + 0.42, BZ + 0.3)], 0.009, M.cast, 8)]
    for k in range(14):
        a = math.tau * k / 14
        D.append(box("tassel", (0.005, 0.15 + 0.02 * (k % 3), 0.005), (x + math.cos(a) * 0.016, y - 0.28, z + math.sin(a) * 0.016), M.scarf, a))


def walls(S, D):
    at = lambda n, w, h, d, x, y, z, m, uv=2.0: S.append(put(box(n, (w, h, d), (x, y, z), m), uv, (0, 0)))  # noqa: E731
    e = DW / 2
    for x0, x1, y0, y1 in ((-SX, -DX - e, -0.2, WH), (-DX + e, DX - e, -0.2, WH), (DX + e, SX, -0.2, WH), (-DX - e, -DX + e, DH, WH), (DX - e, DX + e, DH, WH)):
        at("w_far", x1 - x0, y1 - y0, 0.3, (x0 + x1) / 2, (y0 + y1) / 2, BZ - 0.15, M.brick)
    for s in (-1, 1):
        at("w_side", 0.3, WH + 0.2, NZ - BZ + 0.6, s * (SX + 0.15), WH / 2 - 0.1, (NZ + BZ) / 2, M.brick)
    at("w_near", 2 * SX, WH, 0.3, 0, WH / 2, NZ + 0.15, M.brick)
    for s in (-1, 1):                               # behind each door a passage, dark
        x = s * (DX + 0.12)
        for q in (-1, 1):
            at("p_side", 0.1, DH + 0.3, 1.9, x + q * 0.95, (DH + 0.3) / 2, BZ - 1.2, M.brick)
        at("p_end", 2.0, DH + 0.3, 0.1, x, (DH + 0.3) / 2, BZ - 2.1, M.coal)
        at("p_top", 2.0, 0.1, 1.9, x, DH + 0.2, BZ - 1.2, M.coal)
        at("p_floor", 2.0, 0.1, 2.0, x, -0.05, BZ - 1.15, M.stone)
    # the foot of the walls, and the stone corners
    for a, b in ((-SX, -DX - e - 0.2), (-DX + e + 0.2, DX - e - 0.2), (DX + e + 0.2, SX)):
        S.append(put(bbox("plinth", (b - a, 0.7, 0.09), ((a + b) / 2, 0.3, BZ + 0.03), M.stone, 0.02, 2), 1.3))
    for s in (-1, 1):
        S.append(put(bbox("plinth", (0.09, 0.7, NZ - BZ), (s * (SX - 0.03), 0.3, (NZ + BZ) / 2), M.stone, 0.02, 2), 1.3))
        for k in range(7):
            S.append(put(bbox("quoin", (0.36 if k % 2 else 0.24, 0.46, 0.05), (s * (SX - (0.18 if k % 2 else 0.12)), 0.9 + k * 0.49, BZ + 0.02), M.stone, 0.015, 2), 1.3, (k, 0)))
    # each door: stone posts, a lintel, a step, a little roof with snow
    for s in (-1, 1):
        x = s * DX
        for q in (-1, 1):
            for k in range(5):
                w = 0.28 if k % 2 else 0.2
                S.append(put(bbox("d_post", (w, 0.474, 0.16), (x + q * (e + w / 2), 0.24 + k * 0.48, BZ + 0.05), M.stone, 0.014, 2), 1.3, (k * 0.3, q)))
            b = slab("d_arm", [(0, 0), (0.0, 0.34), (0.05, 0.36), (0.62, 0.02), (0.62, -0.05), (0.5, -0.05), (0.06, 0.2), (0.05, 0)][::-1], -0.04, 0.04, M.oak, 0.006)
            b.rotation_euler.z = math.pi / 2 * -1
            b.location = T(x + q * (e + 0.16), DH + 0.34, BZ + 0.0)
            S.append(b)
        S.append(put(bbox("d_lintel", (DW + 0.72, 0.28, 0.2), (x, DH + 0.14, BZ + 0.06), M.stone, 0.018, 2), 1.3))
        S.append(put(bbox("d_step", (DW + 0.5, 0.1, 0.5), (x, -0.03, BZ + 0.3), M.stone, 0.02, 2), 1.3))
        top, low, out = DH + 0.82, DH + 0.5, BZ + 0.66      # its roof slopes to you
        w = DW + 0.8
        S.append(put(sheet("d_roof", [(x - w / 2, low, out), (x + w / 2, low, out), (x + w / 2, top, BZ), (x - w / 2, top, BZ), (x - w / 2, low - 0.05, out), (x + w / 2, low - 0.05, out), (x + w / 2, top - 0.05, BZ), (x - w / 2, top - 0.05, BZ)], [(0, 1, 2, 3), (7, 6, 5, 4), (4, 5, 1, 0), (5, 6, 2, 1), (7, 4, 0, 3)], M.slate, [(0, 0)] * 8), 1.0))
        nx, nz = 16, 7
        v = [(x - w / 2 + w * i / nx, low + (top - low) * j / nz + (0.11 + 0.02 * math.sin(i * 1.3 + s)) * min(1, 0.2 + math.sin(math.pi * min(0.5, i / nx)) * 2, 0.2 + math.sin(math.pi * min(0.5, (nx - i) / nx)) * 2) * (0.75 if j == 0 else 1), out + 0.02 + (BZ - out) * j / nz) for j in range(nz + 1) for i in range(nx + 1)]
        v += [(x - w / 2 + w * i / nx, low, out + 0.03) for i in range(nx + 1)]
        f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)] + [((nz + 1) * (nx + 1) + i, (nz + 1) * (nx + 1) + i + 1, i + 1, i) for i in range(nx)]
        o = sheet("d_snow", v, f, M.snow, [(a, c) for a, _, c in v])
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        D.append(o)
        D += icicles((x - w / 2 + 0.05, low - 0.045, out - 0.02), (x + w / 2 - 0.05, low - 0.045, out - 0.02), 17, 0.3)
    # the big roof behind the wall, and a small tower with the clock
    for k in range(9):                              # rafters under the eaves
        S.append(put(bbox("rafter", (0.1, 0.12, 0.6), (-5.4 + k * 1.35, WH - 0.02, BZ + 0.25), M.old, 0.01, 1), 1.0))
    y0, y1, z0, z1 = WH + 0.1, WH + 2.2, BZ + 0.62, BZ - 3.2
    nx, nz = 60, 14
    v = [(-SX - 1 + (2 * SX + 2) * i / nx, y0 + (y1 - y0) * j / nz + 0.05 * math.sin(i * 0.5) * math.sin(j * 0.9) + (-0.05 if j == 0 else 0), z0 + (z1 - z0) * j / nz + (0.03 * math.sin(i * 1.1) if j == 0 else 0)) for j in range(nz + 1) for i in range(nx + 1)]
    n = len(v)
    v += [(-SX - 1 + (2 * SX + 2) * i / nx, y0 - 0.2, z0 + 0.03) for i in range(nx + 1)]
    f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)] + [(n + i, n + i + 1, i + 1, i) for i in range(nx)]
    o = sheet("roof_snow", v, f, M.snow, [(a / 1.7, c / 1.7) for a, _, c in v])
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    S.append(o)
    S.append(put(box("eaves", (2 * SX, 0.05, 0.5), (0, WH + 0.0, BZ + 0.25), M.slate), 1.0))
    D.append(tube("gutter", line((-SX, WH - 0.09, BZ + 0.66), (SX, WH - 0.13, BZ + 0.66), 8), 0.05, M.cast, 10))
    D += icicles((-SX + 0.2, WH - 0.14, BZ + 0.66), (SX - 0.2, WH - 0.17, BZ + 0.66), 46, 0.42)
    for s in (-1, 1):
        D.append(tube("pipe", [(s * 5.2, WH - 0.12, BZ + 0.64), (s * 5.2, WH - 0.35, BZ + 0.4), (s * 5.2, WH - 0.55, BZ + 0.09), (s * 5.2, 0.35, BZ + 0.09), (s * 5.2, 0.2, BZ + 0.2)], 0.045, M.cast, 12))
        for y in (1.0, 2.4):
            D.append(lathe("clip", [(0.05, -0.02), (0.058, -0.02), (0.058, 0.02), (0.05, 0.02)], (s * 5.2, y, BZ + 0.09), M.cast, 14))
        S.append(put(bbox("cope", (0.5, 0.1, NZ - BZ + 0.4), (s * (SX + 0.12), WH + 0.14, (NZ + BZ) / 2), M.stone, 0.02, 2), 1.3))
        D.append(drift("cope_s", line((s * (SX + 0.1), WH + 0.18, NZ), (s * (SX + 0.1), WH + 0.18, BZ + 0.6), 40), 0.52, 0.2, seed=s))
        S.append(put(bbox("chimney", (0.6, 1.5, 0.6), (s * 4.4, WH + 2.0, BZ - 1.8), M.brick, 0.02, 1), 2.0))
        D.append(drift("ch_s", line((s * 4.4 - 0.3, WH + 2.74, BZ - 1.8), (s * 4.4 + 0.3, WH + 2.74, BZ - 1.8), 5), 0.58, 0.16))
    z = BZ - 0.35
    S.append(put(bbox("tower", (1.7, 2.3, 1.4), (0, WH + 0.95, z - 0.7), M.old, 0.03, 1), 1.0))
    for q in (-1, 1):
        S.append(put(bbox("t_post", (0.13, 2.1, 0.1), (q * 0.8, WH + 1.0, z + 0.03), M.oak, 0.01, 1), 1.0))
    for y in (WH + 0.25, WH + 1.98):
        S.append(put(bbox("t_rail", (1.84, 0.12, 0.14), (0, y, z + 0.04), M.oak, 0.012, 2), 1.0))
    S.append(put(sheet("t_roof", [(-1.1, WH + 2.02, z + 0.3), (1.1, WH + 2.02, z + 0.3), (1.1, WH + 2.02, z - 1.7), (-1.1, WH + 2.02, z - 1.7), (0, WH + 3.5, z - 0.7)], [(0, 1, 4), (1, 2, 4), (3, 0, 4), (3, 2, 1, 0)], M.snow, [(0, 0)] * 5), 1.5))
    D += [drift("t_s", line((-1.1, WH + 1.99, z + 0.26), (1.1, WH + 1.99, z + 0.26), 12), 0.2, 0.14)] + icicles((-1.05, WH + 2.0, z + 0.28), (1.05, WH + 2.0, z + 0.28), 14, 0.3)


def taper(pts, r0, r1, n):
    """A round branch that gets thinner without steps."""
    import mathutils
    V = mathutils.Vector
    v, f, up = [], [], V((0.13, 0.31, 0.94)).normalized()
    for k, p in enumerate(pts):
        d = (V(pts[min(k + 1, len(pts) - 1)]) - V(pts[max(k - 1, 0)])).normalized()
        a = d.cross(up).normalized()
        b, r = d.cross(a), r0 + (r1 - r0) * k / (len(pts) - 1)
        for i in range(n):
            q = math.tau * i / n
            v.append(tuple(V(p) + (a * math.cos(q) + b * math.sin(q)) * r))
    for k in range(len(pts) - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))
    o = sheet("branch", v, f, M.bark, [(a * 2, c * 2) for a, _, c in v])
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    return o


def tree():
    """A bare tree in the corner, with snow on its arms."""
    P = []

    def grow(p, d, ln, r, depth):
        pts, q = [p], p
        for k in range(4):
            d = [a + rnd.uniform(-0.16, 0.16) for a in d]
            d[1] += 0.05
            m = math.sqrt(sum(a * a for a in d))
            d = [a / m for a in d]
            q = tuple(a + b * ln / 4 for a, b in zip(q, d))
            pts.append(q)
        seg = 9 if depth < 2 else 6
        P.append(taper(([(p[0], p[1] - 0.1, p[2])] if not depth else []) + pts, r * (1.25 if not depth else 1), r * 0.6, seg))
        if 0 < depth < 4 and abs(d[1]) < 0.85:
            P.append(drift("b_snow", [(a, b + r * 0.6, c) for a, b, c in pts], r * 1.5 + 0.004, r * 0.8 + 0.006, seed=depth))
        if depth < 4:
            for k in range(3 if depth else 4):
                a = rnd.uniform(0, math.tau)
                nd = [d[0] * 0.55 + math.cos(a) * 0.75, d[1] * 0.6 + rnd.uniform(0.0, 0.45), d[2] * 0.55 + math.sin(a) * 0.75]
                grow(pts[rnd.choice((2, 3, 4))] if depth else pts[4 - k // 2], nd, ln * rnd.uniform(0.6, 0.78), r * 0.58, depth + 1)
    grow((-4.5, -0.1, -3.6), [0.08, 1, 0.05], 1.9, 0.13, 0)
    return P


def snowman(x, z):
    """Somebody made him. He has no mouth."""
    def ball(r, y, dx=0.0):
        prof = [(math.sin(a) * r * (1 + 0.02 * math.sin(a * 7)), -math.cos(a) * r * 0.93) for a in [math.pi * k / 16 for k in range(17)]]
        return lathe("ball", [(0, prof[0][1])] + prof[1:-1] + [(0, prof[-1][1])], (dx, y, 0), M.snow, 30)
    P = [ball(0.36, 0.27), ball(0.265, 0.74, 0.012), ball(0.19, 1.1, 0.0)]
    for s in (-1, 1):
        P.append(lathe("eye", [(0.026, 0), (0.024, 0.014), (0.012, 0.022), (0, 0.024)], (s * 0.07, 1.15, 0.165), M.coal, 12, axis="z"))
        P.append(tube("arm", [(s * 0.22, 0.8, 0.02), (s * 0.42, 0.9, 0.06), (s * 0.6, 1.02, 0.08)], 0.011, M.bark, 7))
        for q in (-0.07, 0.0, 0.08):
            P.append(tube("twig", [(s * 0.55, 0.98, 0.075), (s * (0.66 - abs(q)), 1.08 + q, 0.1 + q * 0.5)], 0.0055, M.bark, 5))
    P.append(lathe("nose", [(0.024, 0), (0.018, 0.05), (0.008, 0.11), (0, 0.15)], (0, 1.1, 0.18), M.carrot, 12, axis="z"))
    for k in range(3):
        P.append(lathe("button", [(0.02, 0), (0.016, 0.012), (0, 0.016)], (0.012, 0.62 + k * 0.1, 0.257 - 0.012 * abs(k - 1)), M.coal, 10, axis="z"))
    pts = [(math.cos(a) * 0.17, 0.95 + 0.012 * math.sin(a * 3), math.sin(a) * 0.165) for a in [math.tau * k / 22 for k in range(23)]]
    P.append(tube("scarf", pts, 0.038, M.scarf, 9))
    P.append(tube("scarf2", [(0.1, 0.95, 0.16), (0.14, 0.82, 0.235), (0.15, 0.66, 0.262), (0.155, 0.56, 0.262)], 0.032, M.scarf, 8))
    P.append(lathe("pot", [(0.2, 0), (0.205, 0.01), (0.15, 0.02), (0.145, 0.15), (0.13, 0.165), (0, 0.168)], (0, 1.245, -0.01), M.coal, 26))
    P.append(lathe("pot_s", [(0.135, 0), (0.12, 0.03), (0.06, 0.055), (0, 0.06)], (0, 1.41, -0.01), M.snow, 20))
    return group(P, (x, float(height(np.array([x]), np.array([z]))[0]) - 0.02, z), yaw=math.atan2(-x, 1.0 - z), name="snowman")


def corner(D):
    """Right: a well with its roof, a barrel, a sledge. Left: cut wood under a lean-to."""
    x, z = 4.35, -3.4
    for j in range(4):
        for k in range(12):
            a = math.tau * (k + 0.5 * (j % 2)) / 12
            b = put(bbox("well", (0.32, 0.2, 0.2), (0, 0, 0), M.stone, 0.03, 2), 1.3, (k * 0.3, j))
            b.rotation_euler.z = a + math.pi / 2
            b.location = T(x + math.cos(a) * 0.62, 0.1 + j * 0.205, z - math.sin(a) * 0.62)
            D.append(b)
    D.append(cylinder("water", 0.55, 0.02, (x, 0.45, z), M.coal, verts=24))
    ring = [(x + math.cos(a) * 0.62, 0.81, z + math.sin(a) * 0.62) for a in [math.tau * k / 30 for k in range(31)]]
    D.append(drift("well_s", ring, 0.26, 0.11))
    for s in (-1, 1):
        D.append(put(bbox("w_p", (0.09, 1.5, 0.09), (x + s * 0.66, 1.5, z), M.old, 0.01, 1), 1.0))
    D += [cylinder("axle", 0.05, 1.4, (x, 1.6, z), M.old, axis="x", verts=14), tube("crank", [(x - 0.7, 1.6, z), (x - 0.82, 1.6, z), (x - 0.82, 1.4, z + 0.08), (x - 0.95, 1.4, z + 0.08)], 0.013, M.cast, 8), cylinder("rope", 0.065, 0.3, (x, 1.6, z), M.paper, axis="x", verts=16), cylinder("rope2", 0.009, 0.42, (x, 1.36, z + 0.06), M.paper, verts=7)]
    D.append(lathe("bucket", [(0, 0), (0.11, 0), (0.14, 0.24), (0.145, 0.24), (0.145, 0.25), (0.125, 0.25), (0.1, 0.03), (0, 0.03)], (x, 0.9, z + 0.06), M.old, 18))
    for s in (-1, 1):
        o = sheet("w_roof", [(x - 0.95, 2.62, z), (x + 0.95, 2.62, z), (x + 0.95, 2.16, z + s * 0.66), (x - 0.95, 2.16, z + s * 0.66)], [(3, 2, 1, 0) if s > 0 else (0, 1, 2, 3)], M.snow, [(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
        u = sheet("w_under", [(x - 0.95, 2.58, z), (x + 0.95, 2.58, z), (x + 0.95, 2.1, z + s * 0.68), (x - 0.95, 2.1, z + s * 0.68)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], M.old, [(0, 0), (1, 0), (1, 0.5), (0, 0.5)])
        D += [o, u, sheet("w_edge", [(x - 0.95, 2.16, z + s * 0.66), (x + 0.95, 2.16, z + s * 0.66), (x + 0.95, 2.1, z + s * 0.68), (x - 0.95, 2.1, z + s * 0.68)], [(3, 2, 1, 0) if s > 0 else (0, 1, 2, 3)], M.snow, [(0, 0)] * 4)] + icicles((x - 0.9, 2.11, z + s * 0.67), (x + 0.9, 2.11, z + s * 0.67), 10, 0.2)
    for e in (-0.95, 0.95):                         # the ends under that roof
        D.append(sheet("w_gable", [(x + e * 0.7, 2.24, z - 0.45), (x + e * 0.7, 2.24, z + 0.45), (x + e * 0.7, 2.58, z)], [(0, 1, 2), (2, 1, 0)], M.old, [(0, 0), (1, 0), (0.5, 0.5)]))
    for bx, bz in ((5.35, -5.9), (5.2, -6.75)):
        D += [lathe("barrel", [(0, 0), (0.26, 0), (0.3, 0.2), (0.315, 0.42), (0.3, 0.64), (0.26, 0.84), (0.24, 0.84), (0.24, 0.8), (0, 0.8)], (bx, 0.05, bz), M.oak, 26), lathe("b_s", [(0.25, 0), (0.22, 0.06), (0.12, 0.1), (0, 0.11)], (bx, 0.86, bz), M.snow, 22)]
        for y in (0.14, 0.3, 0.56, 0.72):
            r = 0.277 + 0.04 * math.sin(math.pi * y / 0.84)
            D.append(lathe("hoop", [(r, -0.018), (r + 0.006, -0.018), (r + 0.006, 0.018), (r, 0.018)], (bx, 0.05 + y, bz), M.cast, 26))
    sl = [put(bbox("sl", (0.075, 0.018, 0.8), (k * 0.095, 0.26, 0), M.oak, 0.005, 1), 1.0, (k, 0)) for k in (-1.5, -0.5, 0.5, 1.5)]
    for s in (-1, 1):
        sl += [tube("run", [(s * 0.17, 0.02, 0.45), (s * 0.17, 0.02, -0.4), (s * 0.17, 0.08, -0.56), (s * 0.17, 0.2, -0.62)], 0.012, M.cast, 8)] + [tube("up", [(s * 0.17, 0.02, q), (s * 0.16, 0.25, q)], 0.01, M.cast, 7) for q in (-0.25, 0.28)]
    o = group(sl, name="sledge")
    o.rotation_euler, o.location = (math.radians(68), 0, math.radians(-90)), T(SX - 0.34, 0.5, -1.2)
    D.append(o)
    # wood, split and stacked against the left wall
    for j in range(7):
        for k in range(13):
            if j > 4 and rnd.random() < 0.25:
                continue
            r = rnd.uniform(0.06, 0.082)
            y, zz = 0.16 + j * 0.128, -1.7 + k * 0.152 + (j % 2) * 0.07
            c = cylinder("log", r, rnd.uniform(0.42, 0.5), (-SX + 0.3, y, zz), M.bark, axis="x", verts=rnd.choice((3, 5, 9, 11)))
            c.rotation_euler.x += rnd.uniform(0, 3)
            D += [c, cylinder("cut", r * 0.9, 0.006, (-SX + 0.553, y, zz), M.paper, axis="x", verts=9)]
    for zz in (-1.9, 0.35):
        D.append(put(bbox("prop", (0.08, 1.7, 0.08), (-SX + 0.66, 0.85, zz), M.old, 0.008, 1), 1.0))
    D.append(put(sheet("lean", [(-SX, 2.0, -2.1), (-SX + 0.9, 1.66, -2.1), (-SX + 0.9, 1.66, 0.55), (-SX, 2.0, 0.55), (-SX, 1.96, -2.1), (-SX + 0.9, 1.62, -2.1), (-SX + 0.9, 1.62, 0.55), (-SX, 1.96, 0.55)], [(3, 2, 1, 0), (4, 5, 6, 7), (1, 2, 6, 5), (2, 3, 7, 6), (0, 1, 5, 4)], M.old, [(0, 0)] * 8), 1.0))
    D.append(drift("lean_s", line((-SX + 0.46, 1.83, -2.1), (-SX + 0.46, 1.83, 0.55), 16), 0.86, 0.17))
    D += icicles((-SX + 0.9, 1.63, -2.05), (-SX + 0.9, 1.63, 0.5), 12, 0.2)
    ax = [cylinder("block", 0.21, 0.42, (0, 0.2, 0), M.bark, verts=18), cylinder("block_t", 0.2, 0.006, (0, 0.412, 0), M.paper, verts=18), tube("haft", [(0.05, 0.47, 0), (0.28, 0.72, 0.03), (0.46, 0.96, 0.02)], 0.015, M.oak, 8), slab("axe", [(-0.07, 0.4), (0.05, 0.42), (0.1, 0.5), (0.04, 0.54), (-0.06, 0.47)], -0.013, 0.013, M.steel, 0.004)]
    D.append(group(ax, (-4.55, 0.02, -1.0), yaw=0.6, name="block"))


def build(tex):
    materials(tex)
    S, D, U = [], [], []
    S.append(ground())
    walls(S, D)
    for x in (0.0,):
        D += window(x, 2.05, 0.95, 1.3, BZ + 0.02)
    for x in (-4.85, 4.85):
        D += window(x, 2.6, 0.7, 1.0, BZ + 0.02)
    D += tree()
    D.append(snowman(0.35, -5.7))
    corner(D)
    lamps = []
    for x in LX:
        lantern(x, U, D)
        lamps.append(light("lantern", "POINT", 21, (1.0, 0.16, 0.06), (x, 2.45, -7.0), size=0.12))
    # the moon stands high on the left behind you; the sky is a dim blue everywhere
    lamps.append(light("moon", "SUN", 0.95, (0.62, 0.76, 1.0), (0, 10, 0), rot=(math.radians(50), math.radians(-6), math.radians(-38)), size=0.03))
    leaves = {}
    for s, nm in ((-1, "door_left"), (1, "door_right")):
        leaves[nm] = (leaf(s), (s * (DX + DW / 2), 0, -7.37 - 0.05))
    return {"room": S, "things": D, "unbaked": U, "lamps": lamps, "leaves": leaves, "places": [("school", 0.0, 5.38, BZ - 0.33, 0.0, 0.44, 0.0)]}


LOOK = {"front": ((0, 1.55, 1.6), 0, 0.03), "left": ((0, 1.55, -1.8), 0.75, 0.0), "right": ((0, 1.55, -1.8), -0.75, 0.0), "near": ((0, 1.55, -1.8), 0, 0.05)}
VIEWS = [(x, y, z) for x in (-1.5, 0, 1.5) for y in (1.4, 1.7) for z in (2.0, 0.0, -1.8)] + [(s * DX, 1.55, -5.8) for s in (-1, 1)]

if __name__ == "__main__":
    roomkit.run("yard", build, LOOK, (-SX, SX, BZ, NZ), grime=0.35, views=VIEWS, cull=False, sky=((0.1, 0.16, 0.3), 0.22))
