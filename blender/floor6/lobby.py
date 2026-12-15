# lobby.py  -  Floor 6, room 4: the cold entrance hall with the two doors that change places.
# Run by scripts/assets/floor6-lobby.sh:
#   Blender -b --factory-startup --python blender/floor6/lobby.py -- --out blender/out/floor6 [--samples 160] [--px 4096]
#   ... -- --out blender/out/floor6 --look front,left,right,doors      (only quick pictures)
#
# Fixed places (act2.js): the hall is 5.2 wide, 3.2 high, z 2.4 to -2.6; doors 0.95 x 2.1 at x -0.95 (yours, hinge on its left)
# and x 0.95 (the Keeper's, hinge on its right), their middle at z -2.52; over each a brass plate at y 2.55 that the game
# paints and spins. The real Felix stands at (-2.0, -1.7); you stand at (0, 0.35) and run out through the left door.
# The kinds of clock come from store.glb; lobby.json says where they hang.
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

import station  # noqa: E402
import store  # noqa: E402
import trains  # noqa: E402
from lib import atmos, bake as LB, geo, markers, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material, world_uvs  # noqa: E402
from store import M, copy, group, model, slab  # noqa: E402
from trains import tube  # noqa: E402

W, HH, Z0, Z1 = 5.2, 3.2, 2.4, -2.6
DX, DW, DH, DZ = 0.95, 0.95, 2.1, Z1 + 0.11        # doors: middle, size, the hinge's z
LAMP = (0.0, 2.55, -0.9)
DADO = 1.0
rnd = random.Random(2312)


def wallpaper(path, px=1024, seed=5):
    """Old damask: a leaf-and-flower figure in a half drop, faded stripes, damp from above, edges of sheets coming loose."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    k = np.zeros((px, px))
    for dx, dy in ((0.25, 0.25), (0.75, 0.75)):
        u, v = ((x - dx + 0.5) % 1 - 0.5) * 2, ((y - dy + 0.5) % 1 - 0.5) * 2
        r, a = np.hypot(u * 1.35, v), np.arctan2(v, u * 1.35)
        petal = np.abs(np.cos(a * 4)) ** 0.7 * 0.3 + 0.1
        k = np.maximum(k, (r < petal) * 1.0 - (r < petal * 0.72) * 0.55 + (r < petal * 0.4) * 0.5)
        edge = 0.47 + 0.035 * np.cos(a * 16)
        k = np.maximum(k, np.exp(-((r - edge) / 0.02) ** 2) * 0.9)
        for s in (-1, 1):                           # two curling stems
            w = np.abs(u - s * (0.13 + 0.16 * np.sin(v * 5.5)))
            k = np.maximum(k, np.exp(-(w / 0.02) ** 2) * 0.7 * (np.abs(v) < 0.7))
    weave = 1 + 0.03 * np.sin(x * px * 1.1) + tx.noise(px, 2, rng) * 0.04
    a, b = np.array([0.1, 0.19, 0.225]), np.array([0.17, 0.27, 0.285])
    col = a + (b - a) * np.clip(k, 0, 1)[..., None]
    col *= weave[..., None] * (1 + tx.noise(px, 150, rng)[..., None] * 0.14)
    damp = np.clip(tx.noise(px, 90, rng) * 0.7 - 0.25, 0, 1)
    col = col * (1 - 0.5 * damp[..., None]) + np.array([0.11, 0.085, 0.05]) * 0.5 * damp[..., None]
    for s in (0.0, 0.5):
        col *= (1 - 0.35 * np.exp(-((x - s - 0.003 * np.sin(y * 30)) / 0.0016) ** 2))[..., None]
    return tx.save(np.clip(col, 0, 1), path)


def marble(path, base, vein, px=1024, seed=1):
    rng = np.random.default_rng(seed)
    n = tx.noise(px, 140, rng) + tx.noise(px, 50, rng) * 0.5 + tx.noise(px, 16, rng) * 0.22
    m = tx.noise(px, 90, rng) + tx.noise(px, 26, rng) * 0.4
    k = np.exp(-(n / 0.05) ** 2) * 0.8 + np.exp(-(m / 0.025) ** 2) * 0.5
    col = np.array(base) * (1 + tx.noise(px, 200, rng)[..., None] * 0.12)
    col = col + (np.array(vein) - col) * np.clip(k, 0, 1)[..., None] * 0.55
    return tx.save(np.clip(col * (1 - 0.2 * np.clip(tx.noise(px, 60, rng), 0, 1)[..., None]), 0, 1), path)


def carpet(path, w=512, h=2048, seed=3):
    """A hall runner, 1.3 x 5.2 m: deep red, a dark blue border, small lozenges; worn pale where people walk."""
    px = h
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    u, v = np.abs(x - 0.5) * 1.3, y * 5.2          # metres
    col = np.full((px, px, 3), (0.27, 0.05, 0.045))
    d = np.abs(((x * 1.3 / 0.26) % 1) - 0.5) + np.abs(((v / 0.26) % 1) - 0.5)
    col[(d < 0.3)] = (0.16, 0.035, 0.04)
    col[(d < 0.17)] = (0.42, 0.31, 0.17)
    col[(d < 0.09)] = (0.1, 0.12, 0.2)
    e = np.minimum(0.65 - u, np.minimum(v, 5.2 - v))
    col[e < 0.16] = (0.08, 0.1, 0.17)
    z = np.abs(((np.where(0.65 - u < np.minimum(v, 5.2 - v), v, x * 1.3) / 0.11) % 1) - 0.5) * 0.11
    col[(e < 0.13) & (e > 0.055) & (np.abs(e - 0.0925) < 0.0375 - z * 0.6)] = (0.4, 0.29, 0.16)
    for a in (0.16, 0.04):
        col[np.abs(e - a) < 0.006] = (0.42, 0.31, 0.17)
    wear = np.exp(-(u / 0.2) ** 2) * (0.55 + 0.45 * tx.noise(px, 90, rng))
    grey = col.mean(-1, keepdims=True) * np.array([1.15, 1.0, 0.85]) + 0.05
    col = col + (grey - col) * np.clip(wear, 0, 0.75)[..., None] * 0.7
    return tx.save(np.clip(col * (1 + 0.12 * tx.noise(px, 1.5, rng)[..., None]), 0, 1), path)


def night(path, seed=1, px=512, kind=0):
    """A small dark oil painting: hills and a moon, or a lit window in snow."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    col = np.array([0.05, 0.07, 0.1]) + np.array([0.12, 0.12, 0.1]) * y[..., None]
    r = np.hypot(x - 0.68, y - 0.24)
    col += np.array([0.5, 0.47, 0.36]) * (r < 0.05)[..., None] + np.array([0.12, 0.12, 0.1]) * np.exp(-(r / 0.16) ** 2)[..., None]
    for k in range(4):
        h = 0.5 + k * 0.11 + 0.07 * np.sin(x * (5 + k * 3) + k * 2 + seed) + tx.noise(px, 40, rng) * 0.02
        col = np.where((y > h)[..., None], np.array([0.06, 0.07, 0.055]) * (1 - k * 0.17) + (0.1 * (kind == 1)), col)
    if kind == 1:
        house = (np.abs(x - 0.36) < 0.13) & (y > 0.5) & (y < 0.72) | (y > 0.5 - (0.15 - np.abs(x - 0.36)) * 0.8) & (y < 0.52) & (np.abs(x - 0.36) < 0.15)
        col[house] = (0.03, 0.025, 0.025)
        col[(np.abs(x - 0.38) < 0.025) & (np.abs(y - 0.61) < 0.035)] = (0.75, 0.48, 0.15)
    col *= (1 + tx.noise(px, 3, rng) * 0.12)[..., None]
    crack = np.abs(tx.noise(px, 12, rng)) < 0.005
    col[crack] *= 0.7
    return tx.save(np.clip(col * np.array([2.5, 2.25, 1.8]), 0, 1), path)


def materials(tex):
    store.materials(tex)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    a = os.path.join(BLENDER, "assets")
    wallpaper(p("damask"))
    marble(p("black"), (0.045, 0.045, 0.05), (0.3, 0.29, 0.27), seed=2)
    marble(p("cream"), (0.52, 0.48, 0.4), (0.25, 0.2, 0.15), seed=3)
    carpet(p("carpet"))
    night(p("oil1"), 4, kind=0)
    night(p("oil2"), 9, kind=1)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("mahogany"), (0.95, 0.98, 0.86), px=1024)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("leaf"), (1.15, 1.14, 0.96), px=1024)
    tx.plaster(p("ceiling2"), px=1024, seed=13, base=(0.36, 0.34, 0.3), stains=0.8)
    M.wall = material("lobby_damask", tex=p("damask"), gloss=0.8)
    M.black = material("lobby_black", tex=p("black"), gloss=0.16)
    M.cream = material("lobby_cream", tex=p("cream"), gloss=0.2)
    M.runner = material("lobby_carpet", tex=p("carpet"), gloss=0.97)
    M.oils = [material(f"lobby_oil{k}", tex=p(f"oil{k}"), gloss=0.35) for k in (1, 2)]
    M.wood = material("lobby_wood", tex=p("mahogany"), gloss=0.32)
    M.leaf = material("lobby_leaf", tex=p("leaf"), gloss=0.26)
    M.ceil = material("lobby_ceiling", tex=p("ceiling2"), gloss=0.95)
    M.gilt = material("lobby_gilt", (0.25, 0.155, 0.05), gloss=0.4, shine=0.5)
    M.silver = material("lobby_silver", (0.022, 0.026, 0.028), gloss=0.1, shine=1.0)
    M.leather = material("lobby_leather", (0.13, 0.062, 0.03), gloss=0.5)
    M.leather2 = material("lobby_leather2", (0.045, 0.05, 0.06), gloss=0.5)
    M.seat = material("lobby_seat", (0.16, 0.028, 0.03), gloss=0.95)
    M.lampglass = material("lobby_glass", (0.05, 0.05, 0.05), alpha=0.2, unbaked=1, gloss=0.05)


def sheet(name, v, f, mat, uv):
    """A thin surface seen from one side, with a picture position for every point."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([T(*p) for p in v], [], f)
    me.materials.append(mat)
    lay = me.uv_layers.new(name="UVMap")
    for lp in me.loops:
        lay.data[lp.index].uv = uv[lp.vertex_index]
    return geo.link(bpy.data.objects.new(name, me))


def put(ob, size=1.1, off=(0, 0)):
    world_uvs(ob, size, offset=off)
    m = ob.data.materials[0].name if ob.data.materials else ""
    d = ob.dimensions
    if m.endswith(("_wood", "_leaf", "_easel")) and d.z > 1.2 * max(d.x, d.y):     # the grain runs along the piece
        for q in ob.data.uv_layers[0].data:
            q.uv = (q.uv[1], q.uv[0])
    return ob


def panels(S, a, b, at, n):
    """Panelling along a wall: at(centre, y, width, height, depth) puts one piece."""
    st = (b - a) / n
    for h, y, d in ((0.18, 0.09, 0.04), (0.08, 0.22, 0.026), (0.1, DADO - 0.07, 0.026)):
        at((a + b) / 2, y, b - a, h, d, 0)
    at((a + b) / 2, DADO, b - a, 0.05, 0.07, 1)
    at((a + b) / 2, DADO - 0.035, b - a, 0.025, 0.05, 1)
    for k in range(n + 1):
        at(min(max(a + k * st, a + 0.05), b - 0.05), 0.54, 0.1, 0.72, 0.023, 2)
    for k in range(n):
        c = a + (k + 0.5) * st
        at(c, 0.555, st - 0.06, 0.62, 0.008, 3)
        at(c, 0.555, st - 0.2, 0.46, 0.022, 4)


def door(side):
    """One leaf at its hinge's zero point. side -1: hinge on the left. Six panels, a knob, a lock, hinges; behind it the same."""
    P, w = [], DW - 0.012
    cx = -side * DW / 2
    for s in (-1, 1):
        P.append(put(bbox("stile", (0.125, DH - 0.01, 0.052), (cx + s * (w / 2 - 0.0625), DH / 2, 0), M.leaf, 0.004, 1), 1.0, (s * 0.3, 0)))
    for y, h in ((0.12, 0.23), (0.92, 0.17), (1.6, 0.12), (DH - 0.07, 0.13)):
        P.append(put(bbox("rail", (w - 0.25, h, 0.05), (cx, y, 0), M.leaf, 0.004, 1), 1.0, (0.4, y)))
    P.append(put(bbox("mid", (0.1, DH - 0.2, 0.046), (cx, DH / 2, 0), M.leaf, 0.004, 1), 1.0))
    for y0, y1 in ((0.235, 0.835), (1.005, 1.54), (1.66, DH - 0.135)):
        for s in (-1, 1):
            x, ww, y, h = cx + s * 0.2, 0.302, (y0 + y1) / 2, y1 - y0
            P.append(put(box("back", (ww, h, 0.016), (x, y, 0), M.leaf), 1.0, (x, y)))
            for f in (-1, 1):
                P.append(put(bbox("field", (ww - 0.07, h - 0.07, 0.014), (x, y, f * 0.012), M.leaf, 0.006, 2), 1.0, (x * 2, y)))
                for e in (-1, 1):
                    P.append(put(bbox("bead", (0.014, h, 0.014), (x + e * (ww / 2 - 0.007), y, f * 0.018), M.wood, 0.004, 1), 1.0))
                    P.append(put(bbox("bead", (ww, 0.014, 0.014), (x, y + e * (h / 2 - 0.007), f * 0.018), M.wood, 0.004, 1), 1.0))
    kx = -side * (DW - 0.065)
    for f in (-1, 1):
        P.append(bbox("plate", (0.055, 0.22, 0.005), (kx, 1.0, f * 0.028), M.brass, 0.002, 1))
        P.append(lathe("knob", [(0.02, 0), (0.02, f * 0.006), (0.009, f * 0.012), (0.009, f * 0.035), (0.026, f * 0.046), (0.03, f * 0.058), (0.02, f * 0.07), (0, f * 0.072)], (kx, 1.05, f * 0.03), M.brass, 24, axis="z"))
        P.append(cylinder("keyhole", 0.006, 0.001, (kx, 0.945, f * 0.031), M.dark, axis="z", verts=12))
        P.append(box("keyslot", (0.004, 0.018, 0.001), (kx, 0.935, f * 0.031), M.dark))
    for y in (0.3, 1.05, 1.8):
        P.append(cylinder("pin", 0.009, 0.1, (0, y, 0.03), M.brass, verts=12))
    if side > 0:                                    # the Keeper's door: three great bolts and what it has done to the wood
        for y in (0.42, 1.28, 1.86):
            P.append(bbox("b_plate", (0.34, 0.07, 0.008), (kx + 0.12, y, 0.031), M.iron, 0.002, 1))
            P.append(cylinder("b_bar", 0.0135, 0.4, (kx + 0.06, y, 0.054), M.steel, axis="x", verts=16))
            P.append(tube("b_grip", [(kx + 0.19, y, 0.054), (kx + 0.19, y - 0.012, 0.075), (kx + 0.19, y - 0.05, 0.08)], 0.006, M.steel, 8))
            for q in (-0.0, 0.13, 0.25):
                P.append(bbox("b_eye", (0.024, 0.052, 0.045), (kx + q, y, 0.05), M.iron, 0.006, 2))
        for k in range(26):                         # points of clock hands that came through the panels
            x, y, a = cx + rnd.uniform(-0.3, 0.3), rnd.choice((rnd.uniform(1.05, 1.5), rnd.uniform(0.3, 0.8), rnd.uniform(1.1, 1.45))), rnd.uniform(-0.9, 0.9)
            ln = rnd.uniform(0.03, 0.085)
            o = slab("split", [(-0.0035, -ln), (0.0035, -ln * 0.6), (0.002, ln), (-0.003, ln * 0.7)], 0, 0.0008, M.dark)
            o.rotation_euler.y, o.location = a, T(x, y, 0.0192)
            P.append(o)
            if k % 3 == 0:
                o = slab("point", [(-0.004, 0), (0.004, 0), (0.0055, 0.018), (0, 0.06), (-0.0055, 0.018)], 0, 0.0012, M.iron)
                o.rotation_euler, o.location = (math.pi / 2 - 0.5, rnd.uniform(-0.6, 0.6), 0), T(x, y, 0.018)
                P.append(o)
    return P


def shell():
    S = []
    # stone floor, laid in a diamond-free checker, some slabs a little lower, a few cracked
    n, m, t = 13, 13, W / 13
    for i in range(n):
        for j in range(m):
            x, z = -W / 2 + (i + 0.5) * t, Z1 + (j + 0.5) * t
            mat = M.black if (i + j) % 2 else M.cream
            z1 = min(t, Z0 - (z - t / 2))
            if z1 <= 0.02:
                continue
            S.append(put(bbox("slab", (t - 0.004, 0.04, z1 - 0.004), (x, -0.02 - rnd.uniform(0, 0.002), z - t / 2 + z1 / 2), mat, 0.0022, 1), 1.3, (rnd.uniform(0, 9), rnd.uniform(0, 9))))
    S.append(box("under", (W, 0.02, Z0 - Z1), (0, -0.026, (Z0 + Z1) / 2), M.dark))
    c, d = (Z0 + Z1) / 2, Z0 - Z1
    for s in (-1, 1):
        S.append(put(box("w_side", (0.1, HH, d), (s * (W / 2 + 0.05), HH / 2, c), M.wall), 0.9, (0.2, 0)))
    S.append(put(box("w_near", (W, HH, 0.1), (0, HH / 2, Z0 + 0.05), M.wall), 0.9))
    S.append(put(box("ceil", (W, 0.06, d), (0, HH + 0.03, c), M.ceil), 2.4))
    edge = DX + DW / 2 + 0.02
    for x0, x1, y0, y1 in ((-W / 2, -edge, 0, HH), (-DX + DW / 2 + 0.02, DX - DW / 2 - 0.02, 0, HH), (edge, W / 2, 0, HH), (-edge, -DX + DW / 2 + 0.02, DH + 0.02, HH), (DX - DW / 2 - 0.02, edge, DH + 0.02, HH)):
        S.append(put(box("w_far", (x1 - x0, y1 - y0, 0.16), ((x0 + x1) / 2, (y0 + y1) / 2, Z1 - 0.08), M.wall), 0.9, (0.45, 0)))
    # mouldings under the ceiling, in three steps, and a plaster rose for the lamp
    for k, (h, out) in enumerate(((0.05, 0.16), (0.04, 0.11), (0.05, 0.06), (0.025, 0.035))):
        y = HH - sum(q[0] for q in ((0.05, 0), (0.04, 0), (0.05, 0), (0.025, 0))[:k]) - h / 2
        for s in (-1, 1):
            S.append(put(bbox("cornice", (out, h, d), (s * (W / 2 - out / 2), y, c), M.ceil, 0.01, 2), 1.5))
            S.append(put(bbox("cornice", (W, h, out), (0, y, (Z1 + out / 2) if s < 0 else (Z0 - out / 2)), M.ceil, 0.01, 2), 1.5))
    S.append(lathe("rose", [(0.4, 0), (0.39, -0.02), (0.35, -0.025), (0.33, -0.012), (0.26, -0.014), (0.22, -0.035), (0.17, -0.03), (0.13, -0.016), (0.08, -0.04), (0, -0.045)], (LAMP[0], HH, LAMP[2]), M.ceil, 48))
    # panelling
    for s in (-1, 1):
        panels(S, Z1, Z0, lambda u, y, w, h, t, k, s=s: S.append(put(bbox("dado", (t, h, w), (s * (W / 2 - t / 2), y, u), M.wood, 0.005, 2), 1.0, (u + k * 0.3, y))), 8)
        x0, x1 = sorted((s * (edge + 0.14), s * W / 2))
        panels(S, x0, x1, lambda u, y, w, h, t, k: S.append(put(bbox("dado", (w, h, t), (u, y, Z1 + t / 2), M.wood, 0.005, 2), 1.0, (u + k * 0.3, y))), 1)
    panels(S, -0.33, 0.33, lambda u, y, w, h, t, k: S.append(put(bbox("dado", (w, h, t), (u, y, Z1 + t / 2), M.wood, 0.005, 2), 1.0, (u, y))), 1)
    for x0, x1 in ((-W / 2, -0.66), (0.66, W / 2)):
        panels(S, x0, x1, lambda u, y, w, h, t, k: S.append(put(bbox("dado", (w, h, t), (u, y, Z0 - t / 2), M.wood, 0.005, 2), 1.0, (u, y))), 3)
    # the two doorways: carved posts on blocks, a lintel with a cornice, room for the brass plate above
    for q in (-1, 1):
        for s in (-1, 1):
            x = q * DX + s * (DW / 2 + 0.07)
            S.append(put(bbox("lining", (0.03, DH + 0.02, 0.2), (q * DX + s * (DW / 2 + 0.016), DH / 2, Z1 - 0.02), M.wood, 0.004, 1), 1.0))
            S.append(put(bbox("post", (0.13, DH + 0.1, 0.07), (x + s * 0.005, DH / 2 + 0.05, Z1 + 0.04), M.wood, 0.008, 2), 1.0, (x, 0)))
            S.append(put(bbox("block", (0.16, 0.26, 0.1), (x + s * 0.005, 0.13, Z1 + 0.055), M.wood, 0.01, 2), 1.0))
            for e in (-0.035, 0, 0.035):
                S.append(put(bbox("flute", (0.016, DH - 0.45, 0.014), (x + s * 0.005 + e, DH / 2 + 0.1, Z1 + 0.078), M.leaf, 0.006, 2), 1.0))
        S.append(put(bbox("soffit", (DW + 0.06, 0.03, 0.2), (q * DX, DH + 0.016, Z1 - 0.02), M.wood, 0.004, 1), 1.0))
        for w, h, y, t in ((1.3, 0.12, DH + 0.1, 0.09), (1.38, 0.03, DH + 0.175, 0.12), (1.34, 0.64, DH + 0.5, 0.07), (1.4, 0.035, DH + 0.83, 0.13), (1.46, 0.03, DH + 0.862, 0.16)):
            S.append(put(bbox("lintel", (w, h, t), (q * DX, y, Z1 + t / 2), M.wood, 0.008, 2), 1.0, (y, 0.2)))
        for s in (-1, 1):                           # brackets that hold the plate's axle
            S.append(bbox("p_bracket", (0.03, 0.09, 0.1), (q * DX + s * 0.575, 2.55, Z1 + 0.11), M.brass, 0.006, 2))
            S.append(lathe("p_nut", [(0, 0.03 * s), (0.014, 0.028 * s), (0.02, 0.012 * s), (0.02, 0)], (q * DX + s * 0.59, 2.55, Z1 + 0.14), M.brass, 16, axis="x"))
    # behind the left door: the first metres of the corridor. Behind the right one: nothing that can be seen
    S.append(box("c_floor", (1.2, 0.03, 2.4), (-DX, -0.017, Z1 - 1.28), M.black))
    for s in (-1, 1):
        S.append(put(box("c_wall", (0.06, HH, 2.4), (-DX + s * 0.62, HH / 2, Z1 - 1.36), M.wall), 0.9))
        S.append(put(bbox("c_dado", (0.03, 0.95, 2.4), (-DX + s * 0.58, 0.475, Z1 - 1.36), M.wood, 0.005, 1), 1.0))
    S.append(box("c_top", (1.3, 0.04, 2.4), (-DX, 2.6, Z1 - 1.36), M.ceil))
    S.append(box("c_end", (1.3, HH, 0.05), (-DX, HH / 2, Z1 - 2.58), M.dark))
    S.append(box("k_end", (1.2, HH, 0.04), (DX, HH / 2, Z1 - 0.3), M.dark))
    # the way you came in: shut, with a beam across it
    for x, w, y, h in ((-0.58, 0.14, 1.1, 2.2), (0.58, 0.14, 1.1, 2.2), (0, 1.3, 2.25, 0.14)):
        S.append(put(bbox("frame", (w, h, 0.12), (x, y, Z0 - 0.06), M.wood, 0.012, 2)))
    S.append(put(bbox("leaf", (1.02, 2.16, 0.05), (0, 1.08, Z0 - 0.05), M.leaf, 0.006, 1), 0.9))
    for x in (-0.25, 0.25):
        for y, h in ((0.55, 0.75), (1.5, 0.85)):
            S.append(put(bbox("leafpanel", (0.38, h, 0.02), (x, y, Z0 - 0.08), M.leaf, 0.009, 2), 0.9))
    S.append(put(bbox("beam", (1.5, 0.14, 0.08), (0, 1.12, Z0 - 0.16), M.wood, 0.01, 2), 1.0))
    for s in (-1, 1):
        S.append(bbox("hook", (0.05, 0.2, 0.15), (s * 0.58, 1.1, Z0 - 0.17), M.iron, 0.006, 1))
    return S


def runner():
    """The carpet, a little wavy, with a turned-up corner and a fringe."""
    nx, nz, w, l0 = 16, 64, 1.3, 4.4
    v, f, uv = [], [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            x, z = (i / nx - 0.5) * w, -2.1 + j / nz * l0
            y = 0.008 + 0.004 * max(0, math.sin(z * 3.1 + x)) ** 4 + (0.05 * max(0, (i / nx - 0.82) / 0.18) ** 2 * max(0, 1 - j / 6))
            v.append((x + 0.012 * math.sin(z * 1.7), y, z))
            uv.append((i / nx, j / nz))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + nx + 1, a + nx + 2, a + 1))
    P = [sheet("runner", v, f, M.runner, uv)]
    for z, s in ((-2.1, -1), (-2.1 + l0, 1)):
        for k in range(64):
            P.append(box("fringe", (0.005, 0.003, 0.05), (-w / 2 + (k + 0.5) * w / 64 + rnd.uniform(-0.004, 0.004), 0.006, z + s * 0.022), M.paper, rnd.uniform(-0.25, 0.25)))
    return P


def picture(x, y, z, w, h, mat, turn):
    P = []
    for s in (-1, 1):
        P.append(put(bbox("fr", (0.07, h + 0.138, 0.033), (s * (w / 2 + 0.035), 0, 0.018), M.gilt, 0.012, 3)))
        P.append(put(bbox("fr", (w + 0.14, 0.07, 0.035), (0, s * (h / 2 + 0.035), 0.018), M.gilt, 0.012, 3)))
        P.append(put(bbox("fr_in", (0.015, h, 0.011), (s * (w / 2 - 0.006), 0, 0.02), M.gilt, 0.004, 1)))
        P.append(put(bbox("fr_in", (w, 0.015, 0.012), (0, s * (h / 2 - 0.006), 0.02), M.gilt, 0.004, 1)))
    P.append(sheet("oil", [(-w / 2, -h / 2, 0.014), (w / 2, -h / 2, 0.014), (w / 2, h / 2, 0.014), (-w / 2, h / 2, 0.014)], [(0, 1, 2, 3)], mat, [(0, 0), (1, 0), (1, 1), (0, 1)]))
    ob = group(P, (x, y, z), yaw=turn, name="picture")
    ob.rotation_euler.y = rnd.uniform(-0.03, 0.03)
    return ob


def left_side():
    D = []
    # a console table with a marble top; over it an old mirror that shows almost nothing
    x, z = -W / 2 + 0.2, 0.15
    D.append(put(bbox("c_top", (0.38, 0.03, 1.05), (x, 0.85, z), M.cream, 0.008, 3), 1.0))
    D.append(put(bbox("c_frieze", (0.33, 0.1, 0.98), (x - 0.01, 0.785, z), M.wood, 0.006, 2), 1.0))
    for s in (-1, 1):
        D.append(tube("c_leg", [(x + 0.11, 0.75, z + s * 0.44), (x + 0.16, 0.6, z + s * 0.46), (x + 0.1, 0.35, z + s * 0.42), (x + 0.05, 0.12, z + s * 0.4), (x + 0.11, 0.03, z + s * 0.44), (x + 0.15, 0.02, z + s * 0.46)], 0.024, M.wood, 12))
        D.append(put(bbox("c_back", (0.04, 0.74, 0.06), (x - 0.15, 0.37, z + s * 0.45), M.wood, 0.005, 1), 1.0))
    D.append(put(bbox("c_low", (0.24, 0.025, 0.8), (x - 0.04, 0.14, z), M.wood, 0.005, 1), 1.0))
    pts = [(math.cos(a) * 0.36, math.sin(a) * 0.5) for a in [math.tau * k / 48 for k in range(48)]]
    g = [slab("m_glass", pts, 0.012, 0.016, M.silver), tube("m_rim", [(a * 1.06, b * 1.05, 0.02) for a, b in pts + pts[:1]], 0.03, M.gilt, 10), tube("m_rim2", [(a * 0.99, b * 0.99, 0.022) for a, b in pts + pts[:1]], 0.009, M.gilt, 8)]
    for s in (-1, 1):
        g.append(tube("m_scroll", [(s * (0.02 + 0.1 * q), 0.545 + 0.06 * math.sin(q * math.pi / 2), 0.03) for q in (0, 0.2, 0.4, 0.6, 0.8)] + [(s * (0.12 + math.sin(a) * (0.05 - a * 0.007)), 0.56 + math.cos(a) * (0.05 - a * 0.007), 0.03) for a in [k * 0.4 for k in range(16)]], 0.011, M.gilt, 8))
    g.append(lathe("m_ball", [(0, 0), (0.02, 0.01), (0.026, 0.03), (0.012, 0.055), (0, 0.07)], (0, 0.56, 0.03), M.gilt, 16))
    D.append(group(g, (-W / 2, 1.68, z), yaw=math.pi / 2, name="mirror"))
    t = 0.865
    D += [lathe("candle", [(0, 0), (0.055, 0), (0.058, 0.008), (0.02, 0.02), (0.012, 0.04), (0.018, 0.08), (0.01, 0.12), (0.02, 0.16), (0.02, 0.17), (0, 0.17)], (x + 0.03, t, z + 0.38), M.brass, 24), cylinder("wax", 0.011, 0.11, (x + 0.03, t + 0.22, z + 0.38), M.paper, verts=14),
          lathe("vase", [(0, 0), (0.05, 0), (0.06, 0.01), (0.085, 0.09), (0.07, 0.17), (0.032, 0.22), (0.045, 0.25), (0.038, 0.25), (0.025, 0.21), (0, 0.2)], (x + 0.01, t, z - 0.34), M.enamel, 30)]
    for k in range(9):                              # flowers, long dead
        a, r = k * 0.7, rnd.uniform(0.06, 0.16)
        p = (x + 0.01 + math.cos(a) * r, t + 0.36 + rnd.uniform(-0.03, 0.1), z - 0.34 + math.sin(a) * r)
        q = (p[0] + math.cos(a) * 0.04, p[1] - 0.04, p[2] + math.sin(a) * 0.04)
        D.append(tube("stem", [(x + 0.01, t + 0.2, z - 0.34), (x + 0.01 + math.cos(a) * r * 0.5, t + 0.31, z - 0.34 + math.sin(a) * r * 0.5), p, q], 0.0025, M.cloth, 6))
        D.append(lathe("bud", [(0, -0.018), (0.014, -0.012), (0.018, 0.004), (0.008, 0.016), (0, 0.016)], q, M.leather, 10))
    for k in range(3):
        D.append(box("letter", (0.11, 0.0015, 0.16), (x + 0.04, t + 0.002 + k * 0.002, z + 0.04), M.paper, 0.3 + k * 0.45))
    D.append(lathe("bell", [(0, 0), (0.045, 0), (0.045, 0.006), (0.04, 0.01), (0.036, 0.03), (0.016, 0.042), (0.006, 0.045), (0.007, 0.054), (0, 0.056)], (x + 0.1, t, z + 0.2), M.brass, 24))
    # the hat stand with a coat, an umbrella stand
    hx, hz = -W / 2 + 0.38, 1.55
    D.append(lathe("h_pole", [(0.15, 0), (0.15, 0.03), (0.05, 0.05), (0.028, 0.1), (0.022, 0.5), (0.03, 0.9), (0.02, 0.95), (0.018, 1.8), (0.035, 1.84), (0.03, 1.9), (0, 1.92)], (hx, 0, hz), M.wood, 24))
    for k in range(6):
        a = k * math.tau / 6
        for y, r in ((1.7, 0.17), (1.35, 0.12)):
            D.append(tube("h_arm", [(hx, y - 0.06, hz), (hx + math.cos(a) * r * 0.6, y - 0.07, hz + math.sin(a) * r * 0.6), (hx + math.cos(a) * r, y, hz + math.sin(a) * r), (hx + math.cos(a) * r * 0.9, y + 0.05, hz + math.sin(a) * r * 0.9)], 0.009, M.wood, 8))
    n, m = 40, 20
    v, f = [], []
    for j in range(m + 1):
        q = j / m
        for i in range(n):
            a = math.tau * i / n
            r = (0.05 + 0.13 * min(1, q * 4) ** 0.7 + 0.05 * q) * (1 + 0.16 * math.sin(a * 7 + q * 2) * min(1, q * 2))
            v.append((hx + 0.1 + math.cos(a) * r * 0.75, 1.66 - q * 1.02, hz - 0.12 + math.sin(a) * r * 1.15))
    for j in range(m):
        for i in range(n):
            f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    D.append(trains.poly("coat", v, f, M.leather2, smooth=True))
    for k in range(2):                              # its two sleeves
        s = k * 2 - 1
        D.append(tube("sleeve", [(hx + 0.1, 1.56, hz - 0.12 + s * 0.15), (hx + 0.12, 1.35, hz - 0.12 + s * 0.24), (hx + 0.14, 1.02, hz - 0.12 + s * 0.25)], 0.055, M.leather2, 14))
    ux, uz = -W / 2 + 0.28, 0.98
    D.append(lathe("u_stand", [(0, 0.01), (0.11, 0.01), (0.12, 0), (0.125, 0.02), (0.105, 0.05), (0.11, 0.45), (0.13, 0.5), (0.122, 0.5), (0.1, 0.45), (0.095, 0.05), (0, 0.04)], (ux, 0, uz), M.brass, 30))
    for k, (a, mat) in enumerate(((0.4, M.leather2), (2.3, M.seat), (4.2, M.wood))):
        b, c = (ux + math.cos(a) * 0.05, 0.06, uz + math.sin(a) * 0.05), (ux + math.cos(a + 0.4) * 0.1, 0.82, uz + math.sin(a + 0.4) * 0.1)
        D.append(tube("umbrella", [b, tuple((p + q) / 2 for p, q in zip(b, c)), c], 0.02 if k < 2 else 0.01, mat, 10))
        D.append(tube("u_grip", [c, (c[0], 0.9, c[2]), (c[0] + 0.02, 0.95, c[2]), (c[0] + 0.055, 0.955, c[2]), (c[0] + 0.07, 0.92, c[2])], 0.009, M.wood, 8))
    return D


def right_side():
    D = []
    # a hall bench with a high back, and the family's luggage, ready for a train that did not come
    x, z = W / 2 - 0.25, 0.2
    D.append(put(bbox("s_seat", (0.44, 0.04, 1.3), (x, 0.45, z), M.wood, 0.008, 2), 1.0))
    D.append(bbox("s_cushion", (0.4, 0.06, 1.2), (x - 0.01, 0.5, z), M.seat, 0.025, 4))
    D.append(put(bbox("s_box", (0.4, 0.36, 1.22), (x + 0.01, 0.25, z), M.wood, 0.006, 1), 1.0))
    for k in range(3):
        D.append(put(bbox("s_panel", (0.014, 0.24, 0.34), (x - 0.195, 0.25, z + (k - 1) * 0.4), M.leaf, 0.006, 2), 1.0))
    for s in (-1, 1):
        D.append(put(bbox("s_arm", (0.44, 0.035, 0.07), (x, 0.72, z + s * 0.64), M.wood, 0.01, 2), 1.0))
        D.append(lathe("s_post", [(0.024, 0), (0.03, 0.05), (0.018, 0.1), (0.028, 0.18), (0.02, 0.24)], (x - 0.18, 0.47, z + s * 0.64), M.wood, 16))
        D.append(put(bbox("s_foot", (0.46, 0.08, 0.09), (x, 0.04, z + s * 0.62), M.wood, 0.01, 2), 1.0))

    def case(cx, y, cz, w, h, d, mat, yaw):
        P = [bbox("case", (w, h, d), (0, h / 2, 0), mat, 0.018, 3), box("seam", (w + 0.002, 0.004, d + 0.002), (0, h * 0.62, 0), M.dark)]
        for s in (-1, 1):
            P.append(bbox("strap", (0.035, h + 0.008, d + 0.008), (s * w * 0.28, h / 2, 0), M.wood, 0.003, 1))
            P.append(bbox("buckle", (0.05, 0.035, 0.008), (s * w * 0.28, h * 0.62, d / 2 + 0.006), M.brass, 0.003, 1))
            for e in (-1, 1):
                for q in (-1, 1):
                    P.append(bbox("corner", (0.05, 0.05, 0.05), (s * (w / 2 - 0.022), h / 2 + e * (h / 2 - 0.022), q * (d / 2 - 0.022)), M.brass, 0.012, 2))
        P.append(tube("grip", [(-0.07, h * 0.78, d / 2), (-0.06, h * 0.78, d / 2 + 0.035), (0.06, h * 0.78, d / 2 + 0.035), (0.07, h * 0.78, d / 2)], 0.009, M.wood, 8))
        P.append(box("label", (0.09, 0.055, 0.001), (0.0, h * 0.35, d / 2 + 0.001), M.paper))
        return group(P, (cx, y, cz), yaw=yaw, name="case")
    D += [case(W / 2 - 0.36, 0, 1.3, 0.74, 0.28, 0.46, M.leather, -math.pi / 2 + 0.08), case(W / 2 - 0.36, 0.28, 1.28, 0.6, 0.22, 0.4, M.leather2, -math.pi / 2 - 0.1), case(W / 2 - 0.35, 0.5, 1.3, 0.42, 0.16, 0.3, M.leather, -math.pi / 2 + 0.25)]
    D.append(lathe("hatbox", [(0, 0), (0.16, 0), (0.16, 0.16), (0.168, 0.16), (0.168, 0.21), (0, 0.215)], (x, 0.53, z - 0.36), M.leather, 36))
    # the tall clock in the corner by the Keeper's door
    D.append(group(store.longcase(), (W / 2 - 0.3, 0, Z1 + 0.14), yaw=-0.5, name="longcase"))
    D += [picture(W / 2, 1.85, 0.2, 0.86, 0.6, M.oils[0], -math.pi / 2), picture(W / 2, 1.72, 1.35, 0.42, 0.5, M.oils[1], -math.pi / 2)]
    return D


def hang(K):
    out, taken = [], {"l": [], "r": [], "b": []}

    def free(w, u0, u1, v0, v1, gap=0.015):
        return all(u1 + gap < a or u0 - gap > b or v1 + gap < c or v0 - gap > d for a, b, c, d in taken[w])
    taken["l"] += [(-0.35, 0.65, 0, 2.42), (1.1, 2.0, 0, 1.95)]
    taken["r"] += [(Z1, -1.95, 0, 2.5), (-0.4, 0.82, 1.4, 2.3), (1.03, 1.67, 1.35, 2.1)]
    taken["b"] += [(-1.72, -0.18, 0, HH), (0.18, 1.72, 0, HH), (1.75, 2.6, 0, 2.5)]

    def add(k, w, u, v, s, tilt=0.0):
        _, hw, dn, up = K[k]
        taken[w].append((u - hw * s, u + hw * s, v - dn * s, v + up * s))
        out.append((k, *((-W / 2 + 0.002, v, u, math.pi / 2) if w == "l" else (W / 2 - 0.002, v, u, -math.pi / 2) if w == "r" else (u, v, Z1 + 0.002, 0.0)), s, tilt))
    add("school", "b", 0.0, 1.95, 0.105)            # between the doors
    for size, tries in ((0.16, 60), (0.12, 160), (0.09, 400), (0.065, 700)):
        for _ in range(tries):
            k = rnd.choice(("ship", "school", "octagon", "black", "cuckoo"))
            s = size * rnd.uniform(0.9, 1.1)
            _, hw, dn, up = K[k]
            w = rnd.choice("llrrb")
            lo, hi = (Z1 + 0.12, Z0 - 0.2) if w != "b" else (-W / 2 + 0.06, W / 2 - 0.06)
            u, v = rnd.uniform(lo + hw * s, hi - hw * s), rnd.uniform(1.12 + dn * s, HH - 0.26 - up * s)
            if free(w, u - hw * s, u + hw * s, v - dn * s, v + up * s, 0.045):
                add(k, w, u, v, s, rnd.uniform(-0.04, 0.04))
    c, s = math.cos(-0.5), math.sin(-0.5)           # the face of the tall clock, turned with it
    out.append(("ship", W / 2 - 0.3 + s * 0.26, 1.82, Z1 + 0.14 + c * 0.26, -0.5, 0.135, 0.0))
    out.append(("carriage", -W / 2 + 0.2, 0.865, 0.0, math.pi / 2 - 0.3, 0.055, 0.0))
    return out


def lights(U, D):
    """A hall lantern: brass, six panes, one bulb."""
    x, y, z = LAMP
    D += [cylinder("lt_rod", 0.006, HH - y - 0.2, (x, (HH + y + 0.2) / 2, z), M.brass, verts=8), lathe("lt_cap", [(0.15, 0.13), (0.155, 0.14), (0.12, 0.165), (0.05, 0.19), (0.02, 0.22), (0.01, 0.24), (0, 0.24)], (x, y, z), M.brass, 6),
          lathe("lt_base", [(0, -0.17), (0.012, -0.165), (0.02, -0.15), (0.05, -0.14), (0.12, -0.135), (0.12, -0.12), (0.1, -0.12)], (x, y, z), M.brass, 6)]
    for k in range(6):
        a, b = math.tau * k / 6, math.tau * (k + 1) / 6
        D.append(tube("lt_bar", [(x + math.cos(a) * 0.118, y - 0.125, z + math.sin(a) * 0.118), (x + math.cos(a) * 0.135, y, z + math.sin(a) * 0.135), (x + math.cos(a) * 0.15, y + 0.135, z + math.sin(a) * 0.15)], 0.006, M.brass, 8))
        U.append(trains.poly("lt_pane", [(x + math.cos(q) * r, y + h, z + math.sin(q) * r) for q, r, h in ((a, 0.115, -0.12), (b, 0.115, -0.12), (b, 0.147, 0.13), (a, 0.147, 0.13))], [(0, 1, 2, 3)], M.lampglass))
    U.append(lathe("bulb", [(0, -0.055), (0.022, -0.05), (0.036, -0.03), (0.036, -0.008), (0.018, 0.03), (0.014, 0.055), (0, 0.055)], (x, y, z), M.bulb, 20))

    def lum(name, kind, watts, color, at, rot=(0, 0, 0), size=0.04, size_y=None):
        q = bpy.data.lights.new(name, kind)
        q.energy, q.color = watts, color
        if kind == "POINT":
            q.shadow_soft_size = size
        else:
            q.shape, q.size, q.size_y = "RECTANGLE", size, size_y
        o = geo.link(bpy.data.objects.new(name, q))
        o.location, o.rotation_euler = T(*at), rot
        return o
    return [lum("lamp", "POINT", 230, (1, 0.74, 0.47), (x, y, z)), lum("fill", "AREA", 26, (0.86, 0.9, 1.0), (0, HH - 0.2, 0), size=4.0, size_y=4.0),
            lum("under", "AREA", 1.6, (1, 0.62, 0.28), (DX, 0.02, Z1 + 0.15), (-math.pi / 2, 0, 0), 0.9, 0.03)]


LOOK = {"front": ((0, 1.6, 0.35), 0, 0.03), "left": ((0, 1.6, 0.35), 1.1, -0.1), "right": ((0, 1.6, 0.35), -1.1, -0.1), "doors": ((0, 1.6, -0.5), -0.5, -0.1), "wide": ((0, 1.6, 2.2), 0, 0.0), "bench": ((0.6, 1.5, 0.6), -1.4, -0.4)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=160)
    ap.add_argument("--px", type=int, default=4096)
    ap.add_argument("--look", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), "lobby")
    tex = os.path.join(out, "tex")
    os.makedirs(tex, exist_ok=True)
    geo.reset()
    markers.reset()
    atmos.reset()
    materials(tex)
    U = []
    S = shell()
    D = runner() + left_side() + right_side()
    lamps = lights(U, D)
    leaves = {}
    for side, nm in ((-1, "door_left"), (1, "door_right")):
        P = door(side)
        at = (side * (DX + DW / 2), 0, DZ)
        for o in P:
            if not o.data.uv_layers:
                world_uvs(o, 1.0)
            o.location = o.location + mathutils.Vector(T(*at))
        leaves[nm] = (P, at)
    K = store.kinds()
    places = hang(K)
    models = {k: model(v[0], f"clock_{k}") for k, v in K.items()}
    copies = [copy(models[k], x, y, z, turn, size, tilt) for k, x, y, z, turn, size, tilt in places]
    for o in models.values():
        o.hide_render = True
    print("CLOCKS", len(places))
    for m in bpy.data.materials:
        n = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        if n and "gloss" not in m:
            m["gloss"] = round(float(n.inputs["Roughness"].default_value), 3)
    for o in S + D:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    w = bpy.context.scene.world or bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    if a.look:
        store.LOOK = LOOK
        for q in a.look.split(","):
            store.look(q, out)
        return
    atmos.configure(bounds=(-W / 2, W / 2, Z1, Z0), grime=0.6, wet=0.0, bounces=5, ao=(0.35, 0.6), paths=[(0, 2.4, 0, -2.3, 0.6)])
    A = geo.join(S, "lobby_room")
    E = geo.join(D, "lobby_things")
    doors = [geo.join(P, nm) for nm, (P, _) in leaves.items()]
    r, t = LB.cull_hidden([A, E])                  # the doors move: keep all their faces
    print(f"CULL {r} of {t}")
    LB._split_materials([E], "_b")
    LB._split_materials(doors, "_c")
    for o in U:
        o.hide_render = True
    sets = (([A], "lobby_room", a.px), ([E], "lobby_things", a.px), (doors, "lobby_doors", a.px))
    for obs, nm, px in sets:
        LB.lightmap_uvs(obs, 0.0015)
    for obs, nm, px in sets:
        f = station.dust(obs, px, a.samples, nm != "lobby_room")
        im = LB.denoise(LB._bake_array(obs, nm, px, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))[..., :3] * f[..., None]
        LB.attach_lightmap(obs, LB._save_lightmap(im, f"{nm}_lightmap", out))
        print(f"TIME baked {nm}, 99% {float(np.percentile(im, 99)):.2f}", flush=True)
    with open(os.path.join(out, "lobby.json"), "w") as f:
        json.dump([[k, *[round(v, 4) for v in q]] for k, *q in places], f)
    for o, (_, at) in zip(doors, leaves.values()):  # back to the hinge's zero point: the game turns them
        o.data.transform(o.matrix_world)
        o.matrix_world.identity()
        o.data.transform(mathutils.Matrix.Translation(-mathutils.Vector(T(*at))))
    for o in copies + lamps + list(models.values()):
        bpy.data.objects.remove(o)
    for o in U:
        o.hide_render = False
    for o in [A, E, *doors]:
        print("PART", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "lobby.blend"), compress=True)
    LB.export(os.path.join(out, "lobby.glb"), os.path.join(out, "lobby.stats.json"))


if __name__ == "__main__":
    main()
