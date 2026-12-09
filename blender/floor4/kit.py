# kit.py  -  Floor 4's theme kit: 末班车 The last train. A real 1990s Chinese station hall at midnight.
# White glazed tiles above, bottle-green tiles below with a dark green cap, a grey terrazzo floor in brass-edged panels,
# an old plaster ceiling, cold twin-tube fluorescent fittings on rods, wooden slat benches on iron frames, painted
# sign boards, a station clock stopped at 23:59, a green steel door with wired glass, a litter bin.
# No neon: every light is a plain fluorescent tube or a warm bulb in the next room.
#
# Every room script calls  K = kit.setup(out_dir)  first, then the builders below. Each builder returns a Parts
# (static / detail / dynamic / unbaked lists) that the room adds together and hands to lib.bake.finish().
# Game axes throughout: x right, y up, z towards the player. Sizes are real: tile 0.15 m, bench seat 0.45 m.
import math
import os
from dataclasses import dataclass, field

import bmesh
import bpy

from lib import atmos, textures
from lib.geo import T, bbox, box, child, cylinder, empty, join, lathe, link, material, world_uvs
from lib.lettering import Lettering, Line
from lib.markers import marker

H = 4.2                 # ceiling height
TILE = 0.15             # one wall tile
GREEN_TOP = 1.5         # green tiles up to here (10 tiles)
WHITE_TOP = 3.0         # white tiles up to here (10 more); painted plaster above
TILE_REPEAT = 8 * TILE  # the white tile texture holds 8 x 8 tiles
GREEN_REPEAT = GREEN_TOP  # the green one 10 x 10, one band high

FONT_ZH = "/Library/Fonts/Arial Unicode.ttf"                       # has the Chinese characters (macOS)
FONT_BOARD = "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf"
FONT_EN = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"

ATLAS_CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-'"          # 40 glyphs: 8 columns x 5 rows
ATLAS_COLS, ATLAS_ROWS = 8, 5
ATLAS_PX = (1024, 928)                                             # cell 128 x 185.6 px: the flap's 1 : 1.45

SIGN_BG = (0.1, 0.14, 0.22)        # the enamel sign boards (K.board's paint)
SIGN_INK = (0.78, 0.76, 0.68)      # cream lettering (K.sign_paint)
STEEL_BG = (0.14, 0.26, 0.2)       # the green steel paint (K.steel)


@dataclass
class Parts:
    static: list = field(default_factory=list)     # joined into room_static (walls, floor, fittings)
    detail: list = field(default_factory=list)     # joined into room_detail (furniture, small fixed parts)
    dynamic: list = field(default_factory=list)    # named parts the game moves; baked, kept separate
    unbaked: list = field(default_factory=list)    # self-lit parts (tubes): no lightmap
    yard: list = field(default_factory=list)       # outdoors beyond the room (room 5's yard): its own atlas, room_yard

    def __iadd__(self, other):
        self.static += other.static
        self.detail += other.detail
        self.dynamic += other.dynamic
        self.unbaked += other.unbaked
        self.yard += other.yard
        return self


class Kit:
    """Materials shared by every Floor 4 room."""


def setup(out_dir, room="room"):
    """Draw the textures (into <out_dir>/tex) and make the materials. Call once per room, after geo.reset().
    K.letters collects the room's painted lettering; build.py calls K.letters.finish() before the bake."""
    tex = os.path.join(out_dir, "tex")
    os.makedirs(tex, exist_ok=True)
    p = lambda n: os.path.join(tex, n + ".png")  # noqa: E731
    textures.tiles(p("tile_white"), base=(0.86, 0.87, 0.84), grout=(0.5, 0.5, 0.46), px=1024, seed=11, grime=0.5, chips=0.07, vary=0.035)
    # the green band is exactly one texture high (10 x 10 tiles = 1.5 m), so the dirt can gather at the floor
    textures.tiles(p("tile_green"), base=(0.16, 0.33, 0.25), grout=(0.42, 0.42, 0.38), n_tiles=10, px=960, seed=12,
                   grime=0.6, chips=0.1, vary=0.05, grime_bottom=0.9)
    textures.terrazzo(p("terrazzo"), px=1024, seed=13, base=(0.46, 0.45, 0.42), wear=0.4)
    textures.plaster(p("plaster"), px=1024, seed=14, base=(0.74, 0.74, 0.7), stains=0.5)
    textures.plaster(p("paint_upper"), px=1024, seed=15, base=(0.7, 0.72, 0.68), stains=0.3)
    textures.painted(p("paint_green"), base=(0.14, 0.26, 0.2), seed=16, grime=0.25)
    textures.painted(p("paint_board"), base=(0.1, 0.14, 0.22), seed=17, grime=0.15)

    K = Kit()
    K.tile_white = material("tile_white", tex=p("tile_white"), rough=0.15)
    K.tile_green = material("tile_green", tex=p("tile_green"), rough=0.15)
    K.cap = material("tile_cap", color=(0.025, 0.07, 0.045), rough=0.15)
    K.terrazzo = material("terrazzo", tex=p("terrazzo"), rough=0.4)
    K.ceiling = material("ceiling", tex=p("plaster"), rough=0.9)
    K.paint = material("paint_upper", tex=p("paint_upper"), rough=0.8)
    K.steel = material("steel_green", tex=p("paint_green"), rough=0.45)          # doors, board case, bin, frames
    K.iron = material("iron_dark", color=(0.02, 0.025, 0.022), rough=0.5)       # bench frames, brackets
    K.enamel = material("enamel", color=(0.62, 0.62, 0.6), rough=0.35)           # fluorescent fitting housing
    textures.tinted(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets",
                                 "lacquered_cherry_wood_Diffuse.jpg"), p("bench_wood"), (1.0, 0.8, 0.6), px=512)
    K.wood = material("bench_wood", tex=p("bench_wood"), rough=0.4)          # Poly Haven CC0, varnished lighter
    K.board = material("sign_board", tex=p("paint_board"), rough=0.6)
    K.sign_paint = material("sign_paint", color=(0.78, 0.76, 0.68), rough=0.6)
    K.dial = material("clock_dial", color=(0.8, 0.8, 0.76), rough=0.3)
    K.black = material("black", color=(0.012, 0.012, 0.012), rough=0.5)
    K.flap_case = material("flap_case", color=(0.008, 0.008, 0.008), rough=0.7)
    K.glass = material("wired_glass", color=(0.09, 0.11, 0.11), rough=0.1)
    # the window in a door: a light is on in the next room (dim amber, self-lit; the game leaves it as it is)
    textures.wired_glass(p("wired_glass"))
    K.glass_lit = material("wired_glass_lit", tex=p("wired_glass"), rough=0.3, unbaked=1, light=0.5)
    K.rubber = material("rubber", color=(0.03, 0.03, 0.03), rough=0.9)
    K.dark = material("void", color=(0.004, 0.004, 0.004), rough=1.0)
    K.tube = material("tube", color=(0.9, 0.95, 1.0), emit=((0.86, 0.94, 1.0), 6.0), unbaked=1, emissive=1)
    K.tube_off = material("tube_off", color=(0.55, 0.57, 0.58), rough=0.3)
    K.bulb_warm = material("bulb_warm", color=(1.0, 0.8, 0.55), emit=((1.0, 0.72, 0.42), 6.0), unbaked=1, emissive=1)
    atlas = glyph_atlas(os.path.join(tex, "flap_glyphs.png"))
    # the flaps are not baked (too small and too many for a lightmap): the game shows them at an even light level
    K.flap = material("flap_glyphs", tex=atlas, rough=0.35, unbaked=1, light=0.75)
    K.tex_dir = tex
    K.letters = Lettering(room)
    K.room = room
    K._tex = p
    return K


# ------------------------------------------------------------------ the split-flap glyph atlas

def glyph_atlas(path):
    """Render the flap letters (DIN Condensed, off-white on black) into one atlas with Eevee, in a scratch scene.
    Cell k of ATLAS_CHARS is column k % 8, row k // 8 from the TOP."""
    main = bpy.context.scene
    sc = bpy.data.scenes.new("glyph_atlas")
    w, h = ATLAS_PX
    cw, ch = 1.0, 1.0 * (h / ATLAS_ROWS) / (w / ATLAS_COLS)
    ink = bpy.data.materials.new("glyph_ink")
    ink.use_nodes = True
    nt = ink.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.82, 0.8, 0.72, 1)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs[0])
    font = bpy.data.fonts.load(FONT_BOARD, check_existing=True) if os.path.exists(FONT_BOARD) else None
    made = []
    for k, c in enumerate(ATLAS_CHARS):
        if c == " ":
            continue
        col, row = k % ATLAS_COLS, k // ATLAS_COLS
        cu = bpy.data.curves.new(f"glyph_{k}", "FONT")
        cu.body = c
        cu.size = ch * 0.92
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        if font:
            cu.font = font
        ob = bpy.data.objects.new(f"glyph_{k}", cu)
        ob.location = ((col + 0.5) * cw, -(row + 0.5) * ch + ch * 0.02, 0)
        cu.materials.append(ink)
        sc.collection.objects.link(ob)
        made.append(ob)
    cam_d = bpy.data.cameras.new("atlas_cam")
    cam_d.type = "ORTHO"
    cam_d.ortho_scale = ATLAS_COLS * cw
    cam = bpy.data.objects.new("atlas_cam", cam_d)
    cam.location = (ATLAS_COLS * cw / 2, -ATLAS_ROWS * ch / 2, 5)
    sc.collection.objects.link(cam)
    sc.camera = cam
    wd = bpy.data.worlds.new("atlas_world")
    wd.use_nodes = True
    bg = wd.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.012, 0.012, 0.012, 1)
    bg.inputs["Strength"].default_value = 1.0
    sc.world = wd
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)
    for ob in made:
        cu = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(cu)
    bpy.data.objects.remove(cam)
    bpy.data.scenes.remove(sc)
    bpy.data.worlds.remove(wd)
    bpy.data.materials.remove(ink)
    del main
    return path


def glyph_cell(c):
    """(u0, v0, u1, v1) of a character in the atlas (UV space, v up)."""
    k = ATLAS_CHARS.index(c if c in ATLAS_CHARS else " ")
    col, row = k % ATLAS_COLS, k // ATLAS_COLS
    du, dv = 1 / ATLAS_COLS, 1 / ATLAS_ROWS
    return col * du, 1 - (row + 1) * dv, (col + 1) * du, 1 - row * dv


# ------------------------------------------------------------------ the hall shell

def _wall_pieces(span, y0, y1, holes):
    """Rectangles covering [span] x [y0, y1] minus the holes (each (a0, a1, b0, b1)); simple column split."""
    cuts = sorted({span[0], span[1], *[c for h in holes for c in (h[0], h[1]) if span[0] < c < span[1]]})
    out = []
    for a0, a1 in zip(cuts, cuts[1:]):
        mid = (a0 + a1) / 2
        ys = [y0, y1]
        blocked = [h for h in holes if h[0] <= mid <= h[1] and h[2] < y1 and h[3] > y0]
        segs = [(y0, y1)]
        for h in blocked:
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
        del ys
        out += [(a0, a1, s0, s1) for s0, s1 in segs if s1 - s0 > 1e-4]
    return out


def wall(K, name, side, at, span, holes=(), t=0.1):
    """One tiled wall. side: 'back' (faces +z, at = z), 'front' (faces -z), 'left' (faces +x, at = x), 'right'.
    span = (a0, a1) along the wall (x for back/front, z for left/right). holes = [(a0, a1, y0, y1)].
    Bands: green tiles 0..GREEN_TOP, a dark green cap, white tiles to WHITE_TOP, painted plaster to the ceiling."""
    P = Parts()
    bands = [(0.0, GREEN_TOP, K.tile_green, 0.012), (GREEN_TOP, WHITE_TOP, K.tile_white, 0.0), (WHITE_TOP, H, K.paint, -0.005)]
    for bi, (y0, y1, mat, proud) in enumerate(bands):
        for k, (a0, a1, s0, s1) in enumerate(_wall_pieces(span, y0, y1, holes)):
            tt = t + proud
            if side in ("back", "front"):
                sgn = 1 if side == "back" else -1
                ob = box(f"{name}_{bi}_{k}", (a1 - a0, s1 - s0, tt), ((a0 + a1) / 2, (s0 + s1) / 2, at - sgn * t / 2 + sgn * proud / 2), mat)
            else:
                sgn = 1 if side == "left" else -1
                ob = box(f"{name}_{bi}_{k}", (tt, s1 - s0, a1 - a0), (at - sgn * t / 2 + sgn * proud / 2, (s0 + s1) / 2, (a0 + a1) / 2), mat)
            world_uvs(ob, {id(K.paint): 2.0, id(K.tile_green): GREEN_REPEAT}.get(id(mat), TILE_REPEAT))
            P.static.append(ob)
    # a dark skirting along the foot of the wall (not across holes)
    for k, (a0, a1, s0, s1) in enumerate(_wall_pieces(span, 0.0, 0.09, holes)):
        if side in ("back", "front"):
            sgn = 1 if side == "back" else -1
            ob = box(f"{name}_skirt{k}", (a1 - a0, 0.09, 0.02), ((a0 + a1) / 2, 0.045, at + sgn * 0.018), K.cap)
        else:
            sgn = 1 if side == "left" else -1
            ob = box(f"{name}_skirt{k}", (0.02, 0.09, a1 - a0), (at + sgn * 0.018, 0.045, (a0 + a1) / 2), K.cap)
        P.static.append(ob)
    # the bullnose cap on top of the green band (not across holes)
    for k, (a0, a1, s0, s1) in enumerate(_wall_pieces(span, GREEN_TOP - 0.02, GREEN_TOP + 0.02, holes)):
        if side in ("back", "front"):
            sgn = 1 if side == "back" else -1
            ob = bbox(f"{name}_cap{k}", (a1 - a0, 0.045, 0.035), ((a0 + a1) / 2, GREEN_TOP, at + sgn * 0.02), K.cap, 0.012, 2)
        else:
            sgn = 1 if side == "left" else -1
            ob = bbox(f"{name}_cap{k}", (0.035, 0.045, a1 - a0), (at + sgn * 0.02, GREEN_TOP, (a0 + a1) / 2), K.cap, 0.012, 2)
        P.static.append(ob)
    return P


def hall(K, x0, x1, z0, z1, back_holes=(), front_holes=(), left_holes=(), right_holes=()):
    """A tiled hall from x0..x1 and z0 (back) .. z1 (front): floor, ceiling and four walls with their holes."""
    P = Parts()
    t = 0.1
    fl = box("floor", (x1 - x0 + 0.2, t, z1 - z0 + 0.2), ((x0 + x1) / 2, -t / 2, (z0 + z1) / 2), K.terrazzo)
    world_uvs(fl, 1.0)
    ce = box("ceiling", (x1 - x0 + 0.2, t, z1 - z0 + 0.2), ((x0 + x1) / 2, H + t / 2, (z0 + z1) / 2), K.ceiling)
    world_uvs(ce, 2.0)
    P.static += [fl, ce]
    P += wall(K, "wall_back", "back", z0, (x0, x1), back_holes)
    P += wall(K, "wall_front", "front", z1, (x0, x1), front_holes)
    P += wall(K, "wall_left", "left", x0, (z0, z1), left_holes)
    P += wall(K, "wall_right", "right", x1, (z0, z1), right_holes)
    # a plaster cornice where the walls meet the ceiling
    for nm, size, at in [("cornice_b", (x1 - x0, 0.12, 0.08), ((x0 + x1) / 2, H - 0.06, z0 + 0.04)),
                         ("cornice_f", (x1 - x0, 0.12, 0.08), ((x0 + x1) / 2, H - 0.06, z1 - 0.04)),
                         ("cornice_l", (0.08, 0.12, z1 - z0), (x0 + 0.04, H - 0.06, (z0 + z1) / 2)),
                         ("cornice_r", (0.08, 0.12, z1 - z0), (x1 - 0.04, H - 0.06, (z0 + z1) / 2))]:
        ob = bbox(nm, size, at, K.paint, 0.02, 2)
        world_uvs(ob, 2.0)
        P.static.append(ob)
    return P


def pillar(K, name, x, z, w=0.6):
    """A square tiled pillar, green below and white above, painted to the ceiling."""
    P = Parts()
    for bi, (y0, y1, mat, extra) in enumerate([(0, GREEN_TOP, K.tile_green, 0.024), (GREEN_TOP, WHITE_TOP, K.tile_white, 0.0),
                                               (WHITE_TOP, H, K.paint, -0.01)]):
        ob = box(f"{name}_{bi}", (w + extra, y1 - y0, w + extra), (x, (y0 + y1) / 2, z), mat)
        world_uvs(ob, {id(K.paint): 2.0, id(K.tile_green): GREEN_REPEAT}.get(id(mat), TILE_REPEAT))
        P.static.append(ob)
    P.static.append(bbox(f"{name}_cap", (w + 0.06, 0.045, w + 0.06), (x, GREEN_TOP, z), K.cap, 0.012, 2))
    return P


# ------------------------------------------------------------------ light fittings

def fluorescent(K, lid, x, z, flicker=False, off=False, drop=0.45, length=1.25, rot_y=0.0, watts=55.0, spread=112.0,
                up=0.2, tint=(0.76, 0.88, 1.0)):
    """A twin-tube fluorescent fitting on two rods. The tubes (lamp_<id>_tube) are unbaked; the game makes them glow
    and flicker. The bake gets two area lights (unless off): one under the tubes (spread = how wide it throws, degrees;
    narrower makes pools of light on the floor) and a weak one over the housing for the ceiling (up = its share).
    Marker: lamp.<id>."""
    P = Parts()
    y = H - drop
    c, s = math.cos(rot_y), math.sin(rot_y)
    def at(dx, dy, dz):  # noqa: E306 - a local helper reads best next to its use
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    atmos.fixture(x, y, z, rot_y, length, on=not off, power=watts / 55.0)
    P.static.append(bbox(f"lamp_{lid}_housing", (length + 0.04, 0.06, 0.2), at(0, 0.03, 0), K.enamel, 0.008, 2, rot_y))
    P.static.append(bbox(f"lamp_{lid}_endl", (0.03, 0.05, 0.16), at(-length / 2, -0.02, 0), K.enamel, 0.004, 1, rot_y))
    P.static.append(bbox(f"lamp_{lid}_endr", (0.03, 0.05, 0.16), at(length / 2, -0.02, 0), K.enamel, 0.004, 1, rot_y))
    for k, dx in enumerate((-length * 0.35, length * 0.35)):
        rx, _, rz = at(dx, 0, 0)
        P.static.append(cylinder(f"lamp_{lid}_rod{k}", 0.005, drop, (rx, y + drop / 2, rz), K.iron, verts=8))
        P.static.append(cylinder(f"lamp_{lid}_rose{k}", 0.03, 0.015, (rx, H - 0.008, rz), K.enamel, verts=16))
    tubes = []
    for k, dz in enumerate((-0.045, 0.045)):
        tx, ty, tz = at(0, -0.03, dz)
        tb = cylinder(f"lamp_{lid}_tube{k}", 0.013, length - 0.06, (tx, ty, tz), K.tube_off if off else K.tube, axis="x", verts=12)
        tb.rotation_euler.z = rot_y
        tubes.append(tb)
    if off:                                   # a dead fitting: its tubes are just part of the furniture
        empty(f"lamp_{lid}_tube", at(0, -0.03, 0))
        P.detail.extend(tubes)
    else:                                     # both tubes in ONE mesh (one draw call), the node the lamp marker names
        bpy.context.view_layer.update()
        P.unbaked.append(join(tubes, f"lamp_{lid}_tube"))
    if not off:
        ld = bpy.data.lights.new(f"bake_{lid}", "AREA")
        ld.shape = "RECTANGLE"
        ld.size, ld.size_y = length - 0.1, 0.12
        ld.energy = watts
        ld.color = tint
        ld.spread = math.radians(spread)
        lo = bpy.data.objects.new(f"bake_{lid}", ld)
        lo.location = T(*at(0, -0.06, 0))
        lo.rotation_euler.z = rot_y
        link(lo)
        if up > 0:                            # the ceiling above an open fitting glows too
            lu = bpy.data.lights.new(f"bake_{lid}_up", "AREA")
            lu.shape = "RECTANGLE"
            lu.size, lu.size_y = length - 0.2, 0.1
            lu.energy = watts * up
            lu.color = tint
            uo = bpy.data.objects.new(f"bake_{lid}_up", lu)
            uo.location = T(*at(0, 0.09, 0))
            uo.rotation_euler = (math.pi, 0.0, rot_y)
            link(uo)
    marker("lamp", lid, at(0, -0.03, 0), mesh=f"lamp_{lid}_tube", flicker=int(flicker), state="off" if off else "on",
           w=length)
    return P


def warm_light(name, at, watts=60.0, radius=0.08):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy = watts
    ld.color = (1.0, 0.66, 0.36)
    ld.shadow_soft_size = radius
    lo = bpy.data.objects.new(name, ld)
    lo.location = T(*at)
    return link(lo)


def world(strength=0.6, color=(0.012, 0.014, 0.018)):
    wd = bpy.data.worlds.new("night")
    wd.use_nodes = True
    bg = wd.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*color, 1)
    bg.inputs["Strength"].default_value = strength
    bpy.context.scene.world = wd
    return wd


# ------------------------------------------------------------------ furniture

def bench(K, name, x, z, length=2.4, rot_y=0.0, back=True):
    """A station bench: varnished wooden slats on cast-iron side frames, seat 0.45 m high, back to 0.86 m.
    Faces +z when rot_y = 0. All fixed, so it goes to the detail set."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, dy, z - dx * s + dz * c)

    for k in range(5):                                  # seat slats, front to back
        dz = 0.19 - k * 0.095
        P.detail.append(bbox(f"{name}_seat{k}", (length, 0.024, 0.075), at(0, 0.45 - 0.012 - k * 0.004, dz), K.wood, 0.006, 2, rot_y))
    if back:
        for k in range(3):
            yy = 0.58 + k * 0.105
            dz = -0.21 - k * 0.025
            sl = bbox(f"{name}_back{k}", (length, 0.075, 0.022), at(0, yy, dz), K.wood, 0.006, 2, rot_y)
            P.detail.append(sl)
    n_frames = max(2, int(length / 1.1) + 1)
    for f in range(n_frames):
        dx = -length / 2 + 0.12 + f * (length - 0.24) / (n_frames - 1)
        P.detail += [
            bbox(f"{name}_leg_f{f}", (0.05, 0.43, 0.04), at(dx, 0.215, 0.16), K.iron, 0.008, 2, rot_y),
            bbox(f"{name}_leg_b{f}", (0.05, 0.43, 0.04), at(dx, 0.215, -0.17), K.iron, 0.008, 2, rot_y),
            bbox(f"{name}_rail{f}", (0.05, 0.04, 0.44), at(dx, 0.405, 0.0), K.iron, 0.008, 2, rot_y),
            bbox(f"{name}_foot{f}", (0.07, 0.03, 0.46), at(dx, 0.015, -0.005), K.iron, 0.008, 2, rot_y),
        ]
        if back:
            P.detail.append(bbox(f"{name}_upright{f}", (0.045, 0.5, 0.035), at(dx, 0.68, -0.235), K.iron, 0.008, 2, rot_y))
    P.detail.append(bbox(f"{name}_stretch", (length - 0.2, 0.03, 0.03), at(0, 0.12, -0.17), K.iron, 0.006, 1, rot_y))
    return P


def litter_bin(K, name, x, z):
    """A round painted-steel litter bin with a black rim and a dark inside."""
    P = Parts()
    P.detail.append(lathe(f"{name}_body", [(0.0, 0.0), (0.17, 0.0), (0.175, 0.02), (0.185, 0.62), (0.175, 0.62),
                                           (0.165, 0.05), (0.0, 0.05)], (x, 0, z), K.steel, 28))
    P.detail.append(lathe(f"{name}_rim", [(0.17, 0.6), (0.195, 0.605), (0.198, 0.64), (0.172, 0.645)], (x, 0, z), K.black, 28))
    P.detail.append(cylinder(f"{name}_inside", 0.16, 0.01, (x, 0.45, z), K.dark, verts=24))
    return P


def sign(K, name, x, y, z, w, h, zh, en, facing="z", arrow=""):
    """A painted sign board: dark blue-grey enamel, cream lettering (Chinese large, English small), a thin frame."""
    P = Parts()
    rot = {"z": 0.0, "x": math.pi / 2, "-x": -math.pi / 2, "-z": math.pi}[facing]
    c, s = math.cos(rot), math.sin(rot)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    P.detail.append(bbox(f"{name}_board", (w, h, 0.03), at(0, 0, 0), K.board, 0.008, 2, rot))
    P.detail.append(bbox(f"{name}_frame", (w + 0.03, h + 0.03, 0.02), at(0, 0, -0.008), K.iron, 0.006, 1, rot))
    lines = []
    if zh:
        lines.append(Line(zh + arrow, FONT_ZH, h * 0.42, 0, h * 0.12 if en else 0))
    if en:
        lines.append(Line(en, FONT_EN, h * 0.2, 0, -h * 0.27 if zh else 0))
    # the painted face: lettering baked into the room's lettering atlas (no text geometry)
    P.detail.append(K.letters.face(f"{name}_face", w - 0.012, h - 0.012, at(0, 0, 0.0155), lines, bg=SIGN_BG,
                                   ink=SIGN_INK, rot_y=rot))
    return P


def station_clock(K, x, y, z, r=0.32, time=(23, 59), cid="hall"):
    """A round station clock on the wall, facing +z: black rim, cream dial, 60 bars, two hands.
    The hands are separate nodes (clock_<cid>_hour, clock_<cid>_minute) pivoting at the centre about z; the game
    turns them (23:59 -> 00:00 at the finale). Marker clock.<cid>."""
    P = Parts()
    P.detail.append(lathe(f"clock_{cid}_case", [(0.0, -0.06), (r + 0.03, -0.06), (r + 0.045, -0.03), (r + 0.04, 0.02),
                                                 (r + 0.01, 0.03), (r, 0.0), (0.0, 0.0)], (x, y, z + 0.06), K.black, 48, axis="z"))
    P.detail.append(cylinder(f"clock_{cid}_dial", r, 0.006, (x, y, z + 0.063), K.dial, axis="z", verts=48))
    for k in range(60):
        a = k * math.tau / 60
        big = k % 5 == 0
        ln, wd = (0.075, 0.022) if big else (0.025, 0.007)
        rr = r - 0.02 - ln / 2
        tick = box(f"clock_{cid}_tick{k}", (wd, ln, 0.003), (x + math.sin(a) * rr, y + math.cos(a) * rr, z + 0.068), K.black)
        tick.rotation_euler.y = a
        P.detail.append(tick)
    hh, mm = time
    for nm, length, width, ang in [("hour", r * 0.55, 0.03, ((hh % 12) + mm / 60) / 12 * math.tau),
                                   ("minute", r * 0.82, 0.02, mm / 60 * math.tau)]:
        pivot = empty(f"clock_{cid}_{nm}", (x, y, z + 0.075 + (0.004 if nm == "minute" else 0)))
        hand = bbox(f"clock_{cid}_{nm}_hand", (width, length + 0.06, 0.004), (0, 0, 0), K.black, 0.002, 1)
        child(hand, pivot, (0, length / 2 - 0.03, 0))
        pivot.rotation_euler.y = ang                     # game: clockwise about +z
        hand.visible_shadow = False                      # the hands move: they leave no shadow in the lightmap
        hand.visible_diffuse = False
        P.dynamic.append(hand)
    P.detail.append(cylinder(f"clock_{cid}_boss", 0.012, 0.012, (x, y, z + 0.084), K.black, axis="z", verts=12))
    marker("clock", cid, (x, y, z + 0.08), hour=f"clock_{cid}_hour", minute=f"clock_{cid}_minute",
           time=f"{hh:02d}:{mm:02d}", axis="z", clockwise=1)
    return P


# ------------------------------------------------------------------ the doorway to the next room

def doorway(K, x, z_wall, to, w=1.1, h=2.3, ajar=0.45, corridor=3.0):
    """A steel-framed doorway in the back wall with a green steel door (wired-glass window, kick plate, push bar),
    standing a little open; a short tiled corridor behind it lit by a warm bulb from the next room.
    Nodes: door_hinge (pivot, rotate about y: + opens away from the player), door_leaf. Marker door.room<to>."""
    P = Parts()
    hl, hr = x - w / 2, x + w / 2
    P.static += [
        bbox("door_frame_top", (w + 0.16, 0.08, 0.16), (x, h + 0.04, z_wall + 0.01), K.steel, 0.01, 2),
        bbox("door_frame_l", (0.08, h, 0.16), (hl - 0.04, h / 2, z_wall + 0.01), K.steel, 0.01, 2),
        bbox("door_frame_r", (0.08, h, 0.16), (hr + 0.04, h / 2, z_wall + 0.01), K.steel, 0.01, 2),
        box("door_sill", (w, 0.012, 0.2), (x, 0.006, z_wall), K.iron),
    ]
    hinge = empty("door_hinge", (hl + 0.01, 0, z_wall - 0.03))
    lw = w - 0.02
    parts = [
        (bbox("door_leaf", (lw, h - 0.02, 0.045), (0, 0, 0), K.steel, 0.008, 2), (lw / 2, h / 2, 0)),
        (box("door_glass", (lw * 0.62, 0.7, 0.05), (0, 0, 0), K.glass_lit), (lw / 2, h * 0.7, 0)),
        (bbox("door_kick", (lw - 0.06, 0.25, 0.052), (0, 0, 0), K.iron, 0.004, 1), (lw / 2, 0.15, 0)),
        (bbox("door_bar", (lw * 0.6, 0.035, 0.035), (0, 0, 0), K.iron, 0.01, 2), (lw / 2, 1.0, 0.06)),
    ]
    for ob, local in parts:
        child(ob, hinge, local)
        P.dynamic.append(ob)
    hinge.rotation_euler.z = ajar
    hinge["ajar_rest"] = float(ajar)                     # bake.finish bakes the door shut (that is how the game shows it)
    # the corridor towards the next room
    zc0, zc1 = z_wall - 0.05, z_wall - corridor
    cor = [
        box("cor_floor", (w + 0.9, 0.1, corridor), (x, -0.05, (zc0 + zc1) / 2), K.terrazzo),
        box("cor_ceil", (w + 0.9, 0.1, corridor), (x, 2.9, (zc0 + zc1) / 2), K.ceiling),
    ]
    world_uvs(cor[0], 1.0)
    world_uvs(cor[1], 2.0)
    P.static += cor
    for side, sx in (("l", x - (w + 0.9) / 2), ("r", x + (w + 0.9) / 2)):
        P += wall(K, f"cor_{side}", "left" if side == "l" else "right", sx, (zc1, zc0))
    P += wall(K, "cor_end", "back", zc1, (x - (w + 0.9) / 2, x + (w + 0.9) / 2))
    P.unbaked.append(cylinder("cor_bulb", 0.05, 0.08, (x, 2.75, zc1 + 0.9), K.bulb_warm, verts=12))
    P.static.append(cylinder("cor_bulb_cap", 0.06, 0.1, (x, 2.84, zc1 + 0.9), K.iron, verts=12))
    warm_light("cor_light", (x, 2.6, zc1 + 0.9), 90.0)
    marker("door", f"room{to}", (x, 0.0, z_wall), look_at=(x, 0.0, z_wall - 2.0), leaf="door_hinge", to=int(to),
           open=1.5, rest=float(ajar), w=w, h=h)
    return P


# ------------------------------------------------------------------ the split-flap board

CELL_W, CELL_H, PITCH, ROW_PITCH = 0.2, 0.3, 0.23, 0.42
FLAP_T, FLAP_GAP = 0.004, 0.003


def _flap(name, mat, cx, cy, cz, top, ch):
    """One flap: a thin card whose front (+z) shows the top or bottom half of glyph ch in the atlas. Its origin is
    on the hinge (the cell's middle line), so the game flips it by turning it about x. All its UVs lie inside the
    glyph's atlas cell: to show another letter the game shifts every UV by (new cell - old cell)."""
    u0, v0, u1, v1 = glyph_cell(ch)
    vm = (v0 + v1) / 2
    hw, hh = CELL_W / 2, CELL_H / 2
    ya, yb = (FLAP_GAP / 2, hh) if top else (-hh, -FLAP_GAP / 2)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    corners = [(-hw, ya, 0), (hw, ya, 0), (hw, yb, 0), (-hw, yb, 0), (-hw, ya, FLAP_T), (hw, ya, FLAP_T), (hw, yb, FLAP_T), (-hw, yb, FLAP_T)]
    vs = [bm.verts.new(T(*c)) for c in corners]
    faces = [(4, 5, 6, 7), (3, 2, 1, 0), (0, 1, 5, 4), (2, 3, 7, 6), (0, 4, 7, 3), (1, 2, 6, 5)]
    blank = (u0 + (u1 - u0) * 0.03, v1 - (v1 - v0) * 0.03)
    for fi, f in enumerate(faces):
        face = bm.faces.new([vs[i] for i in f])
        for loop in face.loops:
            x, y, _ = corners[vs.index(loop.vert)]
            if fi == 0:                                       # the front
                u = u0 + (x + hw) / CELL_W * (u1 - u0)
                v = (vm + (y - ya) / (yb - ya) * (v1 - vm)) if top else (v0 + (y - ya) / (yb - ya) * (vm - v0))
                loop[uvl].uv = (u, v)
            else:
                loop[uvl].uv = blank
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    ob.location = T(cx, cy, cz)
    ob["glyph"] = ch
    return ob


def flap_row(K, rid, x_first, y, z_front, count, text):
    """count flap cells in a row, the first centred at x_first. Nodes flap_<rid>_c<k>_top / _bot. Marker flapRow.<rid>."""
    P = Parts()
    text = text.ljust(count)[:count]
    for k in range(count):
        cx = x_first + k * PITCH
        P.static.append(box(f"cell_{rid}_{k}", (CELL_W + 0.018, CELL_H + 0.02, 0.02), (cx, y, z_front - 0.006), K.flap_case))
        P.static.append(box(f"cell_{rid}_{k}_axle", (CELL_W + 0.012, 0.006, 0.008), (cx, y, z_front + FLAP_T + 0.004), K.black))
        for top in (True, False):
            P.unbaked.append(_flap(f"flap_{rid}_c{k}_{'top' if top else 'bot'}", K.flap, cx, y, z_front + 0.006, top, text[k]))
    marker("flapRow", rid, (x_first, y, z_front + 0.006), count=count, cell=[CELL_W, CELL_H], pitch=PITCH,
           prefix=f"flap_{rid}_c", text=text, atlas_chars=ATLAS_CHARS, atlas_cols=ATLAS_COLS, atlas_rows=ATLAS_ROWS,
           flip_axis="x")
    return P


def departure_board(K, cx, cy, z_wall, rows):
    """The mechanical departure board on the wall: a dark green steel case, a black face, a painted header
    (开往 TO · 开点 DEP), per row 8 destination flaps and 4 time flaps (HH:MM).
    rows = [(row_id, destination, 'HHMM')]. Returns Parts and the board's centre (for the focus shot)."""
    P = Parts()
    n = len(rows)
    dest_w = 8 * PITCH
    time_w = 4 * PITCH + 0.1
    gap = 0.32
    inner_w = dest_w + gap + time_w
    bw = inner_w + 0.36
    header = 0.3
    bh = header + n * ROW_PITCH + 0.06
    depth = 0.26
    zf = z_wall + depth
    P.static += [
        bbox("board_case", (bw, bh, depth), (cx, cy, z_wall + depth / 2), K.steel, 0.015, 3),
        box("board_face", (bw - 0.12, bh - header - 0.08, 0.01), (cx, cy - header / 2 + 0.02, zf + 0.004), K.flap_case),
        bbox("board_hood", (bw + 0.06, 0.05, 0.12), (cx, cy + bh / 2 + 0.02, zf - 0.04), K.steel, 0.01, 2),
        bbox("board_sill", (bw + 0.04, 0.035, 0.08), (cx, cy - bh / 2 - 0.01, zf - 0.02), K.steel, 0.01, 2),
    ]
    for k, sx in enumerate((-0.38, 0.38)):                                 # wall brackets under the case
        P.static.append(bbox(f"board_bracket{k}", (0.05, 0.3, depth), (cx + sx * bw, cy - bh / 2 - 0.15, z_wall + depth / 2), K.iron, 0.008, 2))
    x_dest0 = cx - inner_w / 2 + PITCH / 2
    x_time0 = cx - inner_w / 2 + dest_w + gap + PITCH / 2
    hy = cy + bh / 2 - header / 2 - 0.02
    # the painted header strip (one lettered face; its background is the case's green paint)
    hw = inner_w + 0.06
    hx0 = cx - hw / 2
    P.detail += [
        K.letters.face("board_head", hw, header - 0.03, (cx, hy + 0.01, zf + 0.002), [
            Line("开往", FONT_ZH, 0.13, x_dest0 - PITCH / 2 + 0.02 - hx0 - hw / 2, 0.03, "LEFT"),
            Line("DESTINATION", FONT_EN, 0.075, x_dest0 - PITCH / 2 + 0.33 - hx0 - hw / 2, 0.025, "LEFT"),
            Line("开点", FONT_ZH, 0.13, x_time0 - PITCH / 2 + 0.02 - hx0 - hw / 2, 0.03, "LEFT"),
            Line("DEPARTS", FONT_EN, 0.075, x_time0 - PITCH / 2 + 0.33 - hx0 - hw / 2, 0.025, "LEFT"),
        ], bg=STEEL_BG, ink=SIGN_INK, grime=0.1),
        box("board_head_rule", (inner_w, 0.008, 0.004), (cx, hy - 0.08, zf + 0.002), K.sign_paint),
    ]
    first_y = hy - 0.1 - ROW_PITCH / 2
    for r, (rid, dest, hhmm) in enumerate(rows):
        y = first_y - r * ROW_PITCH
        P += flap_row(K, rid, x_dest0, y, zf, 8, dest)
        tid = "t" + rid[1:] if rid.startswith("r") else rid + "t"
        tp = flap_row(K, tid, x_time0, y, zf, 4, hhmm)
        # the colon between HH and MM: shift the minutes right by 0.1 m
        for ob in tp.unbaked:
            if "_c2_" in ob.name or "_c3_" in ob.name:
                ob.location.x += 0.1
        for ob in tp.static:
            if ob.name.startswith((f"cell_{tid}_2", f"cell_{tid}_3")):
                ob.location.x += 0.1
        P += tp
        for dy in (0.05, -0.05):
            P.detail.append(box(f"board_colon_{rid}_{dy}", (0.022, 0.022, 0.006), (x_time0 + 1.5 * PITCH + 0.05, y + dy, zf + 0.013), K.sign_paint))
    mk = bpy.data.objects.get
    for r, (rid, _, _) in enumerate(rows):
        tid = "t" + rid[1:]
        m = mk(f"M.flapRow.{tid}")
        if m:
            m["gap_after"] = [1, 0.1]                     # cells after index 1 sit 0.1 m further right (the colon)
    return P, (cx, cy, zf)
