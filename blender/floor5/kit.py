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
MK.ROLES.update({"hand", "lantern", "curtain", "bell", "tag", "abacus", "incense", "tablet", "prop", "paper", "ring", "slot", "box",
                 "letter", "chair", "figure"})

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
    tex5.window_glow(p("transom_paper"), seed=68, lattice=False, cuts=False)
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
    K.transom = material("transom_paper", tex=p("transom_paper"), rough=0.9, unbaked=1, light=1.0)
    K.sky = material("sky", tex=p("sky"), rough=1.0, unbaked=1, light=1.0)
    K.flame = material("flame", color=(1.0, 0.72, 0.35), emit=((1.0, 0.7, 0.32), 8.0), unbaked=1, emissive=1)
    K._mats = {}
    K.tex_dir = tex
    K.letters = Lettering(room)
    K.room = room
    K._tex = p
    return K


# ------------------------------------------------------------------ small helpers

def mat(K, key, **kw):
    """A material made once per room (lib.geo.material re-adds its nodes when called twice with one name)."""
    if key not in K._mats:
        if "tex" in kw and kw["tex"] and not os.path.isabs(kw["tex"]):
            kw["tex"] = K._tex(kw["tex"])
        K._mats[key] = material(key, **kw)
    return K._mats[key]


def clamp_far(ob, cam, r):
    """Pull every vertex of ob that lies more than r metres from cam (game xyz) in to r, towards cam (horizontally):
    keeps water, ice and far banks inside the engine's 60 m far plane."""
    c = T(*cam)
    mw = ob.matrix_world
    inv = mw.inverted()
    for v in ob.data.vertices:
        w = mw @ v.co
        d = w - c
        if d.length > r:
            hz = d.copy()
            hz.z = 0.0
            k = math.sqrt(max(0.0, r * r - d.z * d.z)) / max(hz.length, 1e-6)
            w2 = c + Vector((hz.x * k, hz.y * k, d.z))
            v.co = inv @ w2
    ob.data.update()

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

def snow_ground(K, name, x0, x1, z0, z1, step=0.3, drift=(), height=0.0, bump=0.035, seed=3, carve=None):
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
        if carve is not None:
            y += carve(x, z)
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
    # transom: a half disc of plain lit paper over the lintel, and over it a fan lattice (扇形窗棂) as real joinery
    tv, tf = [(cx, ys + 0.04, zb + 0.01)], []
    n = 16
    rr = r - 0.05
    for k in range(n + 1):
        a = math.pi * k / n
        tv.append((cx + rr * math.cos(a), ys + 0.04 + rr * math.sin(a), zb + 0.01))
    for k in range(n):
        tf.append([0, k + 1, k + 2])
    uvs = [[((tv[i][0] - (cx - rr)) / (2 * rr), (tv[i][1] - ys) / rr) for i in f] for f in tf]
    tr = mesh(f"cave_{cid}_transom", tv, tf, K.transom, uvs=uvs)
    _fix_toward(tr, (0, 0, 1))
    P.unbaked.append(tr)
    P.static.append(fan_lattice(K, f"cave_{cid}_lattice", cx, ys + 0.04, rr + 0.01, zb + 0.012))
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


def _ccw(poly):
    a = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    return poly if a > 0 else poly[::-1]


def _slab(verts, faces, poly, z0, z1, sides=None):
    """Add a prism of the 2D outline `poly` (game x, y) from z0 to z1: its front face (looking +z) and its sides
    (sides = indices of the edges to close, default all). No back face (it sits on paper or a board)."""
    poly = _ccw(poly)
    b = len(verts)
    m = len(poly)
    verts += [(x, y, z0) for x, y in poly] + [(x, y, z1) for x, y in poly]
    faces.append([b + m + i for i in range(m)])
    for i in (range(m) if sides is None else sides):
        j = (i + 1) % m
        faces.append([b + i, b + j, b + m + j, b + m + i])


def _arc_strip(verts, faces, cx, cy, r0, r1, a0, a1, z0, z1, n):
    """A curved bar: the band r0..r1 from angle a0 to a1 as one strip (front, inner and outer faces, two end caps)."""
    b = len(verts)
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        c, s_ = math.cos(a), math.sin(a)
        for r in (r1, r0):
            for z in (z0, z1):
                verts.append((cx + r * c, cy + r * s_, z))
    for k in range(n):
        o0, o1 = b + 4 * k, b + 4 * (k + 1)              # each step: outer z0, outer z1, inner z0, inner z1
        faces.append([o0 + 1, o0 + 3, o1 + 3, o1 + 1][::-1])          # front
        faces.append([o0, o0 + 1, o1 + 1, o1][::-1])                  # outer side
        faces.append([o0 + 2, o1 + 2, o1 + 3, o0 + 3][::-1])          # inner side
    for o in (b, b + 4 * n):
        faces.append([o, o + 2, o + 3, o + 1])                        # end caps


def fan_lattice(K, name, cx, yb, rr, z, spokes=10, bar=0.026, d=0.032):
    """扇形窗棂 for a half-round transom: an outer arched frame with a bottom rail, a small half hub on the rail, a
    concentric ring at about 0.56 r, and spokes from the hub to the frame. Spokes butt into the hub, the ring and the
    frame (the ring is cut between the spokes, so no two fronts overlap; the frame and ring sit 2-4 mm proud of the
    spokes, as through-tenoned joints read). One mesh, brown lacquer, about 2.6 cm bars, 3.2 cm deep."""
    verts, faces = [], []
    fw = bar * 1.7                                         # the frame is heavier than the bars
    hub0, hub1 = 0.085, 0.085 + bar * 1.3
    rm = 0.56 * rr
    _arc_strip(verts, faces, cx, yb, rr - fw, rr, 0.0, math.pi, z, z + d + 0.004, 28)
    _slab(verts, faces, [(cx - rr, yb), (cx + rr, yb), (cx + rr, yb + fw), (cx - rr, yb + fw)], z, z + d + 0.002)
    _arc_strip(verts, faces, cx, yb + fw, hub0, hub1, 0.0, math.pi, z, z + d + 0.003, 10)
    angs = [math.pi * k / spokes for k in range(1, spokes)]
    for a in angs:
        c, s_ = math.cos(a), math.sin(a)
        px_, py_ = -s_ * bar / 2, c * bar / 2
        r0, r1 = hub1 - 0.004, rr - fw + 0.004
        ox, oy = cx, yb + fw
        _slab(verts, faces, [(ox + c * r0 + px_, oy + s_ * r0 + py_), (ox + c * r0 - px_, oy + s_ * r0 - py_),
                             (ox + c * r1 - px_, oy + s_ * r1 - py_), (ox + c * r1 + px_, oy + s_ * r1 + py_)], z, z + d)
    # the ring, in pieces between the spokes (and between the rail and the first / last spoke)
    edges = [0.0] + angs + [math.pi]
    gap = (bar / 2) / rm
    for a0, a1 in zip(edges, edges[1:]):
        lo = a0 + (gap if a0 > 0 else 0.0)
        hi = a1 - (gap if a1 < math.pi else 0.0)
        _arc_strip(verts, faces, cx, yb + fw, rm - bar * 0.45, rm + bar * 0.45, lo, hi, z, z + d + 0.002, 4)
    ob = mesh(name, verts, faces, K.brown)
    world_uvs(ob, 0.5)
    return ob


def window_light(name, cx, cy, z, w, h, watts=10.0, color=(1.0, 0.6, 0.28)):
    """The warm light a lit paper window throws out into the yard (baked): an area light facing +z."""
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = w, h
    ld.energy = watts
    ld.color = color
    ob = bpy.data.objects.new(name, ld)
    ob.location = T(cx, cy, z)
    ob.rotation_euler = (-math.pi / 2, 0, 0)       # Blender area lights shine down -Z; -90 deg about x: game +z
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
                top_back=5.0, tex_px=(2048, 1024), patchy=0.0):
    """The cliff the caves are dug into: a rough loess face from y0 to y1, leaning back `lean` m per m, stepping back at
    `ledges` [(y, depth)] where snow lies, then the snowy plateau edge going back `top_back` metres.
    The ledges wander: their height and depth vary along the cliff, so the snow lines follow the rock and are never
    straight. The face has ONE material with its own painted texture (UV 0..1 over the whole face, about 1.7 cm per
    texel): tiled loess where the face is steep, snow where it turns up (ledges, the lips of runnels), mixed by the
    surface's slope with fine noise, so the snow's edges are soft and ragged, with thin drifts trailing under each lip.
    patchy (0..1): break the ledge snow into drifts with bare runs between them and scatter clumps of snow over the
    face between the ledges, so a short cliff seen whole (room 4) does not read as white stripes.
    Returns ([face, top], fn) where fn(i, j) is the face grid's point."""
    from lib.atmos import fbm
    import numpy as np
    nu = max(8, int((x1 - x0) / step))
    nv = max(8, int((y1 - y0) / 0.16))
    ys = [y0 + (y1 - y0) * j / nv for j in range(nv + 1)]

    def nz(x, y, z, o, sd):
        return float(fbm(np.array([x]), np.array([y]), np.array([z]), o, sd)[0])

    ledge_var = [[(ly + 0.35 * (nz(x0 + (x1 - x0) * i / nu * 1.0, 0.0, k * 7.0 + seed, 2, seed + 5 + k) - 0.5) * 2,
                   d * (0.45 + 1.1 * nz(x0 + (x1 - x0) * i / nu * 0.7, 3.0, k * 5.0 + seed, 2, seed + 9 + k)))
                  for k, (ly, d) in enumerate(ledges)] for i in range(nu + 1)]

    def zbase(i, yy):
        z = z_at_y0 - lean * (yy - y0)
        for ly, d in ledge_var[i]:
            z -= d * (1 / (1 + math.exp(-(yy - ly) / 0.09)))
        return z

    grid = {}

    def fn(i, j):
        if (i, j) in grid:
            return grid[i, j]
        x = x0 + (x1 - x0) * i / nu
        yy = ys[j]
        n = nz(x * 0.55, yy * 0.8, seed * 1.0, 4, seed)
        n2 = nz(x * 2.2, yy * 0.25, seed * 3.0, 2, seed + 1)
        z = zbase(i, yy) + (n - 0.5) * 0.7 + (n2 - 0.5) * 0.18
        grid[i, j] = (x, yy + (n2 - 0.5) * 0.05, z)
        return grid[i, j]

    face = grid_mesh(name, nu, nv, fn, K.loess, uv_fn=lambda i, j: (i / nu, j / nv))
    _fix_toward(face, (0, 0.0001, 1))
    # the painted texture: per-vertex up-ness (game normal y), interpolated per texel, plus noise
    P = np.array([[fn(i, j) for j in range(nv + 1)] for i in range(nu + 1)], np.float64)     # (nu+1, nv+1, 3)
    du = np.gradient(P, axis=0)
    dv = np.gradient(P, axis=1)
    N = np.cross(du, dv)
    N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    N[N[..., 2] < 0] *= -1                                   # towards the yard (+z)
    up = N[..., 1]
    W, H = tex_px
    uu = (np.arange(W) + 0.5) / W
    vv = 1.0 - (np.arange(H) + 0.5) / H                      # row 0 is the top (v = 1)
    fi = uu * nu
    fj = vv * nv
    i0 = np.clip(np.floor(fi).astype(int), 0, nu - 1)
    j0 = np.clip(np.floor(fj).astype(int), 0, nv - 1)
    ti = (fi - i0)[None, :]
    tj = (fj - j0)[:, None]

    def interp(F):
        a = F[i0][:, j0].T                                   # (H, W)
        b = F[i0 + 1][:, j0].T
        c = F[i0][:, j0 + 1].T
        d = F[i0 + 1][:, j0 + 1].T
        return (a * (1 - ti) + b * ti) * (1 - tj) + (c * (1 - ti) + d * ti) * tj

    U = interp(up)
    X = interp(P[..., 0])
    Y = interp(P[..., 1])
    Z = interp(P[..., 2])
    f1 = fbm(X * 1.6, Y * 3.0, Z * 1.6 + 11.0, 4, seed + 21)
    f2 = fbm(X * 7.0, Y * 9.0, Z * 7.0, 2, seed + 22)
    drip = fbm(X * 4.5, Y * 0.35, Z + 3.0, 3, seed + 23)              # vertical streaks of snow under the lips
    s_up = U + 0.3 * (f1 - 0.5) + 0.14 * (f2 - 0.5)
    snow = np.clip((s_up - 0.5) / 0.2, 0, 1)
    snow = snow * snow * (3 - 2 * snow)
    U_above = np.roll(U, 6, axis=0)                          # up-ness a few texels higher (rows go downwards)
    trail = np.clip((U_above - 0.5) / 0.25, 0, 1) * np.clip((drip - 0.5) / 0.15, 0, 1) * 0.7
    dust = np.clip(U, 0, 1) * 0.1                       # a thin dusting wherever the face leans back
    amt = np.clip(np.maximum(snow, trail) + dust * (1 - snow), 0, 1)
    if patchy > 0:
        # along each ledge: drifts a few metres long with bare rock between them (gate), and their lower edges
        # ragged; between the ledges: clumps where the face is rough enough to hold snow
        gate = fbm(X * 0.32, Y * 0.5, Z * 0.3 + 5.0, 3, seed + 31)
        gate = np.clip((gate - 0.38) / 0.22, 0, 1)
        amt *= 1 - patchy * (1 - gate) * 0.85
        clump = fbm(X * 1.1, Y * 1.4, Z * 1.1 + 17.0, 4, seed + 33)
        clump = np.clip((clump - 0.56) / 0.1, 0, 1) * np.clip((U + 0.25) / 0.35, 0, 1)
        amt = np.maximum(amt, patchy * 0.85 * clump * (0.75 + 0.5 * (f2 - 0.5)))
    top = np.clip((Y - (y1 - 0.25)) / 0.25, 0, 1)             # the plateau lip is white
    amt = np.maximum(amt, top)
    # loess colour: the tiled loess texture (4 m repeat), averaged down to this texture's texel size
    lo_px = 256
    lo = tex5.loess_array(1024).reshape(lo_px, 4, lo_px, 4, 3).mean((1, 3))
    lx = ((X / 4.0) % 1.0 * lo_px).astype(int) % lo_px
    ly = ((1.0 - (Y / 4.0) % 1.0) * lo_px).astype(int) % lo_px
    loc = lo[ly, lx]
    loc = loc * (0.85 + 0.3 * f2[..., None])
    sn = np.array([0.82, 0.85, 0.9])[None, None, :] * (0.94 + 0.08 * f2[..., None])
    col = loc * (1 - amt[..., None]) + sn * amt[..., None]
    path = K._tex(f"{K.room}_{name}")
    from lib.textures import save
    save(col, path)
    mat = material(f"{K.room}_{name}", tex=path, rough=0.9)
    face.data.materials.clear()
    face.data.materials.append(mat)
    # the plateau edge: snow going back from the top
    def fn2(i, j):  # noqa: E306
        x, yy, z = fn(i, nv)
        if j == 0:
            return (x, yy, z)
        d = top_back * j / 3
        return (x, yy + 0.15 + 0.25 * math.sin(j + x * 0.7) * 0.3, z - d)
    top_ob = grid_mesh(f"{name}_top", nu, 3, fn2, K.snow)
    _fix_toward(top_ob, (0, 1, 0))
    world_uvs(top_ob, 2.0)
    return [face, top_ob], fn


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
                hang="top", sway_axis="x")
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
                state="on", color=list(LANTERN_RED), hang="hook", r=0.13, h=0.32)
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
        bm_ = marker("bell", bid, hook, node=f"bell_{bid}", tag=f"tag_{bid}", hang="hook", cord=cord)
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


# ------------------------------------------------------------------ rooms 1, 2, 3, 5, 6: lantern posts, doors, river

def lantern_off_material(name, color=LANTERN_RED):
    """An unlit lantern's silk (the game lights it: emissive = the marker's `color`): dull red, no emission."""
    return material(name, color=(0.3, 0.045, 0.028), emit=(color, 0.0), unbaked=1, light=0.75, lantern_off=1)


def post_lantern(K, lid, x, z, ground_h, face=(1.0, 0.0), lit=False, arm=0.42, height=2.1, r=0.14, h=0.34, glow=1.9,
                 watts=16.0):
    """A lantern on a wooden post beside a path (灯杆): a square post on a stone foot, an arm towards `face` (game xz)
    with a brace, the lantern hanging from the arm's end. Marker lantern.<lid> at the hook (the hang point; identity
    rotation), props: mesh lantern_<lid>, trim lantern_<lid>_trim, glow glow_<lid> (a pool on the snow, its own
    material), state on|off, color. An unlit lantern's glow is hidden in the bake and the stills (the game shows it
    when it lights the lantern); a lit one throws baked light."""
    P = Parts()
    y0 = ground_h(x, z)
    fx, fz = face
    ln = math.hypot(fx, fz) or 1.0
    fx, fz = fx / ln, fz / ln
    yaw = math.atan2(fx, fz)
    P.detail.append(bbox(f"lpost_{lid}", (0.1, height + 0.12, 0.1), (x, y0 + (height + 0.12) / 2 - 0.12, z), K.brown, 0.008, 1))
    P.detail.append(bbox(f"lpost_{lid}_foot", (0.24, 0.2, 0.24), (x, y0 + 0.04, z), K.stone, 0.012, 1))
    P.detail.append(bbox(f"lpost_{lid}_cap", (0.16, 0.04, 0.16), (x, y0 + height + 0.02, z), K.snow, 0.012, 1))
    hx, hz = x + fx * arm, z + fz * arm
    hook = (hx, y0 + height - 0.06, hz)
    a = box(f"lpost_{lid}_arm", (0.045, 0.05, arm + 0.06), (x + fx * arm / 2, y0 + height - 0.04, z + fz * arm / 2), K.brown, yaw)
    P.detail.append(a)
    br = box(f"lpost_{lid}_brace", (0.03, 0.03, arm * 0.8), (x + fx * arm * 0.3, y0 + height - 0.2, z + fz * arm * 0.3), K.brown)
    br.rotation_euler = (math.radians(-40), 0.0, yaw)
    P.detail.append(br)
    lmat = lantern_material(f"lantern_{lid}") if lit else lantern_off_material(f"lantern_{lid}")
    body, trim = lantern_mesh(K, f"lantern_{lid}", lmat, r=r, h=h)
    body.location = T(*hook)
    trim.location = T(*hook)
    lm = marker("lantern", lid, hook, mesh=f"lantern_{lid}", trim=f"lantern_{lid}_trim", glow=f"glow_{lid}",
                state="on" if lit else "off", color=list(LANTERN_RED), hang="hook", r=r, h=h)
    hang_from(body, lm)
    hang_from(trim, lm)
    no_baked_shadow(trim, body)
    P.unbaked.append(body)
    P.dynamic.append(trim)
    gm = glow_material(K, f"glow_{lid}")
    gd = glow_decal(f"glow_{lid}", gm, ground=(hx, hz, glow * 2, glow * 2), ground_h=ground_h)
    if not lit:
        gd.hide_render = True
    P.unbaked.append(gd)
    if lit:
        point_light(f"lantern_{lid}_light", (hx, hook[1] - h * 0.55, hz), watts, color=(1.0, 0.45, 0.2), radius=r * 0.7)
    return P, lm


def _leaf(K, name, w, h, t=0.055, studs=(3, 3), ring_at=None, ring_axis="z", mat_=None):
    """A black-lacquered door leaf (centred at the origin, w along x, h along y, t along z) with brass studs (门钉) on
    its +z face and a ring knocker; one mesh (two materials)."""
    parts = [bbox(f"{name}_board", (w, h, t), (0, 0, 0), mat_ or K.black, 0.006, 1)]
    nr, nc = studs
    for j in range(nr):
        for i in range(nc):
            sx = -w / 2 + w * (i + 0.5) / nc
            sy = h * 0.32 - j * h * 0.22
            parts.append(lathe(f"{name}_stud{j}_{i}", [(0.0, 0.0), (0.02, 0.0), (0.018, 0.01), (0.0, 0.018)],
                               (sx, sy, t / 2), K.brass, 6, axis="z"))
    if ring_at is not None:
        parts.append(lathe(f"{name}_ring", [(0.04, -0.007), (0.048, 0.0), (0.04, 0.007), (0.032, 0.0)],
                           (ring_at[0], ring_at[1], t / 2 + 0.012), K.brass, 12, axis="z"))
        parts.append(cylinder(f"{name}_boss", 0.035, 0.012, (ring_at[0], ring_at[1] + 0.05, t / 2 + 0.006), K.brass,
                              axis="z", verts=10))
    from lib.geo import join as gjoin
    bpy.context.view_layer.update()
    return gjoin(parts, name)


def wall_door(K, name, xc, zf, w=1.3, h=2.2, to=2, open_=1.35, t=0.45, hood=True, lamp=True, mid=None, indoor=False,
              passage=True):
    """A double door in a BACK wall (the wall's yard face at z = zf, facing +z) to the next courtyard: blue-stone
    jambs, lintel and threshold, a tiled hood with snow, two black-lacquered leaves with studs and ring knockers on
    hinges at the jambs (shut in the bake; they open away from the yard), and a short passage behind with warm light.
    Nodes <name>_hingeL / <name>_hingeR (rotate about y: `open` for the left leaf, `open2` for the right).
    Marker door.<mid or room<to>> at the threshold, looking through (identity-free: look_at)."""
    P = Parts()
    x0, x1 = xc - w / 2, xc + w / 2
    for k, xx in enumerate((x0 - 0.1, x1 + 0.1)):
        j = bbox(f"{name}_jamb{k}", (0.2, h + 0.12, 0.14), (xx, (h + 0.12) / 2, zf + 0.05), K.stone, 0.01, 2)
        world_uvs(j, 1.2)
        P.static.append(j)
    li = bbox(f"{name}_lintel", (w + 0.6, 0.22, 0.16), (xc, h + 0.21, zf + 0.06), K.stone, 0.01, 2)
    world_uvs(li, 1.2)
    P.static.append(li)
    for k, xx in enumerate((x0, x1)):
        rv = box(f"{name}_reveal{k}", (0.02, h, t), (xx + (-0.01 if k == 0 else 0.01), h / 2, zf - t / 2), K.brick)
        world_uvs(rv, 1.0)
        P.static.append(rv)
    P.static.append(box(f"{name}_head", (w, 0.02, t), (xc, h + 0.01, zf - t / 2), K.brick))
    thr = bbox(f"{name}_threshold", (w + 0.1, 0.16, t + 0.12), (xc, 0.08, zf - t / 2 + 0.06), K.stone, 0.01, 2)
    world_uvs(thr, 1.2)
    P.static.append(thr)
    if not indoor:
        st = bbox(f"{name}_step", (w + 0.5, 0.13, 0.4), (xc, 0.065, zf + 0.3), K.stone, 0.012, 2)
        world_uvs(st, 1.2)
        P.static.append(st)
        P.static.append(bbox(f"{name}_stepsnow", (w + 0.42, 0.025, 0.16), (xc + 0.04, 0.14, zf + 0.42), K.snow, 0.01, 2))
    if hood and not indoor:
        P += tile_roof(K, f"{name}_hood", (xc - w / 2 - 0.6, h + 0.62, zf + 0.5), w + 1.2, 0.55, 0.32, rafters=False,
                       tile_cap=0.08)
    # the passage behind: floor, walls, a far wall lit warm
    pl = 3.0 if passage else 0.0
    zi = zf - t
    if passage:
        pf = box(f"{name}_pass_floor", (w + 0.6, 0.06, pl), (xc, -0.02, zi - pl / 2), K.stone)
        world_uvs(pf, 1.2)
        P.static.append(pf)
        for k, xx in enumerate((x0 - 0.3, x1 + 0.3)):
            pw = box(f"{name}_pass_wall{k}", (0.3, 3.0, pl), (xx, 1.5, zi - pl / 2), K.brick)
            world_uvs(pw, 1.0)
            P.static.append(pw)
        pe = box(f"{name}_pass_end", (w + 1.2, 3.0, 0.3), (xc, 1.5, zi - pl - 0.15), K.brick)
        world_uvs(pe, 1.0)
        P.static.append(pe)
    if lamp and passage:
        point_light(f"{name}_passlight", (xc + 0.3, 2.2, zi - pl + 0.6), 25.0, color=(1.0, 0.55, 0.26), radius=0.15)
    from lib.geo import empty
    lw = w / 2 - 0.01
    hinges = []
    for side, hx, sgn in (("L", x0 + 0.01, 1), ("R", x1 - 0.01, -1)):
        hg = empty(f"{name}_hinge{side}", (hx, 0.0, zf - 0.06))
        lf = _leaf(K, f"{name}_leaf{side}", lw, h - 0.04, ring_at=(sgn * (lw / 2 - 0.12), -0.05))
        lf.location = T(hx + sgn * lw / 2, 0.02 + (h - 0.04) / 2, zf - 0.06)
        hang_from(lf, hg)
        no_baked_shadow(lf)
        P.dynamic.append(lf)
        hinges.append(hg)
    marker("door", mid or f"room{to}", (xc, 0.0, zf), look_at=(xc, 0.0, zf - 2.0), leaf=f"{name}_hingeL",
           leaf2=f"{name}_hingeR", to=(int(to) if to is not None else -1), open=float(open_), open2=float(-open_), rest=0.0, w=w, h=h, axis="y",
           note="two leaves: rotate hingeL by `open` and hingeR by `open2` about y (they swing away from the yard)")
    return P


def river_gate(K, name, x_face, zc, w=2.2, h=2.6, t=0.5, ajar=0.55, roof=True):
    """The river gate (水门) in a LEFT wall (yard face at x = x_face, looking +x; the river is at -x): brick piers proud
    of the wall, a lintel, a tiled gate roof with snow, a stone threshold, two black-lacquered leaves with studs and
    ring knockers that open into the yard; the near leaf (z1 side) stands ajar by `ajar` rad, the far one is shut.
    Nodes <name>_hingeA (far leaf, rotate +), <name>_hingeB (near leaf, rotate -). Marker door.gate."""
    P = Parts()
    z0, z1 = zc - w / 2, zc + w / 2
    xo = x_face - t                                    # the wall's river face
    xp = x_face + 0.3                                  # the piers' yard face
    ph = h + 0.7
    for k, (a0, a1) in enumerate(((z0 - 0.55, z0), (z1, z1 + 0.55))):
        pb = box(f"{name}_pier{k}", (xp - xo + 0.3, ph, a1 - a0), ((xp + xo - 0.3) / 2, ph / 2, (a0 + a1) / 2), K.brick)
        world_uvs(pb, 1.0)
        P.static.append(pb)
        ps = box(f"{name}_pierbase{k}", (xp - xo + 0.34, 0.55, a1 - a0 + 0.04), ((xp + xo - 0.3) / 2, 0.22, (a0 + a1) / 2), K.stone)
        world_uvs(ps, 1.2)
        P.static.append(ps)
    ob = box(f"{name}_over", (xp - xo + 0.3, ph - h - 0.14, w), ((xp + xo - 0.3) / 2, (h + 0.14 + ph) / 2, zc), K.brick)
    world_uvs(ob, 1.0)
    P.static.append(ob)
    P.static.append(bbox(f"{name}_lintel", (xp - xo + 0.32, 0.16, w + 0.24), ((xp + xo - 0.3) / 2, h + 0.07, zc), K.brown, 0.01, 1))
    thr = bbox(f"{name}_threshold", (0.22, 0.2, w), (x_face - t / 2, 0.1, zc), K.stone, 0.01, 2)
    world_uvs(thr, 1.2)
    P.static.append(thr)
    fl = box(f"{name}_floor", (xp - xo + 0.6, 0.05, w), ((xp + xo) / 2, 0.0, zc), K.stone)
    world_uvs(fl, 1.2)
    P.static.append(fl)
    if roof:
        L = w + 2.2
        P += tile_roof(K, f"{name}_roof", (xp + 0.55, ph + 0.15, z1 + 1.1), L, 1.05, 0.55, yaw=math.pi / 2, soffit=K.wood,
                       tile_cap=0.1)
        P += tile_roof(K, f"{name}_roofb", (xo - 0.85, ph + 0.15, z0 - 1.1), L, 1.05, 0.55, yaw=-math.pi / 2, rafters=False)
    from lib.geo import empty
    lw = w / 2 - 0.01
    xl = x_face - t * 0.35
    ha = empty(f"{name}_hingeA", (xl, 0.0, z0 + 0.01))
    hb = empty(f"{name}_hingeB", (xl, 0.0, z1 - 0.01))
    for hg, sgn, nm in ((ha, 1, "A"), (hb, -1, "B")):
        lf = _leaf(K, f"{name}_leaf{nm}", lw, h - 0.24, t=0.07, studs=(5, 4), ring_at=(-sgn * (lw / 2 - 0.16), -0.1))
        lf.rotation_euler.z = -math.pi / 2                 # its studded face looks out to the river (-x)
        lf.location = T(xl, 0.2 + (h - 0.24) / 2, z0 + 0.01 + lw / 2 if sgn > 0 else z1 - 0.01 - lw / 2)
        hang_from(lf, hg)
        no_baked_shadow(lf)
        P.dynamic.append(lf)
    hb.rotation_euler.z = -ajar
    marker("door", "gate", (x_face, 0.0, zc), look_at=(x_face - 3.0, 0.0, zc), leaf=f"{name}_hingeA",
           leaf2=f"{name}_hingeB", open=0.0, open2=-float(ajar), rest=0.0, swing=0.12, w=w, h=h, axis="y", kind="river_gate",
           note="decorative: hingeB stands ajar at open2 (negative = into the yard); the game may swing it a little")
    return P, dict(xo=xo, xp=xp, z0=z0, z1=z1, ph=ph)


def ice_plates(K, name, x0, x1, z0, z1, y, n=140, seed=3, density=None):
    """Drift ice (凌) on black water: n irregular flat plates 0.08 m thick, a little tilted and snow-dusted, packed
    tighter where density(x, z) is high (0..1). One mesh."""
    import random
    rnd = random.Random(seed)
    verts, faces = [], []
    placed = []
    tries = 0
    while len(placed) < n and tries < n * 30:
        tries += 1
        x = rnd.uniform(x0, x1)
        z = rnd.uniform(z0, z1)
        dn = density(x, z) if density else 1.0
        if rnd.random() > dn:
            continue
        rr = rnd.uniform(0.35, 1.6) * (0.6 + 0.6 * dn)
        if any(math.hypot(x - px, z - pz) < (rr + pr) * 0.85 for px, pz, pr in placed):
            continue
        placed.append((x, z, rr))
        m = rnd.randint(5, 8)
        tilt = rnd.uniform(-0.03, 0.03)
        base = rnd.uniform(0, math.tau)
        pts = []
        for k in range(m):
            a = base + math.tau * k / m + rnd.uniform(-0.25, 0.25)
            rk = rr * rnd.uniform(0.65, 1.05)
            pts.append((x + rk * math.cos(a), z + rk * math.sin(a)))
        b = len(verts)
        top = y + 0.04 + rnd.uniform(0, 0.02)
        for (px, pz) in pts:
            verts.append((px, top + tilt * (px - x), pz))
        for (px, pz) in pts:
            verts.append((px, y - 0.04, pz))
        faces.append([b + k for k in range(m)][::-1])
        for k in range(m):
            j = (k + 1) % m
            faces.append([b + k, b + j, b + m + j, b + m + k][::-1])
    ob = mesh(name, verts, faces, mat(K, "ice", color=(0.6, 0.66, 0.74), rough=0.35))
    _fix_normals(ob)
    world_uvs(ob, 2.0)
    return ob


def water(K, name, x0, x1, z0, z1, y, step=2.0):
    """Still black water (open leads between the ice): a flat grid, nearly black with a cold cast."""
    nu, nv = max(1, int((x1 - x0) / step)), max(1, int((z1 - z0) / step))
    ob = grid_mesh(name, nu, nv, lambda i, j: (x0 + (x1 - x0) * i / nu, y, z0 + (z1 - z0) * j / nv),
                   mat(K, "water_black", color=(0.012, 0.015, 0.02), rough=0.2), smooth=False)
    _fix_toward(ob, (0, 1, 0))
    world_uvs(ob, 4.0)
    return ob


# ------------------------------------------------------------------ interiors (账房, 祠堂, 后堂)

def interior(K, name, x0, x1, z0, z1, h=3.3, holes=None, dado=0.85, beams=4, t=0.24, wall=None, ceiling=True,
             floor_mat=None):
    """A room's shell seen from inside: four walls (lime plaster over a wooden dado; wall = another upper material),
    a floor of square grey bricks (方砖), a board ceiling on exposed beams across x. holes = {side: [(a0, a1, y0, y1)]}
    with side back (z0, facing +z), front (z1), left (x0, facing +x), right (x1). Walls are t thick, outside the box."""
    P = Parts()
    holes = holes or {}
    upper = wall or K.whitewash
    path = K._tex("fangzhuan")
    if not os.path.exists(path):
        from lib.textures import tiles
        tiles(path, (0.29, 0.3, 0.305), (0.23, 0.23, 0.22), n_tiles=4, px=512, seed=71, grime=0.3, chips=0.1, gloss=0.0, vary=0.08)
    fm = floor_mat or mat(K, "fangzhuan", tex=path, rough=0.8)
    for side, at, span in (("back", z0, (x0 - t, x1 + t)), ("front", z1, (x0 - t, x1 + t)), ("left", x0, (z0, z1)),
                           ("right", x1, (z0, z1))):
        bands = [(-0.05, dado, K.wood, 0.015, 1.0), (dado, h + 0.05, upper, 0.0, 1.5)] if dado else [(-0.05, h + 0.05, upper, 0.0, 1.5)]
        for bi, (y0, y1, m, proud, rep) in enumerate(bands):
            for k, (a0, a1, s0, s1) in enumerate(_pieces(span, y0, y1, holes.get(side, ()))):
                ob = _wall_box(f"{name}_{side}{bi}_{k}", side, at, a0, a1, s0, s1, t + proud, proud, m)
                world_uvs(ob, rep)
                P.static.append(ob)
    fl = box(f"{name}_floor", (x1 - x0 + 2 * t, 0.1, z1 - z0 + 2 * t), ((x0 + x1) / 2, -0.05, (z0 + z1) / 2), fm)
    world_uvs(fl, 1.6)
    P.static.append(fl)
    if ceiling:
        ce = box(f"{name}_ceiling", (x1 - x0 + 2 * t, 0.06, z1 - z0 + 2 * t), ((x0 + x1) / 2, h + 0.03, (z0 + z1) / 2), K.wood)
        world_uvs(ce, 1.0)
        P.static.append(ce)
        for k in range(beams):
            z = z0 + (z1 - z0) * (k + 0.5) / beams
            P.static.append(bbox(f"{name}_beam{k}", (x1 - x0, 0.24, 0.2), ((x0 + x1) / 2, h - 0.12, z), K.brown, 0.01, 1))
        for k in range(int((x1 - x0) / 0.6)):
            x = x0 + 0.3 + k * 0.6
            P.static.append(box(f"{name}_joist{k}", (0.08, 0.08, z1 - z0), (x, h - 0.04, (z0 + z1) / 2), K.wood))
    return P


def paper_window(K, name, side, a, y, w, h, at, watts=30.0, moon_dir=None):
    """A lattice paper window in an interior wall, lit by the moon from outside (cool, unbaked paper), its frame and
    sill, and the moonlight it lets in (an area light just outside, facing in). side as in interior(); a = position
    along the wall, y = centre height, at = the wall's inner face coordinate."""
    P = Parts()
    if "moon_window" not in K._mats:
        path = K._tex("moon_window")
        tex5.window_glow(path, seed=69, moon=True)
        K._mats["moon_window"] = material("moon_window", tex=path, rough=0.9, unbaked=1, light=1.0)
    m = K._mats["moon_window"]
    rot = {"back": 0.0, "front": math.pi, "left": math.pi / 2, "right": -math.pi / 2}[side]
    nx, nz = math.sin(rot), math.cos(rot)                 # into the room
    if side in ("back", "front"):
        c = (a, y, at)
    else:
        c = (at, y, a)
    q = quad(f"{name}_paper", w, h, (c[0] - nx * 0.04, c[1], c[2] - nz * 0.04), m, rot_y=rot)
    P.unbaked.append(q)
    fr = []
    for k, (dx, dy, sw, sh) in enumerate(((0, h / 2 + 0.03, w + 0.12, 0.06), (0, -h / 2 - 0.03, w + 0.12, 0.06),
                                          (-w / 2 - 0.03, 0, 0.06, h), (w / 2 + 0.03, 0, 0.06, h))):
        ex, ez = math.cos(rot), -math.sin(rot)
        fr.append(bbox(f"{name}_frame{k}", (sw, sh, 0.08), (c[0] + ex * dx, c[1] + dy, c[2] + ez * dx), K.brown, 0.006, 1, rot))
    P.static += fr
    P.static.append(bbox(f"{name}_sill", (w + 0.2, 0.05, 0.16), (c[0] + nx * 0.06, c[1] - h / 2 - 0.07, c[2] + nz * 0.06), K.brown,
                         0.006, 1, rot))
    ld = bpy.data.lights.new(f"{name}_moon", "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = w, h
    ld.energy = watts
    ld.color = (0.62, 0.72, 1.0)
    ob = bpy.data.objects.new(f"{name}_moon", ld)
    ob.location = T(c[0] - nx * 0.3, c[1], c[2] - nz * 0.3)
    d = T(nx, 0.0, nz) if moon_dir is None else T(*moon_dir).normalized()
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = d.to_track_quat("-Z", "Y")
    link(ob)
    return P


def plaque(K, name, text, at, rot_y=0.0, cell=0.3, bg=(0.035, 0.03, 0.028), ink=(0.62, 0.45, 0.16), frame=None):
    """匾: a horizontal board with characters written right to left (given in reading order), a carved frame."""
    P = Parts()
    w = cell * len(text) + 0.24
    h = cell + 0.16
    rl = text[::-1]
    lines = [Line(ch, FONT_ZH, cell * 0.8, -w / 2 + 0.12 + cell * (k + 0.5), 0) for k, ch in enumerate(rl)]
    P.detail.append(K.letters.face(name, w, h, at, lines, bg=bg, ink=ink, rot_y=rot_y, grime=0.3))
    nx, nz = math.sin(rot_y), math.cos(rot_y)
    P.detail.append(bbox(f"{name}_frame", (w + 0.12, h + 0.12, 0.05), (at[0] - nx * 0.026, at[1], at[2] - nz * 0.026),
                         frame or K.brown, 0.012, 2, rot_y))
    return P
