# lane.py  -  Floor 6, the first picture: a lane in the snow with one lit window at its end.
# Run by scripts/assets/floor6-lane.sh. Quick pictures: ... -- --out blender/out/floor6 --look front,mid,left,shop
#
# Fixed places (act1.js): you walk from (0.2, 1.6, 8.5) to z -3.4, Felix before you at x -0.3; then in through the door at
# x 0, z -7.95 (1.1 x 2.25, hinge on its left). House walls at x -2.9 and 2.9. The lit window is at x 1.75; the game paints
# what is behind its glass, and the words on the sign at (0, 2.78, -7.9).
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]

import numpy as np  # noqa: E402

import yard  # noqa: E402  (first: Floor 4 has a yard.py too, and the next one adds its folder)
import roomkit  # noqa: E402
from lib import textures as tx  # noqa: E402
from lib.geo import bbox, box, cylinder, lathe, material  # noqa: E402
from lobby import put, sheet  # noqa: E402
from roomkit import light  # noqa: E402
from store import M, group, slab  # noqa: E402
from trains import tube  # noqa: E402
from yard import drift, icicles, line, window  # noqa: E402

rnd = random.Random(1903)
SX, Z0, Z1 = 2.9, 10.5, -8.0
DW, DH = 1.1, 2.25
WX, WY, WW, WHH = 1.8, 1.62, 1.5, 1.3               # the lit window
PRINTS = []


def materials(tex):
    yard.materials(tex)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    tx.plaster(p("ochre"), px=1024, seed=51, base=(0.4, 0.34, 0.25), stains=1.0)
    tx.plaster(p("grey_wall"), px=1024, seed=52, base=(0.3, 0.33, 0.34), stains=1.0)
    M.ochre = material("lane_ochre", tex=p("ochre"), gloss=0.95)
    M.grey = material("lane_grey", tex=p("grey_wall"), gloss=0.95)
    M.blue = material("lane_blue", (0.045, 0.075, 0.085), gloss=0.6)
    M.red = material("lane_red", (0.13, 0.03, 0.025), gloss=0.6)
    M.board = material("lane_board", (0.07, 0.04, 0.022), gloss=0.6)


def height(x, z):
    h = 0.04 * np.sin(x * 1.1 + 0.6) * np.sin(z * 0.6) + 0.025 * np.sin(x * 2.7 + z * 1.3) + 0.015 * np.sin(z * 3.3 - x)
    e = np.minimum(SX - np.abs(x), np.where(np.abs(x) < 0.95, 9, z - Z1))
    h = h + 0.34 * np.exp(-np.clip(e, 0, 9) / 0.42) * (0.75 + 0.35 * np.sin(z * 1.3 + x * 0.3) * np.cos(z * 0.5))
    h = h - 0.07 * np.exp(-((x + 0.2) / 0.55) ** 2)
    for s in (-1, 1):                               # two old ruts of a cart
        h = h - 0.035 * np.exp(-((x - s * 0.72 - 0.08 * np.sin(z * 0.4)) / 0.07) ** 2) * (z > -5.5)
    flat = np.clip(1.3 - np.abs(x) / 0.75, 0, 1) * np.clip((-7.1 - z) / 0.4, 0, 1)
    h = h * (1 - flat) - 0.02 * flat
    for px, pz, a, size in PRINTS:
        u = (x - px) * math.cos(a) + (z - pz) * math.sin(a)
        v = (x - px) * math.sin(a) - (z - pz) * math.cos(a)
        r = np.hypot(u / (0.05 * size), v / (0.12 * size))
        h = h - 0.05 * np.exp(-(r ** 4)) + 0.012 * np.exp(-((r - 1.45) / 0.3) ** 2)
    return h


def ground():
    z, side = 9.6, 1                                # somebody small went to that door. Nobody came back
    while z > -7.0:
        x = -0.35 + 0.3 * math.sin(z * 0.45) * min(1, (z + 7) / 4)
        PRINTS.append((x + side * 0.08, z, side * 0.1, 1.0))
        side, z = -side, z - rnd.uniform(0.4, 0.48)
    nx, nz = 134, 400
    X, Z = np.meshgrid(np.linspace(-SX - 0.3, SX + 0.3, nx), np.linspace(Z1 - 0.05, Z0, nz))
    Y = height(X, Z)
    v = [(float(a), float(b), float(c)) for a, b, c in zip(X.ravel(), Y.ravel(), Z.ravel())]
    f = [(j * nx + i, (j + 1) * nx + i, (j + 1) * nx + i + 1, j * nx + i + 1) for j in range(nz - 1) for i in range(nx - 1)]
    g = sheet("ground", v, f, M.snow, [(a / 1.7, c / 1.7) for a, _, c in v])
    g.data.polygons.foreach_set("use_smooth", [True] * len(g.data.polygons))
    return g


def house(w, h, mat, trim, plan, door=None):
    """A front, its middle at x 0, looking to +z. plan: windows (x, y, w, h). door: x of a shut door."""
    S, D = [put(box("front", (w, h + 0.4, 0.3), (0, h / 2 - 0.2, -0.15), mat), 2.0, (w, 0))], []
    S.append(put(bbox("plinth", (w, 0.6, 0.08), (0, 0.25, 0.03), M.stone, 0.015, 2), 1.3))
    S.append(put(bbox("belt", (w, 0.14, 0.08), (0, 2.95, 0.03), M.stone, 0.015, 2), 1.3))
    D.append(drift("belt_s", line((-w / 2, 3.02, 0.05), (w / 2, 3.02, 0.05), 18), 0.1, 0.05, seed=w))
    for s in (-1, 1):
        S.append(put(bbox("edge", (0.16, h, 0.06), (s * (w / 2 - 0.08), h / 2, 0.02), M.stone, 0.012, 2), 1.3))
    for x, y, a, b in plan:
        D += window(x, y, a, b, 0.02)
    if door is not None:
        for s in (-1, 1):
            S.append(put(bbox("h_post", (0.16, 2.3, 0.14), (door + s * 0.58, 1.1, 0.05), M.stone, 0.015, 2), 1.3))
        S.append(put(bbox("h_lintel", (1.5, 0.2, 0.2), (door, 2.32, 0.07), M.stone, 0.015, 2), 1.3))
        D.append(drift("h_snow", line((door - 0.74, 2.42, 0.1), (door + 0.74, 2.42, 0.1), 9), 0.2, 0.09, seed=w))
        for k in range(5):
            D.append(put(bbox("h_board", (0.196, 2.2, 0.04), (door - 0.4 + k * 0.2, 1.1, 0.02), trim, 0.006, 1), 1.0))
        for y in (0.4, 1.75):
            D.append(bbox("h_strap", (0.9, 0.05, 0.012), (door, y, 0.046), M.cast, 0.003, 1))
        for k in (-1, 1):                           # boards nailed across: these people are gone
            b = put(bbox("h_nail", (1.3, 0.13, 0.03), (0, 0, 0), M.old, 0.006, 1), 1.0)
            b.rotation_euler.y = k * 0.42
            b.location = roomkit.T(door, 1.25 + k * 0.12, 0.085 + 0.02 * k)
            D.append(b)
    for k in range(int(w / 0.9)):
        S.append(put(bbox("rafter", (0.09, 0.11, 0.5), (-w / 2 + 0.45 + k * 0.9, h - 0.06, 0.22), M.old, 0.01, 1), 1.0))
    S.append(put(box("eaves", (w, 0.05, 0.5), (0, h + 0.02, 0.24), M.slate), 1.0))
    D.append(tube("gutter", line((-w / 2, h - 0.04, 0.56), (w / 2, h - 0.08, 0.56), 5), 0.045, M.cast, 9))
    D += icicles((-w / 2 + 0.1, h - 0.1, 0.56), (w / 2 - 0.1, h - 0.12, 0.56), int(w * 3.4), 0.36)
    nx, nz = int(w * 5), 10
    v = [(-w / 2 + w * i / nx, h + 0.15 + 1.9 * j / nz + 0.04 * math.sin(i * 0.5 + w) * math.sin(j), 0.56 - 2.5 * j / nz) for j in range(nz + 1) for i in range(nx + 1)]
    n = len(v)
    v += [(-w / 2 + w * i / nx, h - 0.01, 0.56) for i in range(nx + 1)]
    f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)] + [(n + i, n + i + 1, i + 1, i) for i in range(nx)]
    o = sheet("roof", v, f, M.snow, [(a / 1.7, c / 1.7) for a, _, c in v])
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    S.append(o)
    for s in (-1, 1):                               # the side of the roof, where the next house is lower
        S.append(sheet("cheek", [(s * w / 2, h, 0.5), (s * w / 2, h, -2.0), (s * w / 2, h + 2.0, -1.94)], [(0, 1, 2), (2, 1, 0)], mat, [(0, 0), (1, 0), (1, 1)]))
    c = rnd.uniform(-0.3, 0.3) * w
    S.append(put(bbox("chimney", (0.55, 1.5, 0.55), (c, h + 1.7, -1.2), M.brick, 0.02, 1), 2.0))
    D.append(drift("ch_s", line((c - 0.27, h + 2.44, -1.2), (c + 0.27, h + 2.44, -1.2), 5), 0.54, 0.15))
    px = w / 2 - 0.3
    D.append(tube("pipe", [(px, h - 0.08, 0.54), (px, h - 0.3, 0.35), (px, h - 0.5, 0.09), (px, 0.3, 0.09), (px, 0.16, 0.22)], 0.04, M.cast, 10))
    return S, D


def shop(S, D):
    """The clockmaker's house: old oak and plaster, crooked, with a round dark window in its gable."""
    z = Z1
    e, a, b = DW / 2 + 0.01, WX - WW / 2, WX + WW / 2
    y0, y1 = WY - WHH / 2, WY + WHH / 2
    top = 3.2
    for x0, x1, c, d in ((-3.3, -e, -0.2, top), (e, a, -0.2, top), (b, 3.3, -0.2, top), (a, b, -0.2, y0), (a, b, y1, top), (-e, e, DH + 0.01, top)):
        S.append(put(box("s_wall", (x1 - x0, d - c, 0.3), ((x0 + x1) / 2, (c + d) / 2, z - 0.15), M.ochre), 2.0, (x0, 0)))
    S.append(put(box("s_up", (6.6, 2.2, 0.3), (0, top + 1.1, z - 0.15 + 0.22), M.ochre), 2.0))     # the upper floor hangs over
    up = z + 0.22
    g = [(-3.3, 5.3), (3.3, 5.3), (0, 8.3)]
    S.append(put(slab("s_gable", g, up - 0.3, up, M.ochre), 2.0))

    def beam(x0, y0_, x1, y1_, w=0.16, zz=up, t=0.07):
        ln, an = math.hypot(x1 - x0, y1_ - y0_), math.atan2(y1_ - y0_, x1 - x0)
        o = put(bbox("beam", (ln, w, t), (0, 0, 0), M.oak, 0.012, 2), 1.0, (x0, y0_))
        o.rotation_euler.y = -an
        o.location = roomkit.T((x0 + x1) / 2, (y0_ + y1_) / 2, zz + t / 2 - 0.015)
        S.append(o)
    for y in (3.28, 5.3):
        beam(-3.3, y, 3.3, y, 0.22, t=0.12)
    for x in (-3.1, -2.0, -0.75, 0.75, 2.0, 3.1):
        beam(x, 3.3, x, 5.2)
    for x0, x1 in ((-3.0, -2.1), (3.0, 2.1)):
        beam(x0, 3.4, x1, 5.2, 0.13)
    beam(-0.65, 3.4, 0.65, 4.0, 0.12)
    beam(0.65, 3.4, -0.65, 4.0, 0.12)
    beam(-3.35, 5.25, 0.02, 8.32, 0.2, t=0.16)
    beam(3.35, 5.25, -0.02, 8.32, 0.2, t=0.16)
    beam(-1.6, 5.35, -1.6, 6.8, 0.13)
    beam(1.6, 5.35, 1.6, 6.8, 0.13)
    for x in (-3.1, -0.72, 0.72, 3.1):
        beam(x, 0.5, x, 3.2, 0.17, z, 0.09)
    for k in range(9):                              # the ends of the floor beams
        S.append(put(bbox("joist", (0.13, 0.15, 0.3), (-3.0 + k * 0.75, 3.12, z + 0.12), M.oak, 0.015, 2), 1.0))
    S.append(put(bbox("s_plinth", (2.6, 0.6, 0.1), (-2.0, 0.22, z + 0.03), M.stone, 0.02, 2), 1.3))
    S.append(put(bbox("s_plinth", (2.6, 0.6, 0.1), (2.0, 0.22, z + 0.03), M.stone, 0.02, 2), 1.3))
    for x in (-1.35, 1.35):
        D.extend(window(x, 4.4, 0.8, 1.0, up + 0.02))
    # the round window: a clock face without hands
    r, c = 0.62, (0, 6.35)
    D.append(cylinder("eye", r, 0.02, (c[0], c[1], up + 0.01), M.pane, axis="z", verts=40))
    D.append(lathe("eye_r", [(r - 0.02, 0.0), (r - 0.02, 0.07), (r + 0.06, 0.1), (r + 0.13, 0.06), (r + 0.13, 0)], (c[0], c[1], up), M.oak, 44, axis="z"))
    for k in range(12):
        q = math.tau * k / 12
        o = bbox("eye_m", (0.02, 0.16, 0.025), (0, 0, 0), M.old, 0.003, 1)
        o.rotation_euler.y = q
        o.location = roomkit.T(c[0] + math.sin(q) * (r - 0.1), c[1] + math.cos(q) * (r - 0.1), up + 0.025)
        D.append(o)
    D.append(drift("eye_s", [(math.sin(q) * (r + 0.07), c[1] - math.cos(q) * (r + 0.07) + 0.02, up + 0.06) for q in [(-0.75 + 1.5 * k / 10) for k in range(11)]], 0.12, 0.05))
    # its steep roof
    for s in (-1, 1):
        n, v, f = 14, [], []
        for j in range(n + 1):
            q = j / n
            for zz, dy in ((up + 0.42, 0.0), (up + 0.4, 0.19 + 0.03 * math.sin(j * 1.4 + s)), (up - 4, 0.19)):
                v.append((s * 3.75 * (1 - q), 4.98 + 3.45 * q + dy, zz))
        for j in range(n):
            for i in range(2):
                a_ = j * 3 + i
                f.append((a_, a_ + 1, a_ + 4, a_ + 3) if s < 0 else (a_ + 3, a_ + 4, a_ + 1, a_))
        # lip under the snow
        o = sheet("s_roof", v, f + [tuple(reversed(q)) for q in f[::2]], M.snow, [(p[0], p[2]) for p in v])
        S.append(o)
        D += icicles((s * 3.6, 5.08, up + 0.4), (s * 0.3, 8.1, up + 0.4), 13, 0.3)
    S.append(put(bbox("s_chimney", (0.7, 2.6, 0.7), (1.9, 7.6, z - 1.6), M.brick, 0.02, 1), 2.0))
    D.append(drift("s_ch", line((1.55, 8.89, z - 1.6), (2.25, 8.89, z - 1.6), 5), 0.7, 0.18))
    # the door: posts, step, and the dark inside
    for s in (-1, 1):
        S.append(put(bbox("d_post", (0.15, DH + 0.1, 0.16), (s * (DW / 2 + 0.075), DH / 2 + 0.05, z + 0.02), M.oak, 0.015, 2), 1.0))
        S.append(put(box("p_side", (0.06, DH + 0.4, 2.0), (s * 0.95, DH / 2 + 0.1, z - 1.3), M.board), 1.0))
    S.append(put(bbox("d_head", (DW + 0.4, 0.17, 0.2), (0, DH + 0.1, z + 0.03), M.oak, 0.015, 2), 1.0))
    S.append(put(bbox("d_step", (DW + 0.5, 0.14, 0.5), (0, -0.045, z + 0.22), M.stone, 0.02, 2), 1.3))
    S += [box("p_end", (2.0, DH + 0.5, 0.05), (0, DH / 2, z - 2.3), M.coal), put(box("p_floor", (2.0, 0.06, 2.1), (0, -0.01, z - 1.3), M.oak), 1.0), box("p_top", (2.0, 0.05, 2.0), (0, DH + 0.28, z - 1.3), M.coal)]
    # the sign with its iron, and the window
    D += [put(bbox("sign", (1.84, 0.54, 0.05), (0, 2.78, z + 0.115), M.board, 0.012, 2), 1.0), drift("sign_s", line((-0.92, 3.04, z + 0.13), (0.92, 3.04, z + 0.13), 12), 0.1, 0.06)]
    for s in (-1, 1):
        D.append(put(bbox("w_post", (0.09, WHH + 0.18, 0.16), (WX + s * (WW / 2 + 0.03), WY, z + 0.03), M.oak, 0.012, 2), 1.0))
        D.append(put(bbox("w_rail", (WW + 0.15, 0.1, 0.16), (WX, WY + s * (WHH / 2 + 0.04), z + 0.03), M.oak, 0.012, 2), 1.0))
    for k in range(1, 5):
        D.append(put(bbox("w_bar", (0.026, WHH, 0.04), (WX - WW / 2 + WW * k / 5, WY, z - 0.01), M.oak, 0.005, 1), 1.0))
    for k in range(1, 4):
        D.append(put(bbox("w_bar", (WW, 0.026, 0.04), (WX, WY - WHH / 2 + WHH * k / 4, z - 0.01), M.oak, 0.005, 1), 1.0))
    D += [put(bbox("sill", (WW + 0.4, 0.08, 0.3), (WX, y0 - 0.11, z + 0.12), M.stone, 0.015, 2), 1.3), drift("sill_s", line((WX - WW / 2 - 0.18, y0 - 0.07, z + 0.15), (WX + WW / 2 + 0.18, y0 - 0.07, z + 0.15), 14), 0.26, 0.1)]
    D += icicles((WX - WW / 2 - 0.15, y0 - 0.15, z + 0.26), (WX + WW / 2 + 0.15, y0 - 0.15, z + 0.26), 11, 0.16)
    for k in range(8):                              # snow caught in the corners of the panes
        D.append(drift("pane_s", line((WX - WW / 2 + WW * (k % 5) / 5 + 0.02, WY - WHH / 2 + WHH * (k // 5 * 2) / 4 + 0.012, z + 0.006), (WX - WW / 2 + WW * (k % 5 + 1) / 5 - 0.02, WY - WHH / 2 + WHH * (k // 5 * 2) / 4 + 0.012, z + 0.006), 5), 0.03, 0.02 + 0.015 * (k % 3), seed=k))


def street(D):
    """What stands in the lane."""
    x, z = -2.05, 2.2                               # a street lamp, out, not quite straight
    p = [lathe("post", [(0.16, 0), (0.16, 0.12), (0.1, 0.18), (0.11, 0.5), (0.07, 0.58), (0.05, 0.7), (0.042, 2.6), (0.07, 2.64), (0.07, 2.7), (0.04, 2.74)], (0, 0, 0), M.cast, 20), cylinder("bar", 0.014, 0.6, (0, 2.5, 0), M.cast, axis="x", verts=8)]
    for k in range(4):
        a, b = math.tau * (k + 0.5) / 4, math.tau * (k + 1.5) / 4
        p.append(tube("l_bar", [(math.cos(a) * 0.1, 2.74, math.sin(a) * 0.1), (math.cos(a) * 0.19, 3.12, math.sin(a) * 0.19)], 0.011, M.cast, 6))
        p.append(sheet("l_pane", [(math.cos(a) * 0.1, 2.74, math.sin(a) * 0.1), (math.cos(b) * 0.1, 2.74, math.sin(b) * 0.1), (math.cos(b) * 0.185, 3.12, math.sin(b) * 0.185), (math.cos(a) * 0.185, 3.12, math.sin(a) * 0.185)], [(0, 1, 2, 3), (3, 2, 1, 0)], M.pane, [(0, 0)] * 4))
    p += [lathe("l_cap", [(0.23, 3.12), (0.24, 3.14), (0.1, 3.3), (0.04, 3.34), (0.03, 3.42), (0, 3.45)], (0, 0, 0), M.cast, 20), lathe("l_snow", [(0.225, 3.14), (0.2, 3.22), (0.1, 3.36), (0.05, 3.43), (0, 3.45)], (0, 0, 0), M.snow, 18)]
    o = group(p, (x, 0.05, z), name="lamp_post")
    o.rotation_euler = (math.radians(1.5), math.radians(4), 0.4)
    D.append(o)
    # a handcart with snow in it
    c = [put(bbox("bed", (0.8, 0.05, 1.3), (0, 0.55, 0), M.old, 0.01, 1), 1.0)]
    for s in (-1, 1):
        c += [put(bbox("cs", (0.035, 0.26, 1.3), (s * 0.4, 0.68, 0), M.old, 0.008, 1), 1.0), tube("shaft", [(s * 0.34, 0.52, 0.5), (s * 0.33, 0.5, 1.2), (s * 0.3, 0.2, 1.75)], 0.022, M.old, 8)]
        c.append(lathe("hub", [(0.05, -0.05), (0.06, 0), (0.05, 0.05), (0, 0.06)], (s * 0.5, 0.36, -0.05), M.cast, 14, axis="x"))
        c.append(tube("tyre", [(s * 0.5, 0.36 + math.cos(a) * 0.35, -0.05 + math.sin(a) * 0.35) for a in [math.tau * k / 30 for k in range(31)]], 0.022, M.oak, 8))
        for k in range(10):
            a = math.tau * k / 10
            c.append(tube("spoke", [(s * 0.5, 0.36, -0.05), (s * 0.5, 0.36 + math.cos(a) * 0.34, -0.05 + math.sin(a) * 0.34)], 0.011, M.oak, 6))
    for e in (-1, 1):
        c.append(put(bbox("ce", (0.8, 0.22, 0.03), (0, 0.66, e * 0.64), M.old, 0.008, 1), 1.0))
    c.append(drift("cart_s", line((0, 0.57, -0.62), (0, 0.57, 0.62), 12), 0.76, 0.27))
    c += [tube("trunk", [(-0.15, 0.82, -0.25), (0.16, 0.85, 0.2)], 0.05, M.bark, 8)]
    D.append(group(c, (2.0, 0.05, 1.6), yaw=0.12, name="cart"))
    for bx, bz, r, h in ((-2.4, -6.9, 0.27, 0.8), (-2.45, -6.2, 0.22, 0.62), (2.5, -3.2, 0.26, 0.8)):
        D += [lathe("barrel", [(0, 0), (r * 0.87, 0), (r, h * 0.25), (r * 1.05, h * 0.5), (r, h * 0.75), (r * 0.87, h), (0, h)], (bx, 0.12, bz), M.oak, 24), lathe("b_s", [(r * 0.86, 0), (r * 0.8, 0.07), (r * 0.4, 0.12), (0, 0.13)], (bx, 0.12 + h, bz), M.snow, 20)]
        for q in (0.16, 0.36, 0.64, 0.84):
            k = r * (0.87 + 0.18 * math.sin(math.pi * q)) + 0.004
            D.append(lathe("hoop", [(k, -0.017), (k + 0.006, -0.017), (k + 0.006, 0.017), (k, 0.017)], (bx, 0.12 + h * q, bz), M.cast, 24))
    for k, (bx, by, bz, a) in enumerate(((2.35, 0.25, -5.6, 0.1), (2.4, 0.25, -5.0, -0.2), (2.4, 0.67, -5.35, 0.3))):
        D.append(put(bbox("crate", (0.5, 0.4, 0.5), (bx, by, bz), M.old, 0.012, 1, a), 1.0, (k, 0)))
        for q in (-0.16, 0.16):
            D.append(put(bbox("crate_b", (0.53, 0.06, 0.53), (bx, by + q, bz), M.old, 0.008, 1, a), 1.0, (k, q)))
    D += [drift("crate_s", line((2.16, 0.87, -5.35), (2.64, 0.87, -5.35), 6), 0.5, 0.15), drift("crate_s", line((2.1, 0.45, -5.72), (2.6, 0.45, -5.72), 6), 0.26, 0.1)]


def build(tex):
    materials(tex)
    S, D = [ground()], []
    W1 = [(-1.3, 1.75, 0.8, 1.1), (-1.3, 4.1, 0.75, 1.0), (1.3, 4.1, 0.75, 1.0)]
    rows = {-1: [(5.8, 4.9, M.brick, M.blue, W1, 1.2, 0.0), (5.0, 5.6, M.grey, M.red, [(-1.2, 1.75, 0.75, 1.1), (1.2, 1.75, 0.75, 1.1), (-1.2, 4.2, 0.7, 1.1), (1.2, 4.2, 0.7, 1.1)], None, 0.1), (4.4, 4.5, M.brick, M.red, [(1.0, 1.75, 0.8, 1.0), (0, 3.85, 0.8, 0.8)], -1.0, 0.02), (3.6, 5.3, M.ochre, M.blue, [(0, 4.2, 0.8, 1.0)], None, 0.08)],
            1: [(4.6, 5.4, M.grey, M.blue, [(1.2, 1.75, 0.8, 1.1), (-1.0, 4.2, 0.7, 1.1), (1.0, 4.2, 0.7, 1.1)], -0.9, 0.05), (5.6, 4.6, M.brick, M.red, [(-1.5, 1.75, 0.8, 1.1), (1.4, 1.75, 0.8, 1.1), (-1.5, 3.9, 0.75, 0.85), (1.4, 3.9, 0.75, 0.85)], None, 0.0), (4.6, 5.2, M.ochre, M.blue, [(-1.1, 1.75, 0.8, 1.1), (0, 4.1, 0.8, 1.0)], 1.0, 0.1), (4.0, 4.7, M.brick, M.red, [(0.6, 4.0, 0.8, 0.9)], None, 0.0)]}
    for s, row in rows.items():
        z = Z1 - 0.05 if s < 0 else Z1 - 0.05
        for w, h, mat, trim, plan, door, out in reversed(row):
            a, b = house(w, h, mat, trim, plan, door)
            at = (s * (SX - out), 0, z + w / 2)
            S.append(group(a, at, yaw=-s * math.pi / 2, name="house"))
            D.append(group(b, at, yaw=-s * math.pi / 2, name="house_d"))
            z += w
    shop(S, D)
    street(D)
    yard.DW, yard.DH = DW, DH
    leaves = {"door_left": (yard.leaf(-1), (-DW / 2, 0, Z1 + 0.06))}
    lamps = [light("moon", "SUN", 0.8, (0.62, 0.76, 1.0), (0, 10, 0), rot=(math.radians(38), math.radians(5), math.radians(-14)), size=0.03),
             light("window", "AREA", 75, (1.0, 0.56, 0.22), (WX, WY, Z1 - 0.06), rot=(-math.pi / 2, 0, 0), size=WW, size_y=WHH),
             light("hall", "POINT", 1.2, (1.0, 0.55, 0.25), (0.4, 1.9, Z1 - 1.7), size=0.1)]
    places = [("ship", -1.75, 1.95, Z1 + 0.002, 0.0, 0.33, 0.0), ("school", -2.5, 2.35, Z1 + 0.002, 0.0, 0.12, 0.03), ("octagon", -1.12, 2.45, Z1 + 0.002, 0.0, 0.11, -0.02), ("black", -2.42, 1.5, Z1 + 0.002, 0.0, 0.13, 0.0), ("ship", -1.1, 1.3, Z1 + 0.002, 0.0, 0.1, 0.04), ("cuckoo", 0.885, 1.9, Z1 + 0.002, 0.0, 0.07, 0.0)]
    return {"room": S, "things": D, "unbaked": [], "lamps": lamps, "leaves": leaves, "places": places}


LOOK = {"front": ((0.2, 1.6, 8.5), 0, 0.02), "mid": ((0.2, 1.6, 2.5), 0, 0.02), "left": ((0.2, 1.6, 5.0), 0.8, 0.0), "shop": ((0.2, 1.6, -3.4), 0, 0.02), "right": ((0.2, 1.6, 3.5), -0.8, 0.0)}
VIEWS = [(x, 1.6, z) for x in (-0.6, 0.0, 0.6) for z in (9, 6, 3, 0, -3.4)] + [(0, 1.6, -7.0)]

if __name__ == "__main__":
    roomkit.run("lane", build, LOOK, (-SX, SX, Z1, Z0), grime=0.35, views=VIEWS, cull=False, sky=((0.1, 0.16, 0.3), 0.34))
