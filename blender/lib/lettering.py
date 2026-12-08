# lettering.py  -  painted lettering as ONE texture per room instead of text geometry.
#
# Text meshes are expensive: room 1's eight signs were 26,900 triangles, a third of the frame in software GL. Here a
# room registers every painted face (a sign board's front, the departure board's header strip, a timetable's
# headings, a plate on a door) as a flat quad whose UVs span 0..1, with the lines to paint on it. At the end of the
# build, finish() packs all faces into one atlas (shelf packing, as many pixels per metre as fit in 1024 x 1024),
# renders the lines with Eevee in a scratch scene (white text on a transparent film), composites them in numpy
# over each face's background (base colour, a little unevenness, dirt), saves <out>/tex/<room>_lettering.png and
# moves every face's UVs into its cell. The faces share one material, 'lettering', and are baked like the rest.
#
#   L = Lettering("room1")
#   face = L.face("sign_tickets_face", w, h, at, rot_y=..., bg=(...), ink=(...),
#                 lines=[Line("售票处", FONT_ZH, size=0.15, y=0.04), Line("TICKETS", FONT_EN, size=0.07, y=-0.1)])
#   ...build the rest...
#   L.finish(tex_dir)            # before the bake
#
# Sizes and positions in a Line are metres on the face, from its centre (x right, y up). align: LEFT|CENTER|RIGHT.
# A line wider than the face (less a margin) is scaled down to fit.
import os
from dataclasses import dataclass

import bmesh
import bpy
import numpy as np

from lib import textures
from lib.geo import T, link, material


@dataclass
class Line:
    text: str
    font: str = ""
    size: float = 0.1          # cap / character height in metres (the font size)
    x: float = 0.0
    y: float = 0.0
    align: str = "CENTER"
    ink: tuple = None          # None: the face's ink


def quad(name, w, h, at, mat, rot_y=0.0, tilt=0.0, uv=(0.0, 0.0, 1.0, 1.0)):
    """A flat w x h quad facing game +z (before turning), centre at `at`. tilt turns it about game x first
    (tilt = -pi/2 lies it face up, its top away from the player), then rot_y about the vertical.
    UVs: u along the width, v up the height, over the rectangle uv = (u0, v0, u1, v1)."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    hw, hh = w / 2, h / 2
    vs = [bm.verts.new(T(x, y, 0.0)) for x, y in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh))]
    f = bm.faces.new(vs)
    u0, v0, u1, v1 = uv
    for loop, (u, v) in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
        loop[uvl].uv = (u, v)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if mat is not None:
        me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    ob.location = T(*at)
    ob.rotation_euler = (tilt, 0.0, rot_y)
    return ob


class Lettering:
    def __init__(self, room):
        self.room = room
        self.faces = []            # (object, w, h, lines, bg, ink, grime, tex)
        self.mat = None

    def face(self, name, w, h, at, lines, bg=(0.1, 0.14, 0.22), ink=(0.78, 0.76, 0.68), rot_y=0.0, tilt=0.0,
             grime=0.15, tex=None):
        """Register a painted face. tex: 'paper' or 'card' for paper-like grain instead of painted steel."""
        ob = quad(name, w, h, at, None, rot_y, tilt)
        self.faces.append((ob, w, h, list(lines), bg, ink, grime, tex))
        return ob

    # ---------------------------------------------------------------- packing

    def _pack(self, px, pad):
        """Shelf-pack every face at the highest density (px per metre) that fits. Returns density, [(x, y, w, h)]
        in pixels (y from the top)."""
        dens = 420.0
        while dens > 20:
            boxes, x, y, shelf = [], pad, pad, 0
            order = sorted(range(len(self.faces)), key=lambda i: -self.faces[i][2])
            placed = [None] * len(self.faces)
            ok = True
            for i in order:
                _, w, h, *_ = self.faces[i]
                bw, bh = max(8, int(round(w * dens))), max(8, int(round(h * dens)))
                if bw + 2 * pad > px:
                    ok = False
                    break
                if x + bw + pad > px:
                    x, y, shelf = pad, y + shelf + 2 * pad, 0
                if y + bh + pad > px:
                    ok = False
                    break
                placed[i] = (x, y, bw, bh)
                x += bw + 2 * pad
                shelf = max(shelf, bh)
            if ok:
                return dens, placed
            dens *= 0.93
            del boxes
        raise SystemExit(f"{self.room}: lettering does not fit in {px} px")

    # ---------------------------------------------------------------- render

    def _render_text(self, px, dens, placed, path):
        """White text on a transparent film, every line at its place; returns (px, px) alpha (row 0 at the top)."""
        texts = []
        for (ob, w, h, lines, *_), (bx, by, bw, bh) in zip(self.faces, placed):
            sx, sy = bw / w, bh / h                  # px per metre on this face (equal up to rounding)
            for ln in lines:
                if not ln.text.strip():
                    continue
                if ln.align == "LEFT":
                    room = w / 2 - ln.x - w * 0.03
                elif ln.align == "RIGHT":
                    room = w / 2 + ln.x - w * 0.03
                else:
                    room = w * 0.94 - abs(ln.x) * 2
                texts.append(dict(text=ln.text, font=ln.font, size=ln.size * sy, align=ln.align,
                                  cx=bx + bw / 2 + ln.x * sx, cy=by + bh / 2 - ln.y * sy, maxw=max(room, 0.01) * sx))
        return render_alpha(px, px, texts, path)

    def finish(self, tex_dir, px=1024, pad=4, seed=31):
        """Pack, paint and save the atlas; give every face the 'lettering' material and its UVs. Returns the material
        (None when the room has no lettering)."""
        if not self.faces:
            return None
        os.makedirs(tex_dir, exist_ok=True)
        dens, placed = self._pack(px, pad)
        path = os.path.join(tex_dir, f"{self.room}_lettering.png")
        alpha = self._render_text(px, dens, placed, path + ".alpha.png")
        rng = np.random.default_rng(seed)
        col = np.full((px, px, 3), 0.5, dtype=np.float64)
        n1 = textures.noise(px, px / 24, rng)
        n2 = textures.noise(px, px / 6, rng)
        n3 = textures.noise(px, px / 90, rng)
        inkmap = np.zeros((px, px, 3))
        for (ob, w, h, lines, bg, ink, grime, tex), (bx, by, bw, bh) in zip(self.faces, placed):
            y0, y1, x0, x1 = max(0, by - pad), min(px, by + bh + pad), max(0, bx - pad), min(px, bx + bw + pad)
            sl = (slice(y0, y1), slice(x0, x1))
            base = np.array(bg)[None, None, :]
            if tex in ("paper", "card"):
                c = base * (1 + n3[sl][..., None] * 0.035 + n1[sl][..., None] * 0.02)
            else:
                c = base * (1 + n1[sl][..., None] * 0.05)
            dirt = np.clip(n2[sl], 0, 1) ** 1.5 * grime
            c = c * (1 - dirt[..., None] * np.array([0.25, 0.27, 0.32]))
            # darker towards the bottom edge (dust and hands) and a faint edge shadow
            yy = np.linspace(0, 1, y1 - y0)[:, None]
            c = c * (1 - (yy ** 4) * grime * 0.5)[..., None]
            col[sl] = c
            inkmap[sl] = np.array(ink)[None, None, :] * (1 - np.clip(n2[sl], 0, 1)[..., None] * grime * 0.4)
            # per-line ink colours
            for ln in lines:
                if ln.ink is not None:
                    sx, sy = bw / w, bh / h
                    cy = by + bh / 2 - ln.y * sy
                    hh = ln.size * sy * 0.75
                    ly0, ly1 = int(max(y0, cy - hh)), int(min(y1, cy + hh))
                    inkmap[ly0:ly1, x0:x1] = np.array(ln.ink)[None, None, :]
        a = alpha[..., None]
        col = col * (1 - a) + inkmap * a
        textures.save(col, path)
        self.mat = material(f"lettering_{self.room}", tex=path, rough=0.6)
        self.mat["lettering"] = 1
        for (ob, w, h, *_), (bx, by, bw, bh) in zip(self.faces, placed):
            me = ob.data
            me.materials.clear()
            me.materials.append(self.mat)
            uvl = me.uv_layers["UVMap"]
            for d in uvl.data:
                u, v = d.uv
                uu = (bx + 0.5 + u * (bw - 1)) / px
                vv = 1 - (by + 0.5 + (1 - v) * (bh - 1)) / px
                d.uv = (uu, vv)
        print(f"LETTERING {self.room}: {len(self.faces)} faces at {dens:.0f} px/m -> {path}")
        return self.mat


def render_alpha(pw, ph, texts, path, samples=16):
    """Render white text on a transparent film with Eevee in a scratch scene and return its alpha as a (ph, pw)
    array, row 0 at the top. texts: dicts with text, font, size (px, the font size), cx, cy (px from the top left),
    align (LEFT|CENTER|RIGHT), maxw (px; a wider line is scaled down), optional sx (horizontal stretch)."""
    sc = bpy.data.scenes.new("lettering")
    main = bpy.context.scene
    ink = bpy.data.materials.new("lettering_ink")
    ink.use_nodes = True
    nt = ink.node_tree
    nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (1, 1, 1, 1)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(em.outputs[0], out.inputs[0])
    made = []
    u = 100.0                                   # scene units are px / 100
    for k, t in enumerate(texts):
        cu = bpy.data.curves.new(f"lt_{k}", "FONT")
        cu.body = t["text"]
        cu.size = t["size"] / u
        cu.align_x = t.get("align", "CENTER")
        cu.align_y = "CENTER"
        f = t.get("font")
        if f and os.path.exists(f):
            cu.font = bpy.data.fonts.load(f, check_existing=True)
        cu.materials.append(ink)
        ob = bpy.data.objects.new(f"lt_{k}", cu)
        main.collection.objects.link(ob)        # measure it in the main scene's depsgraph
        bpy.context.view_layer.update()
        width = ob.dimensions.x * u
        if t.get("maxw") and width > t["maxw"]:
            cu.size *= t["maxw"] / width
        main.collection.objects.unlink(ob)
        sc.collection.objects.link(ob)
        ob.location = (t["cx"] / u, -t["cy"] / u, 0)
        ob.scale.x = t.get("sx", 1.0)
        made.append(ob)
    cam_d = bpy.data.cameras.new("lettering_cam")
    cam_d.type = "ORTHO"
    cam_d.ortho_scale = max(pw, ph) / u
    cam = bpy.data.objects.new("lettering_cam", cam_d)
    cam.location = (pw / u / 2, -ph / u / 2, 5)
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = samples
    sc.render.resolution_x, sc.render.resolution_y = pw, ph
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)
    img = bpy.data.images.load(path, check_existing=False)
    a = np.empty(pw * ph * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    alpha = a.reshape(ph, pw, 4)[::-1, :, 3].copy()
    for ob in made:
        cu = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(cu)
    bpy.data.objects.remove(cam)
    bpy.data.cameras.remove(cam_d)
    bpy.data.scenes.remove(sc)
    bpy.data.materials.remove(ink)
    os.remove(path)
    return alpha


def glyph_atlas(path, chars, cols, rows, size, font, bg, ink, scale=0.8, sx=1.0, lit=None, grime=0.1, seed=41,
                paper=False, jitter=0.0):
    """A glyph atlas for a row of letter cells (display role): cell k of chars is column k % cols, row k // cols from
    the TOP. size = (w, h) px. lit = (bg, ink, glow): a second bank of `rows` rows below, the same glyphs lit (the
    game moves a cell's UVs down by `rows` rows to light it). jitter: per-glyph random tilt/offset (handwriting)."""
    w, h = size
    banks = 2 if lit else 1
    cw, ch = w / cols, h / (rows * banks)
    rng = np.random.default_rng(seed)
    texts = []
    for b in range(banks):
        for k, c in enumerate(chars):
            if c == " ":
                continue
            col, row = k % cols, k // cols + b * rows
            dx, dy = (rng.uniform(-1, 1) * jitter * cw * 0.08, rng.uniform(-1, 1) * jitter * ch * 0.06) if jitter else (0, 0)
            texts.append(dict(text=c, font=font, size=ch * scale, cx=(col + 0.5) * cw + dx, cy=(row + 0.5) * ch + dy,
                              align="CENTER", maxw=cw * 0.9, sx=sx))
    alpha = render_alpha(w, h, texts, path + ".alpha.png")
    n1 = textures.noise(max(w, h), max(w, h) / 20, rng)[:h, :w]
    n2 = textures.noise(max(w, h), max(w, h) / 60, rng)[:h, :w]
    col = np.zeros((h, w, 3))
    inkm = np.zeros((h, w, 3))
    for b in range(banks):
        y0, y1 = int(round(b * rows * ch)), int(round((b + 1) * rows * ch))
        bgc, inkc = (bg, ink) if b == 0 else (lit[0], lit[1])
        sl = slice(y0, y1)
        col[sl] = np.array(bgc)[None, None, :] * (1 + n1[sl][..., None] * (0.06 if paper else 0.04) + n2[sl][..., None] * (0.04 if paper else 0.0))
        col[sl] *= 1 - np.clip(n1[sl], 0, 1)[..., None] ** 2 * grime
        inkm[sl] = np.array(inkc)[None, None, :]
    a = alpha[..., None]
    if lit:
        # a soft glow round the lit letters (light bleeding through the glass)
        y0 = int(round(rows * ch))
        g = alpha[y0:].copy()
        for _ in range(3):
            g = (g + np.roll(g, 3, 0) + np.roll(g, -3, 0) + np.roll(g, 3, 1) + np.roll(g, -3, 1)) / 5
        col[y0:] += np.array(lit[1])[None, None, :] * g[..., None] * lit[2]
    out = col * (1 - a) + inkm * a
    return textures.save(out, path)


def tri_count(objs):
    return sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == "MESH")

