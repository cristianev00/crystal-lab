# hall.py  -  Floor 6, the hunt, part 1: the corridor with a door for every address.
# Run by scripts/assets/floor6-hall.sh:
#   Blender -b --factory-startup --python blender/floor6/hall.py -- --out blender/out/floor6 [--samples 160] [--px 4096]
#   ... -- --out blender/out/floor6 --look run,side,end,back,low      (only quick pictures)
#
# Fixed places (act2.js): 3.2 wide, 3.0 high, z 12 to -30; you run along x 0 from z 9 to -24.8, Felix a step before you at
# x 0.35; lamps at y 2.5, z 8 and then every 4.6 m, the last at -28.8; two doors in the end wall at x -0.85 and 0.85.
# The corridor is made of two bays (a, b), 4.6 m each round one lamp, that the game repeats: every bay has its own light,
# because the lamps go out behind you one by one. The torn way in and the end with the two doors are made once.
import argparse
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.path.dirname(HERE)
sys.path[:0] = [BLENDER, HERE]

import bpy  # noqa: E402
import mathutils  # noqa: E402
import numpy as np  # noqa: E402

import lobby  # noqa: E402
import station  # noqa: E402
import store  # noqa: E402
import trains  # noqa: E402
from lib import atmos, bake as LB, geo, markers, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material, world_uvs  # noqa: E402
from lobby import put, sheet  # noqa: E402
from store import M, copy, group, model, slab  # noqa: E402
from trains import tube  # noqa: E402

W, HH, Z0, END, BAY = 3.2, 3.0, 12.0, -30.0, 4.6
LAMPS = [8 - BAY * k for k in range(9)]
DW, DH = lobby.DW, lobby.DH
EX = 0.85                                          # the two doors at the end
rnd = random.Random(2304)
# what stands where in a bay: (wall, z from the lamp)
DOORS = {"a": ((-1, 0.95), (1, -0.95)), "b": ((-1, -0.75), (1, 0.85))}
PENDS = {"a": ((1, 0.75),), "b": ((-1, 1.0),)}


def runner_tex(path, px=1024, seed=8):
    """The hall carpet without an end: 1.3 m wide, 2.3 m long, worn through in the middle."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    u, v = np.abs(x - 0.5) * 1.3, y * 2.3
    col = np.full((px, px, 3), (0.25, 0.045, 0.04))
    d = np.abs(((x * 1.3 / 0.26) % 1) - 0.5) + np.abs(((v / 0.23) % 1) - 0.5)
    col[d < 0.3] = (0.15, 0.03, 0.035)
    col[d < 0.17] = (0.4, 0.29, 0.16)
    col[d < 0.09] = (0.09, 0.11, 0.19)
    e = 0.65 - u
    col[e < 0.16] = (0.07, 0.09, 0.16)
    z = np.abs(((v / 0.115) % 1) - 0.5) * 0.11
    col[(e < 0.13) & (e > 0.055) & (np.abs(e - 0.0925) < 0.0375 - z * 0.6)] = (0.37, 0.27, 0.15)
    for a in (0.16, 0.04):
        col[np.abs(e - a) < 0.006] = (0.4, 0.29, 0.16)
    wear = np.exp(-(u / 0.2) ** 2) * (0.6 + 0.5 * tx.noise(px, 90, rng))
    grey = col.mean(-1, keepdims=True) * np.array([1.2, 1.0, 0.8]) + 0.045
    col = col + (grey - col) * np.clip(wear, 0, 0.85)[..., None] * 0.8
    stain = np.clip(tx.noise(px, 70, rng) * 0.9 - 0.35, 0, 1)
    return tx.save(np.clip(col * (1 - 0.55 * stain[..., None]) * (1 + 0.12 * tx.noise(px, 1.5, rng)[..., None]), 0, 1), path)


def materials(tex):
    lobby.materials(tex)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    a = os.path.join(BLENDER, "assets")
    runner_tex(p("runner"))
    tx.tinted(os.path.join(a, "herringbone_parquet_Diffuse.jpg"), p("parquet"), (0.46, 0.38, 0.32), px=1024)
    tx.plaster(p("hceiling"), px=1024, seed=19, base=(0.3, 0.275, 0.235), stains=1.0)
    M.runner = material("hall_carpet", tex=p("runner"), gloss=0.97)
    M.floor = material("hall_parquet", tex=p("parquet"), gloss=0.3)
    M.ceil = material("hall_ceiling", tex=p("hceiling"), gloss=0.95)
    M.lath = material("hall_lath", (0.14, 0.1, 0.065), gloss=0.95)
    tx.plaster(p("bare"), px=1024, seed=23, base=(0.17, 0.145, 0.11), stains=1.0)
    M.bare = material("hall_bare", tex=p("bare"), gloss=0.95)
    M.glow = material("hall_glow", (1, 0.62, 0.28), emit=((1, 0.62, 0.28), 1.2), unbaked=1, emissive=1)


def wall(s):
    """Puts things on a side wall: at(distance along the corridor, y, width, height, thickness)."""
    def at(u, y, w, h, t, mat, name="dado", off=0.0, bev=0.005):
        return put(bbox(name, (t, h, w), (s * (W / 2 - t / 2 - off), y, u), mat, bev, 2), 1.0, (u * 0.7, y))
    return at


def doorway(leaf=True):
    """A doorway in a wall at z 0 that looks to +z, its middle at x 0: posts on blocks, a lintel, a window over the door."""
    P = []
    for s in (-1, 1):
        x = s * (DW / 2 + 0.07)
        P.append(put(bbox("post", (0.13, DH + 0.1, 0.075), (x, DH / 2 + 0.05, 0.0375), M.wood, 0.008, 2), 1.0, (s, 0)))
        P.append(put(bbox("block", (0.16, 0.26, 0.1), (x, 0.13, 0.05), M.wood, 0.01, 2), 1.0))
        for e in (-0.035, 0, 0.035):
            P.append(put(bbox("flute", (0.016, DH - 0.45, 0.014), (x + e, DH / 2 + 0.1, 0.08), M.leaf, 0.006, 2), 1.0))
    for w, h, y, t in ((1.28, 0.11, DH + 0.095, 0.09), (1.38, 0.03, DH + 0.165, 0.13), (1.32, 0.02, DH + 0.19, 0.1)):
        P.append(put(bbox("lintel", (w, h, t), (0, y, t / 2), M.wood, 0.008, 2), 1.0, (y, 0.2)))
    if leaf:
        for o in lobby.door(-1):
            if o.name.startswith(("b_", "split", "point")):
                bpy.data.objects.remove(o)
                continue
            o.location.x -= DW / 2
            o.location = o.location + mathutils.Vector(T(0, 0, 0.004))
            P.append(o)
        for s in (-1, 1):                          # the frame of the address plate
            P.append(bbox("pl", (0.37, 0.012, 0.012), (0, 1.6 + s * 0.052, 0.034), M.brass, 0.003, 1))
            P.append(bbox("pl", (0.012, 0.116, 0.012), (s * 0.185, 1.6, 0.034), M.brass, 0.003, 1))
        P.append(box("pl_back", (0.36, 0.1, 0.004), (0, 1.6, 0.029), M.dark))
    return P


def paper_strip(z, s, y0, y1, w):
    """Wallpaper that came off: bare plaster, and the strip hanging over."""
    x = s * (W / 2 - 0.003)
    edge = [(z - w / 2, y0), (z + w / 2, y0)]          # a torn edge, all the way round the top
    for k in range(1, 12):
        edge.append((z + w / 2 - rnd.uniform(0, 0.05), y0 + (y1 - 0.12 - y0) * k / 12))
    for k in range(9):
        edge.append((z + w / 2 - 0.03 - (w - 0.06) * k / 8, y1 - rnd.uniform(0, 0.13)))
    for k in range(11, 0, -1):
        edge.append((z - w / 2 + rnd.uniform(0, 0.05), y0 + (y1 - 0.12 - y0) * k / 12))
    ring = list(range(len(edge)))
    P = [sheet("bare", [(x, b, a) for a, b in edge], [ring[::-1] if s < 0 else ring], M.bare, [(a / 0.9, b / 0.9) for a, b in edge])]
    for k in range(7):                              # the laths show where the plaster fell out
        y = y0 + 0.12 + k * 0.045
        P.append(box("lath", (0.002, 0.026, w * (0.62 - 0.05 * abs(k - 3) + rnd.uniform(-0.05, 0.05))), (x - s * 0.001, y, z + rnd.uniform(-0.02, 0.02)), M.lath))
    n, v, f, uv = 14, [], [], []
    for j in range(n + 1):
        q = j / n
        a = q * 2.5
        yy, out = y0 + 0.02 - 0.26 * q * (0.4 + 0.6 * q) + 0.1 * math.sin(a) * (1 - q), 0.012 + 0.09 * math.sin(min(a, 2.2)) + 0.03 * q
        for i, e in enumerate((-1, 0, 1)):
            v.append((s * (W / 2 - out - 0.012 * (e == 0)), yy, z + e * w / 2 * (1 - 0.15 * q)))
            uv.append((0.5 + e * w / 1.8, yy / 0.9))
    for j in range(n):
        for i in range(2):
            a = j * 3 + i
            f += [(a, a + 1, a + 4, a + 3)]
    for flip in (0, 1):
        P.append(sheet("strip", v if not flip else [(p[0] + s * 0.0015, p[1], p[2]) for p in v], [tuple(reversed(q)) if flip else q for q in f], M.wall if not flip else M.paper, uv))
    return P


def bay(kind, z):
    """4.6 m of corridor round the lamp at z."""
    S, D, lo, hi = [], [], z - BAY / 2, z + BAY / 2
    S.append(put(box("floor", (W, 0.04, BAY), (0, -0.02, z), M.floor), 1.5, (0.2, 0.0)))
    S.append(put(box("ceil", (W, 0.06, BAY), (0, HH + 0.03, z), M.ceil), 2.3))
    for s in (-1, 1):
        at = wall(s)
        S.append(put(box("w_side", (0.1, HH, BAY), (s * (W / 2 + 0.05), HH / 2, z), M.wall), 0.92, (0.2, 0)))
        S.append(at(z, HH - 0.03, BAY, 0.06, 0.12, M.ceil, "cornice", 0, 0.012))
        S.append(at(z, HH - 0.085, BAY, 0.05, 0.07, M.ceil, "cornice", 0, 0.012))
        S.append(at(z, 2.42, BAY, 0.035, 0.03, M.wood, "rail"))
        dz = z + next(q for t, q in DOORS[kind] if t == s)
        a, b = dz - DW / 2 - 0.14, dz + DW / 2 + 0.14
        for u0, u1 in ((lo + 0.12, a), (b, hi - 0.12)):
            n = max(1, round((u1 - u0) / 0.62))
            lobby.panels(S, u0, u1, lambda u, y, w, h, t, k, at=at: S.append(at(u, y, w, h, t, M.wood)), n)
        # half a pillar at each end: where two bays meet it is one pillar
        for e, u in ((1, lo), (-1, hi)):
            for w, h, y, t in ((0.11, HH - 0.12, HH / 2 - 0.06, 0.1), (0.14, 0.3, 0.15, 0.13), (0.13, 0.05, 1.0, 0.12), (0.14, 0.09, 2.45, 0.14), (0.12, 0.04, 2.52, 0.12)):
                S.append(at(u + e * w / 2, y, w, h, t, M.wood, "pillar"))
        D.append(group(doorway(), (s * W / 2, 0, dz), yaw=-s * math.pi / 2, name="doorway"))
        if (kind, s) in (("a", 1), ("b", -1)):
            D.append(box("gap", (0.02, 0.012, DW - 0.02), (s * (W / 2 - 0.036), 0.008, dz), M.glow))
    # a beam over the two pillars, held by brackets
    for e, u in ((1, lo), (-1, hi)):
        S.append(put(bbox("beam", (W, 0.2, 0.12), (0, HH - 0.1, u + e * 0.06), M.wood, 0.01, 2), 1.0))
        S.append(put(bbox("beam2", (W, 0.04, 0.15), (0, HH - 0.21, u + e * 0.075), M.wood, 0.008, 2), 1.0))
        for s in (-1, 1):
            b = slab("bracket", [(0, 0), (0.34, 0), (0.33, -0.05), (0.2, -0.09), (0.11, -0.18), (0.08, -0.32), (0, -0.36)] if s < 0 else [(0, 0), (0, -0.36), (-0.08, -0.32), (-0.11, -0.18), (-0.2, -0.09), (-0.33, -0.05), (-0.34, 0)], -0.04, 0.04, M.wood, 0.008)
            b.location = T(s * (W / 2 - 0.09), HH - 0.23, u + e * 0.05)
            S.append(b)
    # the carpet, in waves where feet pushed it
    nx, nz, v, f, uv = 12, 46, [], [], []
    for j in range(nz + 1):
        q = j / nz
        fade = math.sin(math.pi * q)
        for i in range(nx + 1):
            x = (i / nx - 0.5) * 1.3
            y = 0.009 + fade * (0.016 * max(0, math.sin(q * 17 + x * (2 if kind == "a" else -3))) ** 6)
            v.append((x + fade * 0.02 * math.sin(q * 6 + (kind == "b")), y, lo + q * BAY))
            uv.append((i / nx, q * 2))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + nx + 1, a + nx + 2, a + 1))
    D.append(sheet("runner", v, f, M.runner, uv))
    for s in (-1, 1):
        D.append(box("r_edge", (0.004, 0.008, BAY), (s * 0.65, 0.004, z), M.dark))
    x = W / 2
    if kind == "a":                                 # a tall clock, a painting that hangs crooked, paper off the wall
        D.append(group(store.longcase(), (-x + 0.01, 0, z - 1.05), yaw=math.pi / 2, name="longcase"))
        D.append(lobby.picture(-x, 1.72, z - 0.28, 0.4, 0.52, M.oils[1], math.pi / 2))
        D += paper_strip(z + 1.6, 1, 1.35, 2.38, 0.5)
        for k in range(5):                          # letters nobody opened, pushed under a door
            D.append(box("letter", (0.1, 0.002, 0.16), (x - 0.3 - rnd.uniform(0, 0.16), 0.004 + 0.002 * k, z - 0.95 + rnd.uniform(-0.2, 0.2)), M.paper, rnd.uniform(-1.4, 1.4)))
    else:                                           # a chair pushed over, an oval mirror, a small table with a bell
        D.append(chair(x - 0.42, z - 1.1))
        D += mirror(x, 1.72, z - 0.75)
        D += table(-x + 0.17, z + 0.15)
        D += paper_strip(z - 1.75, -1, 1.5, 2.38, 0.42)
    return S, D


def chair(x, z):
    P = [put(bbox("seat", (0.42, 0.045, 0.4), (0, 0.45, 0), M.leaf, 0.012, 2), 1.0), bbox("cushion", (0.36, 0.035, 0.34), (0, 0.485, 0.005), M.seat, 0.015, 3)]
    for sx in (-1, 1):
        P.append(tube("leg", [(sx * 0.18, 0.43, 0.17), (sx * 0.185, 0.2, 0.18), (sx * 0.19, 0.0, 0.19)], 0.017, M.wood, 10))
        P.append(tube("back", [(sx * 0.18, 0.0, -0.2), (sx * 0.175, 0.45, -0.18), (sx * 0.17, 0.8, -0.2), (sx * 0.165, 1.02, -0.25)], 0.017, M.wood, 10))
        P.append(tube("rung", [(sx * 0.185, 0.2, 0.18), (sx * 0.178, 0.2, -0.19)], 0.009, M.wood, 8))
    for y, zz, h in ((0.98, -0.243, 0.1), (0.72, -0.197, 0.045)):
        P.append(put(bbox("slat", (0.34, h, 0.018), (0, y, zz), M.leaf, 0.006, 2), 1.0))
    for k in (-1, 0, 1):
        P.append(tube("spoke", [(k * 0.08, 0.73, -0.198), (k * 0.085, 0.94, -0.236)], 0.007, M.wood, 8))
    ob = group(P, name="chair")
    ob.rotation_euler = (math.radians(0), math.radians(90), math.radians(35))      # on its side
    ob.location = T(x, 0.2, z)
    bpy.context.view_layer.update()
    low = min((ob.matrix_world @ v.co).z for v in ob.data.vertices)
    ob.location.z -= low - 0.001
    far = max((ob.matrix_world @ v.co).x for v in ob.data.vertices)
    ob.location.x -= max(0, far - (W / 2 - 0.05))
    return ob


def mirror(x, y, z):
    pts = [(math.cos(a) * 0.26, math.sin(a) * 0.38) for a in [math.tau * k / 40 for k in range(40)]]
    g = [slab("m_glass", pts, 0.012, 0.016, M.silver), tube("m_rim", [(a * 1.07, b * 1.05, 0.02) for a, b in pts + pts[:1]], 0.024, M.gilt, 10), tube("m_rim2", [(a * 0.99, b * 0.99, 0.022) for a, b in pts + pts[:1]], 0.007, M.gilt, 8)]
    for k in range(7):                              # broken from one point
        a = k * math.tau / 7 + 0.3
        g.append(tube("crack", [(0.06, 0.08, 0.0165), (0.06 + math.cos(a) * 0.07, 0.08 + math.sin(a) * 0.08, 0.0165), (0.06 + math.cos(a + 0.25) * 0.15, 0.08 + math.sin(a + 0.25) * 0.17, 0.0165)], 0.0009, M.paper, 5))
    return [group(g, (x, y, z), yaw=-math.pi / 2, name="mirror")]


def table(x, z):
    P = [put(bbox("t_top", (0.3, 0.028, 0.62), (x, 0.76, z), M.cream, 0.008, 3), 1.0), put(bbox("t_frieze", (0.26, 0.09, 0.56), (x, 0.7, z), M.wood, 0.006, 2), 1.0)]
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.append(lathe("t_leg", [(0.012, 0), (0.016, 0.03), (0.011, 0.06), (0.017, 0.4), (0.022, 0.6), (0.014, 0.63), (0.02, 0.66)], (x + sx * 0.1, 0, z + sz * 0.24), M.wood, 14))
    t = 0.775
    P += [lathe("bell", [(0, 0), (0.045, 0), (0.045, 0.006), (0.04, 0.01), (0.036, 0.03), (0.016, 0.042), (0.006, 0.045), (0.007, 0.054), (0, 0.056)], (x + 0.03, t, z + 0.17), M.brass, 24),
          lathe("candle", [(0, 0), (0.055, 0), (0.058, 0.008), (0.02, 0.02), (0.012, 0.04), (0.018, 0.08), (0.01, 0.12), (0.02, 0.16), (0.02, 0.17), (0, 0.17)], (x, t, z - 0.2), M.brass, 24), cylinder("wax", 0.011, 0.07, (x, t + 0.2, z - 0.2), M.paper, verts=14)]
    return P


def end():
    """The last 3.5 m: a wall with two doors, as alike as two doors can be."""
    z1, S, D = LAMPS[7] - BAY / 2, [], []
    c, d = (END + z1) / 2, z1 - END
    S.append(put(box("floor", (W, 0.04, d), (0, -0.02, c), M.floor), 1.5))
    S.append(put(box("ceil", (W, 0.06, d), (0, HH + 0.03, c), M.ceil), 2.3))
    for s in (-1, 1):
        at = wall(s)
        S.append(put(box("w_side", (0.1, HH, d), (s * (W / 2 + 0.05), HH / 2, c), M.wall), 0.92))
        S += [at(c, HH - 0.03, d, 0.06, 0.12, M.ceil, "cornice", 0, 0.012), at(c, HH - 0.085, d, 0.05, 0.07, M.ceil, "cornice", 0, 0.012), at(c, 2.42, d, 0.035, 0.03, M.wood, "rail")]
        lobby.panels(S, END, z1 - 0.12, lambda u, y, w, h, t, k, at=at: S.append(at(u, y, w, h, t, M.wood)), 5)
        for w, h, y, t in ((0.11, HH - 0.12, HH / 2 - 0.06, 0.1), (0.14, 0.3, 0.15, 0.13), (0.13, 0.05, 1.0, 0.12), (0.14, 0.09, 2.45, 0.14), (0.12, 0.04, 2.52, 0.12)):
            S.append(at(z1 - w / 2, y, w, h, t, M.wood, "pillar"))
    S.append(put(bbox("beam", (W, 0.2, 0.12), (0, HH - 0.1, z1 - 0.06), M.wood, 0.01, 2), 1.0))
    e = DW / 2 + 0.005
    for x0, x1, y0, y1 in ((-W / 2, -EX - e, 0, HH), (-EX + e, EX - e, 0, HH), (EX + e, W / 2, 0, HH), (-EX - e, -EX + e, DH + 0.02, HH), (EX - e, EX + e, DH + 0.02, HH)):
        S.append(put(box("w_far", (x1 - x0, y1 - y0, 0.12), ((x0 + x1) / 2, (y0 + y1) / 2, END - 0.06), M.wall), 0.92, (0.2, 0)))
    S.append(put(bbox("cornice", (W, 0.06, 0.12), (0, HH - 0.03, END + 0.06), M.ceil, 0.012, 2)))
    for s in (-1, 1):
        S.append(box("behind", (1.4, HH, 0.04), (s * EX, HH / 2, END - 1.3), M.dark))
        S.append(box("behind", (0.04, HH, 1.2), (s * 1.6, HH / 2, END - 0.72), M.dark))
        for q, (y, u0, ln) in enumerate(((1.5, 0.35, 1.7), (1.95, 1.1, 1.2))):        # something went along here with its fingers on the wall
            for k in range(4):
                v = [(END + u0 + ln * (1 - t) + 0.03 * k, y + k * 0.042 + 0.05 * math.sin(t * 2.6 + q) - 0.1 * t) for t in [j / 12 for j in range(13)]]
                wd = [0.0035 * math.sin(math.pi * min(1, 0.06 + j / 12)) + 0.0006 for j in range(13)]
                x = s * (W / 2 - 0.0025)
                pts = [(x, b + e, a) for (a, b), e in zip(v, wd)] + [(x, b - e, a) for (a, b), e in zip(v[::-1], wd[::-1])]
                D.append(sheet("scratch", pts, [list(range(26)), list(range(26))[::-1]], M.lath, [(0, 0)] * 26))
        D.append(group(doorway(False), (s * EX, 0, END), name="doorway"))
    lobby.panels(S, -0.21, 0.21, lambda u, y, w, h, t, k: S.append(put(bbox("dado", (w, h, t), (u, y, END + t / 2), M.wood, 0.005, 2), 1.0)), 1)
    nx, nz, v, f, uv = 12, 26, [], [], []           # the carpet runs out in threads
    for j in range(nz + 1):
        for i in range(nx + 1):
            v.append(((i / nx - 0.5) * 1.3, 0.009, z1 - j / nz * 2.4))
            uv.append((i / nx, -j / nz * 2.4 / 2.3))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    D.append(sheet("runner", v, f, M.runner, uv))
    for k in range(60):
        D.append(box("fringe", (0.005, 0.003, rnd.uniform(0.04, 0.12)), (-0.64 + k * 1.28 / 59, 0.005, z1 - 2.44), M.paper, rnd.uniform(-0.4, 0.4)))
    leaves = {}
    for s, nm in ((-1, "door_left"), (1, "door_right")):
        P = []
        for o in lobby.door(s):
            if o.name.startswith(("b_", "split", "point")):
                bpy.data.objects.remove(o)
            else:
                P.append(o)
        cx = -s * DW / 2
        for q in (-1, 1):
            P.append(bbox("pl", (0.37, 0.012, 0.012), (cx, 1.6 + q * 0.052, 0.03), M.brass, 0.003, 1))
            P.append(bbox("pl", (0.012, 0.116, 0.012), (cx + q * 0.185, 1.6, 0.03), M.brass, 0.003, 1))
        P.append(box("pl_back", (0.36, 0.1, 0.004), (cx, 1.6, 0.026), M.dark))
        at = (s * (EX + DW / 2), 0, END + 0.035)
        for o in P:
            if not o.data.uv_layers:
                world_uvs(o, 1.0)
            o.location = o.location + mathutils.Vector(T(*at))
        leaves[nm] = (P, at)
    return S, D, leaves


def start():
    """Where you came in: the double door is torn out of its frame, and behind it there is nothing."""
    z0, S, D = LAMPS[0] + BAY / 2, [], []
    c, d = (Z0 + z0) / 2, Z0 - z0
    S.append(put(box("floor", (W, 0.04, d), (0, -0.02, c), M.floor), 1.5))
    S.append(put(box("ceil", (W, 0.06, d), (0, HH + 0.03, c), M.ceil), 2.3))
    for s in (-1, 1):
        S.append(put(box("w_side", (0.1, HH, d), (s * (W / 2 + 0.05), HH / 2, c), M.wall), 0.92))
        at = wall(s)
        lobby.panels(S, z0 + 0.12, Z0, lambda u, y, w, h, t, k, at=at: S.append(at(u, y, w, h, t, M.wood)), 2)
        S.append(put(box("w_near", (W / 2 - 1.0, HH, 0.1), (s * (W / 2 + 1.0) / 2, HH / 2, Z0 + 0.05), M.wall), 0.92))
        S.append(put(bbox("n_post", (0.14, 2.72, 0.16), (s * 1.0, 1.36, Z0 - 0.02), M.wood, 0.012, 2)))
        leaf = [put(bbox("n_leaf", (0.86, 2.5, 0.05), (0, 1.25, 0), M.leaf, 0.006, 1), 0.9)]
        for y, h in ((0.6, 0.85), (1.72, 1.05)):
            leaf.append(put(bbox("n_panel", (0.6, h, 0.02), (0, y, -0.03), M.leaf, 0.009, 2), 0.9))
        for k in range(9):
            o = slab("split", [(-0.006, -0.2), (0.005, -0.12), (0.004, 0.22), (-0.005, 0.15)], 0, 0.002, M.dark)
            o.rotation_euler.y, o.location = rnd.uniform(-0.5, 0.5), T(rnd.uniform(-0.35, 0.35), rnd.uniform(0.4, 2.2), -0.043)
            leaf.append(o)
        g = group(leaf, name="torn")
        g.rotation_euler = (math.radians(9), math.radians(s * -7), math.radians(s * 62))
        g.location = T(s * 1.2, 0.03, Z0 - 0.42)
        bpy.context.view_layer.update()
        out = max(abs((g.matrix_world @ v.co).x) for v in g.data.vertices)
        g.location.x -= s * max(0, out - (W / 2 - 0.03))
        D.append(g)
    S.append(put(box("w_top", (2.0, HH - 2.66, 0.1), (0, (HH + 2.66) / 2, Z0 + 0.05), M.wall), 0.92))
    S.append(put(bbox("n_lintel", (2.2, 0.14, 0.18), (0, 2.7, Z0 - 0.03), M.wood, 0.012, 2)))
    for k in range(22):
        D.append(put(bbox("splinter", (rnd.uniform(0.01, 0.03), 0.012, rnd.uniform(0.08, 0.4)), (rnd.uniform(-1.2, 1.2), 0.012 + 0.002 * k % 0.02, Z0 - rnd.uniform(0.2, 1.5)), M.leaf, 0.002, 1, rnd.uniform(0, 3)), 0.8))
    v = [(-0.65, 0.009, z0), (0.65, 0.009, z0), (0.65, 0.009, Z0), (-0.65, 0.009, Z0)]
    D.append(sheet("runner", v, [(3, 2, 1, 0)], M.runner, [(0, 0), (1, 0), (1, 0.74), (0, 0.74)]))
    return S, D


def hang(K, kind):
    """The clocks of one bay, high on the walls: [(kind, wall, z from the lamp, y, size, tilt)]."""
    out, taken = [], {-1: [], 1: []}
    for s, z in DOORS[kind]:
        taken[s].append((z - 0.72, z + 0.72, 0, 2.34))
    for s, z in PENDS[kind]:
        taken[s].append((z - 0.26, z + 0.26, 0, 2.7))
        out.append(("regulator", s, z, 1.95, 1.0, 0.0))
    if kind == "a":
        taken[-1] += [(-1.35, -0.74, 0, 2.4), (-0.56, 0.0, 1.35, 2.1)]
        taken[1] += [(1.3, 1.9, 0, 2.45)]
        out.append(("ship", -1, -1.05, 1.82, 0.135, 0.0))
    else:
        taken[1] += [(-1.08, -0.42, 1.2, 2.25)]
        taken[-1] += [(-2.0, -1.5, 0, 2.45)]
    # few in each stretch, with bare wall between them
    for size, most in ((0.15, 2), (0.11, 3), (0.08, 4)):
        n = 0
        for _ in range(900):
            if n == most:
                break
            k, s = rnd.choice(("ship", "school", "octagon", "black", "cuckoo")), rnd.choice((-1, 1))
            q = size * rnd.uniform(0.9, 1.1)
            _, hw, dn, up = K[k]
            u, v = rnd.uniform(-BAY / 2 + 0.16 + hw * q, BAY / 2 - 0.16 - hw * q), rnd.uniform(1.15 + dn * q, HH - 0.13 - up * q)
            if v - dn * q < 2.39 < v + up * q:
                continue
            if all(u + hw * q + 0.12 < a or u - hw * q - 0.12 > b or v + up * q + 0.08 < c or v - dn * q - 0.08 > d for a, b, c, d in taken[s]):
                taken[s].append((u - hw * q, u + hw * q, v - dn * q, v + up * q))
                out.append((k, s, u, v, q, rnd.uniform(-0.05, 0.05)))
                n += 1
    return out


def place(c, z):
    k, s, u, y, size, tilt = c
    off = 0.104 if k == "regulator" else 0.292 if (k == "ship" and size == 0.135 and abs(y - 1.82) < 1e-6) else 0.002
    return (k, s * (W / 2 - off), y, z + u, -s * math.pi / 2, size, tilt)


def light(z, U, D):
    lobby.LAMP, lobby.HH = (0.0, 2.5, z), HH
    n = len(U)
    lamp, fill, under = lobby.lights(U, D)
    bpy.data.objects.remove(under)
    lamp.data.energy, fill.data.energy, fill.data.size, fill.data.size_y = 290, 4, 2.4, 3.6
    fill.location = T(0, HH - 0.25, z)
    return [lamp, fill]


LOOK = {"run": ((0, 1.55, -15.6), 0, 0.0), "side": ((-0.5, 1.55, -18.2), -0.9, -0.1), "left": ((0.6, 1.55, -18.2), 0.95, -0.12), "end": ((0, 1.55, -24.8), 0, 0.0), "back": ((0, 1.55, 7.6), math.pi, -0.02), "low": ((0.5, 1.5, -22.6), -1.05, -0.3), "b": ((0.5, 1.5, -22.2), 0.9, -0.1)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=160)
    ap.add_argument("--px", type=int, default=4096)
    ap.add_argument("--look", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), "hall")
    tex = os.path.join(out, "tex")
    os.makedirs(tex, exist_ok=True)
    geo.reset()
    markers.reset()
    atmos.reset()
    materials(tex)
    K = store.kinds()
    models = {k: model(v[0], f"clock_{k}") for k, v in K.items()}
    models["regulator"] = model(store.regulator(), "clock_regulator")
    models["pendulum"] = model(store.pendulum(), "clock_pendulum")
    HANG = {k: hang(K, k) for k in "ab"}
    kinds = ["ab"[k % 2] for k in range(8)]
    real = {"a": 6, "b": 7}                         # the bays that are baked; the others are copies of them
    U, lamps, extra, parts = [], [], [], {}
    for k, i in real.items():
        S, D = bay(k, LAMPS[i])
        lamps += light(LAMPS[i], U, D)
        parts[f"hall_{k}"] = (S, D)
    S, D, leaves = end()
    lamps += light(LAMPS[8], U, D)
    parts["hall_end"] = (S, D)
    parts["hall_start"] = start()
    for m in bpy.data.materials:
        n = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        if n and "gloss" not in m:
            m["gloss"] = round(float(n.inputs["Roughness"].default_value), 3)
    obs = {}
    for nm, (S, D) in parts.items():
        for o in S + D:
            if not o.data.uv_layers:
                world_uvs(o, 1.0)
        glow = [o for o in D if o.data.materials and o.data.materials[0].name == "hall_glow"]
        obs[nm] = [geo.join(S, nm), geo.join([o for o in D if o not in glow], nm + "_things")]
        if glow:
            g = geo.join(glow, nm + "_glow")
            obs[nm].append(g)
    doors = [geo.join(P, nm) for nm, (P, _) in leaves.items()]
    for i, k in ((0, "a"), (1, "b"), (4, "a"), (5, "b")):      # neighbours: they give light and are seen in the pictures
        for o in obs[f"hall_{k}"]:
            c = geo.link(bpy.data.objects.new("again", o.data))
            c.matrix_world = mathutils.Matrix.Translation(T(0, 0, LAMPS[i] - LAMPS[real[k]])) @ o.matrix_world
            extra.append(c)
        lamps += light(LAMPS[i], U, extra)
    places = [place(c, LAMPS[i]) for i, k in enumerate(kinds) for c in HANG[k]]
    places.append(("black", 0.0, 1.78, END + 0.002, 0.0, 0.145, 0.0))     # between the two doors
    pend = [p for p in places if p[0] == "regulator"]
    copies = [copy(models[k], *q) for k, *q in places] + [copy(models["pendulum"], x, y, z, turn, 1.0) for _, x, y, z, turn, *_ in pend]
    for o in models.values():
        o.hide_render = True
    print("CLOCKS", len(places))
    w = bpy.context.scene.world or bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    if a.look:
        store.LOOK = LOOK
        for q in a.look.split(","):
            store.look(q, out)
        return
    atmos.configure(bounds=(-W / 2, W / 2, END, Z0), grime=0.7, wet=0.0, bounces=5, ao=(0.35, 0.6), paths=[(0, 12, 0, -29, 0.6)])
    for o in U + [o for q in obs.values() for o in q[2:]]:
        o.hide_render = True
    far = {nm: q[:2] for nm, q in obs.items()}
    r, t = LB.cull_hidden([o for q in far.values() for o in q])
    print(f"CULL {r} of {t}")
    sets = ((far["hall_a"], "hall_a", a.px), (far["hall_b"], "hall_b", a.px), (far["hall_end"] + doors + far["hall_start"], "hall_ends", a.px))
    for n, (q, nm, px) in enumerate(sets):
        LB._split_materials(q, "_" + "abc"[n])
        LB.lightmap_uvs(q, 0.0015)
    for q, nm, px in sets:
        f = station.dust(q, px, a.samples, True)
        im = np.minimum(LB.denoise(LB._bake_array(q, nm, px, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))[..., :3] * f[..., None], 2.6)
        LB.attach_lightmap(q, LB._save_lightmap(im, f"{nm}_lightmap", out))
        print(f"TIME baked {nm}, 99% {float(np.percentile(im, 99)):.2f}", flush=True)
    r3 = lambda q: [v if isinstance(v, str) else round(v, 4) for v in q]  # noqa: E731
    plates = [(s * (W / 2 - 0.0375), 1.6, LAMPS[i] + z, -s * math.pi / 2) for i, k in enumerate(kinds) for s, z in DOORS[k]]
    with open(os.path.join(out, "hall.json"), "w") as f:
        json.dump({"lamps": [r3((0, 2.5, z)) for z in LAMPS], "clocks": [r3(p) for p in places], "plates": [r3(p) for p in plates],
                   "bays": {f"hall_{k}": [round(LAMPS[i] - LAMPS[real[k]], 4) for i, q in enumerate(kinds) if q == k] for k in real}}, f)
    for o, (_, at) in zip(doors, leaves.values()):
        o.data.transform(o.matrix_world)
        o.matrix_world.identity()
        o.data.transform(mathutils.Matrix.Translation(-mathutils.Vector(T(*at))))
    keep = {o for q in obs.values() for o in q} | set(doors)
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o)
    for o in keep:
        o.hide_render = False
        print("PART", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "hall.blend"), compress=True)
    LB.export(os.path.join(out, "hall.glb"), os.path.join(out, "hall.stats.json"))


if __name__ == "__main__":
    main()
