# kit.py  -  Floor 5's theme kit: 巩县老宅, a merchant family's (孟) manor in 巩县, Henan, on 冬至 night 1936.
# Loosely based on the architecture of 康百万庄园: grey brick (青砖) on a blue-stone (青石) base, cave rooms (窑洞) dug
# into the 邙山 loess cliff behind brick-arched fronts, grey-tiled eaves under snow, lattice windows with paper and red
# paper-cuts (窗花) lit from inside, black-lacquered doors, padded cotton door curtains (棉门帘), red lanterns, snow on
# the ground with no footprints. Real proportions: a door 1.85-2.0 m, a step 0.14 m, a brick 0.24 x 0.053 m.
#
# Every room script calls  K = kit.setup(out_dir, room)  first (after geo.reset()), then the builders below. Each builder
# returns a Parts (static / detail / dynamic / unbaked); the room adds them together and hands them to bake5.finish().
# Game axes throughout (x right, y up, z towards the player), metres. The builders are written for any courtyard of the
# floor: cave rows, walls with gates, porches, roofs, lanterns, curtains, the sky.
#
# Moving parts (lanterns, curtains, bells, a door leaf) are separate objects whose origin is their pivot; they leave
# nothing in the lightmaps (no_baked_shadow), and a lantern's light is NOT baked: its warm pool on the wall and on the
# snow is a separate glow decal (glow_<id>, unbaked, its own material) that the game fades with the lantern.
import math
import os
from dataclasses import dataclass, field

import bmesh
import bpy
from mathutils import Vector

import tex5
from lib import markers as MK
from lib.geo import T, bbox, box, cylinder, lathe, link, material, world_uvs
from lib.lettering import Lettering, Line, quad
from lib.markers import marker

# the marker roles Floor 5 adds to lib.markers.ROLES (lib/markers.py is not changed: the set is extended at run time)
MK.ROLES.update({"lantern", "curtain", "bell", "tag"})

FONT_ZH = "/System/Library/Fonts/ヒラギノ明朝 ProN.ttc"     # Hiragino Mincho: a brush-like serif with traditional forms
FONT_ZH_SANS = "/Library/Fonts/Arial Unicode.ttf"

RED_PAPER = (0.5, 0.11, 0.08)        # last spring's couplets and 福, faded
INK = (0.05, 0.04, 0.035)
LANTERN_RED = (1.0, 0.36, 0.14)      # what a lit red silk lantern looks like (emissive colour)


@dataclass
class Parts:
    static: list = field(default_factory=list)     # joined into room_static (architecture)
    detail: list = field(default_factory=list)     # joined into room_detail (furniture, small fixed parts)
    dynamic: list = field(default_factory=list)    # named parts the game moves or draws on; baked, kept separate
    unbaked: list = field(default_factory=list)    # self-lit or evenly lit parts (lanterns, windows, sky, decals)

    def __iadd__(self, other):
        self.static += other.static
        self.detail += other.detail
        self.dynamic += other.dynamic
        self.unbaked += other.unbaked
        return self


class Kit:
    """Materials shared by every Floor 5 room."""


def setup(out_dir, room="room"):
    tex = os.path.join(out_dir, "tex")
    os.makedirs(tex, exist_ok=True)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    tex5.brick(p("brick"))
    tex5.bluestone(p("bluestone"))
    tex5.loess(p("loess"))
    tex5.snow(p("snow"))
    tex5.lacquer(p("lacquer_black"), (0.035, 0.032, 0.03), seed=55, wear=0.25)
    tex5.lacquer(p("lacquer_red"), (0.3, 0.075, 0.05), seed=65, wear=0.45, under=(0.24, 0.17, 0.11))
    tex5.lacquer(p("lacquer_brown"), (0.16, 0.085, 0.045), seed=66, wear=0.3, crackle=0.2, under=(0.3, 0.2, 0.12))
    tex5.wood(p("wood_old"))
    tex5.quilt(p("quilt"))
    tex5.window_glow(p("window"))
    tex5.sky(p("sky"))
    tex5.tile(p("tile"))
    tex5.paper_sheet(p("paper"))
    tex5.paper_sheet(p("lacquer_cream"), base=(0.74, 0.7, 0.6), seed=67, edge=0.15)
    tex5.whitewash(p("whitewash"))
    tex5.quilt_red(p("quilt_red"))

    K = Kit()
    K.brick = material("brick", tex=p("brick"), rough=0.85)
    K.stone = material("bluestone", tex=p("bluestone"), rough=0.7)
    K.loess = material("loess", tex=p("loess"), rough=0.95)
    K.snow = material("snow", tex=p("snow"), rough=0.6)
    K.black = material("lacquer_black", tex=p("lacquer_black"), rough=0.35)
    K.oxblood = material("lacquer_red", tex=p("lacquer_red"), rough=0.45)
    K.brown = material("lacquer_brown", tex=p("lacquer_brown"), rough=0.4)
    K.wood = material("wood_old", tex=p("wood_old"), rough=0.8)
    K.tile = material("roof_tile", tex=p("tile"), rough=0.7)
    K.quilt = material("quilt", tex=p("quilt"), rough=0.95)
    K.batten = material("batten", color=(0.07, 0.045, 0.03), rough=0.7)
    K.iron = material("iron", color=(0.025, 0.024, 0.023), rough=0.6)
    K.brass = material("brass_old", color=(0.36, 0.25, 0.1), rough=0.4)      # metal 0: a diffuse bake of a metal is black
    K.cord = material("cord_red", color=(0.32, 0.05, 0.04), rough=0.8)
    K.paper = material("paper", tex=p("paper"), rough=0.9)
    K.cream = material("lacquer_cream", tex=p("lacquer_cream"), rough=0.5)
    K.cover = material("book_cover", color=(0.06, 0.08, 0.15), rough=0.8)
    K.whitewash = material("whitewash", tex=p("whitewash"), rough=0.95)
    K.quilt_red = material("quilt_red", tex=p("quilt_red"), rough=0.95)
    K.clay = material("clay_dark", color=(0.1, 0.07, 0.05), rough=0.6)
    K.void = material("void", color=(0.006, 0.005, 0.004), rough=1.0)
    K.cap = material("lantern_cap", color=(0.05, 0.035, 0.02), rough=0.5)
    # self-lit / evenly lit (not baked)
    K.window = material("window_glow", tex=p("window"), rough=0.9, unbaked=1, light=1.0)
    K.sky = material("sky", tex=p("sky"), rough=1.0, unbaked=1, light=1.0)
    K.flame = material("flame", color=(1.0, 0.72, 0.35), emit=((1.0, 0.7, 0.32), 8.0), unbaked=1, emissive=1)
    K.tex_dir = tex
    K.letters = Lettering(room)
    K.room = room
    K._tex = p
    return K


# ------------------------------------------------------------------ small helpers

def no_baked_shadow(*objs):
    """A part the game moves must leave nothing in the lightmaps: no shadow, no blocked bounce (it is still baked
    itself, so it is lit like its surroundings). Floor 4's lesson."""
    for o in objs:
        o.visible_shadow = False
        o.visible_diffuse = False
        o.visible_glossy = False


def hang_from(ch, parent):
    """Parent without moving: in the GLB ch becomes the parent's child node and moves with it."""
    bpy.context.view_layer.update()
    ch.parent = parent
    ch.matrix_parent_inverse = parent.matrix_world.inverted()
    return ch


def mesh(name, verts, faces, mat, uvs=None, mats=None, face_mat=None, smooth=False):
    """A mesh from game-axis vertices and faces (index lists). uvs: per-face lists of (u, v) (optional).
    mats + face_mat: several materials, face_mat[i] the slot of face i."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new(T(*v)) for v in verts]
    uvl = bm.loops.layers.uv.new("UVMap") if uvs is not None else None
    for i, f in enumerate(faces):
        try:
            fc = bm.faces.new([vs[k] for k in f])
        except ValueError:
            continue
        if face_mat is not None:
            fc.material_index = face_mat[i]
        if uvl is not None:
            for loop, uv in zip(fc.loops, uvs[i]):
                loop[uvl].uv = uv
        fc.smooth = smooth
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for m in (mats or [mat]):
        if m is not None:
            me.materials.append(m)
    return link(bpy.data.objects.new(name, me))


def grid_mesh(name, nu, nv, fn, mat, uv_fn=None, mat_fn=None, mats=None, smooth=True):
    """A (nu+1) x (nv+1) grid of points fn(i, j) -> game xyz. uv_fn(i, j) -> (u, v) optional; mat_fn(i, j, centre
    normal) -> slot (optional, with mats)."""
    pts = [[fn(i, j) for j in range(nv + 1)] for i in range(nu + 1)]
    verts, idx = [], {}
    for i in range(nu + 1):
        for j in range(nv + 1):
            idx[i, j] = len(verts)
            verts.append(pts[i][j])
    faces, uvs, fm = [], [], []
    for i in range(nu):
        for j in range(nv):
            f = [idx[i, j], idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]]
            faces.append(f)
            if uv_fn:
                uvs.append([uv_fn(i, j), uv_fn(i + 1, j), uv_fn(i + 1, j + 1), uv_fn(i, j + 1)])
            if mat_fn:
                a, b, c = (Vector(pts[i][j]), Vector(pts[i + 1][j]), Vector(pts[i][j + 1]))
                n = (b - a).cross(c - a)
                n = n.normalized() if n.length > 1e-9 else Vector((0, 1, 0))
                fm.append(mat_fn(i, j, n))
    ob = mesh(name, verts, faces, mat, uvs if uv_fn else None, mats=mats, face_mat=fm if mat_fn else None, smooth=smooth)
    return ob


def rot_y_point(dx, dz, a):
    c, s = math.cos(a), math.sin(a)
    return dx * c + dz * s, -dx * s + dz * c


# ------------------------------------------------------------------ ground and walls

def snow_ground(K, name, x0, x1, z0, z1, step=0.3, drift=(), height=0.0, bump=0.035, seed=3):
    """The snow: a gently uneven sheet over the courtyard, banked up against the walls (drift = [(kind, at, lo, hi,
    depth, reach)]: kind 'x' a wall at x = at spanning z lo..hi, 'z' a wall at z = at spanning x lo..hi).
    Untouched: no footprints anywhere."""
    from lib.atmos import fbm
    import numpy as np
    nu = max(1, int(round((x1 - x0) / step)))
    nv = max(1, int(round((z1 - z0) / step)))

    def h(x, z):
        y = height + bump * (float(fbm(np.array([x * 0.6]), np.array([seed * 1.0]), np.array([z * 0.6]), 3, seed)[0]) - 0.5) * 2
        for kind, at, lo, hi, depth, reach in drift:
            if kind == "x":
                d = abs(x - at)
                inside = lo <= z <= hi
            else:
                d = abs(z - at)
                inside = lo <= x <= hi
            if inside:
                y += depth * math.exp(-d / reach)
        return y

    def fn(i, j):
        x = x0 + (x1 - x0) * i / nu
        z = z0 + (z1 - z0) * j / nv
        return (x, h(x, z), z)

    ob = grid_mesh(name, nu, nv, fn, K.snow)
    _fix_toward(ob, (0, 1, 0))                      # the grid winds downwards in game axes: face the sky
    world_uvs(ob, 2.0)
    return ob, h


def brick_wall(K, name, side, at, span, top=3.0, t=0.45, holes=(), plinth=0.5, coping=True, snow=True):
    """A courtyard wall: blue-stone plinth to `plinth`, grey brick above to `top`, a small tiled coping (墙帽) with snow.
    side: 'left' (faces +x, at = x of its face), 'right' (faces -x), 'back' (faces +z), 'front' (faces -z).
    span = (a0, a1) along the wall; holes = [(a0, a1, y0, y1)] (gates, doors). The wall is solid (t thick)."""
    P = Parts()
    bands = [(-0.1, plinth, K.stone, 0.02, 1.2), (plinth, top, K.brick, 0.0, 1.0)]
    for bi, (y0, y1, mat, proud, rep) in enumerate(bands):
        for k, (a0, a1, s0, s1) in enumerate(_pieces(span, y0, y1, holes)):
            tt = t + proud
            ob = _wall_box(f"{name}_{bi}_{k}", side, at, a0, a1, s0, s1, tt, proud, mat)
            world_uvs(ob, rep)
            P.static.append(ob)
    if coping:
        P += wall_coping(K, f"{name}_cope", side, at, span, top, t, holes, snow)
    return P


def _wall_box(name, side, at, a0, a1, s0, s1, t, proud, mat):
    if side in ("back", "front"):
        sgn = 1 if side == "back" else -1
        return box(name, (a1 - a0, s1 - s0, t), ((a0 + a1) / 2, (s0 + s1) / 2, at - sgn * (t - proud) / 2 + sgn * proud / 2), mat)
    sgn = 1 if side == "left" else -1
    return box(name, (t, s1 - s0, a1 - a0), (at - sgn * (t - proud) / 2 + sgn * proud / 2, (s0 + s1) / 2, (a0 + a1) / 2), mat)


def _pieces(span, y0, y1, holes):
    """Rectangles covering span x [y0, y1] minus the holes (a0, a1, b0, b1)."""
    cuts = sorted({span[0], span[1], *[c for h in holes for c in (h[0], h[1]) if span[0] < c < span[1]]})
    out = []
    for a0, a1 in zip(cuts, cuts[1:]):
        mid = (a0 + a1) / 2
        segs = [(y0, y1)]
        for h in [h for h in holes if h[0] <= mid <= h[1]]:
            nxt = []
            for s0, s1 in segs:
                if h[3] <= s0 or h[2] >= s1:
                    nxt.append((s0, s1))
                    continue
                if h[2] > s0:
                    nxt.append((s0, h[2]))
                if h[3] < s1:
                    nxt.append((h[3], s1))
            segs = nxt
        out += [(a0, a1, s0, s1) for s0, s1 in segs if s1 - s0 > 1e-4]
    return out


def wall_coping(K, name, side, at, span, top, t, holes=(), snow=True):
    """墙帽: a two-sided tiled cap on a wall top (a brick course, tiles sloping both ways, a ridge), snow on top."""
    P = Parts()
    sgn = {"left": 1, "right": -1, "back": 1, "front": -1}[side]
    mid = at - sgn * t / 2                                # the wall's centre line
    full = [(span[0], span[1])]
    for h in holes:                                       # no coping over a gate that reaches the top
        if h[3] >= top - 1e-3:
            nf = []
            for a0, a1 in full:
                if h[1] <= a0 or h[0] >= a1:
                    nf.append((a0, a1))
                    continue
                if h[0] > a0:
                    nf.append((a0, h[0]))
                if h[1] < a1:
                    nf.append((h[1], a1))
            full = nf
    for k, (a0, a1) in enumerate(full):
        L = a1 - a0
        c = (a0 + a1) / 2
        w = t + 0.22
        prof = [(-w / 2, top + 0.06), (-w / 2, top + 0.1), (0.0, top + 0.28), (w / 2, top + 0.1), (w / 2, top + 0.06)]
        verts, faces = [], []
        for e in (a0, a1):
            for (d, y) in prof:
                verts.append((e, y, mid + d) if side in ("back", "front") else (mid + d, y, e))
        n = len(prof)
        for i in range(n - 1):
            faces.append([i, i + 1, n + i + 1, n + i])
        faces.append(list(range(n))[::-1])
        faces.append([n + i for i in range(n)])
        ob = mesh(f"{name}_tile{k}", verts, faces, K.tile)
        _fix_normals(ob)
        world_uvs(ob, 0.6)
        P.static.append(ob)
        course = (box(f"{name}_course{k}", (L, 0.07, t + 0.08), (c, top + 0.035, mid), K.brick) if side in ("back", "front")
                  else box(f"{name}_course{k}", (t + 0.08, 0.07, L), (mid, top + 0.035, c), K.brick))
        world_uvs(course, 1.0)
        P.static.append(course)
        if snow:
            sw = w * 0.92
            sp = [(-sw / 2, top + 0.1), (-sw * 0.3, top + 0.24), (0.0, top + 0.36), (sw * 0.3, top + 0.24), (sw / 2, top + 0.1)]
            verts, faces = [], []
            for e in (a0 + 0.02, a1 - 0.02):
                for (d, y) in sp:
                    verts.append((e, y, mid + d) if side in ("back", "front") else (mid + d, y, e))
            for i in range(len(sp) - 1):
                faces.append([i, i + 1, len(sp) + i + 1, len(sp) + i])
            faces.append(list(range(len(sp)))[::-1])
            faces.append([len(sp) + i for i in range(len(sp))])
            ob = mesh(f"{name}_snow{k}", verts, faces, K.snow, smooth=True)
            _fix_normals(ob)
            world_uvs(ob, 2.0)
            P.static.append(ob)
    return P


def _fix_normals(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


# ------------------------------------------------------------------ roofs

def tile_roof(K, name, origin, length, depth, rise, yaw=0.0, pitch=0.22, cols=8, snow_from=0.14, eave_ends=True,
              rafters=True, soffit=None, snow=True, tile_cap=0.0):
    """A grey-tiled roof slope with snow. Local frame: u along the eave (0..length), s up the slope from the eave
    (0..depth, rising `rise`). origin = the eave's left end (game xyz, at the tile surface); yaw turns the roof about
    the vertical (0: the eave runs along +x and the slope goes back towards -z).
    The tiles: alternating rolls (筒瓦) and pans as a corrugated sheet, round end tiles (瓦当) along the eave, square
    rafter ends (椽子) and a fascia under it, a soffit of boards (soffit = material) beneath. Snow lies on top from
    `snow_from` metres behind the eave, its surface following the rolls softly; the tile ends stay dark."""
    P = Parts()
    ox, oy, oz = origin
    nu = max(2, int(length / pitch * cols))
    ns = 3

    def W(u, s, h):
        """local (u along eave, s up the slope, h above the tile plane) -> game xyz"""
        y = oy + rise * s / depth + h * math.cos(math.atan2(rise, depth))
        back = s + (-h * math.sin(math.atan2(rise, depth)))
        dx, dz = rot_y_point(u, -back, yaw)
        return (ox + dx, y, oz + dz)

    def roll(u):
        ph = (u / pitch) % 1.0
        return 0.045 * max(0.0, math.cos((ph - 0.5) * 2 * math.pi)) ** 0.6 - 0.012

    tiles = grid_mesh(f"{name}_tiles", nu, ns, lambda i, j: W(length * i / nu, depth * j / ns, roll(length * i / nu)),
                      K.tile, uv_fn=lambda i, j: (length * i / nu / 0.6, depth * j / ns / 0.6))
    P.static.append(tiles)
    # fascia (连檐) and soffit
    a = math.atan2(rise, depth)
    fas = []
    v = [W(0, 0, -0.012), W(length, 0, -0.012), W(length, 0, -0.1), W(0, 0, -0.1)]
    fas.append(mesh(f"{name}_fascia", v, [[0, 1, 2, 3]], K.batten))
    P.static += fas
    if soffit is not None:
        sv = [W(0, 0, -0.1), W(length, 0, -0.1), W(length, depth, -0.1), W(0, depth, -0.1)]
        so = mesh(f"{name}_soffit", sv, [[3, 2, 1, 0]], soffit)
        world_uvs(so, 1.0)
        P.static.append(so)
    if rafters:
        n = int(length / 0.26)
        rs = []
        for k in range(n):
            u = (k + 0.5) * length / n
            c0, c1 = W(u, 0.02, -0.14), W(u, depth * 0.6, -0.14)
            mid = tuple((c0[i] + c1[i]) / 2 for i in range(3))
            ln = math.dist(c0, c1)
            r = box(f"{name}_rafter{k}", (0.065, 0.065, ln), (0, 0, 0), K.wood)
            r.location = T(*mid)
            r.rotation_euler = (a, 0, yaw)                  # tilt with the slope, turn with the eave
            rs.append(r)
        P.detail += rs
    if eave_ends:
        ends = []
        for k in range(int(length / pitch)):
            u = (k + 0.5) * pitch
            c = W(u, -0.005, 0.02)
            e = cylinder(f"{name}_end{k}", 0.05, 0.035, c, K.tile, axis="z", verts=10)
            e.rotation_euler = (math.pi / 2 + a, 0, yaw)
            ends.append(e)
        P.static += ends
    if snow:
        def sh(u, s):
            base = roll(u) * 0.45 + 0.065
            if s < snow_from + 0.06:                         # the front edge: a soft rounded lip
                t = max(0.0, (s - snow_from) / 0.06)
                base = roll(u) + (base - roll(u)) * math.sin(t * math.pi / 2)
            return base

        ss = [snow_from, snow_from + 0.03, snow_from + 0.06, snow_from + 0.2, depth * 0.6, depth + 0.03]
        nu2 = max(2, nu // 2)
        sn = grid_mesh(f"{name}_snow", nu2, len(ss) - 1,
                       lambda i, j: W(length * i / nu2, ss[j], sh(length * i / nu2, ss[j]) + (0.0 if j else -0.004)),
                       K.snow)
        world_uvs(sn, 2.0)
        P.static.append(sn)
        if tile_cap:
            # the ridge: a rounded snow bolster over the top edge
            P.static.append(_ridge_snow(K, f"{name}_ridge", W, length, depth, tile_cap))
    return P


def _ridge_snow(K, name, W, length, depth, r):
    verts, faces = [], []
    n = 6
    for e in (0.0, length):
        for k in range(n + 1):
            a = math.pi * k / n
            verts.append(W(e, depth - r * math.cos(a) * 0.6, 0.06 + r * math.sin(a)))
    m = n + 1
    for k in range(n):
        faces.append([k, k + 1, m + k + 1, m + k])
    ob = mesh(name, verts, faces, K.snow, smooth=True)
    _fix_normals(ob)
    world_uvs(ob, 2.0)
    return ob


def gable_roof(K, name, x0, x1, z0, z1, eave_y, ridge_y, along="z", soffit=None):
    """A whole two-slope roof (a neighbour's hall behind a wall): ridge along z (or x), both slopes tiled with snow."""
    P = Parts()
    if along == "z":
        L = z1 - z0
        half = (x1 - x0) / 2
        rise = ridge_y - eave_y
        P += tile_roof(K, f"{name}_a", (x0, eave_y, z0), L, half, rise, yaw=-math.pi / 2, rafters=False, soffit=soffit, tile_cap=0.12)
        P += tile_roof(K, f"{name}_b", (x1, eave_y, z1), L, half, rise, yaw=math.pi / 2, rafters=False, soffit=soffit)
        for nm, zz in (("e0", z0), ("e1", z1)):
            v = [(x0, eave_y - 0.1, zz), (x1, eave_y - 0.1, zz), ((x0 + x1) / 2, ridge_y - 0.05, zz)]
            g = mesh(f"{name}_gable_{nm}", v, [[0, 1, 2]], K.brick)
            _fix_normals(g)
            world_uvs(g, 1.0)
            P.static.append(g)
    else:
        L = x1 - x0
        half = (z1 - z0) / 2
        rise = ridge_y - eave_y
        P += tile_roof(K, f"{name}_a", (x0, eave_y, z1), L, half, rise, yaw=0.0, rafters=False, soffit=soffit, tile_cap=0.12)
        P += tile_roof(K, f"{name}_b", (x1, eave_y, z0), L, half, rise, yaw=math.pi, rafters=False, soffit=soffit)
    return P


# ------------------------------------------------------------------ the cave row (窑洞)

def arch_outline(cx, w, ys, n=14):
    """Points of an arched opening's outline, left foot -> over the crown -> right foot (game x, y)."""
    r = w / 2
    pts = [(cx - r, 0.0)]
    for k in range(n + 1):
        a = math.pi - math.pi * k / n
        pts.append((cx + r * math.cos(a), ys + r * math.sin(a)))
    pts.append((cx + r, 0.0))
    return pts


def cave_front(K, name, x0, x1, zf, arches, top=4.4, depth=0.42, plinth=0.45, n=14):
    """The brick front of a row of caves: a wall face at z = zf from x0..x1, 0..top, with arched openings
    arches = [(cx, w, ys)] (ys = springing height, the crown at ys + w/2). Each opening gets its brick reveal (intrados)
    `depth` deep and a proud ring of radiating bricks (券). A blue-stone plinth course runs along the foot."""
    P = Parts()
    verts, faces = [], []

    def V(x, y, z=zf):
        verts.append((x, y, z))
        return len(verts) - 1

    edges = [x0] + [c - w / 2 for c, w, _ in arches] + [c + w / 2 for c, w, _ in arches] + [x1]
    edges = sorted(edges)
    # piers between openings (and at the ends)
    lefts = [x0] + [c + w / 2 for c, w, _ in sorted(arches)]
    rights = [c - w / 2 for c, w, _ in sorted(arches)] + [x1]
    for a0, a1 in zip(lefts, rights):
        if a1 - a0 < 1e-4:
            continue
        i = [V(a0, plinth), V(a1, plinth), V(a1, top), V(a0, top)]
        faces.append(i)
    # over each arch: quads between the arc and the top
    for cx, w, ys in arches:
        r = w / 2
        prev = None
        for k in range(n + 1):
            a = math.pi - math.pi * k / n
            x = cx + r * math.cos(a)
            y = ys + r * math.sin(a)
            cur = (V(x, y), V(x, top))
            if prev:
                faces.append([prev[0], cur[0], cur[1], prev[1]])
            prev = cur
        # beside the arch, below the springing: the opening is straight down to the plinth (no wall)
    front = mesh(f"{name}_face", verts, faces, K.brick)
    world_uvs(front, 1.0)
    P.static.append(front)
    # plinth: blue stone between the openings
    for k, (a0, a1) in enumerate(zip(lefts, rights)):
        if a1 - a0 < 1e-4:
            continue
        pb = box(f"{name}_plinth{k}", (a1 - a0, plinth + 0.1, 0.06), ((a0 + a1) / 2, (plinth - 0.1) / 2, zf + 0.02), K.stone)
        world_uvs(pb, 1.2)
        P.static.append(pb)
    # reveals and rings
    for j, (cx, w, ys) in enumerate(arches):
        pts = arch_outline(cx, w, ys, n)
        rv, rf, ru = [], [], []
        for (x, y) in pts:
            rv += [(x, y, zf), (x, y, zf - depth)]
        for k in range(len(pts) - 1):
            rf.append([2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1])
        rev = mesh(f"{name}_reveal{j}", rv, rf, K.brick)
        _orient_inward(rev, cx, (ys + w / 4))
        world_uvs(rev, 1.0)
        P.static.append(rev)
        P.detail.append(arch_ring(K, f"{name}_ring{j}", cx, w, ys, zf, n=n))
    return P


def _orient_inward(ob, cx, cy):
    """Turn the reveal's faces to look into the opening (towards its axis)."""
    me = ob.data
    for p in me.polygons:
        c = p.center                        # Blender coords: x, -z, y
        to_axis = Vector((cx - c.x, 0.0, cy - c.z))
        if p.normal.dot(to_axis) < 0:
            p.flip()
    me.update()


def arch_ring(K, name, cx, w, ys, zf, band=0.12, proud=0.018, n=14):
    """The 券: a band of radiating bricks round the arch, a little proud of the face, its UVs laid so the brick
    texture's courses run radially (u radial, v along the arc)."""
    r0, r1 = w / 2, w / 2 + band
    verts, faces, uvs = [], [], []
    arc_len = math.pi * (r0 + r1) / 2
    for k in range(n + 1):
        a = math.pi - math.pi * k / n
        for r in (r0, r1):
            verts.append((cx + r * math.cos(a), ys + r * math.sin(a), zf + proud))
    for k in range(n):
        i = 2 * k
        faces.append([i, i + 2, i + 3, i + 1])
        v0, v1 = arc_len * k / n, arc_len * (k + 1) / n
        uvs.append([(0.0, v0), (0.0, v1), (band, v1), (band, v0)])
    # the vertical legs down to the springing line are part of the face (plain coursing)
    ob = mesh(name, verts, faces, K.brick, uvs=uvs)
    _fix_toward(ob, (0, 0, 1))
    # soffit edge of the ring
    return ob


def _fix_toward(ob, d):
    dd = T(*d)
    for p in ob.data.polygons:
        if p.normal.dot(dd) < 0:
            p.flip()
    ob.data.update()


def cave_infill(K, cid, cx, w, ys, zb, door_open=0.0, lit=1.0):
    """The timber front set into an arch at z = zb (the back of the reveal): a lintel at the springing, a door on the
    left (two black-lacquered leaves, a threshold, a frame), a lattice window on the right over a brick sill wall
    (槛墙), and a half-round lattice transom over the lintel. The window and transom are lit paper (K.window, unbaked).
    Returns (Parts, info) with the door's and window's geometry for the curtain, lantern and lights.
    door_open > 0 swings both leaves inward by that angle (radians)."""
    P = Parts()
    r = w / 2
    dl, dr = cx - r + 0.08, cx - 0.06              # the door opening
    wl, wr = cx + 0.1, cx + r - 0.1                 # the window
    dh = min(ys - 0.04, 1.9)                        # door head
    sill, wh = 0.78, min(ys - 0.12, 1.82)          # window sill and head
    zf = zb + 0.02
    # boards behind everything (the infill plane), split round the door and window holes
    holes = [(dl, dr, 0.0, dh), (wl, wr, sill, wh)]
    for k, (a0, a1, s0, s1) in enumerate(_pieces((cx - r, cx + r), 0.0, ys, holes)):
        b = box(f"cave_{cid}_board{k}", (a1 - a0, s1 - s0, 0.05), ((a0 + a1) / 2, (s0 + s1) / 2, zb - 0.025), K.wood)
        world_uvs(b, 1.0)
        P.static.append(b)
    P.static.append(bbox(f"cave_{cid}_lintel", (w, 0.12, 0.16), (cx, ys - 0.02, zf), K.brown, 0.01, 1))
    for k, x in enumerate((cx - r + 0.04, dr + 0.04, wr + 0.05)):
        P.static.append(bbox(f"cave_{cid}_post{k}", (0.1 if k else 0.08, ys - 0.02, 0.14), (x, (ys - 0.02) / 2, zf), K.brown, 0.01, 1))
    # threshold (门槛), the brick sill wall under the window and its wooden sill
    P.static.append(bbox(f"cave_{cid}_threshold", (dr - dl + 0.05, 0.16, 0.12), ((dl + dr) / 2, 0.08, zf + 0.02), K.brown, 0.01, 1))
    sw = box(f"cave_{cid}_sillwall", (wr - wl + 0.06, sill, 0.22), ((wl + wr) / 2, sill / 2, zf + 0.06), K.brick)
    world_uvs(sw, 1.0)
    P.static.append(sw)
    P.static.append(bbox(f"cave_{cid}_sill", (wr - wl + 0.14, 0.05, 0.28), ((wl + wr) / 2, sill + 0.025, zf + 0.06), K.brown, 0.008, 1))
    P.static.append(bbox(f"cave_{cid}_snowsill", (wr - wl + 0.08, 0.03, 0.2), ((wl + wr) / 2, sill + 0.06, zf + 0.09), K.snow, 0.012, 2))
    # window frame and the lit paper
    for k, (sx, sy, at) in enumerate((((wr - wl) + 0.06, 0.05, ((wl + wr) / 2, wh + 0.025, zf + 0.03)),
                                      (0.05, wh - sill, (wl - 0.025, (wh + sill) / 2, zf + 0.03)),
                                      (0.05, wh - sill, (wr + 0.025, (wh + sill) / 2, zf + 0.03)))):
        P.static.append(bbox(f"cave_{cid}_wframe{k}", (sx, sy, 0.08), at, K.brown, 0.006, 1))
    win = quad(f"cave_{cid}_window", wr - wl, wh - sill, ((wl + wr) / 2, (wh + sill) / 2, zf), K.window)
    P.unbaked.append(win)
    # transom: a half disc of lattice paper over the lintel
    tv, tf, tu = [(cx, ys + 0.04, zb + 0.01)], [], []
    n = 12
    rr = r - 0.05
    for k in range(n + 1):
        a = math.pi * k / n
        tv.append((cx + rr * math.cos(a), ys + 0.04 + rr * math.sin(a) * 0.98, zb + 0.01))
    for k in range(n):
        tf.append([0, k + 1, k + 2])
    uvs = []
    for f in tf:
        uvs.append([((tv[i][0] - (cx - rr)) / (2 * rr) * 1.6, (tv[i][1] - ys) / rr * 0.8) for i in f])
    tr = mesh(f"cave_{cid}_transom", tv, tf, K.window, uvs=uvs)
    _fix_toward(tr, (0, 0, 1))
    P.unbaked.append(tr)
    # radial bars over the transom (a sunburst of five)
    for k in range(1, 6):
        a = math.pi * k / 6
        bar = box(f"cave_{cid}_tbar{k}", (0.035, rr, 0.03), (0, 0, 0), K.brown)
        bar.location = T(cx + rr / 2 * math.cos(a), ys + 0.04 + rr / 2 * math.sin(a), zb + 0.03)
        bar.rotation_euler.y = -(math.pi / 2 - a)
        P.static.append(bar)
    # door: two leaves of black lacquer with brass ring pulls; inward-opening leaves pivot on the jambs
    lw = (dr - dl) / 2
    for side, hx, sgn in (("l", dl, 1), ("r", dr, -1)):
        leaf = bbox(f"cave_{cid}_leaf{side}", (lw - 0.006, dh - 0.16, 0.05), (0, 0, 0), K.black, 0.006, 1)
        ring = lathe(f"cave_{cid}_pull{side}", [(0.03, -0.006), (0.036, 0.0), (0.03, 0.006), (0.024, 0.0)], (0, 0, 0), K.brass, 10, axis="z")
        ox = hx + sgn * lw / 2
        ang = sgn * door_open
        lx, lz = rot_y_point(sgn * lw / 2, 0.0, ang)
        leaf.location = T(hx + lx, 0.16 + (dh - 0.16) / 2, zb + 0.06 + lz)
        leaf.rotation_euler.z = ang
        rx, rz = rot_y_point(sgn * (lw - 0.08), 0.035, ang)
        ring.location = T(hx + rx, 1.0, zb + 0.06 + rz)
        ring.rotation_euler.z = ang
        P.detail += [leaf, ring]
        del ox
    return P, dict(dl=dl, dr=dr, dh=dh, wl=wl, wr=wr, sill=sill, wh=wh, zb=zb, zf=zf)


def window_light(name, cx, cy, z, w, h, watts=10.0, color=(1.0, 0.6, 0.28)):
    """The warm light a lit paper window throws out into the yard (baked): an area light facing +z."""
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = w, h
    ld.energy = watts
    ld.color = color
    ob = bpy.data.objects.new(name, ld)
    ob.location = T(cx, cy, z)
    ob.rotation_euler = (math.pi / 2, 0, 0)        # Blender area lights shine down -Z; turned to face game +z
    return link(ob)


def point_light(name, at, watts, color=(1.0, 0.62, 0.32), radius=0.1):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy = watts
    ld.color = color
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    ob.location = T(*at)
    return link(ob)


def moon(direction, strength=0.35, color=(0.62, 0.72, 1.0), angle=2.0):
    """Moonlight through thin cloud: a sun lamp travelling along `direction` (game axes)."""
    ld = bpy.data.lights.new("moon", "SUN")
    ld.energy = strength
    ld.color = color
    ld.angle = math.radians(angle)
    ob = bpy.data.objects.new("moon", ld)
    d = T(*direction).normalized()
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = d.to_track_quat("-Z", "Y")
    return link(ob)


def world(color=(0.03, 0.038, 0.06), strength=1.0):
    wd = bpy.data.worlds.new("night_snow")
    wd.use_nodes = True
    bg = wd.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*color, 1)
    bg.inputs["Strength"].default_value = strength
    bpy.context.scene.world = wd
    return wd


# ------------------------------------------------------------------ curtain, lantern, glow

def curtain(K, name, w, h, t=0.05, sag=0.02, gather=0.0):
    """A padded cotton door curtain (棉门帘), built at the origin with its top edge's centre at (0, 0, 0) hanging down:
    a quilted pad that bulges a little, two wooden battens across it (top and a third of the way down).
    gather > 0 draws it to one side (+x) and lets it hang in a slant (a curtain hooked aside)."""
    nu, nv = 8, 10
    def fn(i, j):  # noqa: E306
        u, v = i / nu, j / nv
        x = (u - 0.5) * w
        y = -h * (1 - v)
        if gather:
            x = x * (1 - gather * (1 - v) ** 1.2) + gather * w * 0.45 * (1 - v) ** 1.2
        z = t / 2 + sag * math.sin(u * math.pi) * (0.6 + 0.4 * math.sin(v * math.pi)) + 0.01 * math.sin(u * 7 * math.pi)
        return (x, y, z)
    front = grid_mesh(f"{name}_front", nu, nv, fn, K.quilt, uv_fn=lambda i, j: (i / nu, j / nv))
    back = grid_mesh(f"{name}_back", nu, nv, lambda i, j: (fn(i, j)[0], fn(i, j)[1], -t / 2), K.quilt,
                     uv_fn=lambda i, j: (i / nu, j / nv))
    for p in back.data.polygons:
        p.flip()
    parts = [front, back]
    for k, y in enumerate((-0.03, -h * 0.34)):
        bt = bbox(f"{name}_batten{k}", (w + 0.04, 0.05, t + 0.03), (0, y, sag * 0.5), K.batten, 0.008, 1)
        parts.append(bt)
    for o in parts:
        o.select_set(False)
    from lib.geo import join as gjoin
    bpy.context.view_layer.update()
    ob = gjoin(parts, name)
    return ob


def lantern_mesh(K, name, mat, r=0.15, h=0.34, ribs=True):
    """A round red lantern (灯笼) at the origin, its hook at (0, 0, 0) and the body hanging below: silk body (mat),
    black-lacquered top and bottom rims, a short cord and a tassel. Returns (body, trim) objects."""
    prof = [(0.0, -h), (r * 0.42, -h), (r * 0.8, -h * 0.9), (r * 0.98, -h * 0.72), (r, -h * 0.55), (r * 0.97, -h * 0.38),
            (r * 0.8, -h * 0.22), (r * 0.42, -h * 0.12), (0.0, -h * 0.12)]
    prof = [(a, b + 0.0) for a, b in prof]
    body = lathe(f"{name}", [(x, y) for x, y in prof], (0, 0, 0), mat, 16)
    # UVs: u round, v up (lathe gives none we can rely on): cylindrical projection
    me = body.data
    uvl = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        us = []
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            us.append((math.atan2(co.y, co.x) / (2 * math.pi)) % 1.0)
        fix = max(us) - min(us) > 0.5
        for li, u in zip(p.loop_indices, us):
            co = me.vertices[me.loops[li].vertex_index].co
            if fix and u < 0.5:
                u += 1.0
            uvl.data[li].uv = (u, (co.z + h) / h)
    trims = [
        cylinder(f"{name}_rimtop", r * 0.46, 0.035, (0, -h * 0.12, 0), K.cap, verts=14),
        cylinder(f"{name}_rimbot", r * 0.46, 0.035, (0, -h + 0.005, 0), K.cap, verts=14),
        cylinder(f"{name}_cord", 0.005, h * 0.12, (0, -h * 0.06, 0), K.cord, verts=5),
        lathe(f"{name}_tassel", [(0.0, -h - 0.2), (0.022, -h - 0.19), (0.012, -h - 0.04), (0.006, -h - 0.02), (0.0, -h - 0.02)],
              (0, 0, 0), K.cord, 8),
    ]
    from lib.geo import join as gjoin
    bpy.context.view_layer.update()
    trim = gjoin(trims, f"{name}_trim")
    return body, trim


def lantern_material(name, color=LANTERN_RED, strength=1.0):
    """A lit lantern's silk: self-lit (unbaked, emissive); the game dims it by scaling the colour."""
    return material(name, color=color, emit=(color, strength), unbaked=1, emissive=1)


def glow_material(K, name, light=0.85):
    """The lantern's light on a wall or the snow: an unbaked decal, colour x light, alpha from the round glow texture.
    Its own material per lantern, so the game fades one without the others."""
    path = K._tex("glow")
    if not os.path.exists(path):
        tex5.glow(path)
    m = material(name, tex=path, rough=1.0, unbaked=1, light=light, decal=1)
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    t = nt.nodes["base_tex"]
    nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])     # the warm colour is in the texture's RGB
    try:
        m.surface_render_method = "BLENDED"
    except (AttributeError, TypeError):
        pass
    return m


def glow_decal(name, mat, wall=None, ground=None, ground_h=None, lift=0.012):
    """One mesh holding the glow quads: wall = (cx, cy, z, w, h) on a wall facing +z; ground = (cx, cz, w, d) on the
    snow, its vertices following ground_h(x, z) (a 6 x 6 grid). UVs 0..1 over each quad (the glow texture)."""
    verts, faces, uvs = [], [], []
    if wall:
        cx, cy, z, w, h = wall
        b = len(verts)
        verts += [(cx - w / 2, cy - h / 2, z), (cx + w / 2, cy - h / 2, z), (cx + w / 2, cy + h / 2, z), (cx - w / 2, cy + h / 2, z)]
        faces.append([b, b + 1, b + 2, b + 3])
        uvs.append([(0, 0), (1, 0), (1, 1), (0, 1)])
    if ground:
        cx, cz, w, d = ground
        n = 6
        b = len(verts)
        for i in range(n + 1):
            for j in range(n + 1):
                x = cx - w / 2 + w * i / n
                z = cz - d / 2 + d * j / n
                y = (ground_h(x, z) if ground_h else 0.0) + lift
                verts.append((x, y, z))
        for i in range(n):
            for j in range(n):
                a = b + i * (n + 1) + j
                faces.append([a, a + 1, a + n + 2, a + n + 1][::-1])
                uvs.append([(i / n, j / n), (i / n, (j + 1) / n), ((i + 1) / n, (j + 1) / n), ((i + 1) / n, j / n)][::-1])
    ob = mesh(name, verts, faces, mat, uvs=uvs)
    for p in ob.data.polygons:                      # every quad faces out (+z for the wall, up for the ground)
        n = p.normal
        if (abs(n.z) > 0.5 and n.z < 0) or (abs(n.y) > 0.5 and n.y > 0):
            p.flip()
    ob.data.update()
    return ob


# ------------------------------------------------------------------ the sky

def sky_dome(K, centre=(0.0, -2.0, -1.0), r=46.0, below=0.12, seg=32, rings=10):
    """A dome of night sky (unbaked, even light): u round, v from just below the horizon to the zenith. Keep the
    whole dome inside the engine's 60 m far plane from the rest camera (r + the camera's distance to the centre)."""
    cx, cy, cz = centre
    verts, faces, uvs = [], [], []
    a0 = -below
    for j in range(rings + 1):
        el = a0 + (math.pi / 2 - a0) * j / rings
        for i in range(seg + 1):
            az = 2 * math.pi * i / seg
            verts.append((cx + r * math.cos(el) * math.cos(az), cy + r * math.sin(el), cz - r * math.cos(el) * math.sin(az)))
    for j in range(rings):
        for i in range(seg):
            a = j * (seg + 1) + i
            faces.append([a, a + seg + 1, a + seg + 2, a + 1])
            v0 = max(0.0, (a0 + (math.pi / 2 - a0) * j / rings) / (math.pi / 2))
            v1 = max(0.0, (a0 + (math.pi / 2 - a0) * (j + 1) / rings) / (math.pi / 2))
            uvs.append([(i / seg, v0), (i / seg, v1), ((i + 1) / seg, v1), ((i + 1) / seg, v0)])
    ob = mesh("sky_dome", verts, faces, K.sky, uvs=uvs, smooth=True)
    c = T(*centre)
    for p in ob.data.polygons:                      # face inwards
        if p.normal.dot(c - p.center) < 0:
            p.flip()
    ob.data.update()
    return ob


# ------------------------------------------------------------------ the loess cliff

def loess_cliff(K, name, x0, x1, y0, y1, z_at_y0, lean=0.4, ledges=((6.2, 0.45), (7.7, 0.35)), step=0.45, seed=5,
                top_back=5.0):
    """The cliff the caves are dug into: a rough loess face from y0 to y1, leaning back `lean` m per m, stepping back at
    `ledges` [(y, depth)] where snow lies, then the snowy plateau edge going back `top_back` metres.
    Faces turned up get snow (K.snow), the rest loess (K.loess)."""
    from lib.atmos import fbm
    import numpy as np
    nu = int((x1 - x0) / step)
    ys = []
    y = y0
    while y < y1 - 1e-6:
        ys.append(y)
        y += 0.32
    ys.append(y1)
    nv = len(ys) - 1

    def zbase(yy):
        z = z_at_y0 - lean * (yy - y0)
        for ly, d in ledges:
            z -= d * (1 / (1 + math.exp(-(yy - ly) / 0.06)))
        return z

    def fn(i, j):
        x = x0 + (x1 - x0) * i / nu
        yy = ys[j]
        n = float(fbm(np.array([x * 0.55]), np.array([yy * 0.8]), np.array([seed * 1.0]), 4, seed)[0])
        n2 = float(fbm(np.array([x * 2.2]), np.array([yy * 0.25]), np.array([seed * 3.0]), 2, seed + 1)[0])
        z = zbase(yy) + (n - 0.5) * 0.7 + (n2 - 0.5) * 0.18
        return (x, yy + (n2 - 0.5) * 0.05, z)

    face = grid_mesh(name, nu, nv, fn, K.loess, mats=[K.loess, K.snow],
                     mat_fn=lambda i, j, n: 1 if n.y > 0.55 else 0)     # game normal: up faces get snow
    _fix_toward(face, (0, 0.0001, 1))
    world_uvs(face, 4.0)
    # the plateau edge: snow going back from the top
    def fn2(i, j):  # noqa: E306
        x, yy, z = fn(i, nv)
        if j == 0:
            return (x, yy, z)
        d = top_back * j / 3
        return (x, yy + 0.15 + 0.25 * math.sin(j + x * 0.7) * 0.3, z - d)
    top = grid_mesh(f"{name}_top", nu, 3, fn2, K.snow)
    _fix_toward(top, (0, 1, 0))
    world_uvs(top, 2.0)
    return [face, top], fn


def bare_tree(K, name, base, height=5.0, seed=1, mat=None):
    """A bare winter tree (an old 槐 or 枣) from tapered cylinders: trunk, three orders of branches."""
    import random
    rnd = random.Random(seed)
    parts = []

    def branch(p, d, length, r, order):
        q = (p[0] + d[0] * length, p[1] + d[1] * length, p[2] + d[2] * length)
        mid = tuple((p[i] + q[i]) / 2 for i in range(3))
        c = cylinder(f"{name}_b{len(parts)}", r, length, mid, mat or K.batten, verts=5 if order < 2 else 4, r2=r * 0.6)
        dv = T(*d).normalized()
        c.rotation_mode = "QUATERNION"
        c.rotation_quaternion = dv.to_track_quat("Z", "Y")
        parts.append(c)
        if order >= 3:
            return
        n = 3 if order == 0 else 2 + rnd.randint(0, 1)
        for k in range(n):
            t = 0.55 + 0.4 * k / max(1, n - 1)
            s = (p[0] + d[0] * length * t, p[1] + d[1] * length * t, p[2] + d[2] * length * t)
            az = rnd.uniform(0, 2 * math.pi)
            up = rnd.uniform(0.35, 0.85)
            nd = (d[0] * 0.4 + math.cos(az) * (1 - up), d[1] * 0.4 + up, d[2] * 0.4 + math.sin(az) * (1 - up))
            ln = math.sqrt(sum(v * v for v in nd))
            nd = tuple(v / ln for v in nd)
            branch(s, nd, length * rnd.uniform(0.5, 0.7), r * 0.55, order + 1)

    branch(base, (0.05, 1.0, 0.02), height * 0.45, height * 0.035, 0)
    from lib.geo import join as gjoin
    bpy.context.view_layer.update()
    return gjoin(parts, name)


# ------------------------------------------------------------------ one servant's cave room, as the game sees it

def cave_unit(K, cid, cx, w, ys, zf, depth, ground_h, door_open=0.0, window_watts=9.0, fu=True, gather=0.0):
    """One cave room in the row (the arch itself comes from cave_front): its timber front (cave_infill), a blue-stone
    step, the padded curtain over the door, the red lantern on its iron bracket on the pier to the left, the lantern's
    glow decal, a blank name board over the door (drawn per PC), a 福 on the sill wall, and the baked light of its
    lit window. Markers (all game-side handles):
      door.<cid>      at the door's foot, looking into the cave (identity rotation, so its children's axes are world
                      axes); props name every node below
      curtain.<cid>   child of the door: the rod's centre, the pivot (sway = rotate about x); node curtain_<cid>
      lantern.<cid>   child of the door: the hook, the pivot; node lantern_<cid> (self-lit silk, its own material),
                      lantern_<cid>_trim (rims, cord, tassel), glow glow_<cid> (decal, its own material)
    The name board namepanel_<cid> is its own baked mesh and material, UV 0..1 over its face (u right, v up)."""
    P = Parts()
    zb = zf - depth
    inf, g = cave_infill(K, cid, cx, w, ys, zb, door_open=door_open)
    P += inf
    dcx = (g["dl"] + g["dr"]) / 2
    dw = g["dr"] - g["dl"]
    # the recess floor (sheltered blue stone, a little snow blown in at the mouth) and the step before the door
    fl = box(f"cave_{cid}_floor", (w + 0.02, 0.06, depth), (cx, -0.02, zf - depth / 2), K.stone)
    world_uvs(fl, 1.2)
    P.static.append(fl)
    st = bbox(f"cave_{cid}_step", (dw + 0.24, 0.13, 0.34), (dcx, 0.065, zb + 0.24), K.stone, 0.012, 2)
    world_uvs(st, 1.2)
    P.static.append(st)
    P.static.append(bbox(f"cave_{cid}_stepsnow", (dw + 0.18, 0.025, 0.12), (dcx + 0.03, 0.14, zb + 0.35), K.snow, 0.01, 2))
    # window and transom light, baked
    window_light(f"win_{cid}", (g["wl"] + g["wr"]) / 2, (g["sill"] + g["wh"]) / 2, zb + 0.1, g["wr"] - g["wl"],
                 g["wh"] - g["sill"], window_watts)
    window_light(f"tran_{cid}", cx, ys + 0.35, zb + 0.08, w * 0.7, 0.5, window_watts * 0.35)
    # door marker (identity rotation: looks into the cave)
    dm = marker("door", cid, (dcx, 0.0, zb + 0.06), look_at=(dcx, 0.0, zb - 2.0), kind="cave", w=round(dw, 3),
                h=round(g["dh"], 3), open=float(door_open), curtain=f"curtain_{cid}", lantern=f"lantern_{cid}",
                lantern_trim=f"lantern_{cid}_trim", glow=f"glow_{cid}", panel=f"namepanel_{cid}",
                window=f"cave_{cid}_window", transom=f"cave_{cid}_transom")
    # curtain: rod across the door head, the curtain hanging from its centre
    rod_y = g["dh"] - 0.02
    rod_z = zb + 0.16
    P.detail.append(cylinder(f"cave_{cid}_rod", 0.012, dw + 0.2, (dcx, rod_y + 0.03, rod_z), K.iron, axis="x", verts=6))
    for k, sx in enumerate((-1, 1)):
        P.detail.append(box(f"cave_{cid}_rodhook{k}", (0.02, 0.02, 0.1), (dcx + sx * (dw / 2 + 0.08), rod_y + 0.03, rod_z - 0.05), K.iron))
    ch = g["dh"] - 0.1
    cw = dw + 0.12
    cu = curtain(K, f"curtain_{cid}", cw, ch, gather=gather)
    cu.location = T(dcx, rod_y, rod_z)
    cm = marker("curtain", cid, (dcx, rod_y, rod_z), parent=dm, node=f"curtain_{cid}", w=round(cw, 3), h=round(ch, 3),
                pivot="top", sway_axis="x")
    hang_from(cu, cm)
    no_baked_shadow(cu)
    P.dynamic.append(cu)
    # lantern on an iron bracket from the pier left of the arch
    lx = cx - w / 2 - 0.25
    hook = (lx, ys + 0.62, zf + 0.42)
    br = [box(f"cave_{cid}_brk_arm", (0.025, 0.025, 0.44), (lx, hook[1] + 0.02, zf + 0.21), K.iron),
          box(f"cave_{cid}_brk_stay", (0.02, 0.02, 0.36), (lx, hook[1] - 0.1, zf + 0.15), K.iron),
          box(f"cave_{cid}_brk_plate", (0.08, 0.26, 0.02), (lx, hook[1] - 0.05, zf + 0.01), K.iron)]
    br[1].rotation_euler.x = math.radians(-36)
    P.detail += br
    lmat = lantern_material(f"lantern_{cid}")
    body, trim = lantern_mesh(K, f"lantern_{cid}", lmat, r=0.13, h=0.32)
    body.location = T(*hook)
    trim.location = T(*hook)
    lm = marker("lantern", cid, hook, parent=dm, mesh=f"lantern_{cid}", trim=f"lantern_{cid}_trim", glow=f"glow_{cid}",
                state="on", color=list(LANTERN_RED), pivot="hook", r=0.13, h=0.32)
    hang_from(body, lm)
    hang_from(trim, lm)
    no_baked_shadow(trim)
    P.unbaked.append(body)
    P.dynamic.append(trim)
    gm = glow_material(K, f"glow_{cid}")
    gd = glow_decal(f"glow_{cid}", gm, wall=(lx + 0.05, hook[1] - 0.45, zf + 0.006, 1.3, 1.9),
                    ground=(lx + 0.25, zf + 1.0, 2.8, 2.2), ground_h=ground_h)
    hang_from(gd, dm)
    P.unbaked.append(gd)
    # the name board over the door: blank (the game draws this servant's name), on a dark frame
    pw, ph = min(0.62, dw - 0.1), 0.17
    py = ys + 0.04 + ph / 2 + 0.03
    P.detail.append(bbox(f"cave_{cid}_panelframe", (pw + 0.05, ph + 0.05, 0.03), (dcx, py, zb + 0.06), K.brown, 0.006, 1))
    pm = material(f"namepanel_{cid}", tex=K._tex("lacquer_cream"), rough=0.6, drawn=1)
    pq = quad(f"namepanel_{cid}", pw, ph, (dcx, py, zb + 0.077), pm)
    no_baked_shadow(pq)
    P.dynamic.append(pq)
    dm["panel_w"], dm["panel_h"] = pw, ph
    dm["panel_at"] = [round(dcx, 4), round(py, 4), round(zb + 0.077, 4)]
    dm["panel_normal"] = [0.0, 0.0, 1.0]
    # 福 on the sill wall under the window: a faded red paper square set on its corner
    if fu:
        fx = (g["wl"] + g["wr"]) / 2
        f = K.letters.face(f"fu_{cid}", 0.25, 0.25, (fx, g["sill"] * 0.52, zb + 0.02 + 0.06 + 0.111),
                           [Line("福", FONT_ZH, 0.17, 0, -0.004)], bg=RED_PAPER, ink=INK, grime=0.35, tex="paper")
        f.rotation_euler.y = math.pi / 4
        P.detail.append(f)
    return P, dict(g, dcx=dcx, dw=dw, hook=hook, lx=lx, marker=dm)


# ------------------------------------------------------------------ porch, gate, side door

def porch(K, name, x_wall, x_eave, z0, z1, y_floor=0.28, y_eave=2.72, y_wall=3.5, posts=()):
    """A lean-to porch (廊) along a wall on the LEFT of the yard (wall at x_wall, eave at x_eave > x_wall): a blue-stone
    platform, oxblood posts on stone bases, an eave beam, a tiled roof with snow, a board soffit.
    posts = z positions. Returns Parts and the eave beam's (x, y) for hanging things."""
    P = Parts()
    pl = box(f"{name}_platform", (x_eave + 0.25 - x_wall, y_floor + 0.1, z1 - z0), ((x_wall + x_eave + 0.25) / 2, (y_floor - 0.1) / 2, (z0 + z1) / 2), K.stone)
    world_uvs(pl, 1.2)
    P.static.append(pl)
    # a thin line of snow blown onto the platform's outer edge
    P.static.append(bbox(f"{name}_edgesnow", (0.22, 0.03, z1 - z0 - 0.1), (x_eave + 0.1, y_floor + 0.012, (z0 + z1) / 2), K.snow, 0.012, 2))
    px = x_eave + 0.12
    beam_y = y_eave - 0.2
    for k, z in enumerate(posts):
        P.static.append(cylinder(f"{name}_post{k}", 0.085, beam_y - y_floor, (px, (beam_y + y_floor) / 2, z), K.oxblood, verts=12))
        P.static.append(lathe(f"{name}_base{k}", [(0.0, 0.0), (0.15, 0.0), (0.15, 0.05), (0.12, 0.12), (0.09, 0.14), (0.0, 0.14)],
                              (px, y_floor, z), K.stone, 12))
    beam = bbox(f"{name}_beam", (0.14, 0.2, z1 - z0), (px, beam_y, (z0 + z1) / 2), K.brown, 0.01, 1)
    P.static.append(beam)
    P.static.append(bbox(f"{name}_beam2", (0.1, 0.08, z1 - z0), (px, beam_y - 0.24, (z0 + z1) / 2), K.brown, 0.006, 1))
    # roof: eave along z, rising towards the wall (yaw pi/2: the eave runs towards -z from the front end)
    depth = x_eave - x_wall + 0.1
    P += tile_roof(K, f"{name}_roof", (x_eave + 0.32, y_eave, z1 + 0.25), z1 - z0 + 0.5, depth + 0.3, y_wall - y_eave,
                   yaw=math.pi / 2, soffit=K.wood)
    return P, (px, beam_y)


def gate(K, name, x_face, z0, z1, h=2.35, t=0.45, pier=0.28, roof=True):
    """A courtyard gate in a wall on the RIGHT of the yard (wall face at x_face, looking -x): brick piers standing
    proud of the wall by `pier`, a lintel, a small tiled gate roof with snow, a stone threshold, both black-lacquered
    leaves swung open outward, the padded curtain hanging in the opening (pushed towards the near side, z1), and a short
    lane beyond with a lantern. Returns Parts and info (reveal faces, piers) for the couplets and the 水牌."""
    P = Parts()
    xo = x_face + t                                   # the wall's outer face
    xp = x_face - pier                                # the piers' front
    ph = h + 0.55
    for k, (a0, a1) in enumerate(((z0 - 0.5, z0), (z1, z1 + 0.5))):
        pb = box(f"{name}_pier{k}", (xo - xp, ph, a1 - a0), ((xp + xo) / 2, ph / 2, (a0 + a1) / 2), K.brick)
        world_uvs(pb, 1.0)
        P.static.append(pb)
        ps = box(f"{name}_pierbase{k}", (xo - xp + 0.04, 0.5, a1 - a0 + 0.04), ((xp + xo) / 2, 0.25, (a0 + a1) / 2), K.stone)
        world_uvs(ps, 1.2)
        P.static.append(ps)
    # over the opening: brick above the lintel up to the piers' top
    ob = box(f"{name}_over", (xo - xp, ph - h - 0.12, z1 - z0), ((xp + xo) / 2, (h + 0.12 + ph) / 2, (z0 + z1) / 2), K.brick)
    world_uvs(ob, 1.0)
    P.static.append(ob)
    P.static.append(bbox(f"{name}_lintel", (xo - xp + 0.02, 0.14, z1 - z0 + 0.2), ((xp + xo) / 2, h + 0.05, (z0 + z1) / 2), K.brown, 0.01, 1))
    thr = bbox(f"{name}_threshold", (0.2, 0.16, z1 - z0), (x_face + t / 2, 0.08, (z0 + z1) / 2), K.stone, 0.01, 2)
    world_uvs(thr, 1.2)
    P.static.append(thr)
    fl = box(f"{name}_floor", (t + pier + 0.1, 0.05, z1 - z0), ((xp + xo) / 2, 0.0, (z0 + z1) / 2), K.stone)
    world_uvs(fl, 1.2)
    P.static.append(fl)
    if roof:
        L = z1 - z0 + 1.6
        P += tile_roof(K, f"{name}_roof", (xp - 0.42, ph + 0.15, z0 - 0.8), L, 0.95, 0.5, yaw=-math.pi / 2, soffit=K.wood,
                       tile_cap=0.1)
        P += tile_roof(K, f"{name}_roofb", (xo + 0.42, ph + 0.15, z1 + 0.8), L, 0.95, 0.5, yaw=math.pi / 2, rafters=False)
    # the leaves, open outward against the lane walls
    lw = (z1 - z0) / 2
    for k, (zh, sgn) in enumerate(((z0, 1), (z1, -1))):
        leaf = bbox(f"{name}_leaf{k}", (0.06, h - 0.2, lw - 0.02), (xo + lw / 2 + 0.02, 0.18 + (h - 0.2) / 2, zh - sgn * 0.05), K.black, 0.008, 1)
        P.detail.append(leaf)
        for j in range(3):
            for i in range(3):
                P.detail.append(cylinder(f"{name}_stud{k}_{j}_{i}", 0.018, 0.02, (xo + 0.12 + i * lw / 3.2, 0.7 + j * 0.45, zh - sgn * 0.085),
                                         K.brass, axis="z", verts=6))
    # the lane beyond: snow, walls, and the warm light of the courtyard before (a lantern out of sight)
    lane_len = 2.6
    ln = box(f"{name}_lane", (lane_len, 0.06, z1 - z0 + 2.0), (xo + lane_len / 2, -0.02, (z0 + z1) / 2), K.snow)
    world_uvs(ln, 2.0)
    P.static.append(ln)
    for k, zz in enumerate((z0 - 1.0, z1 + 1.0)):
        lw_ = box(f"{name}_lanewall{k}", (lane_len, 3.0, 0.3), (xo + lane_len / 2, 1.5, zz + (-0.15 if k == 0 else 0.15)), K.brick)
        world_uvs(lw_, 1.0)
        P.static.append(lw_)
    end = box(f"{name}_laneend", (0.3, 3.0, z1 - z0 + 2.3), (xo + lane_len + 0.15, 1.5, (z0 + z1) / 2), K.brick)
    world_uvs(end, 1.0)
    P.static.append(end)
    point_light(f"{name}_lanelight", (xo + 1.4, 2.4, z1 + 0.5), 30.0, color=(1.0, 0.55, 0.28), radius=0.15)
    # the curtain in the opening, hooked so it leaves the far side open
    cw = (z1 - z0) * 0.74
    cu = curtain(K, f"{name}_curtain", cw, h - 0.15, t=0.05)
    cu.location = T(x_face - 0.06, h - 0.04, z1 - 0.06 - cw / 2)
    cu.rotation_euler.z = -math.pi / 2               # its face looks into the yard (-x)
    P.detail.append(cu)
    P.detail.append(cylinder(f"{name}_rod", 0.012, z1 - z0 + 0.1, (x_face - 0.06, h + 0.0, (z0 + z1) / 2), K.iron, axis="z", verts=6))
    return P, dict(xp=xp, xo=xo, z0=z0, z1=z1, h=h, ph=ph, curtain_z=(z1 - 0.06 - cw, z1 - 0.06))


def side_door(K, name, x_face, zc, w=1.0, h=2.1, to=5, t=0.45, hood=True):
    """A side door in a wall on the LEFT of the yard (face at x_face, looking +x) to the next courtyard: blue-stone
    jambs and lintel, a small tiled hood with snow, one black-lacquered leaf hinged at its far (-z) edge that swings
    away from the yard (into the passage, -x), shut in the bake; a dark passage behind it.
    Nodes: <name>_hinge (pivot, rotate about y; `open` is negative: it opens away), <name>_leaf. Marker door.room<to>."""
    P = Parts()
    z0, z1 = zc - w / 2, zc + w / 2
    for k, zz in enumerate((z0 - 0.09, z1 + 0.09)):
        j = bbox(f"{name}_jamb{k}", (0.12, h + 0.1, 0.18), (x_face + 0.03, (h + 0.1) / 2, zz), K.stone, 0.01, 2)
        world_uvs(j, 1.2)
        P.static.append(j)
    li = bbox(f"{name}_lintel", (0.14, 0.2, w + 0.46), (x_face + 0.04, h + 0.2, zc), K.stone, 0.01, 2)
    world_uvs(li, 1.2)
    P.static.append(li)
    # reveal (brick) through the wall thickness
    for k, zz in enumerate((z0, z1)):
        rv = box(f"{name}_reveal{k}", (t, h, 0.02), (x_face - t / 2, h / 2, zz + (-0.01 if k == 0 else 0.01)), K.brick)
        world_uvs(rv, 1.0)
        P.static.append(rv)
    P.static.append(box(f"{name}_head", (t, 0.02, w), (x_face - t / 2, h + 0.01, zc), K.brick))
    P.static.append(bbox(f"{name}_sill", (t + 0.1, 0.14, w), (x_face - t / 2, 0.07, zc), K.stone, 0.01, 2))
    if hood:
        P += tile_roof(K, f"{name}_hood", (x_face + 0.42, h + 0.55, z1 + 0.5), w + 1.0, 0.45, 0.32, yaw=math.pi / 2,
                       rafters=False, tile_cap=0.08)
    # the passage behind
    pl = 3.0
    xi = x_face - t
    pf = box(f"{name}_pass_floor", (pl, 0.06, w + 0.6), (xi - pl / 2, -0.02, zc), K.snow)
    world_uvs(pf, 2.0)
    P.static.append(pf)
    for k, zz in enumerate((z0 - 0.45, z1 + 0.45)):
        pw = box(f"{name}_pass_wall{k}", (pl, 3.0, 0.3), (xi - pl / 2, 1.5, zz), K.brick)
        world_uvs(pw, 1.0)
        P.static.append(pw)
    pe = box(f"{name}_pass_end", (0.3, 3.0, w + 1.2), (xi - pl - 0.15, 1.5, zc), K.brick)
    world_uvs(pe, 1.0)
    P.static.append(pe)
    # the leaf, on a hinge at its far edge
    from lib.geo import empty
    hinge = empty(f"{name}_hinge", (x_face - 0.05, 0.0, z0 + 0.02))
    lw = w - 0.04
    leaf = bbox(f"{name}_leaf", (0.05, h - 0.06, lw), (0, 0, 0), K.black, 0.006, 1)
    leaf.location = T(x_face - 0.05, 0.03 + (h - 0.06) / 2, z0 + 0.02 + lw / 2)
    ring = lathe(f"{name}_ring", [(0.035, -0.006), (0.042, 0.0), (0.035, 0.006), (0.028, 0.0)], (0, 0, 0), K.brass, 10, axis="x")
    ring.location = T(x_face - 0.02, 1.0, z1 - 0.15)
    P.dynamic += [leaf, ring]
    hang_from(leaf, hinge)
    hang_from(ring, hinge)
    no_baked_shadow(leaf, ring)
    marker("door", f"room{to}", (x_face, 0.0, zc), look_at=(x_face - 2.0, 0.0, zc), leaf=f"{name}_hinge", to=int(to),
           open=-1.45, rest=0.0, w=w, h=h, axis="y", note="the leaf swings away from the yard (negative angle about y)")
    return P


# ------------------------------------------------------------------ furniture, lamps, bells

def table(K, name, x, z, w=0.92, d=0.92, h=0.82, y=0.0, rot_y=0.0):
    """八仙桌: a square table of dark-lacquered elm: top with a frame, four square legs, aprons with spandrels, low
    stretchers. Top surface at y + h."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    P.detail.append(bbox(f"{name}_top", (w, 0.045, d), at(0, h - 0.0225, 0), K.brown, 0.008, 2, rot_y))
    for k, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        P.detail.append(bbox(f"{name}_leg{k}", (0.055, h - 0.045, 0.055), at(sx * (w / 2 - 0.05), (h - 0.045) / 2, sz * (d / 2 - 0.05)), K.brown, 0.006, 1, rot_y))
    for k, (dx, dz, lx, lz) in enumerate(((0, d / 2 - 0.05, w - 0.1, 0.025), (0, -(d / 2 - 0.05), w - 0.1, 0.025),
                                          (w / 2 - 0.05, 0, 0.025, d - 0.1), (-(w / 2 - 0.05), 0, 0.025, d - 0.1))):
        P.detail.append(bbox(f"{name}_apron{k}", (lx, 0.09, lz), at(dx, h - 0.1, dz), K.brown, 0.004, 1, rot_y))
        P.detail.append(bbox(f"{name}_stretch{k}", (lx, 0.03, lz * 0.8), at(dx, 0.16, dz), K.brown, 0.004, 1, rot_y))
    return P


def bench(K, name, x, z, length=1.2, y=0.0, rot_y=0.0, h=0.46):
    """长凳: a plain narrow bench."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    P.detail.append(bbox(f"{name}_seat", (length, 0.05, 0.22), at(0, h - 0.025, 0), K.brown, 0.006, 2, rot_y))
    for k, sx in enumerate((-1, 1)):
        for j, sz in enumerate((-1, 1)):
            leg = bbox(f"{name}_leg{k}{j}", (0.045, h - 0.05, 0.045), at(sx * (length / 2 - 0.12), (h - 0.05) / 2, sz * 0.07), K.brown, 0.004, 1, rot_y)
            P.detail.append(leg)
    return P


def oil_lamp(K, fid, x, y, z, watts=6.0, stand=0.3):
    """豆油灯 on a turned wooden stand: a dish of oil, a short wick, a small flame (unbaked, self-lit; node flame_<fid>,
    marker flame.<fid>). The warm light it throws is baked (point light)."""
    P = Parts()
    P.detail.append(lathe(f"lamp_{fid}_stand", [(0.0, 0.0), (0.075, 0.0), (0.075, 0.02), (0.05, 0.035), (0.018, 0.05),
                                                (0.016, stand - 0.04), (0.04, stand - 0.03), (0.045, stand - 0.012), (0.0, stand - 0.012)],
                          (x, y, z), K.brown, 14))
    P.detail.append(lathe(f"lamp_{fid}_dish", [(0.0, 0.0), (0.03, 0.0), (0.058, 0.022), (0.062, 0.03), (0.054, 0.03), (0.03, 0.012), (0.0, 0.012)],
                          (x, y + stand - 0.012, z), K.clay, 16))
    wick_y = y + stand + 0.02
    P.detail.append(cylinder(f"lamp_{fid}_wick", 0.003, 0.03, (x + 0.03, wick_y - 0.01, z), K.iron, verts=5))
    fl = lathe(f"flame_{fid}", [(0.0, 0.0), (0.008, 0.004), (0.011, 0.014), (0.009, 0.028), (0.004, 0.042), (0.0, 0.05)],
               (x + 0.03, wick_y + 0.004, z), K.flame, 10)
    P.unbaked.append(fl)
    point_light(f"lamp_{fid}_light", (x + 0.03, wick_y + 0.03, z), watts, color=(1.0, 0.6, 0.28), radius=0.02)
    marker("flame", fid, (x + 0.03, wick_y + 0.02, z), node=f"flame_{fid}", kind="oil_lamp", base=[x + 0.03, wick_y + 0.004, z])
    return P


def hanging_lantern(K, name, hook, mat, r=0.17, h=0.4, watts=22.0, color=(1.0, 0.42, 0.18)):
    """A big red lantern that stays lit (porch, gate): textured silk (evenly lit, unbaked), baked light."""
    P = Parts()
    body, trim = lantern_mesh(K, name, mat, r=r, h=h)
    body.location = T(*hook)
    trim.location = T(*hook)
    P.unbaked.append(body)
    P.detail.append(trim)
    point_light(f"{name}_light", (hook[0], hook[1] - h * 0.55, hook[2]), watts, color=color, radius=r * 0.7)
    return P


def call_bells(K, ids, x, y_beam, z_first, pitch, cord=0.36, tag_turn=0.95):
    """A row of call bells (one per servant) hanging from an eave beam along z: for each id a brass bell on a red cord
    and a small wooden name tag hanging under it on the clapper's string (the game draws the name).
      bell.<id>  the hook on the beam (the pivot: swing = rotate about x or z); node bell_<id> (cord + bell)
      tag.<id>   child of the bell marker: the tag's centre; node tag_<id> (its own baked material, UV 0..1 over the
                 face, u right, v up), facing `normal` (turned tag_turn rad from +z towards +x, i.e. into the yard)
    Returns Parts and the row's centre."""
    P = Parts()
    for k, bid in enumerate(ids):
        z = z_first + k * pitch
        hook = (x, y_beam, z)
        by = y_beam - cord
        parts = [cylinder(f"bell_{bid}_cord", 0.004, cord, (x, y_beam - cord / 2, z), K.cord, verts=5),
                 lathe(f"bell_{bid}_body", [(0.0, 0.0), (0.042, 0.0), (0.044, 0.008), (0.038, 0.04), (0.026, 0.07), (0.012, 0.082),
                                            (0.0, 0.085)], (x, by - 0.085, z), K.brass, 14),
                 cylinder(f"bell_{bid}_loop", 0.008, 0.02, (x, by + 0.005, z), K.brass, verts=6),
                 cylinder(f"bell_{bid}_string", 0.0025, 0.07, (x, by - 0.12, z), K.cord, verts=4)]
        from lib.geo import join as gjoin
        bpy.context.view_layer.update()
        bell = gjoin(parts, f"bell_{bid}")
        bm_ = marker("bell", bid, hook, node=f"bell_{bid}", tag=f"tag_{bid}", pivot="hook", cord=cord)
        hang_from(bell, bm_)
        no_baked_shadow(bell)
        P.dynamic.append(bell)
        tw, th = 0.05, 0.12
        tc = (x, by - 0.155 - th / 2, z)
        tm = material(f"tag_{bid}", tex=K._tex("lacquer_cream"), rough=0.7, drawn=1)
        # a two-sided board: the front quad carries the drawn name; the back is plain
        nx, nz = math.sin(tag_turn), math.cos(tag_turn)
        hw, hh = tw / 2, th / 2
        ex, ez = math.cos(tag_turn), -math.sin(tag_turn)        # the face's right (u) direction
        corners = [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)]
        front = [(tc[0] + ex * a + nx * 0.003, tc[1] + b, tc[2] + ez * a + nz * 0.003) for a, b in corners]
        back = [(tc[0] + ex * a - nx * 0.003, tc[1] + b, tc[2] + ez * a - nz * 0.003) for a, b in corners]
        verts = front + back
        faces = [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]]
        blank = (0.02, 0.02)
        uvs = [[(0, 0), (1, 0), (1, 1), (0, 1)]] + [[blank] * 4] * 5
        tag = mesh(f"tag_{bid}", verts, faces, tm, uvs=uvs)
        tmk = marker("tag", bid, tc, parent=bm_, node=f"tag_{bid}", w=tw, h=th, normal=[round(nx, 4), 0.0, round(nz, 4)],
                     uv="0..1 over the front face, u right, v up")
        hang_from(tag, tmk)
        no_baked_shadow(tag)
        P.dynamic.append(tag)
    zc = z_first + pitch * (len(ids) - 1) / 2
    return P, (x, y_beam - cord - 0.1, zc)
