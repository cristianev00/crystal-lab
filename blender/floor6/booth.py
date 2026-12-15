# booth.py  -  Floor 6, the hunt, part 2: behind the window of the ticket booth.
# Run by scripts/assets/floor6-booth.sh. Quick pictures: ... -- --out blender/out/floor6 --look front,left,right,hall
#
# Fixed places (act2.js): you sit at (0, 1.32, 0.15); the window is at z -0.95, x -0.85 to 0.85, y 0.98 to 1.72; outside is
# the waiting hall, to z -6; the Keeper walks along z -2.7 and bends down to the glass at x 0. Two cool lamps at
# (-2.4, 2.9, -3.4) and (2.4, 2.9, -3.4). The big clock hangs at (0, 2.5, -5.95).
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]

import numpy as np  # noqa: E402

import lobby  # noqa: E402
import roomkit  # noqa: E402
import station  # noqa: E402,F401
from lib import textures as tx  # noqa: E402
from lib.geo import bbox, box, cylinder, lathe, material  # noqa: E402
from lobby import put, sheet  # noqa: E402
from roomkit import H, light  # noqa: E402
from store import M, group, slab  # noqa: E402
from trains import tube  # noqa: E402

rnd = random.Random(1936)
WZ, X0, Y0, Y1 = -0.95, 0.85, 0.98, 1.72            # the window
HW, HHALL, BZ = 7.0, 3.6, -6.0                      # the hall
BW, BH, NZ = 1.7, 2.6, 1.5                          # the booth


def tiles(path, base, joint, px=2048, rows=24, cols=12, seed=3, half=True, spread=0.055):
    """Glazed wall tiles, 1.8 x 1.8 m: each its own shade, crackled, dirty in the joints, a few broken."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    r = (y * rows).astype(int) % rows
    xs = (x * cols + (r % 2) * (0.5 if half else 0)) % cols
    c = xs.astype(int) % cols
    tone = rng.normal(1, spread, (rows, cols))[r, c]
    fx, fy = np.abs(xs % 1 - 0.5) * 2, np.abs((y * rows) % 1 - 0.5) * 2
    e = np.maximum((fx - (1 - 0.06 * cols / rows)) / 0.03, (fy - 0.94) / 0.05)
    col = np.array(base) * tone[..., None] * (1 + 0.05 * tx.noise(px, 60, rng)[..., None])
    col *= (1 + 0.1 * np.clip(1 - np.abs(fx * fy), 0, 1) ** 6)[..., None]
    crack = np.abs(tx.noise(px, 26, rng)) < 0.018
    old = rng.random((rows, cols))[r, c] > 0.78
    col[crack & old] *= 0.75
    gone = rng.random((rows, cols))[r, c] > 0.975
    col[gone] = np.array(base) * 0.78 * (1 + 0.2 * tx.noise(px, 8, rng)[gone][:, None])
    k = np.clip(e, 0, 1)[..., None]
    col = col * (1 - k) + np.array(joint) * k
    damp = np.clip(tx.noise(px, 130, rng) * 0.6 - 0.2, 0, 1)[..., None]
    return tx.save(np.clip(col * (1 - 0.45 * damp), 0, 1), path)


def checker(path, px=1024, seed=6):
    """Station floor, 1.6 x 1.6 m: cream and green-black squares, walked dull."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    i, j = (x * 4).astype(int) % 4, (y * 4).astype(int) % 4
    t = rng.normal(1, 0.07, (4, 4))[j, i][..., None]
    col = np.where(((i + j) % 2)[..., None] > 0, np.array((0.43, 0.41, 0.34)), np.array((0.085, 0.115, 0.1))) * t
    col = col * (1 + 0.1 * tx.noise(px, 12, rng)[..., None] + 0.12 * tx.noise(px, 90, rng)[..., None])
    e = np.maximum(np.abs((x * 4) % 1 - 0.5), np.abs((y * 4) % 1 - 0.5)) > 0.493
    col[e] = (0.07, 0.065, 0.055)
    scratch = np.abs(tx.noise(px, 40, rng) + x * 2 % 1 - 0.5) < 0.004
    col[scratch] *= 1.25
    return tx.save(np.clip(col, 0, 1), path)


def materials(tex):
    lobby.materials(tex)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    tiles(p("cream_tile"), (0.5, 0.5, 0.43), (0.16, 0.15, 0.125), seed=3)
    tiles(p("green_tile"), (0.075, 0.2, 0.155), (0.04, 0.05, 0.042), seed=4, spread=0.1)
    checker(p("checker"))
    tx.painted(p("bceil"), base=(0.3, 0.31, 0.28), px=1024, seed=11, grime=0.7)
    tx.painted(p("bpaint"), base=(0.16, 0.21, 0.17), px=1024, seed=12, grime=0.5)
    M.tile = material("booth_tile", tex=p("cream_tile"), gloss=0.22)
    M.green = material("booth_green", tex=p("green_tile"), gloss=0.16)
    M.floor = material("booth_floor", tex=p("checker"), gloss=0.25)
    M.ceil = material("booth_ceiling", tex=p("bceil"), gloss=0.95)
    M.paint = material("booth_paint", tex=p("bpaint"), gloss=0.6)
    M.cast = material("booth_iron", (0.03, 0.055, 0.045), gloss=0.35)
    M.sheet = material("booth_sheet", (0.48, 0.43, 0.32), gloss=0.95)
    M.ticket = [material(f"booth_ticket{k}", c, gloss=0.95) for k, c in enumerate(((0.42, 0.13, 0.08), (0.45, 0.36, 0.16), (0.12, 0.22, 0.24), (0.44, 0.4, 0.32)))]
    M.blind = material("booth_blind", (0.2, 0.165, 0.1), gloss=0.95)
    M.felt = material("booth_felt", (0.03, 0.07, 0.05), gloss=0.97)
    M.ink = material("booth_ink", (0.015, 0.014, 0.016), gloss=0.3)


def arch_wall(S, x0, x1, holes, z, mats=None):
    """The far wall with round-headed openings: holes = [(centre, half width, height to the spring)]."""
    xs = [x0]
    for c, h, y in holes:
        xs += [c - h, c + h]
    xs.append(x1)
    for a, b in zip(xs[::2], xs[1::2]):
        S.append(put(box("w_low", (b - a, 1.3, 0.2), ((a + b) / 2, 0.65, z - 0.1), M.green), 1.8))
        S.append(put(box("w_up", (b - a, HHALL - 1.3, 0.2), ((a + b) / 2, (HHALL + 1.3) / 2, z - 0.1), M.tile), 1.8))
        S.append(bbox("band", (b - a, 0.07, 0.03), ((a + b) / 2, 1.3, z + 0.012), M.ink, 0.008, 2))
        S.append(put(bbox("skirt", (b - a, 0.16, 0.035), ((a + b) / 2, 0.08, z + 0.016), M.ink, 0.008, 2), 1.0))
    for c, h, y in holes:
        arc = [(c + math.cos(math.pi * k / 20) * h, y + math.sin(math.pi * k / 20) * h) for k in range(21)]
        top = slab("w_arch", [(c + h, HHALL)] + arc + [(c - h, HHALL)], z - 0.2, z, M.tile)
        S.append(put(top, 1.8))
        for k in range(21):                         # the stones round it
            a = math.pi * (k + 0.5) / 21
            v = bbox("stone", (0.17, 2 * math.pi * h / 44 * 0.94 + 0.02, 0.07), (c + math.cos(a) * (h + 0.085), y + math.sin(a) * (h + 0.085), z + 0.02), M.green, 0.01, 2)
            v.rotation_euler.y = -a
            S.append(v)
        for s in (-1, 1):
            S.append(put(bbox("jamb", (0.17, y, 0.07), (c + s * (h + 0.085), y / 2, z + 0.02), M.green, 0.01, 2), 1.8))


def gate(c, h, y, z):
    """A folding iron gate, pulled shut across an opening."""
    P, n = [], 11
    for k in range(n + 1):
        x = c - h + 0.04 + (2 * h - 0.08) * k / n
        P.append(bbox("g_bar", (0.018, y + 0.1, 0.018), (x, (y + 0.1) / 2, z), M.cast, 0.003, 1))
    for j in range(5):
        for k in range(n):
            xa, xb = (c - h + 0.04 + (2 * h - 0.08) * q / n for q in (k, k + 1))
            ya, yb = 0.1 + j * (y - 0.1) / 5, 0.1 + (j + 1) * (y - 0.1) / 5
            for p, q in (((xa, ya), (xb, yb)), ((xa, yb), (xb, ya))):
                P.append(tube("g_x", [(*p, z + 0.012), (*q, z + 0.012)], 0.005, M.cast, 5))
    P += [bbox("g_top", (2 * h, 0.05, 0.05), (c, y + 0.12, z), M.cast, 0.006, 1), bbox("g_lock", (0.07, 0.12, 0.05), (c + h - 0.08, 1.0, z + 0.02), M.brass, 0.008, 2)]
    return P


def pillar(x, z):
    prof = [(0.19, 0), (0.19, 0.1), (0.16, 0.13), (0.17, 0.2), (0.125, 0.26), (0.115, 0.9), (0.135, 0.94), (0.135, 0.99), (0.11, 1.03), (0.095, 2.85), (0.12, 2.89), (0.12, 2.93), (0.1, 2.97), (0.16, 3.16), (0.21, 3.24), (0.21, 3.32)]
    P = [lathe("column", prof, (x, 0, z), M.cast, 28)]
    for s in (-1, 1):                               # brackets to the beam
        P.append(tube("brace", [(x + s * 0.1, 2.75, z), (x + s * 0.32, 2.9, z), (x + s * 0.55, 3.15, z), (x + s * 0.72, 3.38, z)], 0.022, M.cast, 8))
        pts = [(x + s * (0.28 + math.cos(a) * 0.1), 3.17 + math.sin(a) * 0.1, z) for a in [math.tau * k / 18 for k in range(19)]]
        P.append(tube("ring", pts, 0.013, M.cast, 8))
    return P


def bench(x, z):
    P = []
    for s in (-0.72, 0, 0.72):
        for q in (-1, 1):
            P.append(tube("foot", [(x + s, 0.44, z), (x + s, 0.22, z + q * 0.07), (x + s, 0.03, z + q * 0.2), (x + s, 0.015, z + q * 0.24)], 0.017, M.cast, 8))
        P.append(tube("arm", [(x + s, 0.44, z - 0.2), (x + s, 0.66, z - 0.22), (x + s, 0.98, z - 0.3)], 0.016, M.cast, 8))
        if s:
            P.append(tube("rest", [(x + s, 0.45, z + 0.2), (x + s, 0.62, z + 0.22), (x + s, 0.68, z + 0.12), (x + s, 0.68, z - 0.2)], 0.015, M.cast, 8))
    for k in range(5):
        P.append(put(bbox("slat", (1.7, 0.028, 0.072), (x, 0.46, z - 0.17 + k * 0.086), M.leaf, 0.008, 2), 1.0, (0.3 * k, k)))
    for k in range(4):
        b = put(bbox("back", (1.7, 0.075, 0.026), (x, 0.58 + k * 0.105, z - 0.2 - k * 0.028), M.leaf, 0.008, 2), 1.0, (0.2 * k, k))
        b.rotation_euler.x = -0.2
        P.append(b)
    return P


def hall(S, D):
    c = (WZ + BZ) / 2 - 0.05
    d = WZ - BZ
    S.append(put(box("h_floor", (2 * HW, 0.04, d + 1.4), (0, -0.02, c - 0.6), M.floor), 1.6))
    S.append(put(box("h_ceil", (2 * HW, 0.06, d + 0.2), (0, HHALL + 0.03, c), M.ceil), 2.3))
    ar = 0.95
    arch_wall(S, -HW, HW, [(-4.55, ar, 1.75), (4.55, ar, 1.75)], BZ)
    for s in (-1, 1):
        S.append(box("dark", (2.3, HHALL, 0.04), (s * 4.55, HHALL / 2, BZ - 1.3), M.dark))
        for q in (-1, 1):
            S.append(put(box("tunnel", (0.05, HHALL, 1.1), (s * 4.55 + q * (ar + 0.03), HHALL / 2, BZ - 0.75), M.green), 1.8))
        S.append(put(box("h_side", (0.2, HHALL, d + 0.2), (s * (HW + 0.1), HHALL / 2, c), M.tile), 1.8))
        D += pillar(s * 3.1, -4.4) + bench(s * 1.9, -5.2)
        S.append(put(bbox("h_beam", (0.16, 0.2, d), (s * 3.1, HHALL - 0.1, c), M.cast, 0.01, 1)))
        # lamps: an enamel dish on a rod
        x, y, z = s * 2.4, 2.9, -3.4
        D += [cylinder("rod", 0.012, HHALL - y - 0.1, (x, (HHALL + y + 0.1) / 2, z), M.cast, verts=10), lathe("dish", [(0.04, 0.14), (0.06, 0.12), (0.11, 0.07), (0.23, 0.0), (0.24, -0.012), (0.23, -0.012), (0.1, 0.055), (0, 0.07)], (x, y, z), M.paint, 36)]
    S.append(put(bbox("h_crown", (2 * HW, 0.12, 0.1), (0, HHALL - 0.06, BZ + 0.05), M.ink, 0.02, 3)))
    D += gate(4.55, ar, 1.85, BZ - 0.1)             # one way out is shut; the other is dark
    # the shelf of time tables between the benches, and what people left
    D += [put(bbox("board", (1.34, 0.9, 0.05), (0, 1.42, BZ + 0.045), M.leaf, 0.012, 2), 1.0), bbox("board_in", (1.24, 0.8, 0.012), (0, 1.42, BZ + 0.072), M.ink, 0.002, 1)]
    for s in (-1, 1):
        D += [put(bbox("poster_f", (0.66, 0.9, 0.03), (s * 1.75, 1.95, BZ + 0.03), M.leaf, 0.008, 2), 1.0)]
        D.append(sheet("poster", [(s * 1.75 - 0.29, 1.54, BZ + 0.047), (s * 1.75 + 0.29, 1.54, BZ + 0.047), (s * 1.75 + 0.29, 2.36, BZ + 0.047), (s * 1.75 - 0.29, 2.36, BZ + 0.047)], [(0, 1, 2, 3)], M.oils[(s + 1) // 2], [(0, 0), (1, 0), (1, 1), (0, 1)]))
    # a suitcase that nobody came back for, a hat, an umbrella against the bench
    cs = [bbox("case", (0.56, 0.38, 0.19), (0, 0.19, 0), M.leather, 0.02, 3), tube("case_h", [(-0.07, 0.38, 0), (-0.06, 0.42, 0), (0.06, 0.42, 0), (0.07, 0.38, 0)], 0.01, M.leather2, 8)]
    for q in (-0.17, 0.17):
        cs += [bbox("strap", (0.035, 0.388, 0.196), (q, 0.19, 0), M.leather2, 0.004, 1), bbox("buckle", (0.045, 0.035, 0.008), (q, 0.3, 0.1), M.brass, 0.003, 1)]
    D.append(group(cs, (0.15, 0, -5.0), yaw=0.35, name="case"))
    D.append(lathe("hat", [(0.16, 0), (0.165, 0.006), (0.1, 0.014), (0.095, 0.03), (0.09, 0.1), (0.06, 0.115), (0, 0.108)], (-2.2, 0.477, -5.16), M.ink, 30))
    u = [lathe("um", [(0, 0), (0.004, 0.01), (0.012, 0.12), (0.035, 0.6), (0.02, 0.64), (0.008, 0.66), (0.008, 0.8)], (0, 0, 0), M.ink, 14), tube("um_h", [(0, 0.8, 0), (0, 0.86, 0), (0.03, 0.9, 0), (0.07, 0.885, 0), (0.08, 0.85, 0)], 0.009, M.leaf, 8)]
    o = group(u, (1.0, 0.0, -4.93), name="umbrella")
    o.rotation_euler = (math.radians(14), math.radians(6), 0)
    D.append(o)
    for k in range(16):                             # old tickets and a newspaper on the floor
        x, z = rnd.uniform(-2.6, 2.6), rnd.uniform(-5.0, -1.6)
        D.append(box("stub", (0.058, 0.0015, 0.032), (x, 0.002, z), rnd.choice(M.ticket), rnd.uniform(0, 3)))
    v, f, uv = [], [], []
    for j in range(7):
        for i in range(9):
            v.append((-1.1 + i * 0.05, 0.006 + 0.014 * abs(math.sin(i * 1.1 + j * 0.6)), -4.0 + j * 0.055 + 0.03 * i / 8))
            uv.append((i / 8, j / 6))
    for j in range(6):
        for i in range(8):
            a = j * 9 + i
            f.append((a, a + 9, a + 10, a + 1))
    D.append(sheet("paper", v, f, M.sheet, uv))


def counter(S, D, U):
    """The booth: wood round the window, the counter with its things, shelves of tickets."""
    t = 0.12
    def ww(n, w, h, x, y):
        S.append(put(box(n, (w, h, t), (x, y, WZ), M.leaf), 1.0, (x, y)))
    ww("bw_low", 2 * HW, Y0, 0, Y0 / 2)
    ww("bw_top", 2 * HW, HHALL - Y1, 0, (HHALL + Y1) / 2)
    for s in (-1, 1):
        ww("bw_side", BW + 0.08 - X0, Y1 - Y0, s * (BW + 0.08 + X0) / 2, (Y0 + Y1) / 2)
        ww("bw_far", HW - BW - 0.08, Y1 - Y0, s * (HW + BW + 0.08) / 2, (Y0 + Y1) / 2)
        for f in (-1, 1):                           # the frame of the window, on both faces
            D.append(put(bbox("f_post", (0.07, Y1 - Y0 + 0.14, 0.04), (s * (X0 + 0.02), (Y0 + Y1) / 2, WZ + f * (t / 2 + 0.01)), M.wood, 0.008, 2), 1.0))
        S.append(put(box("b_side", (0.08, BH, NZ - WZ), (s * (BW + 0.04), BH / 2, (NZ + WZ) / 2), M.paint), 1.2))
        for k in range(8):                          # boards up to the rail
            z = WZ + 0.15 + k * 0.3
            S.append(put(bbox("plank", (0.014, 0.96, 0.285), (s * (BW - 0.007), 0.5, z), M.leaf, 0.005, 1), 1.0, (k * 0.31, 0)))
        S.append(put(bbox("rail", (0.04, 0.06, NZ - WZ), (s * (BW - 0.02), 1.0, (NZ + WZ) / 2), M.wood, 0.01, 2), 1.0))
    for y, h in ((Y0 - 0.02, 0.05), (Y1 + 0.03, 0.08)):
        for f in (-1, 1):
            D.append(put(bbox("f_rail", (2 * X0 + 0.2, h, 0.05), (0, y, WZ + f * (t / 2 + 0.012)), M.wood, 0.008, 2), 1.0))
    S.append(put(box("b_back", (2 * BW, BH, 0.08), (0, BH / 2, NZ + 0.04), M.paint), 1.2))
    S.append(put(box("b_ceil", (2 * BW + 0.1, 0.05, NZ - WZ), (0, BH + 0.025, (NZ + WZ) / 2), M.ceil), 2.0))
    S.append(put(box("b_floor", (2 * BW, 0.03, NZ - WZ), (0, 0.0, (NZ + WZ) / 2), M.leaf), 1.0))
    for x in (-1.22, 1.22):                         # panels beside the window
        D.append(put(bbox("p_out", (0.6, 0.95, 0.02), (x, 1.62, WZ + t / 2 + 0.008), M.leaf, 0.006, 2), 1.0, (x, 0)))
        D.append(put(bbox("p_in", (0.46, 0.8, 0.03), (x, 1.62, WZ + t / 2 + 0.012), M.wood, 0.012, 2), 1.0, (x, 0.4)))
    # brass: the grille with a low arch to pass tickets through, a round mouthpiece
    zb = WZ + 0.02
    for i in [k - 3.5 for k in range(8)]:         # none in the middle: that is where it looks in
        low = Y0 + (0.15 if abs(i) <= 1 else 0.005)
        D.append(cylinder("bar", 0.0085, Y1 - low, (i * 0.215, (Y1 + low) / 2, zb), M.brass, verts=14))
        D.append(lathe("collar", [(0.0085, -0.02), (0.015, -0.012), (0.015, 0.012), (0.0085, 0.02)], (i * 0.215, Y0 + 0.26, zb), M.brass, 14))
        for q in (Y0 + 0.006, Y1 - 0.006):
            if q > 1.2 or abs(i) > 1:
                D.append(lathe("foot", [(0.018, -0.006), (0.018, 0.004), (0.0085, 0.012)], (i * 0.215, q, zb), M.brass, 14))
    D.append(bbox("g_rail", (2 * X0, 0.022, 0.014), (0, Y0 + 0.26, zb), M.brass, 0.004, 1))
    D.append(tube("g_arch", [(-0.24, Y0, zb), (-0.24, Y0 + 0.08, zb), (-0.2, Y0 + 0.13, zb), (-0.12, Y0 + 0.15, zb), (0.12, Y0 + 0.15, zb), (0.2, Y0 + 0.13, zb), (0.24, Y0 + 0.08, zb), (0.24, Y0, zb)], 0.008, M.brass, 10))
    # the blind, half rolled up, its cord and ring
    D += [cylinder("roll", 0.028, 2 * X0 + 0.04, (0, Y1 + 0.1, WZ + t / 2 + 0.06), M.blind, axis="x", verts=18), box("blind", (2 * X0 - 0.02, 0.1, 0.002), (0, Y1 + 0.03, WZ + t / 2 + 0.086), M.blind), bbox("b_bar", (2 * X0 - 0.02, 0.016, 0.012), (0, Y1 - 0.02, WZ + t / 2 + 0.086), M.wood, 0.004, 1), cylinder("cord", 0.0018, 0.16, (0.3, Y1 - 0.1, WZ + t / 2 + 0.086), M.sheet, verts=6)]
    D.append(tube("ring", [(0.3 + math.cos(a) * 0.014, Y1 - 0.194 + math.sin(a) * 0.014, WZ + t / 2 + 0.086) for a in [math.tau * k / 16 for k in range(17)]], 0.0022, M.brass, 6))
    # the counter
    cy, cz = Y0 - 0.02, WZ + 0.33
    S.append(put(bbox("counter", (2 * BW, 0.045, 0.54), (0, cy - 0.022, cz), M.leaf, 0.012, 3), 1.0, (0.2, 0.3)))
    S.append(put(box("c_front", (2 * BW, 0.9, 0.03), (0, 0.46, cz + 0.2), M.wood), 1.0))
    top = cy + 0.001
    D.append(bbox("felt", (0.44, 0.004, 0.28), (0, top + 0.002, cz + 0.12), M.felt, 0.002, 1))
    D.append(lathe("dish", [(0, 0), (0.07, 0), (0.085, 0.006), (0.095, 0.016), (0.09, 0.016), (0.07, 0.007), (0, 0.005)], (0, top, WZ + 0.19), M.brass, 36))
    for k in range(5):
        a = k * 1.7
        D.append(cylinder("coin", 0.011, 0.0018, (math.cos(a) * 0.03 * (k % 3), top + 0.007 + 0.0018 * (k % 2), WZ + 0.19 + math.sin(a) * 0.03), M.brass, verts=18))
    # a heavy ledger, a pen across it, an ink pot
    bk = [bbox("bk", (0.3, 0.022, 0.21), (0, 0.011, 0), M.leather, 0.004, 1)]
    for s in (-1, 1):
        v, f, uv = [], [], []
        for i in range(9):
            q = i / 8
            for z in (-0.1, 0.1):
                v.append((s * q * 0.143, 0.024 + 0.018 * math.sin(math.pi * min(1, q * 1.15)) * (1 - 0.5 * q), z))
                uv.append((q, z * 5 + 0.5))
        for i in range(8):
            f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) if s > 0 else (2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i))
        bk.append(sheet("page", v, f, M.sheet, uv))
        for j in range(7):
            bk.append(box("line", (0.1, 0.0004, 0.0018), (s * 0.073, 0.0415, -0.075 + j * 0.022), M.ink))
    D.append(group(bk, (-0.5, top, cz + 0.07), yaw=0.22, name="ledger"))
    D += [lathe("pot", [(0, 0), (0.028, 0), (0.03, 0.004), (0.03, 0.03), (0.016, 0.04), (0.018, 0.048), (0, 0.047)], (-0.8, top, cz - 0.05), M.ink, 24)]
    pen = tube("pen", [(-0.09, 0.05, 0), (0.0, 0.052, 0.01), (0.09, 0.056, 0.016)], 0.0035, M.leaf, 8)
    D.append(group([pen], (-0.47, top, cz + 0.06), yaw=0.5, name="pen"))
    # the date stamp machine: iron and brass
    st = [bbox("st", (0.12, 0.03, 0.2), (0, 0.015, 0), M.cast, 0.008, 2), bbox("st2", (0.07, 0.17, 0.06), (0, 0.11, -0.05), M.cast, 0.012, 2), bbox("st3", (0.075, 0.06, 0.15), (0, 0.18, 0.0), M.cast, 0.016, 3), tube("st_l", [(0, 0.2, 0.02), (0, 0.26, 0.06), (0, 0.28, 0.12)], 0.007, M.brass, 8),
          lathe("st_k", [(0, 0), (0.014, 0.004), (0.017, 0.015), (0.012, 0.027), (0, 0.03)], (0, 0.275, 0.12), M.ink, 16), bbox("st_p", (0.05, 0.02, 0.003), (0, 0.18, 0.077), M.brass, 0.001, 1)]
    D.append(group(st, (0.52, top, cz + 0.02), yaw=-0.35, name="stamp"))
    # an old telephone off its hook
    ph = [lathe("ph", [(0, 0), (0.07, 0), (0.075, 0.012), (0.06, 0.025), (0.02, 0.04), (0.014, 0.06), (0.013, 0.24), (0.02, 0.25), (0.02, 0.265), (0, 0.27)], (0, 0, 0), M.ink, 30), tube("ph_m", [(0, 0.25, 0), (0, 0.262, 0.04), (0, 0.262, 0.05)], 0.01, M.brass, 10),
          lathe("ph_c", [(0.012, 0), (0.016, 0.02), (0.034, 0.045), (0.036, 0.047), (0.0, 0.03)], (0, 0.262, 0.05), M.ink, 24, axis="z"), tube("ph_h", [(0, 0.17, 0), (-0.05, 0.175, 0), (-0.07, 0.19, 0.012)], 0.004, M.brass, 8)]
    D.append(group(ph, (0.98, top, cz - 0.06), yaw=-0.5, name="phone"))
    er = group([lathe("ear", [(0.0, 0), (0.017, 0.0), (0.014, 0.012), (0.012, 0.09), (0.02, 0.11), (0.028, 0.125), (0.026, 0.13), (0, 0.126)], (0, 0, 0), M.ink, 24)], name="ear")
    er.rotation_euler, er.location = (math.radians(84), 0, math.radians(50)), roomkit.T(1.12, top + 0.027, cz + 0.16)
    D.append(er)
    cord = [(0.95, top + 0.02, cz - 0.02), (0.9, top + 0.006, cz + 0.06), (0.97, top + 0.006, cz + 0.13), (1.06, top + 0.006, cz + 0.1), (1.12, top + 0.008, cz + 0.16)]
    D.append(tube("cord", cord, 0.003, M.ink, 6))
    # left: the rack with tickets to everywhere. right: keys, a calendar, a coat hook
    x = -BW + 0.07
    rz0, rz1, ry0, ry1 = -0.5, 0.55, 1.12, 2.1
    D.append(put(box("rk_b", (0.012, ry1 - ry0, rz1 - rz0), (-BW + 0.008, (ry0 + ry1) / 2, (rz0 + rz1) / 2), M.wood), 1.0))
    for k in range(8):
        D.append(put(bbox("rk_v", (0.12, ry1 - ry0, 0.012), (x, (ry0 + ry1) / 2, rz0 + (rz1 - rz0) * k / 7), M.leaf, 0.002, 1), 1.0))
    for j in range(6):
        y = ry0 + (ry1 - ry0) * j / 5
        D.append(put(bbox("rk_h", (0.125, 0.014, rz1 - rz0 + 0.012), (x, y, (rz0 + rz1) / 2), M.leaf, 0.002, 1), 1.0))
        if j < 5:
            for k in range(7):
                if rnd.random() < 0.16:
                    continue
                n, z, m = rnd.randint(5, 13), rz0 + (rz1 - rz0) * (k + 0.5) / 7, rnd.choice(M.ticket)
                D.append(bbox("stack", (0.075, 0.0115 * n, 0.1), (x - 0.01, y + 0.007 + 0.0057 * n, z), m, 0.0015, 1, rnd.uniform(-0.04, 0.04)))
                D.append(bbox("rk_l", (0.003, 0.016, 0.07), (x + 0.064, y, z), M.sheet, 0.001, 1))
    x = BW - 0.016
    D.append(put(bbox("key_b", (0.024, 0.42, 0.6), (x, 1.72, -0.12), M.leaf, 0.008, 2), 1.0))
    for j in range(2):
        for k in range(5):
            y, z = 1.85 - j * 0.2, -0.35 + k * 0.115
            D.append(tube("hook", [(x - 0.012, y, z), (x - 0.03, y - 0.004, z), (x - 0.034, y + 0.008, z)], 0.0022, M.brass, 6))
            if rnd.random() < 0.7:
                D += [tube("key", [(x - 0.028, y - 0.012 + math.cos(a) * 0.013, z + math.sin(a) * 0.013) for a in [math.tau * q / 12 for q in range(13)]], 0.002, M.steel, 6), bbox("key_s", (0.004, 0.06, 0.005), (x - 0.028, y - 0.055, z), M.steel, 0.001, 1), bbox("key_t", (0.003, 0.014, 0.016), (x - 0.028, y - 0.078, z + 0.007), M.steel, 0.001, 1)]
    D.append(bbox("cal", (0.006, 0.34, 0.24), (BW - 0.004, 1.7, 0.4), M.sheet, 0.002, 1))
    D.append(bbox("cal_r", (0.008, 0.07, 0.24), (BW - 0.005, 1.85, 0.4), M.ticket[0], 0.002, 1))
    for j in range(5):
        for k in range(7):
            D.append(box("cal_d", (0.0005, 0.012, 0.012), (BW - 0.0075, 1.78 - j * 0.045, 0.31 + k * 0.03), M.ink))


def build(tex):
    materials(tex)
    S, D, U = [], [], []
    hall(S, D)
    counter(S, D, U)
    for s in (-1, 1):
        U.append(lathe("bulb", [(0, -0.06), (0.03, -0.055), (0.048, -0.03), (0.048, -0.005), (0.026, 0.03), (0.018, 0.06), (0, 0.06)], (s * 2.4, 2.9, -3.4), M.bulb, 20))
    lamps = [light(f"lamp{s}", "POINT", 210, (0.86, 1.0, 0.9), (s * 2.4, 2.84, -3.4), size=0.07) for s in (-1, 1)]
    lamps.append(light("bounce", "AREA", 16, (0.9, 1.0, 0.92), (0, HHALL - 0.2, -3.4), size=8, size_y=3.5))
    lamps.append(light("inside", "AREA", 8, (1.0, 0.82, 0.6), (0, BH - 0.1, 0.1), size=2.2, size_y=1.2))
    places = [("school", 0.0, 2.62, BZ + 0.004, 0.0, 0.33, 0.0)]
    for x, y, k, s in ((-0.62, 2.86, "black", 0.1), (0.62, 2.86, "ship", 0.1)):
        places.append((k, x, y, BZ + 0.004, 0.0, s, 0.02))
    return {"room": S, "things": D, "unbaked": U, "lamps": lamps, "places": places}


LOOK = {"front": ((0, 1.32, 0.15), 0, 0.0), "left": ((0, 1.32, 0.15), 0.5, -0.12), "right": ((0, 1.32, 0.15), -0.5, -0.12), "hall": ((0, 1.6, -1.2), 0, 0.0)}

if __name__ == "__main__":
    roomkit.run("booth", build, LOOK, (-HW, HW, BZ, NZ), paths=[(-5, -2.7, 5, -2.7, 0.8)], grime=0.7)
