# props.py  -  Floor 4's furniture and devices for rooms 2-6 (kit.py has the shell: hall, pillar, tubes, bench, sign,
# clock, doorway, the split-flap board of room 1).
#
# Devices the game drives, each with a marker (artifacts/blender-pipeline.md, "Markers"):
#   display_row   a row of letter cells in ONE mesh (one draw call): timetable letters that light up, a printed ticket,
#                 a luggage label. Marker display.<id>.
#   flap_row      split-flap cells like room 1's, on any glyph atlas (the gate's password, the carriage sign).
#   clue          a blank paper / card / wood face that the game draws this PC's clue onto. Marker clue.<id>.
#   part          a node the game moves (a shutter, a ticket, a falling suitcase). Marker part.<id>.
# Everything else is furniture: counters, shelves, luggage, desk lamps, the carriage, rails, the ticket gate.
# Game axes: x right, y up, z towards the player. Sizes are real.
import math
import os

import bmesh
import bpy

import kit
from kit import FONT_BOARD, Parts
from lib import textures
from lib.geo import T, apply_transform, bbox, box, cylinder, join, lathe, link, material
from lib.lettering import glyph_atlas, quad
from lib.markers import marker

FONT_HAND = "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf"
FONT_PRINT = "/System/Library/Fonts/Supplemental/Courier New Bold.ttf"
FONT_SONG = "/System/Library/Fonts/Supplemental/Songti.ttc"


# ------------------------------------------------------------------ materials of rooms 2-6

def materials(K):
    """The extra textures and materials rooms 2-6 use (call after kit.setup)."""
    p = K._tex
    wood_src = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets",
                            "lacquered_cherry_wood_Diffuse.jpg")
    textures.paper(p("paper"), base=(0.84, 0.82, 0.74), seed=21)
    textures.paper(p("card_manila"), base=(0.74, 0.62, 0.42), seed=22, foxing=0.2)
    textures.paper(p("card_ticket"), base=(0.82, 0.7, 0.68), seed=23, foxing=0.08)
    textures.painted(p("paint_cream"), base=(0.66, 0.65, 0.58), seed=24, grime=0.25)
    textures.painted(p("paint_grey"), base=(0.42, 0.44, 0.43), seed=25, grime=0.3)
    textures.painted(p("carriage"), base=(0.11, 0.29, 0.19), seed=26, grime=0.14)
    textures.painted(p("leather"), base=(0.22, 0.12, 0.06), seed=27, grime=0.35)
    textures.painted(p("canvas"), base=(0.36, 0.34, 0.24), seed=28, grime=0.3)
    textures.tinted(wood_src, p("wood_dark"), (0.62, 0.45, 0.32), px=512)
    textures.gravel(p("ballast"))
    K.paper = material("paper", tex=p("paper"), rough=0.9)
    K.manila = material("card_manila", tex=p("card_manila"), rough=0.9)
    K.ticket_card = material("card_ticket", tex=p("card_ticket"), rough=0.9)
    K.cream = material("paint_cream", tex=p("paint_cream"), rough=0.7)
    K.grey = material("paint_grey", tex=p("paint_grey"), rough=0.6)
    K.carriage = material("carriage_green", tex=p("carriage"), rough=0.5)
    K.leather = material("leather", tex=p("leather"), rough=0.6)
    K.leather_red = material("leather_red", tex=p("leather"), rough=0.6, tint=(1.5, 0.7, 0.7))
    K.leather_blue = material("leather_blue", tex=p("leather"), rough=0.6, tint=(0.55, 0.8, 1.3))
    K.canvas = material("canvas", tex=p("canvas"), rough=0.9)
    K.wood_dark = material("wood_dark", tex=p("wood_dark"), rough=0.45)
    K.ballast = material("ballast", tex=p("ballast"), rough=0.95)
    K.brass = material("brass", color=(0.42, 0.31, 0.12), rough=0.35)
    K.chrome = material("chrome", color=(0.5, 0.52, 0.53), rough=0.3)
    K.rail = material("rail_steel", color=(0.16, 0.15, 0.14), rough=0.5)
    K.rail_top = material("rail_top", color=(0.48, 0.48, 0.47), rough=0.3)
    K.concrete = material("concrete", tex=p("plaster"), rough=0.9, tint=(0.62, 0.62, 0.62))
    K.yellow = material("paint_yellow", color=(0.62, 0.46, 0.07), rough=0.6)
    K.shade = material("lamp_shade", color=(0.07, 0.2, 0.12), rough=0.4)
    K.beige = material("plastic_beige", color=(0.6, 0.56, 0.46), rough=0.5)
    K.glass_clear = material("glass_clear", color=(0.3, 0.34, 0.33), rough=0.05, alpha=0.1)
    K.stripe = material("carriage_stripe", color=(0.62, 0.5, 0.16), rough=0.5)
    K.roof = material("carriage_roof", color=(0.16, 0.16, 0.15), rough=0.7)
    K.window_lit = material("window_lit", color=(1.0, 0.82, 0.55), emit=((1.0, 0.74, 0.44), 2.2), unbaked=1, emissive=1)
    K.window_dark = material("window_dark", color=(0.2, 0.16, 0.12), emit=((1.0, 0.74, 0.44), 0.05), unbaked=1, emissive=1)
    K.enamel_white = material("enamel_white", color=(0.75, 0.75, 0.72), rough=0.25)
    K.enamel_navy = material("enamel_navy", color=(0.1, 0.16, 0.3), rough=0.3)      # a mug by a lit lamp: white would clip
    K.cloth = material("cloth_blue", tex=p("canvas"), rough=0.9, tint=(0.45, 0.6, 1.2))
    K.tape = material("tape_old", color=(0.7, 0.63, 0.42), rough=0.5)
    # a ticket that moves (room 2's printed ticket, Felix's ticket in room 5): not baked, an even light level
    K.ticket_even = material("ticket_even", tex=p("card_ticket"), rough=0.9, unbaked=1, light=0.72)
    return K


# ------------------------------------------------------------------ glyph atlases (display and flap rows)

class Atlas:
    """A glyph atlas: cell k of chars at column k % cols, row k // cols from the top; with lit=True a second bank of
    `rows` rows holds the same glyphs lit."""

    def __init__(self, name, chars, cols, rows, mat, lit=False):
        self.name, self.chars, self.cols, self.rows, self.mat, self.lit = name, chars, cols, rows, mat, lit

    def cell(self, c, bank=0):
        k = self.chars.index(c if c in self.chars else " ")
        col, row = k % self.cols, k // self.cols + bank * self.rows
        total = self.rows * (2 if self.lit else 1)
        return col / self.cols, 1 - (row + 1) / total, (col + 1) / self.cols, 1 - row / total

    def props(self):
        return dict(atlas=self.name, atlas_chars=self.chars, atlas_cols=self.cols, atlas_rows=self.rows,
                    lit_rows=self.rows if self.lit else 0)


FLAPB_CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-'#.?!/*+="   # 48: 8 x 6
TEXT_CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-#"            # 40: 8 x 5
TICKET_CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-#.¥/"        # 43 in 8 x 6


def flap_atlas(K):
    """Room 1's flap look (DIN Condensed, cream on black) with '#' and a few signs: 8 x 6 cells, 1 : 1.33."""
    path = os.path.join(K.tex_dir, "flap_glyphs_b.png")
    glyph_atlas(path, FLAPB_CHARS, 8, 6, (1024, 1024), FONT_BOARD, (0.012, 0.012, 0.012), (0.82, 0.8, 0.72),
                scale=0.86, grime=0.0)
    mat = material("flap_glyphs_b", tex=path, rough=0.35, unbaked=1, light=0.75)
    return Atlas("flap_glyphs_b", FLAPB_CHARS, 8, 6, mat)


def timetable_atlas(K):
    """The timetable's backlit letter cells: cream letters on dark glass; lit bank: warm white letters that glow."""
    path = os.path.join(K.tex_dir, "timetable_glyphs.png")
    glyph_atlas(path, TEXT_CHARS, 8, 5, (512, 1024), FONT_BOARD, (0.03, 0.035, 0.035), (0.62, 0.62, 0.56),
                scale=0.78, lit=((0.16, 0.11, 0.05), (1.0, 0.9, 0.7), 0.9), grime=0.05)
    mat = material("timetable_glyphs", tex=path, rough=0.3, unbaked=1, light=0.8)
    return Atlas("timetable_glyphs", TEXT_CHARS, 8, 5, mat, lit=True)


def label_atlas(K):
    """Luggage labels: blue-black handwriting on manila card; '#' is an ink blot (the water-smudged letters)."""
    path = os.path.join(K.tex_dir, "label_glyphs.png")
    glyph_atlas(path, TEXT_CHARS.replace("#", " "), 8, 5, (512, 512), FONT_HAND, (0.74, 0.62, 0.42), (0.08, 0.09, 0.2),
                scale=0.62, grime=0.15, paper=True, jitter=1.0)
    _blot(path, TEXT_CHARS.index("#"), 8, 5)
    mat = material("label_glyphs", tex=path, rough=0.9, unbaked=1, light=0.55)
    return Atlas("label_glyphs", TEXT_CHARS, 8, 5, mat)


def ticket_atlas(K):
    """Printed tickets: dark purple dot-matrix-ish letters (Courier) on the pink ticket card."""
    path = os.path.join(K.tex_dir, "ticket_glyphs.png")
    glyph_atlas(path, TICKET_CHARS, 8, 6, (512, 512), FONT_PRINT, (0.82, 0.7, 0.68), (0.22, 0.12, 0.24),
                scale=0.7, grime=0.05, paper=True)
    mat = material("ticket_glyphs", tex=path, rough=0.9, unbaked=1, light=0.7)
    return Atlas("ticket_glyphs", TICKET_CHARS, 8, 6, mat)


def _blot(path, k, cols, rows):
    """Paint an ink blot (water-spread ink, darker rim) into cell k of an atlas PNG."""
    import numpy as np
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[::-1].copy()           # row 0 at the top
    cw, ch = w // cols, h // rows
    x0, y0 = (k % cols) * cw, (k // cols) * ch
    rng = np.random.default_rng(7)
    yy, xx = np.mgrid[0:ch, 0:cw]
    n = textures.noise(64, 6, rng)
    nn = n[(yy * 64 // ch) % 64, (xx * 64 // cw) % 64]
    r = np.sqrt(((xx - cw / 2) / (cw * 0.42)) ** 2 + ((yy - ch / 2) / (ch * 0.4)) ** 2) + nn * 0.28
    inside = np.clip((1.0 - r) * 6, 0, 1)
    rim = np.clip(1 - np.abs(r - 0.92) * 12, 0, 1) * 0.5
    ink = np.array([0.1, 0.1, 0.22])
    cell = a[y0:y0 + ch, x0:x0 + cw, :3]
    k_ = np.clip(inside * 0.82 + rim, 0, 1)[..., None]
    a[y0:y0 + ch, x0:x0 + cw, :3] = cell * (1 - k_) + ink * k_
    img.pixels.foreach_set(a[::-1].ravel())
    img.filepath_raw = path
    img.save()
    bpy.data.images.remove(img)


# ------------------------------------------------------------------ devices

def display_row(K, did, atlas, count, cell, pitch, at, text="", rot_y=0.0, tilt=0.0, gap_after=None, dynamic=True,
                parent=None, **props):
    """A row of `count` letter cells in ONE mesh named display_<did>: cell k is the quad centred at local
    x = k * pitch (plus gap_after[1] for k > gap_after[0]), y = 0, facing local +z, every UV inside the glyph's atlas
    cell. The game shows another glyph on cell k by moving that quad's UVs (the vertices whose local x lies within
    half a pitch of the cell centre) by the difference between the atlas cells, and lights it (when the atlas has a
    lit bank) by moving them down `lit_rows` rows. Marker display.<did> at cell 0's centre."""
    text = text.ljust(count)[:count]
    cw, chh = cell
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    for k in range(count):
        cx = k * pitch + (gap_after[1] if gap_after and k > gap_after[0] else 0.0)
        vs = [bm.verts.new(T(cx + dx, dy, 0.0)) for dx, dy in ((-cw / 2, -chh / 2), (cw / 2, -chh / 2), (cw / 2, chh / 2), (-cw / 2, chh / 2))]
        f = bm.faces.new(vs)
        u0, v0, u1, v1 = atlas.cell(text[k])
        e = 0.002
        for loop, (u, v) in zip(f.loops, ((u0 + e, v0 + e), (u1 - e, v0 + e), (u1 - e, v1 - e), (u0 + e, v1 - e))):
            loop[uvl].uv = (u, v)
    name = f"display_{did}"
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(atlas.mat)
    ob = link(bpy.data.objects.new(name, me))
    ob.location = T(*at)
    ob.rotation_euler = (tilt, 0.0, rot_y)
    if parent is not None:
        bpy.context.view_layer.update()
        mw = ob.matrix_world.copy()
        ob.parent = parent
        ob.matrix_world = mw
    mk = marker("display", did, at, node=name, count=count, cell=[cw, chh], pitch=pitch, text=text,
                axis="x", normal=_normal(rot_y, tilt), **atlas.props(), **props)
    if gap_after:
        mk["gap_after"] = list(gap_after)
    mk.rotation_mode = "XYZ"
    mk.rotation_euler = (tilt, 0.0, rot_y)                  # the marker turns like the row (local x along it)
    if parent is not None:
        bpy.context.view_layer.update()
        mw = mk.matrix_world.copy()
        mk.parent = parent
        mk.matrix_world = mw
    P = Parts()
    P.unbaked.append(ob)
    return P


def _normal(rot_y, tilt):
    """Game-axis normal of a face that faced +z before tilt (about x) and rot_y (about y)."""
    ny, nz = -math.sin(tilt), math.cos(tilt)
    return [round(nz * math.sin(rot_y), 4), round(ny, 4), round(nz * math.cos(rot_y), 4)]


def flap_row(K, rid, atlas, x_first, y, z_front, count, text, cell=(0.12, 0.16), pitch=0.14, gap=0.003, t=0.004):
    """Split-flap cells on `atlas` (as kit.flap_row, any atlas and cell size; faces +z). Nodes flap_<rid>_c<k>_top
    and _bot, origin on the hinge. Marker flapRow.<rid>."""
    P = Parts()
    text = text.ljust(count)[:count]
    cw, chh = cell
    for k in range(count):
        cx = x_first + k * pitch
        P.static.append(box(f"cell_{rid}_{k}", (cw + 0.012, chh + 0.014, 0.016), (cx, y, z_front - 0.005), K.flap_case))
        P.static.append(box(f"cell_{rid}_{k}_axle", (cw + 0.008, 0.005, 0.006), (cx, y, z_front + t + 0.003), K.black))
        for top in (True, False):
            P.unbaked.append(_flap(f"flap_{rid}_c{k}_{'top' if top else 'bot'}", atlas, cx, y, z_front + 0.005, top,
                                   text[k], cw, chh, gap, t))
    marker("flapRow", rid, (x_first, y, z_front + 0.005), count=count, cell=[cw, chh], pitch=pitch,
           prefix=f"flap_{rid}_c", text=text, flip_axis="x", **atlas.props())
    return P


def _flap(name, atlas, cx, cy, cz, top, ch, cw, chh, gap, t):
    u0, v0, u1, v1 = atlas.cell(ch)
    vm = (v0 + v1) / 2
    hw, hh = cw / 2, chh / 2
    ya, yb = (gap / 2, hh) if top else (-hh, -gap / 2)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    corners = [(-hw, ya, 0), (hw, ya, 0), (hw, yb, 0), (-hw, yb, 0), (-hw, ya, t), (hw, ya, t), (hw, yb, t), (-hw, yb, t)]
    vs = [bm.verts.new(T(*c)) for c in corners]
    faces = [(4, 5, 6, 7), (3, 2, 1, 0), (0, 1, 5, 4), (2, 3, 7, 6), (0, 4, 7, 3), (1, 2, 6, 5)]
    blank = (u0 + (u1 - u0) * 0.03, v1 - (v1 - v0) * 0.03)
    for fi, f in enumerate(faces):
        face = bm.faces.new([vs[i] for i in f])
        for loop in face.loops:
            x, yv, _ = corners[vs.index(loop.vert)]
            if fi == 0:
                u = u0 + (x + hw) / cw * (u1 - u0)
                v = (vm + (yv - ya) / (yb - ya) * (v1 - vm)) if top else (v0 + (yv - ya) / (yb - ya) * (vm - v0))
                loop[uvl].uv = (u, v)
            else:
                loop[uvl].uv = blank
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(atlas.mat)
    ob = link(bpy.data.objects.new(name, me))
    ob.location = T(cx, cy, cz)
    ob["glyph"] = ch
    return ob


def clue(K, cid, w, h, at, kind="paper", rot_y=0.0, tilt=0.0, nudge_after=60, **props):
    """The face the game draws this PC's clue onto: a blank sheet (paper / card / wood) as its own mesh clue_<cid>,
    with its own material clue_<cid> (baked: it gets the room's light). UVs 0..1 over the face, u along the width,
    v up. Marker clue.<cid> at its centre with w, h, node, normal."""
    tex = {"paper": "paper", "card": "card_manila", "wood": "bench_wood", "ticket": "card_ticket"}[kind]
    mat = material(f"clue_{cid}", tex=K._tex(tex), rough=0.85, clue=1)
    ob = quad(f"clue_{cid}", w, h, at, mat, rot_y, tilt)
    P = Parts()
    P.dynamic.append(ob)
    marker("clue", cid, at, w=w, h=h, node=f"clue_{cid}", normal=_normal(rot_y, tilt), nudge_after=nudge_after,
           uv="0..1, u along the width, v up", **props)
    return P


def part(pid, node, at, **props):
    """Marker part.<pid> for a node the game moves (props say how)."""
    marker("part", pid, at, node=node, **props)


# ------------------------------------------------------------------ furniture

def merged(objs, name):
    """Join furniture pieces into one mesh (one draw call per material) with a name."""
    bpy.context.view_layer.update()
    return join(objs, name)


def desk_lamp(K, name, x, y, z, rot_y=0.0, lit=True, watts=40.0, dynamic=False):
    """A 1990s office desk lamp: round iron base, a short stem and arm, a green enamel cone shade, a warm bulb.
    One mesh `name` (base, arm, shade) plus `name`_bulb (unbaked, self-lit). The bake gets a warm point light."""
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    parts = [
        lathe(f"{name}_base", [(0.0, 0.0), (0.075, 0.0), (0.08, 0.012), (0.06, 0.03), (0.02, 0.035), (0.0, 0.035)], at(0, 0, 0), K.shade, 28),
        cylinder(f"{name}_stem", 0.008, 0.3, at(0, 0.18, 0), K.chrome, verts=8),
    ]
    arm = cylinder(f"{name}_arm", 0.007, 0.22, at(0.0, 0.33, 0.08), K.chrome, axis="z", verts=8)
    arm.rotation_euler.x = math.pi / 2 - 0.5
    arm.rotation_euler.z = rot_y
    parts.append(arm)
    shade = lathe(f"{name}_shade", [(0.012, 0.0), (0.028, -0.01), (0.055, -0.08), (0.075, -0.13), (0.071, -0.132), (0.05, -0.08),
                                    (0.024, -0.012)], at(0, 0.4, 0.17), K.shade, 28)
    shade.rotation_euler.x = -0.45
    shade.rotation_euler.z = rot_y
    parts.append(shade)
    for o in parts:
        apply_transform(o)
    body = merged(parts, name)
    bulb = cylinder(f"{name}_bulb", 0.028, 0.05, at(0, 0.34, 0.2), K.bulb_warm if lit else K.enamel_white, verts=10)
    P = Parts()
    (P.dynamic if dynamic else P.detail).append(body)
    if lit:
        P.unbaked.append(bulb)
        kit.warm_light(f"bake_{name}", at(0, 0.3, 0.22), watts, 0.03)
    else:
        P.detail.append(bulb)
    return P


def suitcase(K, name, x, y, z, w=0.6, h=0.4, d=0.2, mat=None, rot_y=0.0, standing=False):
    """A 1990s suitcase: a rounded box with two straps, a handle and brass corners. Lying flat on a shelf
    (w along x, h along z) unless standing (w along x, h up). Returns the pieces (to join)."""
    mat = mat or K.leather
    sx, sy, sz = (w, h, d) if standing else (w, d, h)
    body = bbox(f"{name}_body", (sx, sy, sz), (x, y + sy / 2, z), mat, 0.025, 2, rot_y)
    out = [body]
    for k, dx in enumerate((-sx * 0.28, sx * 0.28)):
        out.append(box(f"{name}_strap{k}", (0.035, sy + 0.006, sz + 0.006), (x + dx * math.cos(rot_y), y + sy / 2, z - dx * math.sin(rot_y)), K.leather, rot_y))
    if standing:
        out.append(bbox(f"{name}_handle", (0.13, 0.025, 0.03), (x, y + sy + 0.012, z), K.black, 0.008, 1, rot_y))
    else:
        out.append(bbox(f"{name}_handle", (0.13, 0.03, 0.025), (x - 0.0 * math.sin(rot_y), y + sy * 0.5, z + sz / 2 + 0.012), K.black, 0.008, 1, rot_y))
    return out


def label_tag(K, lid, atlas, at, text, count=8, rot_y=0.0, tilt=0.0, string_to=None):
    """A manila luggage label hanging on its string, with a row of handwritten letters (display.<lid>). The tag is
    baked (detail); the letters are a display row just in front of it."""
    P = Parts()
    pitch = 0.04
    tw, th = count * pitch + 0.06, 0.11
    c, s = math.cos(rot_y), math.sin(rot_y)
    tag = quad(f"tag_{lid}", tw, th, at, K.manila, rot_y, tilt)
    P.detail.append(tag)
    back = quad(f"tag_{lid}_back", tw, th, at, K.manila, rot_y + math.pi, -tilt)
    P.detail.append(back)
    # the reinforced hole and the string up to where it is tied
    hx = at[0] - (tw / 2 - 0.025) * c
    hz = at[2] + (tw / 2 - 0.025) * s
    P.detail.append(cylinder(f"tag_{lid}_ring", 0.011, 0.002, (hx + 0.0012 * s, at[1], hz + 0.0012 * c), K.paper, axis="z", verts=10))
    if string_to:
        sx, sy, sz = string_to
        dx, dy, dz = sx - hx, sy - at[1], sz - hz
        ln = math.sqrt(dx * dx + dy * dy + dz * dz)
        st = cylinder(f"tag_{lid}_string", 0.0018, ln, ((hx + sx) / 2, (at[1] + sy) / 2, (hz + sz) / 2), K.paper, verts=4, smooth=False)
        st.rotation_mode = "QUATERNION"
        st.rotation_quaternion = T(dx, dy, dz).to_track_quat("Z", "Y")
        P.detail.append(st)
    x0 = at[0] - (count - 1) / 2 * pitch * c + 0.012 * c
    z0 = at[2] + (count - 1) / 2 * pitch * s - 0.012 * s
    off = 0.0015
    P += display_row(K, lid, atlas, count, (pitch, 0.07), pitch, (x0 + off * s, at[1] - 0.004, z0 + off * c), text,
                     rot_y=rot_y, tilt=tilt)
    return P


def shelving(K, name, x0, x1, z_back, depth=0.5, levels=(0.12, 0.62, 1.12, 1.62, 2.12), top=2.3, bays=3):
    """Grey steel shelving along a back wall: angle-iron uprights, shelves at `levels`. Detail."""
    P = Parts()
    zc = z_back + depth / 2 + 0.02
    for k in range(bays + 1):
        xx = x0 + (x1 - x0) * k / bays
        for zz in (z_back + 0.04, z_back + depth):
            P.detail.append(box(f"{name}_up{k}_{zz:.2f}", (0.035, top, 0.035), (xx, top / 2, zz), K.grey))
    for i, yy in enumerate(levels):
        P.detail.append(bbox(f"{name}_shelf{i}", (x1 - x0 + 0.04, 0.025, depth + 0.02), ((x0 + x1) / 2, yy, zc - 0.01), K.grey, 0.004, 1))
        P.detail.append(box(f"{name}_lip{i}", (x1 - x0 + 0.04, 0.05, 0.012), ((x0 + x1) / 2, yy - 0.012, z_back + depth + 0.016), K.grey))
    return P


def counter(K, name, x0, x1, z, height=1.0, depth=0.6, top_mat=None, front_mat=None):
    """A service counter: panelled front (painted), a wooden top with a nosing. Front faces +z at z."""
    P = Parts()
    w = x1 - x0
    xc = (x0 + x1) / 2
    P.detail.append(bbox(f"{name}_body", (w, height - 0.04, depth - 0.04), (xc, (height - 0.04) / 2, z - depth / 2), front_mat or K.steel, 0.01, 2))
    P.detail.append(bbox(f"{name}_top", (w + 0.06, 0.04, depth + 0.04), (xc, height - 0.02, z - depth / 2 + 0.02), top_mat or K.wood_dark, 0.01, 2))
    P.detail.append(box(f"{name}_kick", (w - 0.02, 0.1, 0.02), (xc, 0.05, z + 0.0), K.black))
    n = max(1, int(w / 0.9))
    for k in range(n):
        px = x0 + w * (k + 0.5) / n
        P.detail.append(bbox(f"{name}_panel{k}", (w / n - 0.12, height - 0.34, 0.012), (px, (height - 0.04) / 2 + 0.05, z + 0.004), front_mat or K.steel, 0.004, 1))
    return P


def chair(K, name, x, z, rot_y=0.0):
    """A wooden office chair on a steel frame. Detail."""
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, dy, z - dx * s + dz * c)
    P = Parts()
    P.detail.append(bbox(f"{name}_seat", (0.42, 0.03, 0.4), at(0, 0.45, 0), K.wood_dark, 0.008, 1, rot_y))
    P.detail.append(bbox(f"{name}_back", (0.4, 0.2, 0.025), at(0, 0.78, -0.19), K.wood_dark, 0.008, 1, rot_y))
    for dx in (-0.18, 0.18):
        for dz in (-0.17, 0.17):
            P.detail.append(box(f"{name}_leg{dx}{dz}", (0.022, 0.45, 0.022), at(dx, 0.225, dz), K.iron, rot_y))
        P.detail.append(box(f"{name}_post{dx}", (0.022, 0.4, 0.022), at(dx, 0.66, -0.19), K.iron, rot_y))
    return P


def paper_sheet(K, name, w, h, at, rot_y=0.0, tilt=0.0, mat=None):
    return quad(name, w, h, at, mat or K.paper, rot_y, tilt)


def notice(K, name, w, h, at, lines, rot_y=0.0, tilt=0.0, bg=(0.84, 0.82, 0.74), ink=(0.12, 0.1, 0.1), tex="paper"):
    """A printed notice on paper (lettering atlas; no text geometry)."""
    return K.letters.face(name, w, h, at, lines, bg=bg, ink=ink, rot_y=rot_y, tilt=tilt, grime=0.25, tex=tex)


def tape_strips(K, name, w, h, at, rot_y=0.0):
    """Four bits of old yellowed tape at the corners of a sheet facing +z (rot_y). Detail quads."""
    c, s = math.cos(rot_y), math.sin(rot_y)
    out = []
    for k, (dx, dy) in enumerate(((-w / 2, h / 2), (w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2))):
        p = (at[0] + dx * c + 0.0015 * s, at[1] + dy, at[2] - dx * s + 0.0015 * c)
        q = quad(f"{name}_tape{k}", 0.032, 0.014, p, K.tape, rot_y)
        q.rotation_euler.y = (0.35 if k in (0, 3) else -0.35)
        out.append(q)
    return out


def thermos(K, name, x, y, z, mat):
    """A 1990s thermos flask (暖水瓶): a tall painted tin body with a cork and a grey cap."""
    return [lathe(f"{name}_body", [(0.0, 0.0), (0.068, 0.0), (0.07, 0.02), (0.07, 0.3), (0.05, 0.34), (0.035, 0.36),
                                   (0.035, 0.38), (0.0, 0.38)], (x, y, z), mat, 18),
            cylinder(f"{name}_cork", 0.03, 0.03, (x, y + 0.395, z), K.wood_dark, verts=10)]


def bedroll(K, name, x, y, z, length=0.6, r=0.14, rot_y=0.0):
    """A bedding roll tied with string, lying on its side (very 1990s train travel)."""
    out = [cylinder(f"{name}_roll", r, length, (x, y + r, z), K.cloth, axis="x", verts=14)]
    out[0].rotation_euler.z += rot_y
    for k, dx in enumerate((-length * 0.3, length * 0.3)):
        t = cylinder(f"{name}_tie{k}", r + 0.004, 0.012, (x + dx * math.cos(rot_y), y + r, z - dx * math.sin(rot_y)), K.canvas, axis="x", verts=14)
        t.rotation_euler.z += rot_y
        out.append(t)
    return out


def holdall(K, name, x, y, z, w=0.5, h=0.28, d=0.26, mat=None, rot_y=0.0):
    """A soft canvas holdall: a squashed rounded box with two straps over the top."""
    mat = mat or K.canvas
    b = bbox(f"{name}_body", (w, h, d), (x, y + h / 2, z), mat, 0.06, 3, rot_y)
    out = [b]
    for k, dx in enumerate((-0.1, 0.1)):
        hd = bbox(f"{name}_handle{k}", (0.02, 0.08, d * 0.7), (x + dx * math.cos(rot_y), y + h + 0.03, z - dx * math.sin(rot_y)), K.black, 0.008, 1, rot_y)
        out.append(hd)
    return out


def doorway_side(K, side, x_wall, z, to, w=1.1, h=2.3, ajar=0.45, corridor=3.0):
    """kit.doorway in a side wall: side 'left' (the wall at x_wall faces +x) or 'right'. Built as a back-wall door
    at the same spot, then every new object turned about the doorway's centre (markers too)."""
    before = set(bpy.data.objects)
    P = kit.doorway(K, x_wall, z, to=to, w=w, h=h, ajar=ajar, corridor=corridor)
    new = [o for o in bpy.data.objects if o not in before and o.parent is None]
    ang = math.pi / 2 if side == "left" else -math.pi / 2
    # the back-wall door was built at (x_wall, z_wall=z) with its corridor towards -z: turn it about the vertical
    # through (x_wall, z) so the corridor runs away from the room through the side wall
    from mathutils import Matrix
    pivot = T(x_wall, 0, z)
    R = Matrix.Translation(pivot) @ Matrix.Rotation(ang, 4, "Z") @ Matrix.Translation(-pivot)
    bpy.context.view_layer.update()
    for o in new:
        o.matrix_world = R @ o.matrix_world
        if "look_at" in o:
            la = T(*o["look_at"])
            la = R @ la
            o["look_at"] = [la.x, la.z, -la.y]
    return P
