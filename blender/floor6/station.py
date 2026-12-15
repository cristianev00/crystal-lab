# station.py  -  Floor 6, room 5 and the rescue: the dead end of the platform, the dark train, the wall and the last train.
# The station is Floor 4's (its kit, its furniture); the trains, the wall, the steel under the canopy and the light are made
# here. Run by scripts/assets/floor6-station.sh:
#   Blender -b --factory-startup --python blender/floor6/station.py -- --out blender/out/floor6 [--samples 256] [--px 2048]
#   ... -- --out blender/out/floor6 --look a|b|c       (only a quick picture from where the player stands)
#
# The lamps go out one by one in the game, so one light map is not enough: every lamp is baked ALONE (LIGHTS below), as a
# grey picture. The game packs three of them into one texture and adds them up, each with its own strength and colour.
# Files: station.glb (the meshes), st-a-<light>.png and st-b-<light>.png (a: the building, b: the small things), st.json
# (the strength of each picture), st-wet.png (where the floor is wet).
import argparse
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.path.dirname(HERE)
sys.path[:0] = [os.path.join(BLENDER, "floor4"), BLENDER, HERE]

import bmesh  # noqa: E402
import bpy  # noqa: E402
import numpy as np  # noqa: E402

import dressing  # noqa: E402
import kit  # noqa: E402
import props  # noqa: E402
import trains  # noqa: E402
from kit import FONT_EN, FONT_ZH, Parts  # noqa: E402
from lib import atmos, bake as LB, geo, markers, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, cylinder, lathe, material, world_uvs  # noqa: E402
from lib.lettering import Line  # noqa: E402

import room5  # noqa: E402

XW, XE, Z1, END = room5.XW, room5.XE, room5.Z1, -24.0
FAR = 9.0                                           # the wall beyond the second track
CANOPY = 4.6
EYE = (0.1, 1.62, 1.1)
LAMPS = [(0.6, 0.4 - 4.4 * k) for k in range(6)]    # the same places as in station.js
LIGHTS = ["l0", "l1", "l2", "l3", "l4", "l5", "warm", "night", "last", "cars0", "cars1", "cars2"]
CARS = (0, 0, 1, 1, 1, 2, 2, 2)                     # which picture lights which carriage's surroundings
GROUP = {}                                          # light object name -> its picture
rnd = random.Random(1936)


def lamp(group, ob):
    GROUP[ob.name] = group
    return ob


def area(group, name, at, w, d, watts, color, rot=(0, 0, 0), spread=180):
    li = bpy.data.lights.new(name, "AREA")
    li.shape = "RECTANGLE"
    li.size, li.size_y, li.energy, li.color, li.spread = w, d, watts, color, math.radians(spread)
    ob = geo.link(bpy.data.objects.new(name, li))
    ob.location, ob.rotation_euler = T(*at), rot
    return lamp(group, ob)


def point(group, name, at, watts, color, r=0.07):
    li = bpy.data.lights.new(name, "POINT")
    li.energy, li.color, li.shadow_soft_size = watts, color, r
    ob = geo.link(bpy.data.objects.new(name, li))
    ob.location = T(*at)
    return lamp(group, ob)


# ------------------------------------------------------------------ materials

def brick_tex(path, px=1024):
    """Grey old brick, 2 x 2 m: 8 bricks by 26 courses, every brick its own colour, deep soft joints."""
    rng = np.random.default_rng(5)
    rows, cols = 26, 8
    y, x = np.mgrid[0:px, 0:px].astype(np.float32) / px
    r = np.minimum((y * rows).astype(int), rows - 1)
    xs = (x * cols + (r % 2) * 0.5) % cols
    c = xs.astype(int)
    fx, fy = np.abs(xs % 1 - 0.5) * 2, np.abs((y * rows) % 1 - 0.5) * 2
    tone = rng.normal(1, 0.16, (rows, cols))[r, c]
    hue = rng.random((rows, cols))[r, c]
    base = np.array([0.245, 0.225, 0.205])[None, None] * tone[..., None]
    base = np.where(hue[..., None] > 0.8, base * np.array([1.18, 0.96, 0.84]), base)
    n = tx.noise(px, px / 40, rng)[..., None] * 0.1 + tx.noise(px, 2, rng)[..., None] * 0.07 + tx.noise(px, px / 6, rng)[..., None] * 0.1
    edge = np.maximum((fx - (1 - 0.085)) / 0.05, (fy - (1 - 0.27)) / 0.16) + tx.noise(px, 5, rng) * 0.35
    k = np.clip(edge, 0, 1)[..., None]
    joint = np.array([0.16, 0.155, 0.145])[None, None] * (1 + n)
    return tx.save(np.clip(base * (1 + n), 0.01, 1) * (1 - k) + joint * k, path)


def materials(K, tex):
    M = trains.Mats()
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    tx.painted(p("coach"), base=(0.055, 0.125, 0.075), px=512, seed=61, grime=0.22)
    tx.painted(p("panel"), base=(0.25, 0.145, 0.07), px=512, seed=63, grime=0.3)
    tx.painted(p("engine"), base=(0.06, 0.061, 0.064), px=512, seed=62, grime=0.25)
    brick_tex(p("brick"))
    assets = os.path.join(BLENDER, "assets")
    tx.tinted(os.path.join(assets, "lacquered_cherry_wood_Diffuse.jpg"), p("wood_in"), (0.75, 0.6, 0.42), px=512)
    M.green = material("st_coach", tex=p("coach"), rough=0.3, gloss=0.3)
    M.black = material("st_black", tex=p("engine"), rough=0.3, gloss=0.28)
    M.soot = material("st_soot", (0.048, 0.048, 0.05), gloss=0.5)
    M.roof = material("st_roof", (0.06, 0.063, 0.062), gloss=0.55)
    M.trim = material("st_trim", (0.016, 0.026, 0.02), gloss=0.35)
    M.gold = material("st_gold", (0.52, 0.36, 0.1), gloss=0.4)
    M.brass = material("st_brass", (0.5, 0.34, 0.12), gloss=0.25, shine=0.6)
    M.steel = material("st_steel", (0.3, 0.3, 0.31), gloss=0.28, shine=0.7)
    M.iron = material("st_iron", (0.03, 0.029, 0.028), gloss=0.55)
    M.red = material("st_red", (0.34, 0.018, 0.014), gloss=0.35)
    M.coal = material("st_coal", (0.012, 0.012, 0.013), gloss=0.3)
    M.wood = material("st_frame", (0.12, 0.055, 0.025), gloss=0.35)
    M.wood_old = material("st_plank", (0.11, 0.08, 0.055), gloss=0.8)
    M.wood_in = material("st_wood_in", tex=p("wood_in"), gloss=0.35)
    M.panel = material("st_panel", tex=p("panel"), gloss=0.4)
    M.cream = material("st_cream", (0.64, 0.52, 0.33), gloss=0.6)
    M.seat = material("st_seat", (0.055, 0.13, 0.085), gloss=0.95)
    M.curtain = material("st_curtain", (0.5, 0.4, 0.24), gloss=0.95)
    M.leather = material("st_leather", (0.16, 0.06, 0.025), gloss=0.4)
    M.cloth = material("st_cloth", (0.1, 0.13, 0.18), gloss=0.9)
    M.rubber = material("st_rubber", (0.02, 0.02, 0.02), gloss=0.9)
    M.tread = material("st_tread", (0.12, 0.12, 0.115), gloss=0.5)
    M.globe = material("st_globe", (1, 0.85, 0.6), emit=((1.0, 0.72, 0.38), 3.0), unbaked=1, emissive=1)
    M.headlight = material("st_headlight", (1, 0.95, 0.8), emit=((1.0, 0.92, 0.72), 4.0), unbaked=1, emissive=1)
    M.brick = material("st_brick", tex=p("brick"), gloss=0.95)
    M.beam = material("st_steelwork", (0.052, 0.09, 0.07), gloss=0.55)
    M.floor = K.terrazzo.copy()
    M.floor.name = "st_floor"
    M.floor["gloss"] = 0.35
    img = next(n for n in M.floor.node_tree.nodes if n.type == "TEX_IMAGE")
    tx.tinted(bpy.path.abspath(img.image.filepath), p("floor"), (0.5, 0.49, 0.46), px=1024)
    img.image = bpy.data.images.load(p("floor"))
    M.Line, M.font, M.zh = Line, FONT_EN, FONT_ZH
    return M


# ------------------------------------------------------------------ the station

def shell(K, M):
    """Platform, tracks, the building's wall, the canopy on its steel, the wall beyond the tracks."""
    P = Parts()
    L, zc = Z1 - END, (Z1 + END) / 2
    S = P.static
    fl = box("pf_floor", (XE - XW + 0.1, 0.1, L), ((XW + XE) / 2 - 0.05, -0.05, zc), M.floor)
    S.append(world_uvs(fl, 0.62))
    for k in range(int(L / 1.2) + 1):               # the edge: long stones, each a little out of line
        z = Z1 - 0.6 - k * 1.2
        if z - 0.6 > END - 0.5:
            S.append(world_uvs(bbox("pf_edge", (0.42, 0.14, 1.185), (XE - 0.2 + rnd.uniform(-0.006, 0.006), -0.062 + rnd.uniform(-0.003, 0.003), z), K.concrete, 0.014, 2), 2.0))
    S.append(box("pf_line", (0.1, 0.004, L), (XE - 1.0, 0.002, zc), K.yellow))
    S.append(world_uvs(box("pf_wall", (0.1, 1.1, L), (XE - 0.08, -0.62, zc), K.concrete), 2.0))
    near, deep = Z1 + 5.0, -46.0
    bed = box("ballast", (FAR - XE + 0.2, 0.3, near - deep), ((FAR + XE) / 2, room5.RAIL_Y - 0.37, (near + deep) / 2), K.ballast)
    S.append(world_uvs(bed, 1.0))
    for X in (trains.CX, trains.GX):
        for k in range(int((near - deep) / 0.62)):
            z = near - 0.3 - k * 0.62
            S.append(bbox("sleeper", (2.4, 0.14, 0.24), (X + rnd.uniform(-0.03, 0.03), room5.RAIL_Y - 0.205, z), M.wood_old, 0.015, 1, rnd.uniform(-0.02, 0.02)))
        for s in (-1, 1):
            x = X + s * 0.7175
            S.append(box("rail", (0.065, 0.12, near - deep), (x, room5.RAIL_Y - 0.07, (near + deep) / 2), K.rail))
            S.append(box("rail_top", (0.06, 0.012, near - deep), (x, room5.RAIL_Y - 0.006, (near + deep) / 2), K.rail_top))
            S.append(box("rail_foot", (0.14, 0.02, near - deep), (x, room5.RAIL_Y - 0.125, (near + deep) / 2), K.rail))
    P += kit.wall(K, "bwall", "left", XW, (END, Z1), holes=[(-2.55, -1.45, 0.0, 2.3)])
    P += kit.wall(K, "endwall", "front", Z1, (XW, XE))
    ce = box("canopy", (CANOPY - XW, 0.12, L), ((XW + CANOPY) / 2, kit.H + 0.06, zc), K.ceiling)
    S.append(world_uvs(ce, 2.0))
    S.append(bbox("cornice_l", (0.08, 0.12, L), (XW + 0.04, kit.H - 0.06, zc), K.paint, 0.02, 2))
    for k, z in enumerate(room5.COLS):
        P += kit.pillar(K, f"col{k}", room5.COL_X, z, w=0.5)
    far = box("farwall", (0.2, 5.6, L + 5), (FAR, 1.55, zc + 2.5), M.brick)
    S.append(world_uvs(far, 2.0))
    # steel: a beam over every column, the long ones between, brackets out to the edge
    D = P.detail

    def beam(a, b, h=0.22, w=0.13):
        x0, y, z0 = a
        x1, _, z1 = b
        along_x = abs(x1 - x0) > abs(z1 - z0)
        n = abs(x1 - x0) if along_x else abs(z1 - z0)
        c = ((x0 + x1) / 2, y, (z0 + z1) / 2)
        for dy, hh, ww in ((h / 2, 0.018, w), (-h / 2, 0.018, w), (0, h, 0.014)):
            D.append(box("steel", (n, hh, ww) if along_x else (ww, hh, n), (c[0], c[1] + dy, c[2]), M.beam))
    y = kit.H - 0.13
    for z in (0.35, -3.65, -7.5, -11.0 + 0.0, -14.5, -18.0, -21.5):
        beam((XW + 0.05, y, z - 0.35), (CANOPY, y, z - 0.35))
        for x in (XW + 0.3, -0.4, 1.4, 3.2, CANOPY - 0.1):
            D.append(trains.rivets("st_riv", [(x + a, y - 0.12, z - 0.35 + b) for a in (-0.08, 0.08) for b in (-0.04, 0.04)], 0.014, M.beam, "z", 1))
    for x in (-2.4, 1.35, 3.1, CANOPY):
        beam((x, kit.H - 0.07, Z1), (x, kit.H - 0.07, END), 0.1, 0.08)
    D.append(bbox("fascia", (0.06, 0.4, L), (CANOPY + 0.05, kit.H - 0.12, zc), M.beam, 0.01, 1))
    return P


def end_wall(M):
    """The wall across everything, brick by brick: what stays, and what the train breaks. Two lists of meshes."""
    bw, bh = 0.5, 0.154
    x0, x1, y0, y1 = XW - 0.1, FAR + 0.1, -1.3, 4.35
    cols, rows = int((x1 - x0) / bw) + 1, int((y1 - y0) / bh) + 1
    cx, cy = trains.CX - 0.35, 1.0
    n = np.random.default_rng(3)

    def gone(i, j):
        x, y = x0 + (i + 0.5 * (j % 2)) * bw, y0 + (j + 0.5) * bh
        if y < -0.75:
            return False
        a = math.atan2(y - cy, x - cx)
        r = 1 + 0.12 * math.sin(a * 3 + 1) + 0.09 * math.sin(a * 7) + n.uniform(-0.07, 0.07)
        return ((x - cx) / 2.75) ** 2 + ((y - cy) / 2.75) ** 2 < r * r
    G = {(i, j): gone(i, j) for j in range(rows) for i in range(-1, cols + 1)}
    sets = {False: ([], []), True: ([], [])}
    for (i, j), g in G.items():
        a, b = max(x0, x0 + (i + 0.5 * (j % 2) - 0.5) * bw), min(x1, x0 + (i + 0.5 * (j % 2) + 0.5) * bw)
        if b - a < 0.02:
            continue
        lo, hi, z, d = y0 + j * bh, y0 + (j + 1) * bh, END + n.uniform(-0.006, 0.006), 0.36
        v, f = sets[g]
        k = len(v)
        v += [(a, lo, z), (b, lo, z), (b, hi, z), (a, hi, z), (a, lo, z - d), (b, lo, z - d), (b, hi, z - d), (a, hi, z - d)]
        f.append((k, k + 1, k + 2, k + 3))
        if not g:                                   # the sides that show in the hole
            s = 0.5 * (j % 2)
            off = [int(round((s - 0.5 * (jj % 2)) * 2)) for jj in (j - 1, j + 1)]
            if G.get((i - 1, j)):
                f.append((k + 4, k, k + 3, k + 7))
            if G.get((i + 1, j)):
                f.append((k + 1, k + 5, k + 6, k + 2))
            for jj, o, q in ((j - 1, off[0], (k + 4, k + 5, k + 1, k)), (j + 1, off[1], (k + 3, k + 2, k + 6, k + 7))):
                if G.get((i, jj)) or G.get((i + (1 if o > 0 else -1), jj)):
                    f.append(q)
    out = []
    for g, nm in ((False, "wall_stays"), (True, "wall_goes")):
        v, f = sets[g]
        me = bpy.data.meshes.new(nm)
        me.from_pydata([T(*q) for q in v], [], f)
        me.materials.append(M.brick if not g else M.brick_gone)
        ob = geo.link(bpy.data.objects.new(nm, me))
        out.append(world_uvs(ob, 2.0))
    # the dead end is older than the station: a sign nobody reads any more
    return out


def furniture(K):
    """Everything of Floor 4's platform that stays: clock, notices, signs, bench, luggage, pipes."""
    P = Parts()
    nothing = lambda *a, **k: Parts()  # noqa: E731
    old = kit.wall, dressing.open_corridor, dressing.signal, dressing.wet_sign
    kit.wall, dressing.open_corridor, dressing.signal = nothing, nothing, nothing
    P += room5.dress(K)
    kit.wall, dressing.open_corridor, dressing.signal, dressing.wet_sign = old
    cz = room5.COLS[0] + 0.25
    P += kit.station_clock(K, room5.COL_X, 2.7, cz, r=0.24, cid="platform")
    P.detail.append(box("clock_bracket", (0.06, 0.06, 0.08), (room5.COL_X, 3.0, cz + 0.03), K.iron))
    P.detail.append(props.notice(K, "notice_col2", 0.3, 0.42, (room5.COL_X, 1.9, room5.COLS[1] + 0.251), [
        Line("旅客须知", FONT_ZH, 0.05, 0, 0.15), Line("列车进站时", FONT_ZH, 0.035, 0, 0.05), Line("请站在安全线以内", FONT_ZH, 0.035, 0, -0.02),
        Line("末班车 23:59", FONT_ZH, 0.04, 0, -0.12, "CENTER", (0.5, 0.08, 0.06))]))
    P.detail.append(props.notice(K, "notice_col1", 0.26, 0.36, (room5.COL_X + 0.02, 1.86, cz + 0.004), [
        Line("末班车", FONT_ZH, 0.06, 0, 0.09), Line("23:59", FONT_EN, 0.06, 0, -0.01), Line("请勿离开站台", FONT_ZH, 0.03, 0, -0.1)]))
    P += kit.sign(K, "sign_pf", XW + 0.03, 3.3, -7.0, 2.0, 0.44, "1 站台", "PLATFORM 1", facing="x")
    P += props.doorway_side(K, "left", XW, -2.0, to=6, w=1.1, h=2.3)
    P += kit.sign(K, "sign_gate", XW + 0.03, 2.76, -2.0, 1.3, 0.34, "检票口", "TICKET GATE", facing="x")
    P += kit.bench(K, "bench_pf", XW + 0.42, -5.5, 2.2, rot_y=math.pi / 2)
    P += kit.litter_bin(K, "bin_pf", XW + 0.35, -8.2)
    for k, (x, z) in enumerate(LAMPS):
        Q = kit.fluorescent(K, f"P{k}", x, z, rot_y=math.pi / 2, watts=95.0, spread=125.0, up=0.22, tint=(1, 1, 1))
        for o in Q.unbaked:                         # each lamp's tubes have a material of their own
            m = K.tube.copy()
            m.name = f"tube_{k}"
            o.data.materials.clear()
            o.data.materials.append(m)
        P += Q
    return P


# ------------------------------------------------------------------ light

def lights(K, ghost, arrived):
    for o in [o for o in bpy.data.objects if o.type == "LIGHT" and o.name not in GROUP]:
        n = o.name
        if n.startswith("bake_P"):
            lamp(f"l{n[6]}", o)
        else:
            lamp("warm", o)
            o.data.color = (1, 1, 1)
    W = (1, 1, 1)
    for i, q in enumerate(ghost):                   # light out of the windows of each small carriage
        x = trains.GX - trains.GW / 2
        for d in (-0.88, 0.0, 0.88):
            area(f"cars{CARS[i]}", f"gw{i}{d}", (x - 0.06, 1.59, trains.FIRST - i * trains.PITCH + d), 0.6, 0.75, 17.0, W, (0, math.pi / 2, 0), 150)
    x = trains.CX - trains.HALF
    z = trains.A1 - 2.35
    while z > END + 1.5:
        area("last", f"lw{z:.1f}", (x - 0.06, 1.58, z - 0.46), 0.85, 0.85, 26.0, W, (0, math.pi / 2, 0), 150)
        z -= 1.38
    area("last", "ldoor", (x - 0.02, 1.15, trains.DOOR), 1.9, 0.78, 75.0, W, (0, math.pi / 2, 0), 150)


def only(group):
    for n, g in GROUP.items():
        bpy.data.objects[n].hide_render = group is not None and g != group
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (1, 1, 1, 1)
    bg.inputs["Strength"].default_value = 0.035 if group in (None, "night") else 0.0


# ------------------------------------------------------------------ baking each lamp alone

def islands(ob, weight):
    """Every piece of the unwrapped surface gets texels by how near the player it is."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lay = bm.loops.layers.uv["lightmap"]
    seen = set()
    bm.faces.ensure_lookup_table()
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        seen.add(f0.index)
        todo, piece = [f0], []
        while todo:
            f = todo.pop()
            piece.append(f)
            for lo in f.loops:
                uv = {lo.vert.index: lo[lay].uv, lo.link_loop_next.vert.index: lo.link_loop_next[lay].uv}
                for ot in lo.link_loops:
                    g = ot.face
                    if g.index not in seen and all((uv[q.vert.index] - q[lay].uv).length < 1e-5 for q in (ot, ot.link_loop_next)):
                        seen.add(g.index)
                        todo.append(g)
        a = sum(f.calc_area() for f in piece) or 1e-9
        c = sum(((f.calc_center_median()) * f.calc_area() for f in piece), piece[0].calc_center_median() * 0) / a
        w = weight(c.x, c.z, -c.y)
        for f in piece:
            for lo in f.loops:
                lo[lay].uv = lo[lay].uv * w
    bm.to_mesh(ob.data)
    bm.free()


def unwrap(obs, margin, weight):
    LB.lightmap_uvs(obs, margin)
    for o in obs:
        islands(o, weight)
        o.data.uv_layers.active = o.data.uv_layers["lightmap"]
    LB._select(obs)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in obs:
        o.data.uv_layers.active = o.data.uv_layers["UVMap"]


def near_player(x, y, z):
    d = math.dist((x, y, z), EYE)
    return max(0.16, min(1.0, 4.2 / max(d, 0.5)))


def save_grey(v, path):
    """Square root of the light, 8 bit, with a little noise so that dark gradients have no steps."""
    h, w = v.shape
    r = np.random.default_rng(1)
    e = np.clip(np.sqrt(np.clip(v, 0, 1)) + (r.random((h, w)) - 0.5) / 255, 0, 1).astype(np.float32)
    a = np.ones((h, w, 4), np.float32)
    a[..., :3] = e[..., None]
    im = bpy.data.images.new(os.path.basename(path), w, h, alpha=False)
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(a.ravel())
    im.filepath_raw, im.file_format = path, "PNG"
    im.save()
    bpy.data.images.remove(im)


def dust(obs, px, samples, detail):
    """What darkens a place whatever lamp is on: corners, dirt, streaks. One grey factor per texel."""
    pos = LB._bake_array(obs, "pos", px, "EMIT", 1, swap=LB._aux_material("pos"))
    nrm = LB._bake_array(obs, "nrm", px, "EMIT", 1, swap=LB._aux_material("nrm"))
    dist, k = atmos.cfg()["ao"]
    bpy.context.scene.world.light_settings.distance = dist
    ao = LB.denoise(LB._bake_array(obs, "ao", px, "AO", max(48, samples // 3)))[..., 0]
    f = (1 - k + k * np.clip(ao, 0, 1) ** 1.5).astype(np.float32).ravel()
    idx = np.flatnonzero((nrm[..., :3].sum(-1) > 1e-6).ravel())
    N = LB._to_game(nrm[..., :3].reshape(-1, 3)[idx] * 2 - 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    m, _ = atmos.dirt(atmos.Surface(LB._to_game(pos[..., :3].reshape(-1, 3)[idx]), N), detail)
    f[idx] *= m @ np.array([0.3, 0.59, 0.11], np.float32)
    return f.reshape(px, px)


def bake_lights(obs, tag, px, samples, out, scale, detail):
    f = dust(obs, px, samples, detail)
    for g in LIGHTS:
        only(g)
        a = LB.denoise(LB._bake_array(obs, f"{tag}_{g}", px, "DIFFUSE", samples, {"DIRECT", "INDIRECT"}))[..., :3].mean(-1) * f
        s = max(0.02, float(np.percentile(a[a > 1e-5], 99.7))) if (a > 1e-5).any() else 1.0
        scale[f"{tag}-{g}"] = round(s, 4)
        save_grey(a / s, os.path.join(out, f"st-{tag}-{g}.png"))
        print(f"TIME light {tag}-{g} scale {s:.3f}", flush=True)


def wet_map(path, px=512):
    """Where water stands on the platform, from above: x XW..XE, z END..Z1."""
    z, x = np.mgrid[0:px, 0:px].astype(np.float32)
    x, z = XW + (x.ravel() + 0.5) / px * (XE - XW), END + (z.ravel() + 0.5) / px * (Z1 - END)
    pos, nrm = np.stack([x, x * 0, z], 1), np.tile(np.array([[0, 1, 0]], np.float32), (px * px, 1))
    _, w = atmos.dirt(atmos.Surface(pos, nrm))
    save_grey(w.reshape(px, px) ** 2, path)


def tiny(name, out):
    """A one-colour picture on the light UVs: it makes the exporter keep them, and tells the game which atlas it is."""
    im = bpy.data.images.new(name, 8, 8)
    im.filepath_raw, im.file_format = os.path.join(out, name + ".png"), "PNG"
    im.save()
    im.pack()
    return im


# ------------------------------------------------------------------ a look from where the player stands

def look(which, out):
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    geo.link(cam)
    cam.data.sensor_fit, cam.data.angle_y = "VERTICAL", math.radians(62)
    at, yaw = {"a": (EYE, -0.16), "b": (EYE, -0.75), "c": (EYE, -0.05), "d": ((1.2, 1.5, 9.0), -0.6), "e": ((0.6, 1.3, 14.5), -0.62), "f": ((-0.4, 1.5, -1.2), -0.5), "g": ((1.6, 1.4, -6.0), -1.2)}[which[0]]
    cam.location, cam.rotation_euler = T(*at), (math.pi / 2, 0, yaw)
    sc = bpy.context.scene
    sc.camera = cam
    LB.use_gpu(sc)
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = 96, True, 6
    sc.render.resolution_x, sc.render.resolution_y = 1366, 768
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.exposure = 0.6
    sc.render.filepath = os.path.join(out, f"look-{which}.png")
    bpy.ops.render.render(write_still=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--px", type=int, default=2048)
    ap.add_argument("--look", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.join(os.path.abspath(a.out), "station")
    geo.reset()
    markers.reset()
    atmos.reset()
    K = kit.setup(out, "station")
    props.materials(K)
    M = materials(K, K.tex_dir)
    M.brick_gone = M.brick.copy()
    M.brick_gone.name = "st_brick_gone"
    P = Parts()
    P += shell(K, M)
    P += furniture(K)
    stays, goes = end_wall(M)
    P.detail.append(stays)
    ghost, inside = [], []
    for i in range(8):
        o, n, lit = trains.ghost_car(M, K, i)
        P.detail += o
        inside.append((i, n))
        ghost.append(lit)
    P.detail += trains.tender_end(M)
    engine, glow, lit_a, lit_b = trains.last_train(M, K)
    K.letters.finish(K.tex_dir, px=2048)
    lights(K, ghost, lit_a + lit_b)
    kit.world(1.0, (1, 1, 1))
    atmos.configure(bounds=(XW, XE, END, Z1), grime=1.0, wet=0.9, bounces=5, ao=(0.5, 0.55), cam=EYE,
                    paths=[(-1.0, 1.6, -1.0, -22.0, 1.1), (-2.6, -2.0, -1.0, -2.2, 0.6)],
                    puddles=[(0.75, -3.4, 0.85, 0.95), (-1.5, -5.6, 0.7, 0.95), (0.1, -7.6, 0.8, 0.95), (-0.9, -11.2, 0.8, 0.9), (0.6, -14.6, 0.9, 0.95), (-1.6, -0.4, 0.5, 0.9), (0.3, -19.0, 0.9, 0.9)],
                    drips=[("x", XW, z, 3.3, 1.9, 0.08, 0.5) for z in (-2.3, -6.0, -12.0, -17.5, -22.0)])
    last = [o for o in engine if o.type == "MESH"]
    for o in P.static + P.detail + last + [q for _, n in inside for q in n]:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    for m in bpy.data.materials:
        n = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        if n and "gloss" not in m:
            m["gloss"] = round(float(n.inputs["Roughness"].default_value), 3)
    if a.look:
        arrive = a.look[0] in "cdefg"
        for o in last + glow:
            o.hide_render = not arrive
        goes.hide_render = arrive
        only(None)
        for n, g in GROUP.items():
            if g.startswith("cars") and arrive or g == "last" and not arrive:
                bpy.data.objects[n].hide_render = True
            if g in ("last", "warm") or g.startswith("cars"):
                bpy.data.objects[n].data.color = (1, 0.66, 0.34)
        for at in (lit_a + lit_b if arrive else [q for g in ghost[2:6] for q in g]):
            point("in", "in", at, 22 if arrive else 9, (1, 0.66, 0.34))
        if arrive:
            area("x", "nose", (2.0, 3.5, 17.0), 2, 2, 250, (1, 1, 1), (math.radians(55), 0, 0.3))
        look(a.look, out)
        return

    # ---- join: a the building, b the small things, then the insides, then the last train
    keep_empty = [o for o in bpy.data.objects if o.type == "EMPTY"]
    P.detail += P.dynamic
    bpy.context.view_layer.update()
    for o in P.detail:
        w = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = w
    for o in keep_empty:
        bpy.data.objects.remove(o)
    A = geo.join([o for o in P.static if o.type == "MESH"], "st_a")
    B = geo.join([o for o in P.detail if o.type == "MESH"], "st_b")
    C = [geo.join(n, f"in_{i}") for i, n in inside]
    E = geo.join(last, "last_train")
    for o in (goes, *C, E):
        o.hide_set(True)                            # out of the way of the ray test
    # what looks at the open night over the tracks is seen too: for the test the night is two big boards
    night = [box("night_top", (60, 0.1, 140), (CANOPY + 30.2, 30, 0), None), box("night_front", (60, 60, 0.1), (32, 10, 60), None)]
    bpy.context.view_layer.update()
    r, t = LB.cull_hidden([A, B])
    for o in night:
        bpy.data.objects.remove(o)
    print(f"CULL {r} of {t}")
    for o in (goes, *C, E):
        o.hide_set(False)
    LB.chop(A, 4.0)
    for o, s in ((goes, "_g"), (B, "_b"), (E, "_e")):
        LB._split_materials([o], s)
    LB._split_materials(C, "_in")
    unwrap([A, goes], 0.0015, near_player)
    unwrap([B], 0.0015, near_player)
    unwrap(C, 0.004, lambda *q: 1.0)
    unwrap([E], 0.002, lambda x, y, z: max(0.35, min(1.0, 5.0 / max(0.5, math.dist((x, y, z), (0.4, 1.4, min(z, 4.0) * 0.4))))))
    print("TIME unwrapped", flush=True)
    for o in P.unbaked + glow:
        o.hide_render = True
    scale = {}
    # the platform's light: without the last train, the dark train's insides black
    E.hide_render = True
    for o in C:
        o.hide_render = False
    bake_lights([A, goes], "a", a.px, a.samples, out, scale, False)
    bake_lights([B], "b", a.px, a.samples, out, scale, True)
    # the insides, each with its own lamps
    only("nobody")
    inn = [point("in", "in", at, 11, (1, 0.68, 0.36)) for g in ghost for at in g]
    atmos.configure(ao=(0.3, 0.5), grime=0.0)
    LBS = LB.LIGHTMAP_SCALE
    im = LB.denoise(LB._bake_array(C, "in", 1024, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))
    LB.attach_lightmap(C, LB._save_lightmap(im[..., :3], "st_in", out))
    for o in inn:
        bpy.data.objects.remove(o)
        GROUP.pop("in", None)
    # the last train where it stops: its own lamps and those of the platform, the small carriages dark
    for n in [n for n in GROUP if n not in bpy.data.objects]:
        GROUP.pop(n)
    only(None)
    for n, g in GROUP.items():
        o = bpy.data.objects[n]
        o.hide_render = g.startswith("cars") or g == "last"
        o.data.color = (1, 0.66, 0.36) if g == "warm" else (0.82, 0.95, 0.9)
    bg = bpy.context.scene.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.3, 0.45, 0.8, 1)
    bg.inputs["Strength"].default_value = 0.07
    E.hide_render, goes.hide_render = False, True
    inn = [point("in", "in2", at, 24, (1, 0.68, 0.36), 0.1) for at in lit_a + lit_b]
    inn += [point("in", "in2", (trains.CX - 0.5, 1.7, trains.A1 + 5.4), 12, (1, 0.5, 0.2), 0.1)]
    inn += [area("in", "in2", (2.2, 3.6, z), 0.3, 3.0, 90, (0.8, 0.94, 0.9), (0, math.radians(-25), 0)) for z in (3.0, 8.0)]
    inn += [area("in", "in2", (1.0, 3.2, 16.0), 2.5, 1.5, 420, (0.75, 0.85, 1.0), (math.radians(60), 0, 0.35))]
    im = LB.denoise(LB._bake_array([E], "last", a.px, "DIFFUSE", a.samples, {"DIRECT", "INDIRECT"}))
    bpy.context.scene.world.light_settings.distance = 0.3
    ao = LB.denoise(LB._bake_array([E], "lao", a.px, "AO", 64))[..., :1]
    LB.attach_lightmap([E], LB._save_lightmap(im[..., :3] * (0.5 + 0.5 * np.clip(ao, 0, 1) ** 1.3), "st_last", out))
    print(f"TIME trains, scale {LBS}", flush=True)
    atmos.configure(grime=1.0)
    wet_map(os.path.join(out, "st-wet.png"))
    LB.attach_lightmap([A, goes], tiny("st_a", out))
    LB.attach_lightmap([B], tiny("st_b", out))
    with open(os.path.join(out, "st.json"), "w") as f:
        json.dump(scale, f, indent=1)
    keep = {A, B, goes, E, *C, *P.unbaked, *glow}
    bpy.context.view_layer.update()
    for o in keep:
        w = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = w
        o.hide_render = False
    for o in glow:
        o.name = "head_" + o.name
    for o in [o for o in bpy.data.objects if o not in keep]:
        bpy.data.objects.remove(o)
    for o in keep:
        print("PART", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "triangles")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "station.blend"), compress=True)
    LB.export(os.path.join(out, "station.glb"), os.path.join(out, "station.stats.json"))


if __name__ == "__main__":
    main()
