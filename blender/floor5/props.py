# props.py  -  Floor 5's props: the things on tables and walls that rooms 1-6 read or click (a stitched register, a 水牌
# message board, couplets), a lived-in cave interior, and yard dressing (water vat, firewood, a stone mill, a broom).
# Game axes, metres. Each builder returns kit.Parts.
import math

import tex5
from kit import FONT_ZH, INK, RED_PAPER, Parts, mesh, no_baked_shadow, point_light
from lib.geo import T, bbox, box, cylinder, lathe, material, world_uvs
from lib.lettering import Line, quad
from lib.markers import marker


def lantern_silk_material(K, name, char="孟", light=1.25):
    """Red silk with a black character on two sides (the family's lanterns), evenly lit (unbaked, light)."""
    path = K._tex(f"silk_{name}")
    a = tex5.char_alpha(char, 160, FONT_ZH, size=0.62)
    tex5.lantern_silk(path, char_alpha=tex5.lantern_wrap(a, 512))
    return material(name, tex=path, rough=0.9, unbaked=1, light=light)


# ------------------------------------------------------------------ the register (下人名册)

def register(K, rid, x, y, z, rot_y=0.0, page_w=0.18, page_h=0.26, title="下人名冊", sub="民國廿五年冬月立", seal="孟",
             cover=None, page_bg=(0.8, 0.76, 0.63), display_tex="paper", left_lines=None, rule_color=(0.55, 0.12, 0.08),
             display_prefix="display_"):
    """A stitched book (线装) lying open on a table, read from the side it faces (rot_y = 0: the reader stands at +z;
    the book's top is towards -z). Indigo paper covers, the pages a little domed towards the spine.
    The left page is printed: the title 下人名冊 and 民國廿五年 冬月 (baked lettering, real glyphs). The right page is
    the display (display.<rid>): its own mesh display_<rid> and blank paper material, a hair above the page, where the
    game writes the names and the ticks (5 columns, vertical, right to left).
    Returns Parts and dict(centre, right-page centre, the page's axes)."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    # covers (slightly larger than the pages), the text block's edges
    P.detail.append(bbox(f"{rid}_cover", (page_w * 2 + 0.03, 0.006, page_h + 0.016), at(0, 0.003, 0), cover or K.cover, 0.002, 1, rot_y))
    for k, sx in enumerate((-1, 1)):
        P.detail.append(bbox(f"{rid}_block{k}", (page_w - 0.004, 0.012, page_h - 0.004), at(sx * page_w / 2, 0.012, 0), K.paper, 0.003, 1, rot_y))
    # the left page: printed, its own texture at 3000 px/m (the room's lettering atlas is too coarse for 2 cm
    # characters), lying face up, its top towards -z; red rulings between the columns
    pw_, ph_ = page_w - 0.012, page_h - 0.012
    red = (0.5, 0.07, 0.05)
    col = (pw_ - 0.012) / 6                          # column width between the rulings; text sits in the columns
    if left_lines is not None:
        lines = left_lines(pw_, ph_, col)
    else:
        lines = [(ch, 0.021, 2.5 * col, 0.08 - 0.028 * k, None) for k, ch in enumerate(title)]
        lines += [(ch, 0.014, 1.5 * col, 0.085 - 0.017 * k - (0.006 if k > 4 else 0), None) for k, ch in enumerate(sub)]
        if seal:
            lines += [(seal, 0.016, -2.5 * col, -0.085, red)]
    rules = [-3 * col + k * col for k in range(7)]
    path = tex5.printed_page(K._tex(f"{rid}_leftpage"), pw_, ph_, lines, FONT_ZH, rules=rules, bg=page_bg,
                             rule_color=rule_color)
    lp = quad(f"{rid}_leftpage", pw_, ph_, at(-page_w / 2, 0.0185, 0), material(f"{rid}_leftpage", tex=path, rough=0.9),
              rot_y=rot_y, tilt=-math.pi / 2)
    P.detail.append(lp)
    # the right page = the display
    dm = material(f"{display_prefix}{rid}", tex=K._tex(display_tex), rough=0.9, drawn=1)
    rc = at(page_w / 2, 0.0187, 0)
    rp = quad(f"{display_prefix}{rid}", page_w - 0.012, page_h - 0.012, rc, dm, rot_y=rot_y, tilt=-math.pi / 2)
    no_baked_shadow(rp)
    P.dynamic.append(rp)
    # the stitching on the spine
    for k in range(4):
        P.detail.append(cylinder(f"{rid}_stitch{k}", 0.0015, 0.012, at(0, 0.019, -page_h / 2 + 0.03 + k * (page_h - 0.06) / 3),
                                 K.batten, axis="x", verts=4))
    up = (-s, 0.0, -c)            # the page's top direction (towards -z before turning)
    right = (c, 0.0, -s)
    return P, dict(right_page=rc, w=page_w - 0.012, h=page_h - 0.012, up=up, right=right)


def brush_and_ink(K, name, x, y, z, rot_y=0.0):
    """An ink stone with a frozen puddle of ink and a brush laid across a rest."""
    P = Parts()
    P.detail.append(bbox(f"{name}_stone", (0.1, 0.022, 0.15), (x, y + 0.011, z), K.iron, 0.006, 2, rot_y))
    P.detail.append(box(f"{name}_ink", (0.06, 0.002, 0.05), (x, y + 0.0225, z + 0.035), K.void, rot_y))
    br = cylinder(f"{name}_brush", 0.005, 0.2, (x + 0.09, y + 0.02, z - 0.02), K.brown, axis="z", verts=6)
    br.rotation_euler.z = rot_y + 0.35
    tip = lathe(f"{name}_tip", [(0.0, 0.0), (0.006, 0.006), (0.007, 0.02), (0.0, 0.035)], (0, 0, 0), K.void, 6, axis="z")
    tip.location = T(x + 0.09 + math.sin(rot_y + 0.35) * 0.115, y + 0.02, z - 0.02 + math.cos(rot_y + 0.35) * 0.115)
    tip.rotation_euler.z = rot_y + 0.35
    P.detail += [br, tip]
    return P


# ------------------------------------------------------------------ the 水牌 and the couplets on the gate

def shuipai(K, bid, at, w=0.26, h=0.46, rot_y=0.0, nudge_after=120):
    """水牌: a small lacquered message board (cream lacquer that ink wipes off, a black frame) hanging from a nail by a
    cord. The face is the display (display.<bid>): its own mesh display_<bid> and blank material; the game writes the
    steward's note there. The same face is the clue (clue.<bid>, nudge_after s). Returns Parts and the face's centre."""
    P = Parts()
    x, y, z = at
    c, s = math.cos(rot_y), math.sin(rot_y)
    nx, nz = s, c

    def off(dx, dy, dn):
        return (x + dx * c + dn * nx, y + dy, z - dx * s + dn * nz)

    P.detail.append(bbox(f"{bid}_frame", (w + 0.04, h + 0.04, 0.022), off(0, 0, 0.011), K.black, 0.006, 2, rot_y))
    P.detail.append(cylinder(f"{bid}_nail", 0.006, 0.03, off(0, h / 2 + 0.13, 0.012), K.iron, axis="z", verts=5))
    for k, sx in enumerate((-1, 1)):
        cd = cylinder(f"{bid}_cord{k}", 0.0025, 0.16, off(sx * w * 0.2, h / 2 + 0.07, 0.024), K.cord, verts=4)
        cd.rotation_euler.y = sx * 0.45
        P.detail.append(cd)
    dm = material(f"display_{bid}", tex=K._tex("lacquer_cream"), rough=0.4, drawn=1)
    face = quad(f"display_{bid}", w, h, off(0, 0, 0.0235), dm, rot_y=rot_y)
    no_baked_shadow(face)
    P.dynamic.append(face)
    fc = off(0, 0, 0.0235)
    normal = [round(nx, 4), 0.0, round(nz, 4)]
    marker("display", bid, fc, node=f"display_{bid}", w=w, h=h, normal=normal, writing="vertical",
           uv="0..1 over the face, u right, v up", note="the steward's note (水牌), drawn per PC: 冬至 戌时 X点全院出门 往车站接少爷 — 管家")
    marker("clue", bid, fc, node=f"display_{bid}", w=w, h=h, normal=normal, nudge_after=nudge_after,
           uv="0..1 over the face, u right, v up")
    return P, fc


def couplet(K, name, chars, at, rot_y=0.0, cell=0.15, w=0.22):
    """One vertical strip of a 对联: faded red paper, black brush characters top to bottom (real glyphs, baked)."""
    n = len(chars)
    h = cell * n + 0.12
    lines = [Line(ch, FONT_ZH, cell * 0.78, 0, h / 2 - 0.06 - cell * (k + 0.5)) for k, ch in enumerate(chars)]
    return K.letters.face(name, w, h, at, lines, bg=RED_PAPER, ink=INK, rot_y=rot_y, grime=0.4, tex="paper")


def lintel_text(K, name, text, at, rot_y=0.0, cell=0.15, h=0.22):
    """A 横批 over a gate: written right to left as in 1936 (the characters are given in reading order)."""
    w = cell * len(text) + 0.12
    rl = text[::-1]
    lines = [Line(ch, FONT_ZH, cell * 0.78, -w / 2 + 0.06 + cell * (k + 0.5), 0) for k, ch in enumerate(rl)]
    return K.letters.face(name, w, h, at, lines, bg=RED_PAPER, ink=INK, rot_y=rot_y, grime=0.4, tex="paper")


# ------------------------------------------------------------------ a cave room seen through its open door

def cave_interior(K, cid, cx, w, ys, zb, length=4.6, watts=30.0):
    """The inside of a cave room (窑洞): a lime-washed barrel vault, a beaten-earth floor, the 炕 across the back with a
    reed mat, a folded red quilt and a pillow, a low 炕桌, a stove (灶) by the door, a lamp in a wall niche (lit, warm).
    Only seen through the open door. Returns Parts and the 炕's top centre (for the steam)."""
    P = Parts()
    r = w / 2
    z0, z1 = zb - 0.04, zb - length
    n = 12
    verts, faces = [], []
    prof = [(cx - r, 0.0)] + [(cx + r * math.cos(math.pi - math.pi * k / n), ys + r * math.sin(math.pi - math.pi * k / n)) for k in range(n + 1)] + [(cx + r, 0.0)]
    for zz in (z0, z1):
        for (px, py) in prof:
            verts.append((px, py, zz))
    m = len(prof)
    for k in range(m - 1):
        faces.append([k, k + 1, m + k + 1, m + k])
    vault = mesh(f"cave_{cid}_vault", verts, faces, K.whitewash)
    for p in vault.data.polygons:                    # face inwards
        cc = p.center
        if p.normal.dot(T(cx, ys * 0.6, (z0 + z1) / 2) - cc) < 0:
            p.flip()
    vault.data.update()
    world_uvs(vault, 1.5)
    P.static.append(vault)
    end = mesh(f"cave_{cid}_end", [(px, py, z1) for (px, py) in prof], [list(range(m))], K.whitewash)
    for p in end.data.polygons:
        if p.normal.dot(T(0, 0, 1)) < 0:
            p.flip()
    end.data.update()
    world_uvs(end, 1.5)
    P.static.append(end)
    fl = box(f"cave_{cid}_infloor", (w, 0.05, length), (cx, -0.025, (z0 + z1) / 2), K.loess)
    world_uvs(fl, 2.0)
    P.static.append(fl)
    # the 炕 across the back
    kd = 1.7
    kang = box(f"cave_{cid}_kang", (w, 0.62, kd), (cx, 0.31, z1 + kd / 2), K.brick)
    world_uvs(kang, 1.0)
    P.detail.append(kang)
    P.detail.append(box(f"cave_{cid}_mat", (w - 0.04, 0.012, kd - 0.04), (cx, 0.626, z1 + kd / 2), K.wood))
    P.detail.append(bbox(f"cave_{cid}_kangedge", (w, 0.08, 0.1), (cx, 0.6, z1 + kd), K.brown, 0.01, 1))
    P.detail.append(bbox(f"cave_{cid}_quilt", (0.9, 0.16, 0.5), (cx + 0.3, 0.71, z1 + 0.35), K.quilt_red, 0.04, 3))
    P.detail.append(bbox(f"cave_{cid}_pillow", (0.4, 0.1, 0.2), (cx - 0.5, 0.68, z1 + 0.25), K.quilt, 0.03, 2))
    P.detail.append(bbox(f"cave_{cid}_kangtable", (0.6, 0.04, 0.4), (cx - 0.2, 0.92, z1 + 0.95), K.brown, 0.006, 1))
    for k, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        P.detail.append(box(f"cave_{cid}_ktleg{k}", (0.04, 0.26, 0.04), (cx - 0.2 + sx * 0.26, 0.76, z1 + 0.95 + sz * 0.16), K.brown))
    P.detail.append(lathe(f"cave_{cid}_bowl", [(0.0, 0.0), (0.035, 0.0), (0.06, 0.04), (0.056, 0.042), (0.0, 0.01)],
                          (cx - 0.1, 0.94, z1 + 1.0), K.whitewash, 12))
    # the stove by the door, its flue into the 炕
    stove = bbox(f"cave_{cid}_stove", (0.6, 0.6, 0.55), (cx + r - 0.35, 0.3, zb - 0.9), K.brick, 0.02, 2)
    world_uvs(stove, 1.0)
    P.detail.append(stove)
    P.detail.append(cylinder(f"cave_{cid}_pot", 0.2, 0.12, (cx + r - 0.35, 0.66, zb - 0.9), K.iron, verts=14))
    # a lamp in a niche on the side wall: a small flame and its light
    P.detail.append(box(f"cave_{cid}_niche", (0.06, 0.3, 0.3), (cx - r + 0.03, 1.4, z1 + 2.4), K.void))
    fl = lathe(f"cave_{cid}_flame", [(0.0, 0.0), (0.008, 0.004), (0.011, 0.014), (0.009, 0.028), (0.0, 0.045)],
               (cx - r + 0.12, 1.3, z1 + 2.4), K.flame, 8)
    P.unbaked.append(fl)
    point_light(f"cave_{cid}_lamp", (cx - r + 0.2, 1.35, z1 + 2.4), watts, color=(1.0, 0.58, 0.27), radius=0.06)
    point_light(f"cave_{cid}_fill", (cx, 2.2, zb - 1.4), watts * 0.35, color=(1.0, 0.62, 0.32), radius=0.3)
    return P, (cx, 0.75, z1 + kd / 2)


# ------------------------------------------------------------------ yard dressing

def water_vat(K, name, x, z, r=0.36, h=0.68):
    """A glazed dark water vat (水缸) with a wooden lid, snow on the lid."""
    P = Parts()
    P.detail.append(lathe(f"{name}_vat", [(0.0, 0.0), (r * 0.7, 0.0), (r * 0.95, h * 0.45), (r, h * 0.8), (r * 0.94, h), (r * 0.86, h),
                                          (r * 0.86, h * 0.95), (0.0, h * 0.95)], (x, 0, z), K.clay, 20))
    P.detail.append(cylinder(f"{name}_lid", r * 0.98, 0.035, (x, h + 0.017, z), K.wood, verts=20))
    P.detail.append(lathe(f"{name}_snow", [(0.0, 0.07), (r * 0.6, 0.06), (r * 0.9, 0.03), (r * 0.96, 0.0), (0.0, 0.0)],
                          (x, h + 0.035, z), K.snow, 20))
    return P


def firewood(K, name, x, z, length=1.8, rows=4, along="z", seed=2):
    """A stack of split firewood against a wall, snow on top."""
    import random
    rnd = random.Random(seed)
    P = Parts()
    logs = []
    for r_ in range(rows):
        n = 7 - r_
        for k in range(n):
            rr = rnd.uniform(0.05, 0.07)
            y = 0.07 + r_ * 0.12
            off = (k - (n - 1) / 2) * 0.14 + rnd.uniform(-0.02, 0.02)
            ln = 0.42 + rnd.uniform(-0.04, 0.04)
            if along == "z":
                lg = cylinder(f"{name}_log{r_}_{k}", rr, length * 0 + ln, (x + off, y, z), K.wood, axis="z", verts=6)
            else:
                lg = cylinder(f"{name}_log{r_}_{k}", rr, ln, (x, y, z + off), K.wood, axis="x", verts=6)
            logs.append(lg)
    P.detail += logs
    top = 0.07 + rows * 0.12
    P.detail.append(bbox(f"{name}_snow", (0.5 if along == "x" else 0.9, 0.06, 0.9 if along == "x" else 0.5), (x, top - 0.02, z), K.snow, 0.03, 3))
    return P


def stone_mill(K, name, x, z):
    """石磨: two millstones on a round stone table, snow on top."""
    P = Parts()
    P.detail.append(cylinder(f"{name}_table", 0.55, 0.12, (x, 0.5, z), K.stone, verts=24))
    P.detail.append(cylinder(f"{name}_foot", 0.35, 0.44, (x, 0.22, z), K.stone, verts=16))
    P.detail.append(cylinder(f"{name}_lower", 0.34, 0.14, (x, 0.63, z), K.stone, verts=24))
    P.detail.append(cylinder(f"{name}_upper", 0.33, 0.14, (x, 0.77, z), K.stone, verts=24))
    P.detail.append(lathe(f"{name}_snow", [(0.0, 0.08), (0.24, 0.07), (0.32, 0.03), (0.34, 0.0), (0.0, 0.0)], (x, 0.84, z), K.snow, 20))
    P.detail.append(lathe(f"{name}_snow2", [(0.36, 0.05), (0.5, 0.04), (0.56, 0.0), (0.36, 0.0)], (x, 0.56, z), K.snow, 24))
    P.detail.append(box(f"{name}_handle", (0.05, 0.05, 0.3), (x + 0.3, 0.8, z + 0.12), K.wood))
    return P


def broom(K, name, x, z, lean_to=(0.0, 0.0), y=0.0):
    """A bamboo broom (扫帚) leaning on a post."""
    P = Parts()
    h = 1.3
    st = cylinder(f"{name}_stick", 0.014, h, (x, y + h / 2, z), K.wood, verts=6)
    head = lathe(f"{name}_head", [(0.0, 0.0), (0.16, 0.0), (0.1, 0.32), (0.025, 0.42), (0.0, 0.42)], (x, y, z), K.wood, 8)
    st.rotation_euler.y = lean_to[0]
    st.rotation_euler.x = lean_to[1]
    head.rotation_euler.y = lean_to[0]
    head.rotation_euler.x = lean_to[1]
    head.scale = (1.0, 0.35, 1.0)
    P.detail += [st, head]
    return P

