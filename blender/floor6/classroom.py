# classroom.py  -  Floor 6's last room: a computer classroom (general: no school name, no emblem, no brand).
# Modelled on the teacher's own photos (sessions/16-pointers/story/reference). Run by scripts/assets/floor6-classroom.sh:
#   Blender -b --factory-startup --python blender/floor6/classroom.py -- --out blender/out/floor6 [--samples 256] [--px 2048]
# Game axes (x right, y up, z towards the player), metres; the sizes are those of classroom() in src/floors/floor6/places.js.
#
# Two bakes on the same UVs: night (the fifteen ceiling panels) inside the GLB, morning (sun under the blinds) as two
# PNGs beside it. Chairs, monitors and keyboards are exported ONCE: the game draws them 48 times. They are baked at the
# middle table with all 48 places filled, so every copy carries the light and shade of a chair between other chairs.
import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "floor5"))

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import bake5  # noqa: E402
import kit  # noqa: E402
from lib import atmos, bake as LB, geo, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material  # noqa: E402

W, H, Z0, Z1 = 9.6, 3.05, 4.8, -9.4
MID = (Z0 + Z1) / 2
TABLES = (-3.05, 0.0, 3.05)
SEATS = [(x, s, 0.1 - i * 1.08, i) for x in TABLES for i in range(8) for s in (-1, 1)]
WINDOWS = (-7.0, -3.8, -0.6, 2.4)             # right wall, 2.3 wide, 0.76..2.8
CORRIDOR = (-6.4, -2.9, 0.6)                  # left wall, high, 1.7 x 0.62 at y 2.4
R = np.random.default_rng(6)


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--px", type=int, default=4096, help="the room; the furniture gets half")
    return ap.parse_args(argv)


# ------------------------------------------------------------------ textures

def grid_tex(path, base, n, px, seam, seam_w, vary=0.02, cloud=0.03, speck=0.0, seed=1):
    """n x n square panels per repeat with a thin seam: the porcelain floor, the metal ceiling."""
    rng = np.random.default_rng(seed)
    t = px // n
    y, x = np.mgrid[0:px, 0:px]
    col = np.array(base)[None, None] * (1 + rng.normal(0, vary, (n, n))[y // t, x // t][..., None])
    col = col * (1 + tx.noise(px, px / 8, rng)[..., None] * cloud + tx.noise(px, 2, rng)[..., None] * speck)
    d = np.minimum(np.minimum(x % t, t - 1 - x % t), np.minimum(y % t, t - 1 - y % t))
    k = np.clip(1 - d / seam_w, 0, 1)[..., None]
    return tx.save(col * (1 - k) + np.array(seam)[None, None] * k, path)


def grain(path, base, px=512, depth=0.12, seed=1, stretch=14):
    """Wood-print laminate: fine streaks along u."""
    rng = np.random.default_rng(seed)
    streak = np.zeros((px, px))
    for amp, sc in ((1.0, 60), (0.6, 26), (0.5, 9)):
        n = tx.noise(px, px / sc, rng)
        streak += amp * n[:, (np.arange(px) // stretch) % px]
    f = np.fft.fft(streak, axis=1)
    f *= np.exp(-(np.fft.fftfreq(px) * 26) ** 2)
    streak = np.real(np.fft.ifft(f, axis=1))
    streak /= np.abs(streak).max()
    return tx.save(np.array(base)[None, None] * (1 + streak[..., None] * depth * np.array([0.8, 1.0, 1.25])), path)


def rolled(path, base, px=1024, seed=7):
    """Wall paint put on with a roller: a fine stipple, faint lap marks, a few grey rubs. No pattern you can read."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    k = tx.noise(px, 2.2, rng) * 0.022 + tx.noise(px, 7, rng) * 0.012 + tx.noise(px, px / 5, rng) * 0.025
    k += 0.006 * np.sin(x * math.tau * 4 + tx.noise(px, px / 3, rng) * 2)
    col = np.array(base)[None, None] * (1 + k[..., None])
    for _ in range(26):
        cx, cy, a, ln = rng.uniform(0, 1), rng.uniform(0, 1), rng.normal(0, 0.5), rng.uniform(0.01, 0.06)
        dx, dy = (x - cx + 0.5) % 1 - 0.5, (y - cy + 0.5) % 1 - 0.5
        u, v = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
        col *= 1 - (np.exp(-(u / ln) ** 4 - (v / 0.0012) ** 2) * rng.uniform(0.04, 0.16))[..., None]
    return tx.save(col, path)


def weave(path, base, px=256, seed=1):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px]
    k = np.sin(x * math.tau / 4) * 0.02 + np.sin(y * math.tau / 4) * 0.02 + tx.noise(px, px / 6, rng) * 0.03
    return tx.save(np.array(base)[None, None] * (1 + k[..., None]), path)


def outside(path, px=512, seed=9):
    """Across the yard at night: a brick block, a few windows still lit."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    col = np.ones((px, px, 3)) * np.array([0.07, 0.10, 0.15]) * (1.5 - y[..., None])
    wall = y > 0.22
    col[wall] = np.array([0.085, 0.075, 0.08])
    row = ((y * 64).astype(int) % 2) * 0.5
    brick = (((x * 34 + row) % 1) < 0.08) | (((y * 64) % 1) < 0.14)
    col[wall & brick] *= 0.8
    for r in range(3):
        for c in range(4):
            m = (np.abs(x - (0.14 + c * 0.24)) < 0.065) & (np.abs(y - (0.36 + r * 0.22)) < 0.06)
            lit = rng.random() < 0.2
            col[m] = [0.5, 0.42, 0.25] if lit else [0.035, 0.05, 0.07]
            col[m & (np.abs(x - (0.14 + c * 0.24)) < 0.004)] *= 0.4
    return tx.save(col, path)


class Mats:
    pass


def materials(tex):
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    grid_tex(p("floor"), (0.62, 0.64, 0.65), 2, 1024, (0.3, 0.31, 0.32), 2.2, vary=0.02, cloud=0.05, speck=0.012, seed=3)
    grid_tex(p("ceiling"), (0.80, 0.80, 0.76), 2, 1024, (0.42, 0.42, 0.40), 3.2, vary=0.012, cloud=0.02, seed=4)
    rolled(p("wall"), (0.84, 0.85, 0.83))
    grain(p("beech"), (0.78, 0.70, 0.55), depth=0.10, seed=5)
    grain(p("cherry"), (0.78, 0.42, 0.18), depth=0.2, seed=6)
    grain(p("walnut"), (0.46, 0.25, 0.15), depth=0.28, seed=8)
    weave(p("blind"), (0.80, 0.81, 0.79), seed=2)
    weave(p("cushion"), (0.15, 0.27, 0.42), seed=3)
    outside(p("outside"))
    M = Mats()
    # gloss: the roughness the game uses (its lamps and the room's reflection shine on it)
    M.floor = material("floor", tex=p("floor"), gloss=0.16)
    M.ceiling = material("ceiling", tex=p("ceiling"), gloss=0.5)
    M.wall = material("wall", tex=p("wall"), gloss=0.95)
    M.beech = material("beech", tex=p("beech"), gloss=0.42)
    M.cherry = material("cherry", tex=p("cherry"), gloss=0.3)
    M.walnut = material("walnut", tex=p("walnut"), gloss=0.38)
    M.blind = material("blind", tex=p("blind"), gloss=0.95)
    M.cushion = material("cushion", tex=p("cushion"), gloss=0.95)
    c = lambda n, col, g: material(n, color=col, gloss=g)  # noqa: E731
    M.white = c("white", (0.72, 0.73, 0.71), 0.4)
    M.metal = c("metal", (0.52, 0.53, 0.54), 0.25)
    M.panel = c("panel", (0.47, 0.49, 0.48), 0.45)
    M.frame = c("frame", (0.045, 0.05, 0.055), 0.4)
    M.black = c("black", (0.034, 0.035, 0.038), 0.42)
    M.key = c("key", (0.05, 0.051, 0.055), 0.55)
    M.screen = c("screen", (0.011, 0.012, 0.015), 0.16)
    M.grey = c("grey", (0.105, 0.12, 0.135), 0.5)
    M.slot = c("slot", (0.012, 0.012, 0.013), 0.9)
    M.red = c("red", (0.42, 0.02, 0.025), 0.5)
    M.yellow = c("yellow", (0.75, 0.5, 0.03), 0.5)
    M.chalk = c("chalk", (0.83, 0.83, 0.79), 0.95)
    M.cloth = c("cloth", (0.035, 0.07, 0.2), 0.95)
    M.paper = c("paper", (0.74, 0.74, 0.7), 0.9)
    M.ink = c("ink", (0.03, 0.035, 0.05), 0.9)
    M.outside = material("outside", tex=p("outside"), unbaked=1, light=1.0)
    M.exit = material("exit", color=(0.05, 0.9, 0.35), emit=((0.04, 0.75, 0.28), 1.0), unbaked=1, emissive=1)
    M.exit_text = material("exit_text", color=(0.9, 1.0, 0.92), emit=((0.85, 1.0, 0.9), 1.0), unbaked=1, emissive=1)
    return M


# ------------------------------------------------------------------ small helpers

def tube(name, pts, r, mat, res=1, smooth_path=False):
    """A pipe or a cable through game points."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    if smooth_path:
        sp = cu.splines.new("NURBS")
        sp.points.add(len(pts) - 1)
        sp.order_u = 3
        sp.use_endpoint_u = True
        sp.resolution_u = 3
    else:
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
    for q, v in zip(sp.points, pts):
        q.co = (*T(*v), 1)
    ob = geo.link(bpy.data.objects.new(name + "_c", cu))
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    me.materials.clear()
    me.materials.append(mat)
    for f in me.polygons:
        f.use_smooth = True
        f.material_index = 0
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    return geo.link(bpy.data.objects.new(name, me))


def solidify(ob, t):
    mod = ob.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = t
    mod.offset = 0
    geo.apply_modifiers(ob)
    return ob


def prism(name, outline, y0, y1, mat, bev=0.0):
    """An upright solid over a floor outline [(x, z), ...]."""
    n = len(outline)
    v = [(x, y0, z) for x, z in outline] + [(x, y1, z) for x, z in outline]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    ob = kit.mesh(name, v, f, mat)
    fix_normals(ob)
    return geo.bevel(ob, bev, 2, 60) if bev else ob


def fix_normals(ob):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def group(objs, name, at=(0, 0, 0), rot=0.0):
    """Parts made round the origin -> one object whose origin is the game's origin for it, placed at `at`."""
    bpy.context.view_layer.update()
    for o in objs:
        if not o.data.uv_layers:
            geo.world_uvs(o, 1.0)
        o.data.transform(o.matrix_basis)
        o.matrix_basis.identity()
    ob = geo.join(objs, name)
    ob.location = T(*at)
    ob.rotation_euler = (0, 0, rot)
    return ob


def uv(ob, size):
    return geo.world_uvs(ob, size)


def label(name, text, at, size, mat, facing="z", rot_y=0.0, align="CENTER"):
    cu_font = kit.FONT_ZH_SANS
    return geo.text_mesh(name, text, at, size, mat, font=cu_font, align=align, depth=0.0, facing=facing, rot_y=rot_y)


def wall_pieces(name, side, holes, mat, t=0.22):
    """A long side wall (x = side * W/2) as boxes round its holes [(z0, z1, y0, y1)]."""
    out = []
    zs = sorted({Z1, Z0, *[h[0] for h in holes], *[h[1] for h in holes]})
    for a, b in zip(zs, zs[1:]):
        c = (a + b) / 2
        cut = [h for h in holes if h[0] < c < h[1]]
        spans = [(0.0, H)] if not cut else [(0.0, cut[0][2]), (cut[0][3], H)]
        for lo, hi in spans:
            if hi - lo > 1e-3:
                out.append(uv(box(f"{name}_{a:.1f}_{lo:.1f}", (t, hi - lo, b - a), (side * (W + t) / 2, (lo + hi) / 2, c), mat), 2.0))
    return out


# ------------------------------------------------------------------ the room

def shell(M, S, D, U):
    S.append(uv(box("floor", (W, 0.1, Z0 - Z1), (0, -0.05, MID), M.floor), 1.6))
    S.append(uv(box("ceil", (W, 0.1, Z0 - Z1), (0, H + 0.05, MID), M.ceiling), 1.2))
    S.append(uv(box("front", (W, H, 0.2), (0, H / 2, Z0 + 0.1), M.wall), 2.0))
    S.append(uv(box("back", (W, H, 0.2), (0, H / 2, Z1 - 0.1), M.wall), 2.0))
    S.extend(wall_pieces("left", -1, [(z - 0.85, z + 0.85, 2.09, 2.71) for z in CORRIDOR], M.wall, 0.16))
    S.extend(wall_pieces("right", 1, [(z - 1.15, z + 1.15, 0.76, 2.8) for z in WINDOWS], M.wall, 0.24))
    for s in (-1, 1):
        S.append(box(f"skirt{s}", (0.014, 0.1, Z0 - Z1), (s * (W / 2 - 0.007), 0.05, MID), M.frame))
    for z, d in ((Z0, -1), (Z1, 1)):
        S.append(box(f"skirt_z{d}", (W, 0.1, 0.014), (0, 0.05, z + d * 0.007), M.frame))
    # pilasters between the windows, a heating pipe beside each
    for k, z in enumerate((-5.4, -2.2, 0.9)):
        S.append(uv(bbox(f"pilaster{k}", (0.16, H, 0.5), (W / 2 - 0.08, H / 2, z), M.wall, 0.008, 1), 2.0))
        D.append(cylinder(f"pipe{k}", 0.018, H, (W / 2 - 0.1, H / 2, z + 0.31), M.white, verts=10))
        for y in (0.5, 2.3):
            D.append(cylinder(f"clip{k}{y}", 0.026, 0.03, (W / 2 - 0.1, y, z + 0.31), M.metal, verts=10))
    # windows: dark frames, sill, the night outside, a roller blind at its own height, a radiator below
    drop = (1.40, 1.52, 1.34, 1.47)
    for k, z in enumerate(WINDOWS):
        x = W / 2 + 0.13
        for dz in (-1.12, -0.36, 0.36, 1.12):
            D.append(box(f"wv{k}{dz}", (0.06, 2.04, 0.055), (x, 1.78, z + dz), M.frame))
        for y in (0.79, 1.42, 2.77):
            D.append(box(f"wh{k}{y}", (0.06, 0.055, 2.3), (x, y, z), M.frame))
        D.append(bbox(f"handle{k}", (0.03, 0.12, 0.02), (x - 0.045, 1.2, z + 0.36), M.metal, 0.004, 1))
        D.append(bbox(f"sill{k}", (0.34, 0.035, 2.4), (W / 2 + 0.03, 0.745, z), M.white, 0.006, 2))
        U.append(uv(kit.mesh(f"outside{k}", [(x + 0.05, 0.7, z + 1.2), (x + 0.05, 0.7, z - 1.2), (x + 0.05, 2.85, z - 1.2), (x + 0.05, 2.85, z + 1.2)],
                             [(0, 1, 2, 3)], M.outside, uvs=[[(0, 0), (1, 0), (1, 0.9), (0, 0.9)]]), 2.4))
        y0, y1 = drop[k], 2.9
        b = kit.grid_mesh(f"blind{k}", 10, 5, lambda i, j, z=z, y0=y0, y1=y1: (
            W / 2 - 0.045 - 0.006 * math.sin(i * 1.9 + j * 0.8), y0 + (y1 - y0) * j / 5, z + 1.2 - 2.4 * i / 10), M.blind,
            uv_fn=lambda i, j: (i * 0.8, j * 0.8))
        D.append(solidify(b, 0.003))
        D.append(cylinder(f"roller{k}", 0.032, 2.5, (W / 2 - 0.05, 2.93, z), M.white, axis="z", verts=12))
        D.append(cylinder(f"hem{k}", 0.011, 2.4, (W / 2 - 0.045, y0, z), M.metal, axis="z", verts=8))
        D.append(tube(f"chain{k}", [(W / 2 - 0.04, 2.93, z - 1.23), (W / 2 - 0.035, 1.3, z - 1.23)], 0.003, M.white, 0))
        for i in range(14):
            D.append(bbox(f"rad{k}_{i}", (0.07, 0.5, 0.036), (W / 2 - 0.08, 0.38, z - 0.42 + i * 0.062), M.white, 0.012, 1))
        D.append(tube(f"radpipe{k}", [(W / 2 - 0.08, 0.17, z - 0.45), (W / 2 - 0.08, 0.17, z - 1.28)], 0.012, M.white))
    # the corridor behind the high windows
    S.append(uv(box("corr_wall", (0.1, 1.6, Z0 - Z1), (-W / 2 - 1.9, 2.3, MID), M.wall), 2.0))
    S.append(uv(box("corr_ceil", (1.8, 0.1, Z0 - Z1), (-W / 2 - 1.0, H + 0.05, MID), M.ceiling), 1.2))
    for k, z in enumerate(CORRIDOR):
        x = -W / 2 - 0.05
        for y in (2.1, 2.7):
            D.append(box(f"ch{k}{y}", (0.05, 0.04, 1.7), (x, y, z), M.frame))
        for dz in (-0.83, 0, 0.83):
            D.append(box(f"cv{k}{dz}", (0.05, 0.6, 0.04), (x, 2.4, z + dz), M.frame))


def door(M, D, name, z, leaves):
    """Wooden doors on the left wall: casing, leaves with a narrow pane, black handles, hinges."""
    w = 0.74 * leaves
    x = -W / 2
    for s in (-1, 1):
        D.append(uv(bbox(f"{name}_j{s}", (0.1, 2.2, 0.1), (x + 0.03, 1.1, z + s * (w / 2 + 0.05)), M.walnut, 0.006, 1), 0.9))
    D.append(uv(bbox(f"{name}_h", (0.1, 0.1, w + 0.2), (x + 0.03, 2.2, z), M.walnut, 0.006, 1), 0.9))
    for k in range(leaves):
        c = z + (k - (leaves - 1) / 2) * 0.74
        side = 1 if (k == 0 and leaves == 2) else -1
        D.append(uv(bbox(f"{name}_l{k}", (0.045, 2.13, 0.73), (x + 0.025, 1.07, c), M.walnut, 0.004, 1), 1.1))
        D.append(box(f"{name}_g{k}", (0.012, 1.15, 0.09), (x + 0.047, 1.35, c + side * 0.12), M.screen))
        for dz in (-0.053, 0.053):
            D.append(box(f"{name}_gb{k}{dz}", (0.02, 1.19, 0.014), (x + 0.05, 1.35, c + side * 0.12 + dz), M.walnut))
        D.append(bbox(f"{name}_lock{k}", (0.025, 0.26, 0.06), (x + 0.06, 1.02, c + side * 0.29), M.black, 0.008, 2))
        D.append(tube(f"{name}_grip{k}", [(x + 0.07, 1.04, c + side * 0.29), (x + 0.115, 1.04, c + side * 0.29), (x + 0.115, 1.04, c + side * 0.16)], 0.009, M.black))
        for y in (0.3, 1.9):
            D.append(cylinder(f"{name}_hinge{k}{y}", 0.009, 0.1, (x + 0.05, y, c - side * 0.365), M.metal, verts=8))


def front_wall(M, D, U):
    z = Z0
    # the board's frame and tray (the board itself is drawn by the game)
    for y, h in ((0.79, 0.045), (2.11, 0.045)):
        D.append(bbox(f"bf{y}", (4.22, h, 0.045), (0, y, z - 0.035), M.metal, 0.008, 2))
    for x in (-2.09, 2.09):
        D.append(bbox(f"bv{x}", (0.045, 1.36, 0.045), (x, 1.45, z - 0.035), M.metal, 0.008, 2))
    D.append(bbox("tray", (3.6, 0.012, 0.085), (0, 0.765, z - 0.07), M.metal, 0.003, 1))
    D.append(bbox("tray_lip", (3.6, 0.025, 0.006), (0, 0.775, z - 0.112), M.metal, 0.002, 1))
    for k, x in enumerate((-1.3, -1.22, -0.2, 0.75, 0.81, 1.4)):
        D.append(cylinder(f"stick{k}", 0.005, 0.05 + 0.03 * (k % 2), (x, 0.777, z - 0.08), M.chalk, axis="x", verts=7))
    D.append(bbox("eraser", (0.14, 0.035, 0.05), (0.35, 0.789, z - 0.075), M.ink, 0.006, 2))
    D.append(bbox("eraser_top", (0.14, 0.014, 0.05), (0.35, 0.813, z - 0.075), M.walnut, 0.004, 1))
    # projector screen housing
    D.append(bbox("screen_box", (2.5, 0.1, 0.11), (0, 2.985, z - 0.08), M.white, 0.012, 2))
    for x in (-1.25, 1.25):
        D.append(bbox(f"screen_cap{x}", (0.02, 0.115, 0.125), (x, 2.985, z - 0.08), M.panel, 0.006, 1))
    D.append(cylinder("screen_bar", 0.013, 2.28, (0, 2.228, z - 0.09), M.black, axis="x", verts=10))
    # the electrical panel (its two lamps belong to the game)
    px, py = 3.2, 1.6
    D.append(bbox("panel", (0.5, 0.62, 0.1), (px, py, z - 0.05), M.panel, 0.006, 2))
    D.append(bbox("panel_door", (0.46, 0.58, 0.012), (px, py, z - 0.104), M.panel, 0.004, 2))
    D.append(cylinder("panel_lock", 0.012, 0.02, (px - 0.2, py, z - 0.115), M.metal, axis="z", verts=12))
    tri = [(px - 0.07, py - 0.06, z - 0.1125), (px + 0.07, py - 0.06, z - 0.1125), (px, py + 0.062, z - 0.1125)]
    D.append(kit.mesh("warn", tri, [(0, 2, 1)], M.yellow))
    bolt = [(0.008, 0.035), (-0.018, -0.008), (-0.002, -0.008), (-0.008, -0.04), (0.018, 0.004), (0.002, 0.004)]
    D.append(kit.mesh("bolt", [(px - a, py + b - 0.012, z - 0.1135) for a, b in bolt], [(5, 0, 1, 2), (2, 3, 4, 5)], M.ink))
    D.append(tube("conduit", [(px, py + 0.31, z - 0.03), (px, H, z - 0.03)], 0.014, M.white))
    # sockets, a switch plate by the doors, a camera that watches the room
    for k, (x, y) in enumerate(((-3.2, 0.35), (-2.6, 0.35), (2.6, 0.35), (-3.9, 1.35), (3.9, 2.45), (-3.6, 2.45))):
        D.append(bbox(f"socket{k}", (0.086, 0.086, 0.012), (x, y, z - 0.006), M.white, 0.003, 1))
    for k, x in enumerate((-3.92, -3.88)):
        D.append(bbox(f"switch{k}", (0.032, 0.06, 0.008), (x, 1.35, z - 0.014), M.white, 0.002, 1))
    D.append(bbox("cam_arm", (0.05, 0.05, 0.14), (4.5, 2.72, z - 0.07), M.white, 0.008, 1))
    D.append(lathe("cam", [(0, 0), (0.042, 0.005), (0.045, 0.1), (0.036, 0.11), (0, 0.112)], (4.5, 2.7, z - 0.2), M.white, 16, axis="z"))
    D.append(cylinder("cam_eye", 0.03, 0.01, (4.5, 2.7, z - 0.204), M.screen, axis="z", verts=16))
    # the way out, always lit
    U.append(bbox("exit_box", (0.03, 0.15, 0.4), (-W / 2 + 0.018, 2.42, 3.5), M.exit, 0.004, 1))
    U.append(label("exit_word", "安全出口", (-W / 2 + 0.035, 2.425, 3.5), 0.08, M.exit_text, facing="x"))


def ceiling(M, D):
    for r in range(5):
        for x in (-2.9, 0, 2.9):
            z = 2.6 - r * 2.6
            for dx in (-0.59, 0.59):
                D.append(box(f"lf{r}{x}{dx}", (0.025, 0.022, 0.6), (x + dx, H - 0.011, z), M.white))
            for dz in (-0.29, 0.29):
                D.append(box(f"lg{r}{x}{dz}", (1.2, 0.022, 0.025), (x, H - 0.011, z + dz), M.white))
    for k, z in enumerate((-1.3, -6.5)):                      # air conditioners
        x = 1.45
        D.append(bbox(f"ac{k}", (0.95, 0.035, 0.95), (x, H - 0.018, z), M.white, 0.015, 2))
        D.append(bbox(f"ac_in{k}", (0.6, 0.02, 0.6), (x, H - 0.042, z), M.white, 0.008, 2))
        for i in range(15):
            D.append(box(f"ac_s{k}{i}", (0.5, 0.004, 0.014), (x, H - 0.0535, z - 0.245 + i * 0.035), M.grey))
        for dx, dz, w, d in ((-0.385, 0, 0.055, 0.6), (0.385, 0, 0.055, 0.6), (0, -0.385, 0.6, 0.055), (0, 0.385, 0.6, 0.055)):
            D.append(box(f"ac_v{k}{dx}{dz}", (w, 0.006, d), (x + dx, H - 0.037, z + dz), M.slot))
            D.append(bbox(f"ac_f{k}{dx}{dz}", (max(w * 0.6, w - 0.02), 0.006, max(d * 0.6, d - 0.02)), (x + dx, H - 0.044, z + dz), M.white, 0.002, 1))
    for k, (x, z) in enumerate(((-1.4, 1.3), (-1.4, -3.9), (1.45, 1.6), (-1.4, -7.7))):   # smoke detectors
        D.append(lathe(f"smoke{k}", [(0, 0), (0.03, 0.0), (0.035, 0.02), (0.05, 0.025), (0.052, 0.045)], (x, H - 0.045, z), M.white, 16))
    # the projector on its pole
    D.append(cylinder("pj_pole", 0.018, 0.26, (0, H - 0.13, 0.4), M.white, verts=10))
    D.append(lathe("pj_rose", [(0.06, 0.0), (0.06, 0.015)], (0, H - 0.015, 0.4), M.white, 16))
    D.append(bbox("pj", (0.36, 0.11, 0.28), (0, 2.74, 0.4), M.black, 0.018, 3))
    D.append(cylinder("pj_lens", 0.04, 0.04, (0.08, 2.74, 0.55), M.metal, axis="z", verts=18))
    D.append(cylinder("pj_glass", 0.032, 0.006, (0.08, 2.74, 0.571), M.screen, axis="z", verts=18))
    for i in range(6):
        D.append(box(f"pj_vent{i}", (0.004, 0.05, 0.008), (0.181, 2.74, 0.32 + i * 0.02), M.slot))
    D.append(tube("pj_cable", [(0, 2.8, 0.28), (0.02, 2.9, 0.22), (0.03, 2.98, 0.25), (0.03, H, 0.27)], 0.005, M.black, 1, True))


def tables(M, S, D):
    for x in TABLES:
        for k in range(4):                                   # four desks end to end, a hair of a gap between them
            L = 8.9 / 4
            z = -3.7 + (k - 1.5) * L
            top = bbox(f"top{x}{k}", (1.5, 0.028, L - 0.004), (x, 0.751, z), M.beech, 0.003, 1)
            S.append(uv(top, 1.3))
            for e in (-1, 1):
                D.append(box(f"edge{x}{k}{e}", (0.05, 0.06, L - 0.06), (x + e * 0.7, 0.707, z), M.white))
                for dz in (-L / 2 + 0.05, L / 2 - 0.05):
                    if k in (0, 3) and abs(z + dz - (-3.7)) > 4.2:
                        continue
                    D.append(box(f"leg{x}{k}{e}{dz:.1f}", (0.05, 0.69, 0.04), (x + e * 0.7, 0.345, z + dz), M.white))
            D.append(box(f"spine{x}{k}", (0.02, 0.34, L - 0.1), (x, 0.56, z), M.beech))
            D.append(box(f"tray{x}{k}", (0.16, 0.05, L - 0.12), (x, 0.66, z), M.panel))
        for e in (0.735, -8.135):                            # a full panel at each end
            S.append(uv(bbox(f"end{x}{e}", (1.48, 0.735, 0.03), (x, 0.3675, e), M.beech, 0.003, 1), 1.3))
    for k, (x, s, z, i) in enumerate(SEATS):                 # the PC below, on the floor
        D.append(bbox(f"tower{k}", (0.34, 0.36, 0.16), (x + s * 0.22, 0.2, z - 0.36), M.black, 0.008, 1))


def left_behind(M, D):
    """What students forget: notebooks, bottles, a packet of tissues, a cap of keys."""
    y = 0.765
    for k, (x, z, w, d, a, m) in enumerate(((-2.45, -0.62, 0.18, 0.25, 0.2, M.cloth), (0.52, -2.75, 0.148, 0.21, -0.35, M.red), (-0.55, -4.9, 0.18, 0.25, 1.4, M.ink),
                                           (3.6, -1.7, 0.21, 0.29, 0.1, M.paper), (2.5, -5.95, 0.18, 0.25, -0.2, M.cherry), (-3.6, -3.85, 0.148, 0.21, 0.5, M.grey))):
        D.append(bbox(f"note{k}", (w, 0.012, d), (x, y + 0.006, z), m, 0.002, 1, a))
        D.append(bbox(f"note_p{k}", (w - 0.006, 0.008, d - 0.004), (x + 0.003, y + 0.006, z), M.paper, 0.001, 1, a))
        D.append(bbox(f"note_pen{k}", (0.008, 0.008, 0.14), (x + 0.02, y + 0.017, z), M.black, 0.002, 1, a + 0.7))
    for k, (x, z, m) in enumerate(((-2.42, -1.42, M.metal), (0.6, -0.48, M.white), (0.58, -5.95, M.cushion), (3.65, -3.75, M.metal))):
        D.append(lathe(f"bottle{k}", [(0, 0), (0.031, 0), (0.034, 0.015), (0.034, 0.16), (0.026, 0.18), (0.026, 0.215), (0, 0.217)], (x, y, z), m, 18))
        D.append(lathe(f"bottle_cap{k}", [(0, 0.205), (0.028, 0.205), (0.029, 0.209), (0.029, 0.236), (0.026, 0.24), (0, 0.24)], (x, y, z), M.ink, 18))
        D.append(lathe(f"bottle_label{k}", [(0.0343, 0.05), (0.0348, 0.051), (0.0348, 0.119), (0.0343, 0.12)], (x, y, z), M.grey if k != 2 else M.paper, 18))
    D.append(bbox("tissues", (0.11, 0.028, 0.06), (-0.5, y + 0.014, -1.5), M.paper, 0.01, 2, 0.4))


def back_wall(M, D):
    z = Z1
    # the rules of the room
    D.append(bbox("rules", (0.9, 1.2, 0.018), (-1.2, 1.65, z + 0.01), M.paper, 0.003, 1))
    for y, t, s in ((2.1, "机房守则", 0.15), (1.86, "1  请勿饮食", 0.075), (1.71, "2  爱护设备", 0.075), (1.56, "3  保持安静", 0.075), (1.41, "4  最后离开的人", 0.075), (1.28, "请关灯", 0.075)):
        big = s > 0.1
        D.append(label(f"rule{y}", t, (-1.2 if big else (-1.36 if y == 1.28 else -1.52), y, z + 0.0205), s, M.red if big else M.ink, align="CENTER" if big else "LEFT"))
    # broom, dustpan, bin, a spare chair's worth of mess in the corner
    D.append(tube("broom", [(4.2, 0.16, z + 0.2), (4.32, 1.35, z + 0.04)], 0.011, M.cherry))
    D.append(bbox("broom_head", (0.3, 0.14, 0.05), (4.19, 0.08, z + 0.21), M.grey, 0.01, 1, 0.1))
    D.append(lathe("bin", [(0.11, 0.0), (0.145, 0.32), (0.155, 0.33), (0.148, 0.33), (0.112, 0.02), (0.0, 0.02)], (3.7, 0, z + 0.25), M.grey, 18))
    for k, (x, zz) in enumerate(((3.66, 0.22), (3.75, 0.28), (3.7, 0.3))):
        b = lathe(f"waste{k}", [(0.0, -0.045), (0.035, -0.03), (0.05, 0.004), (0.03, 0.036), (0.0, 0.045)], (x, 0.27, z + zz), M.paper, 7)
        D.append(b)
    for x in (-2.8, 2.2):
        D.append(bbox(f"bsocket{x}", (0.086, 0.086, 0.012), (x, 0.35, z + 0.006), M.white, 0.003, 1))


def teacher(M, D):
    """The lectern desk at (0, 0, 2.5): white steel body, an orange rail that wraps round it, a working day's mess."""
    cx, cz = 0.0, 2.5

    def plan(hw, front, back, r, n=7):
        p = [(hw, back)]
        p += [(hw - r + r * math.cos(a), front + r - r * math.sin(a)) for a in np.linspace(0, math.pi / 2, n)]
        p += [(-hw + r - r * math.sin(a), front + r - r * math.cos(a)) for a in np.linspace(0, math.pi / 2, n)]
        p += [(-hw, back)]
        return [(cx + x, cz + z) for x, z in p]

    D.append(prism("t_plinth", plan(1.1, -0.3, 0.3, 0.2), 0.0, 0.07, M.frame))
    D.append(prism("t_body", plan(1.16, -0.36, 0.35, 0.24), 0.07, 0.9, M.white, 0.006))
    D.append(prism("t_top", plan(1.25, -0.43, 0.43, 0.3), 0.9, 0.965, M.white, 0.008))
    path = plan(1.27, -0.45, 0.43, 0.32, 9)
    acc = [0.0]
    for a, b in zip(path, path[1:]):
        acc.append(acc[-1] + math.dist(a, b))
    top = lambda i: 1.085 - 0.02 * math.cos(acc[i] / acc[-1] * math.tau) - (0.07 if i in (0, len(path) - 1) else 0)  # noqa: E731
    ys = lambda i, j: 0.885 + (top(i) - 0.885) * j / 2  # noqa: E731
    rail = kit.grid_mesh("t_rail", len(path) - 1, 2, lambda i, j: (path[i][0], ys(i, j), path[i][1]), M.cherry,
                         uv_fn=lambda i, j: (acc[i] / 0.9, j * 0.11))
    rail = solidify(rail, 0.028)
    D.append(geo.bevel(rail, 0.005, 2, 50))
    zf = cz - 0.362
    for x in (-0.82, -0.3, 0.3, 0.82):
        D.append(box(f"t_seam{x}", (0.005, 0.74, 0.004), (x, 0.48, zf), M.slot))
    D.append(box("t_seam_h", (1.64, 0.005, 0.004), (0, 0.83, zf), M.slot))
    for x in (-0.22, 0.38):
        D.append(bbox(f"t_key{x}", (0.05, 0.03, 0.008), (x, 0.76, zf - 0.002), M.black, 0.003, 1))
    for r in range(3):
        for i in range(16):
            D.append(box(f"t_vent{r}{i}", (0.016, 0.006, 0.003), (-0.2 + i * 0.027, 0.2 + r * 0.02, zf - 0.0005), M.slot))
    y = 0.965
    # microphone
    D.append(bbox("mic_base", (0.11, 0.03, 0.13), (0.95, y + 0.015, cz + 0.08), M.black, 0.01, 2))
    D.append(tube("mic_neck", [(0.95, y + 0.03, cz + 0.05), (0.95, y + 0.16, cz + 0.04), (0.91, y + 0.28, cz + 0.06), (0.82, y + 0.38, cz + 0.12)], 0.006, M.black, 2, True))
    D.append(tube("mic_foam", [(0.835, y + 0.365, cz + 0.11), (0.765, y + 0.43, cz + 0.155)], 0.021, M.key, 3))
    # chalk in its box, the remote, a board cloth, the register, a cup
    D.append(bbox("chalkbox", (0.12, 0.03, 0.09), (0.78, y + 0.015, cz - 0.28), M.paper, 0.003, 1))
    for k in range(9):
        D.append(cylinder(f"ck{k}", 0.005, 0.075, (0.735 + k * 0.011, y + 0.035 + 0.004 * (k % 2), cz - 0.28), M.red if k == 4 else M.chalk, axis="z", verts=7))
    for k, (x, z, a) in enumerate(((0.66, -0.2, 0.6), (0.69, -0.12, 1.9), (0.9, -0.17, 2.7), (-0.7, -0.3, 0.3))):
        b = cylinder(f"cl{k}", 0.005, 0.04, (x, y + 0.005, cz + z), M.chalk, axis="x", verts=7)
        b.rotation_euler.z = a
        D.append(b)
    D.append(bbox("remote", (0.045, 0.02, 0.15), (0.72, y + 0.01, cz + 0.24), M.white, 0.007, 2, 0.5))
    D.append(bbox("remote_lcd", (0.03, 0.002, 0.04), (0.745, y + 0.021, cz + 0.195), M.panel, 0.001, 1, 0.5))
    rg = np.random.default_rng(4)
    f1, f2 = rg.uniform(0, 6, 8), rg.uniform(10, 34, 8)
    hgt = lambda a, b: 0.012 + 0.05 * abs(math.sin(a * f2[0] + b * f2[1] + f1[0]) * math.sin(b * f2[2] - a * f2[3] + f1[1])) * max(0, 1 - 34 * (a * a + b * b))  # noqa: E731
    cloth = kit.grid_mesh("t_cloth", 18, 14, lambda i, j: (
        -0.98 + (i / 18 - 0.5) * 0.3 + 0.012 * math.sin(j * 1.3), y + hgt((i / 18 - 0.5) * 0.3, (j / 14 - 0.5) * 0.24),
        cz - 0.12 - (j / 14 - 0.5) * 0.24 + 0.012 * math.sin(i * 1.1)), M.cloth)
    D.append(cloth)
    D.append(bbox("register", (0.21, 0.012, 0.297), (-0.86, y + 0.006, cz + 0.22), M.ink, 0.003, 1, 0.12))
    D.append(bbox("register_p", (0.2, 0.004, 0.285), (-0.86, y + 0.014, cz + 0.22), M.paper, 0.001, 1, 0.12))
    D.append(tube("pen", [(-0.9, y + 0.021, cz + 0.17), (-0.79, y + 0.021, cz + 0.26)], 0.0045, M.black))
    D.append(lathe("cup", [(0, 0), (0.033, 0), (0.037, 0.02), (0.037, 0.17), (0.03, 0.185), (0.03, 0.21), (0.0, 0.212)], (-1.1, y, cz + 0.12), M.metal, 18))
    # the teacher's chair, pushed back towards the window
    tx_, tz = 1.75, 3.75
    P = [bbox("oc_seat", (0.5, 0.08, 0.48), (0, 0.48, 0), M.key, 0.03, 3), bbox("oc_lift", (0.06, 0.3, 0.06), (0, 0.29, 0), M.black, 0.01, 1)]
    back = kit.grid_mesh("oc_back", 10, 6, lambda i, j: ((i / 5 - 1) * (0.24 - 0.02 * abs(j - 3) / 3), 0.6 + j * 0.095, -0.25 + 0.06 * (i / 5 - 1) ** 2 - 0.02 * math.sin(j / 6 * math.pi) - j * 0.008), M.key)
    P += [solidify(back, 0.02), bbox("oc_head", (0.28, 0.15, 0.04), (0, 1.3, -0.3), M.key, 0.015, 3), tube("oc_post", [(0, 0.46, -0.2), (0, 0.6, -0.32), (0, 1.3, -0.34)], 0.014, M.black)]
    for k in range(5):
        a = k * math.tau / 5 + 0.3
        P += [tube(f"oc_leg{k}", [(0, 0.12, 0), (0.29 * math.cos(a), 0.075, 0.29 * math.sin(a))], 0.016, M.black), cylinder(f"oc_wheel{k}", 0.03, 0.035, (0.29 * math.cos(a), 0.03, 0.29 * math.sin(a)), M.black, axis="x", verts=12)]
    for s in (-1, 1):
        P.append(tube(f"oc_arm{s}", [(s * 0.25, 0.47, -0.05), (s * 0.3, 0.5, -0.05), (s * 0.3, 0.69, -0.05)], 0.014, M.black))
        P.append(bbox(f"oc_pad{s}", (0.06, 0.025, 0.25), (s * 0.3, 0.7, -0.02), M.key, 0.01, 2))
    g = group(P, "office_chair", (tx_, 0, tz), math.radians(205))
    D.append(g)


# ------------------------------------------------------------------ what the game draws 48 times

def chair(M):
    """Faces +z. Slotted grey shell, blue cushion, bent steel rod."""
    P = [bbox("ch_seat", (0.43, 0.045, 0.41), (0, 0.455, 0), M.cushion, 0.02, 2), bbox("ch_pan", (0.44, 0.02, 0.42), (0, 0.428, 0), M.grey, 0.008, 1)]
    P[0] = uv(P[0], 0.3)
    xs = np.linspace(-1, 1, 22)
    ys = [0.49, 0.55, 0.64, 0.8, 0.88, 0.93]
    verts, faces = [], []
    for y in ys:
        for u in xs:
            w = 0.215 - 0.02 * ((y - 0.72) / 0.22) ** 2
            verts.append((u * w, y, -0.205 - (y - 0.49) * 0.2 + 0.05 * u * u))
    n = len(xs)
    for j in range(len(ys) - 1):
        for i in range(n - 1):
            if j in (2, 3) and 3 <= i <= n - 5 and i % 2 == 1 and not (j == 3 and (i < 5 or i > n - 7)):
                continue
            a = j * n + i
            faces.append((a, a + 1, a + n + 1, a + n))
    P.append(solidify(kit.mesh("ch_back", verts, faces, M.grey, smooth=False), 0.014))
    for s in (-1, 1):
        P.append(tube(f"ch_rib{s}", [(s * 0.215, 0.43, 0.02), (s * 0.222, 0.47, -0.12), (s * 0.21, 0.6, -0.19)], 0.013, M.grey, 0))
        P.append(tube(f"ch_leg{s}", [(s * 0.2, 0.425, 0.15), (s * 0.225, 0.03, 0.2), (s * 0.225, 0.01, 0.18), (s * 0.225, 0.01, -0.22), (s * 0.225, 0.03, -0.24), (s * 0.2, 0.425, -0.15)], 0.009, M.metal, 0))
    P.append(tube("ch_bar", [(-0.2, 0.41, 0.12), (0.2, 0.41, 0.12)], 0.009, M.metal, 0))
    return P


def monitor(M):
    """Faces +z, stands at y 0; the game's live picture sits at z 0.0125."""
    P = [bbox("mo_panel", (0.54, 0.32, 0.018), (0, 0.31, 0), M.black, 0.004, 1),
         box("mo_glass", (0.526, 0.302, 0.002), (0, 0.312, 0.0095), M.screen),
         bbox("mo_hump", (0.34, 0.17, 0.03), (0, 0.28, -0.02), M.black, 0.01, 1),
         bbox("mo_neck", (0.045, 0.24, 0.016), (0, 0.13, -0.045), M.black, 0.004, 1),
         bbox("mo_base", (0.23, 0.01, 0.17), (0, 0.005, -0.02), M.black, 0.003, 1),
         box("mo_led", (0.006, 0.003, 0.002), (0.24, 0.154, 0.0095), M.white)]
    P.append(tube("mo_cable", [(0.05, 0.22, -0.035), (0.06, 0.1, -0.07), (0.03, 0.008, -0.09), (0.0, 0.006, -0.16)], 0.004, M.black, 0, True))
    return P


def keyboard(M):
    """Keyboard, mouse, their cables, the red seat sticker; same origin as the monitor."""
    P = [bbox("kb_case", (0.43, 0.014, 0.135), (0, 0.007, 0.26), M.black, 0.004, 1)]
    v, f = [], []
    rows = [[1.0] * 13 + [2.0], [1.5] + [1.0] * 12 + [1.5], [1.75] + [1.0] * 11 + [2.25], [2.25] + [1.0] * 10 + [2.75], [1.25, 1.25, 1.25, 6.0, 1.25, 1.25, 1.25, 1.5]]
    for r, row in enumerate(rows):
        x = -0.205
        z = 0.212 + r * 0.0235
        for k in row:
            w = k * 0.0207
            a, b, y0, y1 = x + 0.0015, x + w - 0.0015, 0.013, 0.0195 - 0.0005 * r
            q = len(v)
            v += [(a, y0, z - 0.0105), (b, y0, z - 0.0105), (b, y0, z + 0.0105), (a, y0, z + 0.0105), (a + 0.002, y1, z - 0.0085), (b - 0.002, y1, z - 0.0085), (b - 0.002, y1, z + 0.0085), (a + 0.002, y1, z + 0.0085)]
            f += [(q + 7, q + 6, q + 5, q + 4), (q + 3, q + 2, q + 6, q + 7), (q, q + 4, q + 5, q + 1), (q + 1, q + 5, q + 6, q + 2), (q, q + 3, q + 7, q + 4)]
            x += w
    keys = kit.mesh("kb_keys", v, f, M.key)
    P.append(keys)
    m = lathe("mouse", [(0, 0.034), (0.016, 0.032), (0.027, 0.022), (0.031, 0.008), (0.03, 0.0)], (0.285, 0, 0.27), M.black, 12)
    m.scale = (1.0, 1.75, 1.0)
    P.append(m)
    P.append(tube("kb_cable", [(-0.1, 0.006, 0.195), (-0.16, 0.005, 0.12), (-0.07, 0.005, 0.07), (-0.16, 0.005, -0.02), (-0.06, 0.005, -0.15)], 0.0028, M.black, 0, True))
    P.append(tube("ms_cable", [(0.285, 0.008, 0.22), (0.27, 0.005, 0.12), (0.17, 0.005, 0.09), (0.21, 0.005, -0.02), (0.08, 0.005, -0.15)], 0.0022, M.black, 0, True))
    P.append(cylinder("sticker", 0.036, 0.001, (-0.29, 0.0008, 0.24), M.red, verts=20))
    P.append(cylinder("sticker_in", 0.022, 0.0012, (-0.29, 0.0009, 0.24), M.paper, verts=16))
    return P


def seat_at(kind, q):
    """The same placing as `at` and the PCs in classroom() of places.js."""
    x, s, z, i = q
    if kind == "chair":
        return (x + s * 1.08, 0.0, z + (math.fmod(i * 7 + x * 3, 3) - 1) * 0.06), -s * math.pi / 2 + (math.fmod(i * 5 + s, 4) - 1.5) * 0.12
    return (x + s * 0.17, 0.765, z), s * math.pi / 2


def area(name, at, w, d, watts, color):
    li = bpy.data.lights.new(name, "AREA")
    li.shape = "RECTANGLE"
    li.size, li.size_y = w, d
    li.energy = watts
    li.color = color
    ob = geo.link(bpy.data.objects.new(name, li))
    ob.location = T(*at)                        # an area light shines down its own -z: straight down here
    return ob


def build(out):
    """The whole room with its night lamps on, ready to bake. Also used by clock.py, which bakes the old clock in it."""
    tex = os.path.join(out, "tex")
    os.makedirs(tex, exist_ok=True)
    geo.reset()
    atmos.reset()
    M = materials(tex)
    S, D, U = [], [], []
    shell(M, S, D, U)
    door(M, D, "door", 3.5, 2)
    door(M, D, "rear", -8.5, 1)
    front_wall(M, D, U)
    ceiling(M, D)
    tables(M, S, D)
    back_wall(M, D)
    left_behind(M, D)
    teacher(M, D)
    protos, copies = [], []
    home = next(q for q in SEATS if q[0] == 0.0 and q[1] == 1 and q[3] == 3)
    for kind, make in (("chair", chair), ("monitor", monitor), ("keyboard", keyboard)):
        at, rot = seat_at(kind, home)
        ob = group(make(M), kind, at, rot)
        protos.append(ob)
        for q in SEATS:
            if q == home:
                continue
            c = geo.link(bpy.data.objects.new(f"copy_{kind}", ob.data.copy()))
            at, rot = seat_at(kind, q)
            c.location, c.rotation_euler = T(*at), (0, 0, rot)
            copies.append(c)
    # stand-ins for what the game draws itself: the board, the screen, the teacher's monitor and keyboard
    stand = [box("st_board", (4.1, 1.28, 0.02), (0, 1.45, Z0 - 0.02), M.slot), box("st_screen", (2.2, 0.69, 0.01), (0, 2.58, Z0 - 0.09), M.white)]
    for k in (1, 2):
        c = geo.link(bpy.data.objects.new("copy_my", protos[k].data.copy()))
        c.location, c.rotation_euler = T(-0.3, 0.965, 2.48), (0, 0, 0.12)
        stand.append(c)
    stand.append(bbox("st_clock", (0.22, 0.4, 0.13), (0.36, 1.165, 2.58), M.walnut, 0.02, 1, -0.12))
    copies += stand
    # night: the ceiling panels, a little green from the corridor, the yard outside
    # (PANEL in classroom.js has the same numbers: most of the panels are out, as they are on any evening)
    panel = {(0, -2.9): 1.0, (0, 0): 1.0, (0, 2.9): 0.85, (1, -2.9): 0.8, (2, 2.9): 0.6, (3, 0): 0.4}
    lamps = [area(f"panel{r}{x}", (x, H - 0.03, 2.6 - r * 2.6), 1.15, 0.55, 62.0 * k, (0.94, 1.0, 0.96)) for (r, x), k in panel.items()]
    lamps += [area(f"corr{z}", (-W / 2 - 1.0, H - 0.05, z), 0.5, 0.5, 5.0, (0.6, 1.0, 0.8)) for z in (-6.4, 0.6)]
    kit.world(color=(0.03, 0.045, 0.08), strength=1.0)
    atmos.configure(bounds=(-W / 2, W / 2, Z1, Z0), grime=0.35, ao=(0.35, 0.35), bounces=8, cam=(0.1, 1.72, 3.55))
    return S, D, U, protos, copies, lamps


def sunrise(lamps, U):
    """Morning: the lamps are off; a low sun comes in under the blinds."""
    for o in lamps + U:
        o.hide_render = True
    kit.moon((-0.83, -0.42, 0.28), strength=15.0, color=(1.0, 0.77, 0.5), angle=0.7)
    kit.world(color=(0.62, 0.78, 1.0), strength=1.7)
    for z in (-6.4, -2.0, 2.4):
        area(f"corr_day{z}", (-W / 2 - 1.0, H - 0.05, z), 1.4, 1.2, 70.0, (0.9, 0.96, 1.0))


def main():
    a = args()
    out = os.path.abspath(a.out)
    S, D, U, protos, copies, lamps = build(out)
    parts = bake5.finish(S, D, protos, U, out, "classroom", px=a.px, samples=a.samples, detail_px=a.px // 2, cull=True)
    room, rest = parts[0], parts[1:]
    sunrise(lamps, U)
    for objs, nm in (([room], "classroom_morning"), (rest, "classroom_detail_morning")):
        lm = bake5.bake(objs, nm, a.px if objs[0] is room else a.px // 2, a.samples, out, detail=nm != "classroom_morning")
        bpy.data.images.remove(lm)
    for o in U:
        o.hide_render = False
    for c in copies:
        bpy.data.objects.remove(c)
    for o in protos:                             # the game places them itself
        o.location, o.rotation_euler = (0, 0, 0), (0, 0, 0)
        print("PROTO", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "classroom.blend"), compress=True)
    LB.export(os.path.join(out, "classroom.glb"), os.path.join(out, "classroom.stats.json"))


if __name__ == "__main__":
    main()
