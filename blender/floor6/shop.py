# shop.py  -  Floor 6, room 3: the uncle's repair workshop, where the two Felixes are and where one of them smiles.
# Run by scripts/assets/floor6-shop.sh:
#   Blender -b --factory-startup --python blender/floor6/shop.py -- --out blender/out/floor6 [--samples 160] [--px 4096]
#   ... -- --out blender/out/floor6 --look front,left,right,caught      (only quick pictures)
#
# Fixed places (world.js, act2.js, stage.js): the room is 5 wide, z 2.6 to -3.2; the locked door is in the middle of the far
# wall and its window (0.62 x 0.6 at y 1.25) looks into a dark store room where the real Felix stands at z -3.5; the false one
# stands at (0.95, -1.35) and walks to (0.3, -0.35); when you are caught you look out of a clock at (-2.15, 2.25, -1.0).
# The kinds of clock are the ones of store.py (they are already in store.glb): shop.json only says where they hang here.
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

import store  # noqa: E402
from lib import atmos, bake as LB, geo, markers, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material, world_uvs  # noqa: E402
from store import M, circle, copy, gear, group, model, slab  # noqa: E402
from trains import tube  # noqa: E402

W, HH, Z0, Z1 = 5.0, 3.1, 2.6, -3.2
LAMP = (0.0, 2.55, -0.6)
rnd = random.Random(1936)


def materials(tex):
    store.materials(tex)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    a = os.path.join(BLENDER, "assets")
    tx.plaster(p("plaster"), px=1024, seed=33, base=(0.45, 0.4, 0.3), stains=0.9)
    tx.tinted(os.path.join(a, "dark_wooden_planks_Diffuse.jpg"), p("floor"), (0.78, 0.72, 0.64), px=1024)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("oak"), (1.3, 1.36, 1.12), px=1024)
    tx.tinted(os.path.join(a, "lacquered_cherry_wood_Diffuse.jpg"), p("door"), (1.0, 1.1, 0.92), px=1024)
    tx.rust(p("iron"), (0.13, 0.125, 0.12), px=512, seed=8, peel=0.0, rustiness=0.35)
    tx.painted(p("soot"), base=(0.16, 0.12, 0.09), px=512, seed=12, grime=0.7)
    M.wall = material("shop_plaster", tex=p("plaster"), gloss=0.92)
    M.floor = material("shop_floor", tex=p("floor"), gloss=0.5)
    M.wood = material("shop_wood", tex=p("oak"), gloss=0.48)
    M.door = material("shop_door", tex=p("door"), gloss=0.38)
    M.cast = material("shop_cast", tex=p("iron"), gloss=0.5, shine=0.25)
    M.soot = material("shop_soot", tex=p("soot"), gloss=0.95)
    M.leather = material("shop_leather", (0.05, 0.028, 0.016), gloss=0.55)
    M.card = material("shop_card", (0.2, 0.13, 0.07), gloss=0.95)
    M.red = material("shop_red", (0.2, 0.035, 0.025), gloss=0.9)
    M.white = material("shop_white", (0.6, 0.56, 0.46), gloss=0.35)
    M.pane = material("shop_glass", (0.05, 0.05, 0.05), alpha=0.2, unbaked=1, gloss=0.04)


def put(ob, size=1.1, off=(0, 0)):
    return world_uvs(ob, size, offset=off)


def asset(name, width, at, yaw=0.0):
    """A ready model (Poly Haven, free to use), as wide as asked, standing at the place."""
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(BLENDER, "assets", name + ".glb"))
    new = [o for o in bpy.data.objects if o not in old]
    for o in [o for o in new if o.name.startswith("Icosphere")]:       # the importer's own helper shape
        new.remove(o)
        bpy.data.objects.remove(o)
    ms = [o for o in new if o.type == "MESH"]
    bpy.context.view_layer.update()
    for o in ms:
        w = o.matrix_world.copy()
        o.parent = None
        o.data.transform(w)
        o.matrix_world = mathutils.Matrix()
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    ob = geo.join(ms, name) if len(ms) > 1 else ms[0]
    ob.name = name
    while len(ob.data.uv_layers) > 1:
        ob.data.uv_layers.remove(ob.data.uv_layers[-1])
    ob.data.uv_layers[0].name = "UVMap"
    v = np.array([q.co for q in ob.data.vertices])
    lo, hi = v.min(0), v.max(0)
    k = width / max(hi[0] - lo[0], hi[1] - lo[1])
    ob.data.transform(mathutils.Matrix.Scale(k, 4) @ mathutils.Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    ob.rotation_euler = (0, 0, yaw)
    ob.location = T(*at)
    return ob


# ------------------------------------------------------------------ the room

def shell():
    S = []
    x = -W / 2
    while x < W / 2 - 0.01:
        w = min(rnd.choice((0.2, 0.23, 0.26)), W / 2 - x)
        z = Z1 - 1.7 - rnd.uniform(0, 1.6)
        while z < Z0:
            a, b = max(z, Z1 - 1.7), min(z + rnd.uniform(1.6, 3.0), Z0)
            z = b
            if b - a > 0.05:
                S.append(put(bbox("board", (w - 0.007, 0.03, b - a - 0.005), (x + w / 2, -0.015 + rnd.uniform(-0.002, 0.002), (a + b) / 2), M.floor, 0.004, 1), 1.7, (rnd.uniform(0, 9), rnd.uniform(0, 9))))
                for q in (a + 0.04, b - 0.04):
                    for e in (-0.3, 0.3):
                        S.append(cylinder("nail", 0.005, 0.002, (x + w * (0.5 + e), 0.001, q), M.iron, verts=6))
        x += w
    S.append(box("under", (W, 0.02, Z0 - Z1 + 1.7), (0, -0.05, (Z0 + Z1 - 1.7) / 2), M.dark))
    c, d = (Z0 + Z1) / 2, Z0 - Z1
    for s in (-1, 1):
        S.append(put(box("w_side", (0.1, HH, d), (s * (W / 2 + 0.05), HH / 2, c), M.wall), 2.4, (s, 0)))
        S.append(put(box("w_far", (W / 2 - 0.6, HH, 0.12), (s * (0.6 + (W / 2 - 0.6) / 2), HH / 2, Z1 - 0.06), M.wall), 2.4, (s * 0.3, 0.4)))
    S.append(put(box("w_over", (1.2, HH - 2.15, 0.12), (0, (HH + 2.15) / 2, Z1 - 0.06), M.wall), 2.4))
    S.append(put(box("w_near", (W, HH, 0.1), (0, HH / 2, Z0 + 0.05), M.wall), 2.4))
    S.append(put(box("ceil", (W, 0.06, d + 1.8), (0, HH + 0.03, c - 0.9), M.soot), 2.0))
    for k in range(4):                              # beams across, rough boards between them
        S.append(put(bbox("beam", (W, 0.22, 0.2), (0, HH - 0.11, Z1 + 0.75 + k * 1.5), M.door, 0.018, 2), 1.4, (k, 0.2)))
    for k in range(22):
        S.append(put(bbox("plank", (W / 22 - 0.008, 0.02, d), (-W / 2 + (k + 0.5) * W / 22, HH - 0.01, c), M.wood, 0.003, 1), 1.6, (k * 0.37, k * 0.21)))
    # a low boarding of tongue-and-groove with a rail
    def boards(a, b, at):
        n = max(1, round((b - a) / 0.115))
        for k in range(n):
            at(a + (k + 0.5) * (b - a) / n, (b - a) / n - 0.004)
    for s in (-1, 1):
        boards(Z1, Z0, lambda u, w, s=s: S.append(put(bbox("tg", (0.018, 0.95, w), (s * (W / 2 - 0.009), 0.475, u), M.door, 0.004, 1), 1.0, (u * 3, 0))))
        S.append(put(bbox("rail", (0.05, 0.04, d), (s * (W / 2 - 0.025), 0.965, c), M.door, 0.008, 2), 1.0))
        S.append(put(bbox("skirt", (0.03, 0.14, d), (s * (W / 2 - 0.015), 0.07, c), M.door, 0.006, 1), 1.0))
        x0, x1 = sorted((s * 0.64, s * W / 2))
        boards(x0, x1, lambda u, w: S.append(put(bbox("tg", (w, 0.95, 0.018), (u, 0.475, Z1 + 0.009), M.door, 0.004, 1), 1.0, (u * 3, 0))))
        S.append(put(bbox("rail", (x1 - x0, 0.04, 0.05), ((x0 + x1) / 2, 0.965, Z1 + 0.025), M.door, 0.008, 2), 1.0))
    # the locked door: frame, four panels, a window, bolts, a chain and a padlock
    for s in (-1, 1):
        S.append(put(bbox("jamb", (0.13, 2.2, 0.2), (s * 0.565, 1.1, Z1 + 0.01), M.door, 0.014, 2), 1.0, (s, 0)))
        S.append(put(bbox("stile", (0.19, 2.1, 0.055), (s * 0.405, 1.05, Z1), M.wood, 0.005, 1), 1.0, (s * 0.4, 0)))
        S.append(put(bbox("w_stop", (0.018, 0.6, 0.03), (s * 0.301, 1.25, Z1 + 0.026), M.door, 0.005, 1), 1.0))
    S.append(put(bbox("head", (1.36, 0.16, 0.22), (0, 2.18, Z1 + 0.015), M.door, 0.014, 2), 1.0))
    S.append(put(bbox("head2", (1.5, 0.04, 0.27), (0, 2.275, Z1 + 0.03), M.door, 0.01, 2), 1.0))
    for y, h in ((0.12, 0.24), (0.88, 0.14), (1.625, 0.15), (2.04, 0.12)):
        S.append(put(bbox("d_rail", (0.63, h, 0.055), (0, y, Z1), M.wood, 0.005, 1), 1.0, (0.3, y)))
    S.append(put(bbox("d_mid", (0.1, 0.6, 0.055), (0, 0.52, Z1), M.wood, 0.005, 1), 1.0))
    for x, w, y, h in ((-0.18, 0.28, 0.52, 0.6), (0.18, 0.28, 0.52, 0.6), (0, 0.64, 1.84, 0.3)):
        S.append(put(box("d_back", (w, h, 0.016), (x, y, Z1), M.wood), 1.0, (x, y)))
        S.append(put(bbox("d_field", (w - 0.08, h - 0.08, 0.022), (x, y, Z1 + 0.008), M.wood, 0.009, 2), 1.0, (x, y)))
    for y in (0.957, 1.543):
        S.append(put(bbox("w_stop2", (0.62, 0.018, 0.03), (0, y, Z1 + 0.026), M.door, 0.005, 1), 1.0))
    for y in (0.35, 1.8):                           # strap hinges
        S.append(slab("strap", [(-0.5, y - 0.03), (-0.12, y - 0.016), (-0.07, y), (-0.12, y + 0.016), (-0.5, y + 0.03)], Z1 + 0.028, Z1 + 0.035, M.cast, 0.002))
        S.append(cylinder("pin", 0.014, 0.09, (-0.505, y, Z1 + 0.04), M.cast, verts=14))
        for x in (-0.42, -0.3, -0.18):
            S.append(cylinder("stud", 0.008, 0.008, (x, y, Z1 + 0.037), M.cast, axis="z", verts=10))
    S.append(bbox("bolt_plate", (0.3, 0.07, 0.008), (0.34, 0.8, Z1 + 0.032), M.cast, 0.002, 1))
    S.append(cylinder("bolt", 0.012, 0.42, (0.38, 0.8, Z1 + 0.055), M.steel, axis="x", verts=16))
    for x in (0.23, 0.42, 0.56):
        S.append(bbox("bolt_eye", (0.022, 0.05, 0.05), (x, 0.8, Z1 + 0.05), M.cast, 0.006, 2))
    S.append(lathe("knob", [(0.03, 0), (0.03, 0.006), (0.012, 0.01), (0.01, 0.03), (0.028, 0.042), (0.03, 0.055), (0.018, 0.066), (0, 0.068)], (0.41, 1.06, Z1 + 0.027), M.brass, 24, axis="z"))
    S.append(bbox("scutcheon", (0.04, 0.09, 0.004), (0.41, 0.96, Z1 + 0.029), M.brass, 0.002, 1))
    for k in range(13):                             # chain, hanging between two staples
        u = k / 12
        o = lathe("link", [(0.012, 0), (0.0155, 0.0035), (0.019, 0), (0.0155, -0.0035), (0.012, 0)], (0.2 + u * 0.34, 0.72 - 0.09 * math.sin(u * math.pi), Z1 + 0.05), M.steel, 14, axis="z" if k % 2 else "y")
        o.scale.x = 1.35
        S.append(o)
    S.append(bbox("padlock", (0.06, 0.055, 0.022), (0.37, 0.585, Z1 + 0.05), M.brass, 0.008, 2))
    S.append(tube("shackle", [(0.352, 0.61, Z1 + 0.05), (0.352, 0.64, Z1 + 0.05), (0.37, 0.655, Z1 + 0.05), (0.388, 0.64, Z1 + 0.05), (0.388, 0.61, Z1 + 0.05)], 0.004, M.steel, 8))
    # the store room behind it: bare, with shelves and one high window
    z2 = Z1 - 1.65
    S.append(put(box("b_back", (2.6, HH, 0.06), (0, HH / 2, z2 - 0.03), M.soot), 1.6))
    for s in (-1, 1):
        S.append(put(box("b_side", (0.06, HH, 1.6), (s * 1.3, HH / 2, Z1 - 0.9), M.soot), 1.6))
        for y in (0.7, 1.25, 1.8):
            S.append(put(bbox("b_shelf", (0.5, 0.025, 0.26), (s * 0.85, y, z2 + 0.13), M.door, 0.004, 1), 1.0))
            u = s * 0.85 - 0.22
            while u < s * 0.85 + 0.2:
                q = rnd.uniform(0.05, 0.11)
                S.append(put(bbox("b_box", (q, rnd.uniform(0.08, 0.3), 0.14), (u + q / 2, y + 0.14, z2 + 0.14), rnd.choice((M.door, M.wood, M.card, M.cloth)), 0.004, 1), 0.7, (u, y)))
                u += q + 0.01
    # the way you came in, behind you
    for x, w, y, h in ((-0.56, 0.12, 1.08, 2.16), (0.56, 0.12, 1.08, 2.16), (0, 1.24, 2.2, 0.12)):
        S.append(put(bbox("frame", (w, h, 0.12), (x, y, Z0 - 0.06), M.door, 0.012, 2)))
    S.append(put(bbox("leaf", (1.0, 2.12, 0.05), (0, 1.06, Z0 - 0.06), M.wood, 0.006, 1), 0.9))
    for x in (-0.25, 0.25):
        for y, h in ((0.55, 0.75), (1.5, 0.85)):
            S.append(put(bbox("leafpanel", (0.38, h, 0.02), (x, y, Z0 - 0.09), M.wood, 0.009, 2), 0.9))
    return S


# ------------------------------------------------------------------ what stands in it

def jar(x, y, z, r=0.04, h=0.1, full=0.7, mat=None):
    """A glass jar of small parts with a tin lid."""
    P = [lathe("jar_in", [(0, 0.004), (r * 0.9, 0.004), (r * 0.9, h * full), (0, h * full + r * 0.15)], (x, y, z), mat or M.steel, 16),
         lathe("jar_lid", [(r * 0.86, h), (r * 0.9, h + 0.004), (r * 0.9, h + 0.016), (r * 0.8, h + 0.02), (0, h + 0.02)], (x, y, z), M.cast, 18)]
    return P, [lathe("jar_glass", [(r * 0.8, 0), (r, 0.006), (r, h * 0.85), (r * 0.84, h * 0.95), (r * 0.84, h)], (x, y, z), M.pane, 18)]


def movement(x, y, z, s, yaw):
    """The works of a clock: two plates, posts, a train of wheels, a drum, and nothing else. No dial, no hands."""
    P = []
    for q in (-0.03, 0.03):                         # skeleton plates: bars round the edge and across, so the wheels show
        for pts in ([(-0.07, -0.09), (0.07, -0.09), (0.07, -0.07), (-0.07, -0.07)], [(-0.045, 0.075), (0.045, 0.075), (0.045, 0.09), (-0.045, 0.09)], [(-0.07, -0.07), (-0.054, -0.07), (-0.054, 0.056), (-0.034, 0.075), (-0.045, 0.09), (-0.07, 0.062)],
                    [(0.07, -0.07), (0.07, 0.062), (0.045, 0.09), (0.034, 0.075), (0.054, 0.056), (0.054, -0.07)], [(-0.026, -0.07), (-0.014, -0.07), (0.016, 0.075), (0.004, 0.075)], [(-0.054, -0.006), (0.054, 0.012), (0.054, 0.022), (-0.054, 0.004)]):
            P.append(slab("plate", pts, q, q + 0.003, M.brass, 0.0005))
    for a in (-0.058, 0.058):
        for b in (-0.076, 0.056):
            P.append(cylinder("post", 0.0045, 0.06, (a, b, 0), M.steel, axis="z", verts=10))
    for a, b, r, n, q in ((-0.02, -0.04, 0.04, 44, -0.012), (0.028, 0.0, 0.03, 36, 0.0), (-0.012, 0.035, 0.025, 30, 0.01), (0.02, 0.06, 0.016, 15, 0.018)):
        P += [gear("gear", r, n, 0.0022, (a, b, q), M.brass), cylinder("arbor", 0.002, 0.07, (a, b, 0), M.steel, axis="z", verts=8)]
    P.append(cylinder("drum", 0.026, 0.026, (-0.02, -0.04, 0.005), M.brass, axis="z", verts=26))
    P.append(box("foot", (0.16, 0.012, 0.09), (0, -0.096, 0), M.wood))
    for o in P:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    ob = group(P, name="movement")
    ob.scale = (s, s, s)
    ob.rotation_euler = (0, 0, yaw)
    ob.location = T(x, y + 0.1 * s, z)
    return ob


def lathe_machine(x, y, z):
    """A small watchmaker's lathe, along z."""
    P = [cylinder("bed", 0.017, 0.5, (x, y + 0.11, z), M.steel, axis="z", verts=20), bbox("lm_foot", (0.11, 0.03, 0.12), (x, y + 0.015, z), M.cast, 0.008, 2), lathe("lm_post", [(0.03, 0.03), (0.018, 0.05), (0.018, 0.09), (0.026, 0.11)], (x, y, z), M.cast, 18)]
    for q, h in ((-0.17, 0.1), (0.16, 0.08)):
        P += [bbox("lm_head", (0.055, h, 0.085), (x, y + 0.11 + h / 2, z + q), M.cast, 0.012, 2), cylinder("lm_spindle", 0.012, 0.15, (x, y + 0.11 + h * 0.72, z + q), M.steel, axis="z", verts=16)]
    P += [lathe("lm_pulley", [(0.0, -0.02), (0.045, -0.02), (0.045, -0.012), (0.035, -0.008), (0.035, -0.002), (0.028, 0.002), (0.028, 0.012), (0, 0.012)], (x, y + 0.182, z - 0.2), M.brass, 28, axis="z"),
          bbox("lm_rest", (0.07, 0.014, 0.07), (x + 0.02, y + 0.142, z + 0.02), M.cast, 0.004, 1), bbox("lm_rest2", (0.012, 0.03, 0.08), (x + 0.045, y + 0.165, z + 0.02), M.steel, 0.003, 1), cylinder("lm_work", 0.007, 0.16, (x, y + 0.182, z - 0.04), M.brass, axis="z", verts=12)]
    return P


def bench(U):
    D = []
    x, z0, z1, y = -W / 2 + 0.38, -2.5, 0.75, 0.86
    c = (z0 + z1) / 2
    for k, xx in enumerate((x - 0.23, x, x + 0.23)):
        D.append(put(bbox("b_top", (0.225, 0.06, z1 - z0), (xx, y, c), M.wood, 0.007, 2), 1.3, (k * 0.31, k * 0.17)))
    D.append(put(bbox("b_apron", (0.035, 0.15, z1 - z0 - 0.1), (x + 0.3, y - 0.105, c), M.wood, 0.005, 1), 1.0))
    for zz in (z0 + 0.1, c, z1 - 0.1):
        for xx in (x - 0.28, x + 0.28):
            D.append(put(bbox("b_leg", (0.09, y - 0.03, 0.09), (xx, (y - 0.03) / 2, zz), M.wood, 0.01, 2), 0.9, (zz, xx)))
    D.append(put(bbox("b_under", (0.56, 0.03, z1 - z0 - 0.1), (x, 0.24, c), M.wood, 0.005, 1), 1.0))
    u = z0 + 0.2
    while u < z1 - 0.3:
        w, h = rnd.uniform(0.18, 0.4), rnd.uniform(0.12, 0.34)
        D.append(put(bbox("b_box", (0.4, h, w), (x, 0.255 + h / 2, u + w / 2), rnd.choice((M.wood, M.door, M.leather, M.cloth)), 0.008, 1, rnd.uniform(-0.08, 0.08)), 0.8, (u, 1)))
        u += w + rnd.uniform(0.02, 0.09)
    t = y + 0.03
    # nearest: a vice; then the mat with a watch in pieces; the lathe; movements waiting
    D.append(asset("bench_vice_01", 0.34, (x + 0.16, t, 0.5), math.pi / 2))
    D += lathe_machine(x - 0.08, t, -0.75)
    D.append(box("mat", (0.36, 0.004, 0.52), (x + 0.1, t + 0.001, -0.12), M.cloth))
    for k in range(26):
        r = rnd.uniform(0.008, 0.034)
        D.append(gear("gear", r, max(10, int(r * 900)), 0.002, (x + rnd.uniform(-0.05, 0.25), t + 0.005 + k * 0.0003, rnd.uniform(-0.34, 0.1)), M.brass if k % 4 else M.steel, axis="y"))
    for k in range(6):
        q = -1.14 + k * 0.032
        D += [cylinder("tool_h", 0.008, 0.08, (x + 0.2, t + 0.009, q), M.wood if k % 2 else M.red, axis="x", verts=12), cylinder("tool_b", 0.0028, 0.11, (x + 0.105, t + 0.009, q), M.steel, axis="x", verts=8)]
    for zz, s, a in ((-1.45, 1.15, 1.2), (-1.75, 0.9, 1.75), (-2.02, 1.3, 1.4)):
        D.append(movement(x - 0.05, t, zz, s, a))
    # hands of clocks, a whole dish of them
    D.append(lathe("dish", [(0, 0.004), (0.07, 0.004), (0.1, 0.025), (0.104, 0.024), (0.075, 0.0), (0, 0.0)], (x + 0.17, t, -1.62), M.white, 32))
    for k in range(34):
        a, ln = rnd.uniform(0, 6.3), rnd.uniform(0.05, 0.1)
        o = slab("loose_hand", [(-0.0018, -ln * 0.3), (0.0018, -ln * 0.3), (0.003, ln * 0.35), (0, ln * 0.7), (-0.003, ln * 0.35)], 0, 0.0008, M.iron if k % 3 else M.steel)
        o.rotation_euler = (-math.pi / 2 + rnd.uniform(-0.3, 0.3), rnd.uniform(-0.2, 0.2), a)
        o.location = T(x + 0.17 + rnd.uniform(-0.045, 0.045), t + 0.012 + k * 0.0008, -1.62 + rnd.uniform(-0.045, 0.045))
        D.append(o)
    # a lamp on a jointed arm, and a lens on a stand
    D.append(tube("arm", [(x - 0.28, t, 0.14), (x - 0.28, t + 0.3, 0.14), (x - 0.05, t + 0.52, 0.06)], 0.007, M.brass, 10, smooth=False))
    D.append(lathe("arm_foot", [(0, 0.02), (0.05, 0.016), (0.06, 0)], (x - 0.28, t, 0.14), M.cast, 24))
    o = lathe("arm_shade", [(0.02, 0.07), (0.035, 0.06), (0.09, 0.0), (0.088, -0.002), (0.032, 0.052), (0, 0.055)], (0, 0, 0), M.enamel, 30)
    o.rotation_euler, o.location = (0.15, 0.45, 0), T(x - 0.03, t + 0.46, 0.05)
    D.append(o)
    D += [lathe("oil", [(0.024, 0), (0.026, 0.004), (0.026, 0.05), (0.01, 0.064), (0.008, 0.1), (0.005, 0.15), (0, 0.15)], (x + 0.2, t, -0.5), M.brass, 18)]
    for k in range(5):
        a, b = jar(x - 0.24, t, -0.32 - k * 0.1, 0.04, 0.085 + (k % 3) * 0.02, 0.4 + 0.1 * (k % 4), (M.steel, M.brass, M.iron)[k % 3])
        D += a
        U += b
    # the wall above: a rail of hanging tools
    D.append(put(bbox("rack", (0.022, 0.4, 2.4), (-W / 2 + 0.011, 1.3, -1.15), M.door, 0.004, 1), 1.0))
    X = -W / 2 + 0.032
    for k in range(17):
        q = -2.28 + k * 0.142
        D.append(cylinder("nail", 0.003, 0.03, (X + 0.002, 1.455, q), M.iron, axis="x", verts=6))
        kind = k % 6
        if kind == 0:                               # hammer
            D += [bbox("t", (0.014, 0.25, 0.018), (X + 0.008, 1.32, q), M.wood, 0.004, 1), bbox("t", (0.026, 0.026, 0.09), (X + 0.012, 1.44, q), M.cast, 0.005, 1)]
        elif kind == 1:                             # pliers
            for s in (-1, 1):
                D.append(tube("t", [(X + 0.008, 1.45, q + s * 0.006), (X + 0.008, 1.4, q), (X + 0.008, 1.36, q - s * 0.012), (X + 0.008, 1.26, q - s * 0.024)], 0.005, M.cast, 8))
        elif kind == 2:                             # saw
            D += [tube("t", [(X + 0.008, 1.23, q - 0.03), (X + 0.008, 1.42, q - 0.03), (X + 0.008, 1.45, q), (X + 0.008, 1.42, q + 0.04), (X + 0.008, 1.23, q + 0.04)], 0.0035, M.steel, 8), box("t", (0.001, 0.006, 0.07), (X + 0.008, 1.25, q + 0.005), M.steel), cylinder("t", 0.01, 0.09, (X + 0.008, 1.18, q - 0.03), M.wood, verts=12)]
        elif kind == 3:                             # file
            D += [cylinder("t", 0.011, 0.09, (X + 0.011, 1.4, q), M.wood, verts=12), bbox("t", (0.004, 0.17, 0.016), (X + 0.008, 1.27, q), M.steel, 0.001, 1)]
        elif kind == 4:                             # a wheel
            D.append(gear("t", 0.055, 40, 0.004, (X + 0.004, 1.385, q), M.brass, axis="z"))
            D[-1].rotation_euler = (0, 0, math.pi / 2)
        else:                                       # calipers
            for s in (-1, 1):
                D.append(tube("t", [(X + 0.006, 1.45, q), (X + 0.006, 1.38, q + s * 0.035), (X + 0.006, 1.3, q + s * 0.035), (X + 0.006, 1.24, q + s * 0.008)], 0.003, M.steel, 8))
    # the stool
    sx, sz = x + 0.68, -0.2
    D.append(lathe("stool", [(0, 0.56), (0.15, 0.56), (0.17, 0.575), (0.17, 0.6), (0.15, 0.615), (0, 0.61)], (sx, 0, sz), M.leather, 30))
    for k in range(4):
        a = k * math.pi / 2 + 0.6
        D.append(tube("stool_leg", [(sx + math.cos(a) * 0.1, 0.56, sz + math.sin(a) * 0.1), (sx + math.cos(a) * 0.19, 0.0, sz + math.sin(a) * 0.19)], 0.015, M.wood, 10))
    return D


def right_side(U):
    D = []
    # an iron stove, cold, with its pipe into the wall
    x, z = W / 2 - 0.42, 0.75
    D.append(put(bbox("hearth", (0.8, 0.05, 0.8), (x, 0.025, z), M.soot, 0.01, 1), 0.8))
    D.append(lathe("stove", [(0, 0.2), (0.2, 0.2), (0.22, 0.22), (0.22, 0.26), (0.2, 0.28), (0.235, 0.45), (0.235, 0.6), (0.2, 0.78), (0.22, 0.8), (0.22, 0.84), (0.1, 0.9), (0.08, 0.91), (0, 0.91)], (x, 0, z), M.cast, 36))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        D.append(tube("stove_leg", [(x + math.cos(a) * 0.15, 0.22, z + math.sin(a) * 0.15), (x + math.cos(a) * 0.23, 0.13, z + math.sin(a) * 0.23), (x + math.cos(a) * 0.21, 0.05, z + math.sin(a) * 0.21)], 0.017, M.cast, 10))
    D.append(bbox("stove_door", (0.03, 0.2, 0.2), (x - 0.225, 0.5, z), M.cast, 0.012, 2))
    for k in range(4):
        D.append(box("stove_slot", (0.01, 0.012, 0.13), (x - 0.24, 0.44 + k * 0.035, z), M.dark))
    D.append(tube("pipe", [(x, 0.88, z), (x, 2.2, z), (x + 0.05, 2.36, z), (x + 0.16, 2.42, z), (W / 2 + 0.02, 2.42, z)], 0.07, M.cast, 20))
    for y in (1.3, 1.85):
        D.append(lathe("collar", [(0.07, -0.015), (0.08, -0.015), (0.08, 0.015), (0.07, 0.015)], (x, y, z), M.cast, 24))
    D.append(lathe("kettle", [(0, 0), (0.085, 0), (0.1, 0.02), (0.095, 0.08), (0.05, 0.12), (0.02, 0.125), (0.02, 0.135), (0.012, 0.15), (0, 0.15)], (x - 0.07, 0.885, z + 0.02), M.enamel, 28))
    D.append(tube("spout", [(x - 0.15, 0.92, z + 0.02), (x - 0.2, 0.96, z + 0.02), (x - 0.215, 1.005, z + 0.02)], 0.012, M.enamel, 10))
    # tall open shelves between the stove and the far wall
    X, a0, a1 = W / 2 - 0.17, -2.95, -0.55
    for zz in (a0, (a0 + a1) / 2, a1):
        D.append(put(bbox("s_side", (0.32, 1.72, 0.035), (X, 0.86, zz), M.wood, 0.005, 1), 1.0, (zz, 0)))
    for y in (0.1, 0.5, 0.9, 1.3, 1.7):
        D.append(put(bbox("s_shelf", (0.32, 0.028, a1 - a0), (X, y, (a0 + a1) / 2), M.wood, 0.004, 1), 1.0, (y, 0.3)))
        if y > 1.6:
            continue
        for b0 in (a0 + 0.04, (a0 + a1) / 2 + 0.04):
            u, b1 = b0, b0 + 1.1
            while u < b1 - 0.1:
                if rnd.random() < 0.34:             # an empty place on the shelf
                    u += rnd.uniform(0.14, 0.34)
                    continue
                k = rnd.random()
                if y in (0.9, 1.3) and k < 0.5:
                    r = rnd.uniform(0.035, 0.055)
                    p, g = jar(X + rnd.uniform(-0.05, 0.03), y + 0.014, u + r, r, rnd.uniform(0.1, 0.19), rnd.uniform(0.3, 0.9), rnd.choice((M.steel, M.brass, M.iron, M.red)))
                    D += p
                    U += g
                    u += 2 * r + 0.015
                elif k < 0.72:
                    w = rnd.uniform(0.12, 0.26)
                    h = rnd.uniform(0.1, 0.3)
                    D.append(put(bbox("s_box", (0.24, h, w), (X, y + 0.014 + h / 2, u + w / 2), rnd.choice((M.wood, M.door, M.cloth, M.leather, M.card)), 0.006, 1, rnd.uniform(-0.05, 0.05)), 0.8, (u, y)))
                    u += w + 0.03
                elif k < 0.88:
                    for _ in range(rnd.randint(3, 7)):
                        w, h = rnd.uniform(0.018, 0.04), rnd.uniform(0.18, 0.28)
                        if u + w > b1:
                            break
                        D.append(bbox("s_book", (0.17, h, w), (X - 0.02, y + 0.014 + h / 2, u + w / 2), rnd.choice((M.leather, M.cloth, M.red, M.enamel)), 0.003, 1))
                        u += w + 0.002
                    u += 0.03
                elif u + 0.2 < b1:
                    D.append(movement(X, y + 0.02, u + 0.1, 1.0, -math.pi / 2 + rnd.uniform(-0.3, 0.3)))
                    u += 0.23
    D.append(asset("wooden_crate_02", 0.6, (W / 2 - 0.45, 0, 1.75), 0.15))
    for k in range(3):
        D.append(lathe("roll", [(0.012, 0), (0.03, 0), (0.03, 0.75), (0.012, 0.75)], (W / 2 - 0.5 + k * 0.08, 0.06, 1.7 + (k % 2) * 0.07), M.paper, 16))
        D[-1].rotation_euler = (rnd.uniform(-0.1, 0.1), rnd.uniform(0.03, 0.16), 0)
    # the uncle's coat and hat by the far wall, right of the door
    for k in range(3):
        D.append(tube("peg", [(1.0 + k * 0.22, 1.78, Z1 + 0.02), (1.0 + k * 0.22, 1.77, Z1 + 0.08), (1.0 + k * 0.22, 1.8, Z1 + 0.1)], 0.008, M.brass, 8))
    D.append(put(bbox("pegboard", (0.75, 0.09, 0.02), (1.22, 1.78, Z1 + 0.012), M.door, 0.005, 1), 1.0))
    return D


def coat():
    """A leather work apron on its peg, with folds."""
    n, m = 26, 22
    v, f = [], []
    for j in range(m + 1):
        t = j / m
        w = 0.09 + 0.15 * min(1, t * 3.2)
        for i in range(n + 1):
            s = i / n * 2 - 1
            v.append((1.22 + s * w, 1.74 - t * 0.92 - 0.03 * abs(s) * (t < 0.2), Z1 + 0.055 + 0.018 * math.sin(s * 9 + t * 1.3) * t + 0.02 * (1 - s * s)))
    for j in range(m):
        for i in range(n):
            a = j * (n + 1) + i
            f.append((a, a + n + 1, a + n + 2, a + 1))
    import trains
    o = trains.poly("apron", v, f, M.leather, smooth=True)
    mod = o.modifiers.new("t", "SOLIDIFY")
    mod.thickness = 0.005
    geo.apply_modifiers(o)
    return [o, tube("apron_loop", [(1.15, 1.72, Z1 + 0.07), (1.2, 1.8, Z1 + 0.09), (1.24, 1.8, Z1 + 0.09), (1.29, 1.72, Z1 + 0.07)], 0.004, M.leather, 8)]


def overhead():
    """Wheels of a tower clock on an iron shaft under the beams, and chains that hang from them."""
    D = []
    y, z = HH - 0.36, -2.1
    D.append(cylinder("shaft", 0.02, W, (0, y, z), M.cast, axis="x", verts=16))
    for x, r, n in ((-1.5, 0.3, 48), (-1.2, 0.17, 28), (1.15, 0.34, 56), (1.6, 0.2, 32)):
        o = gear("big", r, n, 0.03, (0, 0, 0), M.cast, 6)
        o.rotation_euler = (0, 0, math.pi / 2)
        o.location = T(x, y, z)
        D.append(o)
    for x in (-2.2, -0.75, 0.75, 2.2):
        D.append(bbox("hanger", (0.04, 0.36, 0.06), (x, HH - 0.2, z), M.cast, 0.006, 1))
    for x, ln in ((-1.2, 0.75), (1.6, 0.6)):
        for k in range(int(ln / 0.034)):
            o = lathe("chain", [(0.008, 0), (0.011, 0.003), (0.014, 0), (0.011, -0.003), (0.008, 0)], (x + 0.02, y - 0.17 - k * 0.034, z), M.cast, 10, axis="x" if k % 2 else "z")
            o.scale.z = 1.5
            D.append(o)
        D.append(lathe("weight", [(0, 0), (0.04, 0.01), (0.045, 0.03), (0.045, 0.24), (0.03, 0.26), (0.008, 0.28), (0, 0.3)], (x + 0.02, y - 0.17 - ln - 0.29, z), M.cast, 20))
    return D


# ------------------------------------------------------------------ the clocks on the walls

def hang(K):
    out, taken = [], {"l": [], "r": [], "b": []}

    def free(w, u0, u1, v0, v1, gap=0.015):
        return all(u1 + gap < a or u0 - gap > b or v1 + gap < c or v0 - gap > d for a, b, c, d in taken[w])
    taken["l"] += [(-2.4, 0.1, 0, 1.53)]
    taken["r"] += [(-3.2, -0.5, 0, 2.02), (0.3, 1.2, 0, 2.6)]
    taken["b"] += [(-0.78, 0.78, 0, 2.34), (0.8, 1.66, 0, 1.9)]

    def add(k, w, u, v, s, tilt=0.0):
        _, hw, dn, up = K[k]
        taken[w].append((u - hw * s, u + hw * s, v - dn * s, v + up * s))
        out.append((k, *((-W / 2 + 0.002, v, u, math.pi / 2) if w == "l" else (W / 2 - 0.002, v, u, -math.pi / 2) if w == "r" else (u, v, Z1 + 0.002, 0.0)), s, tilt))
    add("ship", "l", -1.0, 2.25, 0.24)              # the one you wake up in
    add("school", "b", -1.75, 1.85, 0.17)
    add("cuckoo", "b", 2.05, 1.95, 0.12)
    add("octagon", "r", -1.75, 2.4, 0.2)
    # few, so that each one is seen: a big one, smaller ones near it, and bare wall between
    taken["b"] += [(0.8, 1.75, 0, 3)]
    want = {"l": 10, "r": 6, "b": 5}
    for size, share in ((0.13, 0.25), (0.1, 0.35), (0.07, 0.4)):
        left = {w: max(1, round(n * share)) for w, n in want.items()}
        for _ in range(4000):
            w = rnd.choice("lrb")
            if not left[w]:
                continue
            k = rnd.choice(("ship", "school", "octagon", "black", "cuckoo") if size > 0.08 else ("ship", "black", "octagon"))
            s = size * rnd.uniform(0.9, 1.1)
            _, hw, dn, up = K[k]
            lo, hi = (Z1 + 0.15, Z0 - 0.5) if w != "b" else (-W / 2 + 0.12, W / 2 - 0.12)
            u, v = rnd.uniform(lo + hw * s, hi - hw * s), rnd.uniform(1.25 + dn * s, HH - 0.45 - up * s)
            if free(w, u - hw * s, u + hw * s, v - dn * s, v + up * s, 0.09):
                add(k, w, u, v, s, rnd.uniform(-0.04, 0.04))
                left[w] -= 1
    # three that stand on the shelves, two on the bench
    for z, k, s in ((-2.6, "mantel", 0.085), (-1.3, "mantel", 0.095), (-0.95, "carriage", 0.055)):
        out.append((k, W / 2 - 0.17, 1.715, z, -math.pi / 2 + rnd.uniform(-0.2, 0.2), s, 0.0))
    out.append(("mantel", -W / 2 + 0.24, 0.89, -2.32, 0.9, 0.095, 0.0))
    return out


def lights(U, D):
    x, y, z = LAMP
    D += [cylinder("lp_rose", 0.05, 0.03, (x, HH - 0.025, z), M.brass, verts=24), cylinder("lp_flex", 0.005, HH - y - 0.1, (x, (HH + y + 0.1) / 2, z), M.iron, verts=8),
          lathe("lp_shade", [(0.03, 0.1), (0.045, 0.085), (0.1, 0.05), (0.19, -0.005), (0.2, -0.015), (0.195, -0.019)], (x, y, z), M.enamel, 40), lathe("lp_inside", [(0.195, -0.019), (0.185, -0.013), (0.095, 0.04), (0.035, 0.075), (0, 0.08)], (x, y, z), M.white, 40),
          lathe("lp_cap", [(0, 0.13), (0.02, 0.125), (0.03, 0.1), (0.03, 0.05), (0.02, 0.04)], (x, y, z), M.brass, 20)]
    U.append(lathe("bulb", [(0, -0.055), (0.022, -0.05), (0.036, -0.03), (0.036, -0.008), (0.018, 0.03), (0.014, 0.055), (0, 0.055)], (x, y, z), M.bulb, 20))
    li = bpy.data.lights.new("lamp", "SPOT")        # the shade holds the light down: a warm pool, and the dark above it
    li.energy, li.color, li.shadow_soft_size = 460, (1, 0.7, 0.4), 0.045
    li.spot_size, li.spot_blend = math.radians(138), 0.55
    ob = geo.link(bpy.data.objects.new("lamp", li))
    ob.location = T(x, y - 0.06, z)

    def area(name, w, h, watts, color, at, rot):
        q = bpy.data.lights.new(name, "AREA")
        q.shape, q.size, q.size_y, q.energy, q.color = "RECTANGLE", w, h, watts, color
        o = geo.link(bpy.data.objects.new(name, q))
        o.location, o.rotation_euler = T(*at), rot
        return o
    # the green lamp on the bench has been left on: its own small pool on the work
    arm = next(o for o in bpy.data.objects if o.name.startswith("arm_shade"))
    li = bpy.data.lights.new("bench", "SPOT")
    li.energy, li.color, li.shadow_soft_size, li.spot_size, li.spot_blend = 42, (1, 0.8, 0.5), 0.02, math.radians(120), 0.4
    desk = geo.link(bpy.data.objects.new("bench", li))
    desk.location = arm.location.copy()
    desk.location.z -= 0.01
    desk.rotation_euler = arm.rotation_euler
    return [ob, desk, area("fill", 4.0, 4.0, 4.5, (0.75, 0.85, 1.0), (0, HH - 0.3, 0.0), (0, 0, 0)), area("moon", 0.7, 0.4, 34, (0.4, 0.62, 1.0), (0.9, 2.7, Z1 - 0.7), (0.5, 0.7, 0)), area("moonbeam", 0.5, 0.35, 120, (0.36, 0.6, 1.0), (0.0, 2.0, Z1 - 0.95), (-0.95, 0, 0))]


LOOK = {"front": ((0, 1.55, 0.9), 0, -0.02), "left": ((0, 1.55, 0.9), 0.95, -0.12), "right": ((0, 1.55, 0.9), -0.95, -0.1), "caught": ((-2.15, 2.25, -1.0), -1.75, -0.32), "door": ((0, 1.5, -1.6), 0, -0.1), "bench": ((-1.0, 1.6, -0.4), 1.5, -0.5)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=160)
    ap.add_argument("--px", type=int, default=4096)
    ap.add_argument("--look", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), "shop")
    tex = os.path.join(out, "tex")
    os.makedirs(tex, exist_ok=True)
    geo.reset()
    markers.reset()
    atmos.reset()
    materials(tex)
    U = []
    S = shell()
    C, D = bench(U), right_side(U) + coat() + overhead()
    lamps = lights(U, D)
    U.append(box("door_pane", (0.62, 0.6, 0.004), (0, 1.25, Z1), M.pane))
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
    for o in S + C + D:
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
    atmos.configure(bounds=(-W / 2, W / 2, Z1, Z0), grime=0.85, wet=0.0, bounces=5, ao=(0.35, 0.6), paths=[(0, 2.4, 0, -2.9, 0.6)])
    A = geo.join(S, "shop_room")
    B = geo.join(C, "shop_bench")
    E = geo.join(D, "shop_things")
    r, t = LB.cull_hidden([A, B, E])
    print(f"CULL {r} of {t}")
    LB._split_materials([B], "_b")
    LB._split_materials([E], "_c")
    for o in U:
        o.hide_render = True
    import station
    for ob, nm in ((A, "shop_room"), (B, "shop_bench"), (E, "shop_things")):
        LB.lightmap_uvs([ob], 0.0015)
    for ob, nm in ((A, "shop_room"), (B, "shop_bench"), (E, "shop_things")):
        f = station.dust([ob], a.px, a.samples, nm != "shop_room")
        im = LB.denoise(LB._bake_array([ob], nm, a.px, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))[..., :3] * f[..., None]
        LB.attach_lightmap([ob], LB._save_lightmap(im, f"{nm}_lightmap", out))
        print(f"TIME baked {nm}, 99% {float(np.percentile(im, 99)):.2f}", flush=True)
    with open(os.path.join(out, "shop.json"), "w") as f:
        json.dump([[k, *[round(v, 4) for v in q]] for k, *q in places], f)
    for o in copies + lamps + list(models.values()):   # the clocks themselves are in store.glb
        bpy.data.objects.remove(o)
    for o in U:
        o.hide_render = False
    for o in [A, B, E]:
        print("PART", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "shop.blend"), compress=True)
    LB.export(os.path.join(out, "shop.glb"), os.path.join(out, "shop.stats.json"))


if __name__ == "__main__":
    main()
