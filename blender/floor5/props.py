# props.py  -  Floor 5's props: the things on tables and walls that rooms 1-6 read or click (a stitched register, a 水牌
# message board, couplets), a lived-in cave interior, and yard dressing (water vat, firewood, a stone mill, a broom).
# Game axes, metres. Each builder returns kit.Parts.
import math
import os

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


def couplet(K, name, chars, at, rot_y=0.0, cell=0.15, w=0.22, bg=None, ink=None):
    """One vertical strip of a 对联: faded red paper, black brush characters top to bottom (real glyphs, baked)."""
    n = len(chars)
    h = cell * n + 0.12
    lines = [Line(ch, FONT_ZH, cell * 0.78, 0, h / 2 - 0.06 - cell * (k + 0.5)) for k, ch in enumerate(chars)]
    return K.letters.face(name, w, h, at, lines, bg=bg or RED_PAPER, ink=ink or INK, rot_y=rot_y, grime=0.4, tex="paper")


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



# ------------------------------------------------------------------ furniture for rooms 1, 2, 3, 6

def chair(K, name, x, y, z, rot_y=0.0, seat=0.46, w=0.48, d=0.44, back=0.55, parts=None):
    """官帽椅-like armless chair (灯挂椅): square legs, a seat frame with a woven seat, a tall curved back splat.
    Faces +z before rot_y. Returns a list of objects (the caller joins or adds them)."""
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    ob = []
    ob.append(bbox(f"{name}_seat", (w, 0.04, d), at(0, seat - 0.02, 0), K.brown, 0.006, 1, rot_y))
    for k, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        hh = seat + (back if sz < 0 else 0.0)
        ob.append(bbox(f"{name}_leg{k}", (0.035, hh, 0.035), at(sx * (w / 2 - 0.03), hh / 2, sz * (d / 2 - 0.03)), K.brown, 0.004, 1, rot_y))
    ob.append(bbox(f"{name}_crest", (w + 0.08, 0.05, 0.05), at(0, seat + back + 0.01, -(d / 2 - 0.03)), K.brown, 0.01, 2, rot_y))
    ob.append(bbox(f"{name}_splat", (0.16, back - 0.06, 0.02), at(0, seat + back / 2, -(d / 2 - 0.03)), K.brown, 0.004, 1, rot_y))
    for k, sx in enumerate((-1, 1)):
        ob.append(bbox(f"{name}_rail{k}", (0.025, 0.025, d - 0.06), at(sx * (w / 2 - 0.03), 0.16, 0), K.brown, 0.003, 1, rot_y))
    ob.append(bbox(f"{name}_front", (w - 0.06, 0.03, 0.025), at(0, 0.12, d / 2 - 0.03), K.brown, 0.003, 1, rot_y))
    return ob


def shelf(K, name, x, z, w=1.2, d=0.35, h=1.9, rot_y=0.0, rows=4, books=True, seed=5):
    """An open shelf (书架) of dark wood with stacks of stitched ledgers (线装账本) lying flat, spines out.
    Faces +z before rot_y. Returns Parts (detail)."""
    import random
    rnd = random.Random(seed)
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, dy, z - dx * s + dz * c)

    for k, sx in enumerate((-1, 1)):
        P.detail.append(bbox(f"{name}_side{k}", (0.04, h, d), at(sx * (w / 2 - 0.02), h / 2, 0), K.brown, 0.004, 1, rot_y))
    P.detail.append(bbox(f"{name}_back", (w, h, 0.02), at(0, h / 2, -d / 2 + 0.01), K.wood, 0.002, 1, rot_y))
    covers = [K.cover, mat_cache(K, "cover_brown", color=(0.2, 0.13, 0.07), rough=0.8),
              mat_cache(K, "cover_grey", color=(0.16, 0.16, 0.15), rough=0.8)]
    edges = [mat_cache(K, "paper_edge", color=(0.42, 0.37, 0.28), rough=0.9),
             mat_cache(K, "paper_edge2", color=(0.34, 0.3, 0.23), rough=0.9)]
    for r in range(rows + 1):
        yy = 0.08 + r * (h - 0.12) / rows
        P.detail.append(bbox(f"{name}_board{r}", (w - 0.06, 0.025, d - 0.02), at(0, yy, 0.0), K.brown, 0.003, 1, rot_y))
        if not books or r == rows:
            continue
        xx = -w / 2 + 0.08
        k = 0
        while xx < w / 2 - 0.2:
            bw = rnd.uniform(0.17, 0.24)
            n = rnd.randint(3, 9)
            th = 0.018
            stack = bbox(f"{name}_stack{r}_{k}", (bw, n * th, d * 0.75), at(xx + bw / 2, yy + 0.0125 + n * th / 2, 0.02),
                         edges[k % 2], 0.003, 1, rot_y)
            P.detail.append(stack)
            P.detail.append(bbox(f"{name}_cov{r}_{k}", (bw + 0.004, 0.006, d * 0.75 + 0.004),
                                 at(xx + bw / 2, yy + 0.0125 + n * th + 0.003, 0.02), covers[k % 3], 0.002, 1, rot_y))
            xx += bw + rnd.uniform(0.02, 0.06)
            k += 1
    return P


def mat_cache(K, key, **kw):
    from kit import mat
    return mat(K, key, **kw)


# ------------------------------------------------------------------ the 账房: abacus, brass strip, strongbox

def _bead_ring(verts, faces, cx, rr, bt, seg=10):
    """One abacus bead (a bicone, axis along local x) centred at x = cx: rings of (offset, radius)."""
    prof = [(-bt / 2, rr * 0.38), (-bt * 0.2, rr * 0.9), (0.0, rr), (bt * 0.2, rr * 0.9), (bt / 2, rr * 0.38)]
    b = len(verts)
    for (ox, r) in prof:
        for k in range(seg):
            a = math.tau * k / seg
            verts.append((cx + ox, r * math.cos(a), r * math.sin(a)))
    for i in range(len(prof) - 1):
        for k in range(seg):
            j = (k + 1) % seg
            faces.append([b + i * seg + k, b + i * seg + j, b + (i + 1) * seg + j, b + (i + 1) * seg + k])
    faces.append([b + k for k in range(seg)][::-1])
    faces.append([b + (len(prof) - 1) * seg + k for k in range(seg)])


def abacus(K, name, x, y, z, rot_y=0.0, rods=11, pitch=0.034, inner=0.22, live=5, live_prefix="rod", strip=True):
    """算盘 lying on a table, read from +z (before rot_y): a dark frame with a wide near bar (the brass strip is nailed
    on it), a beam (梁) across, `rods` rods each with 2 upper and 5 lower beads at rest (upper beads against the far
    bar, lower against the near bar: every rod reads 0).
    The `live` rightmost rods are the game's: each rod's 7 beads are ONE object abacus_<rodK> (K = 1 leftmost of them ..
    live = units), its origin at the rod's centre, its local +X along the rod towards the far bar (the upper deck),
    marker abacus.<rodK> with beads 7, step (the bead spacing), rest_x (the 7 beads' centres in local x: lower 0-4
    from the near end, upper 5-6), beam_x (the beam's local x), place (10^n). Other rods' beads are baked furniture.
    Returns Parts and info (frame size, the strip's centre, the near bar)."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    W = rods * pitch + 0.03
    fb, nb = 0.022, 0.062                                  # far and near bar widths (z)
    D = inner + fb + nb
    fz = -D / 2 + fb / 2                                   # far bar centre (local z)
    nzc = D / 2 - nb / 2
    zin0, zin1 = -D / 2 + fb, D / 2 - nb                   # the rods' span (local z)
    beam_z = zin0 + inner * 2 / 7
    hgt = 0.028
    wood = mat_cache(K, "abacus_wood", color=(0.08, 0.045, 0.025), rough=0.5)
    beadm = mat_cache(K, "abacus_bead", color=(0.12, 0.06, 0.03), rough=0.35)
    fr = [bbox(f"{name}_far", (W, hgt, fb), at(0, hgt / 2, fz), wood, 0.004, 1, rot_y),
          bbox(f"{name}_near", (W, hgt, nb), at(0, hgt / 2, nzc), wood, 0.004, 1, rot_y),
          bbox(f"{name}_beam", (W - 0.02, hgt * 0.8, 0.012), at(0, hgt / 2, beam_z), wood, 0.002, 1, rot_y)]
    for k, sx in enumerate((-1, 1)):
        fr.append(bbox(f"{name}_side{k}", (0.015, hgt, D), at(sx * (W / 2 - 0.0075), hgt / 2, 0), wood, 0.003, 1, rot_y))
    P.detail += fr
    rr, bt = pitch * 0.42, 0.0125
    rest_lower = [zin1 - bt / 2 - k * bt for k in range(5)]         # local z of the lower beads (near end first)
    rest_upper = [zin0 + bt / 2 + k * bt for k in range(2)]
    static_v, static_f = [], []
    rod_y = hgt * 0.55
    info_rods = []
    for r in range(rods):
        dx = -W / 2 + 0.015 + pitch * (r + 0.5)
        rod = cylinder(f"{name}_rod{r}", 0.0018, inner, at(dx, rod_y, (zin0 + zin1) / 2), K.brass, axis="z", verts=4)
        rod.rotation_euler.z = rot_y
        P.detail.append(rod)
        li = r - (rods - live)
        if li < 0:
            v0 = len(static_v)
            vv, ff = [], []
            for zz in rest_lower + rest_upper:
                _bead_ring(vv, ff, zz, rr, bt)
            # local (x along the rod = game -z before rot_y) -> game
            for (lx, ly, lz) in vv:
                gx, gy, gz = at(dx + ly * 0 + lz, rod_y + ly, lx)
                static_v.append((gx, gy, gz))
            static_f += [[i + v0 for i in f] for f in ff]
            continue
        # a live rod: its own object; local +X runs towards the far bar (game -z before rot_y)
        vv, ff = [], []
        xs = [-zz for zz in rest_lower] + [-zz for zz in rest_upper]       # local x = -(local z)
        for xx in xs:
            _bead_ring(vv, ff, xx, rr, bt)
        rid = f"{live_prefix}{li + 1}"
        ob = kit_mesh(f"abacus_{rid}", vv, ff, beadm)
        centre = at(dx, rod_y, 0.0)
        ob.location = T(*centre)
        dirx, dirz = -s * 1.0, -c * 1.0                   # game direction of local +X: (0, 0, -1) turned by rot_y
        ob.rotation_euler.z = math.atan2(-dirz, dirx)
        from kit import no_baked_shadow, hang_from
        no_baked_shadow(ob)
        P.dynamic.append(ob)
        mk = marker("abacus", rid, centre, node=f"abacus_{rid}", beads=7, upper=2, lower=5, step=bt,
                    rest_x=[round(v, 5) for v in xs], beam_x=round(-beam_z, 5), axis="x", place=10 ** (live - 1 - li),
                    dir=[round(dirx, 4), 0.0, round(dirz, 4)],
                    note="local +X runs along the rod towards the beam and the upper deck; beads 0-4 are the lower "
                         "deck (0 nearest the reader), 5-6 the upper; slide a bead by multiples of step along local X; "
                         "find a bead's vertices by their local x nearest its rest_x")
        mk.rotation_euler.z = ob.rotation_euler.z
        mk.rotation_mode = "XYZ"
        hang_from(ob, mk)
        info_rods.append(rid)
    if static_v:
        P.detail.append(kit_mesh(f"{name}_beads", static_v, static_f, beadm))
    strip_c = at(0, hgt + 0.0012, nzc)
    return P, dict(W=W, D=D, strip=strip_c, near_w=nb, rot_y=rot_y, rods=info_rods)


def kit_mesh(name, verts, faces, m):
    from kit import mesh, _fix_normals
    ob = mesh(name, verts, faces, m, smooth=True)
    _fix_normals(ob)
    return ob


def suzhou_strip(K, name, at, w, h, rot_y=0.0):
    """The brass strip nailed to the abacus: 0 1 2 ... 9 engraved over 〇〡〢〣〤〥〦〧〨〩 (苏州码子), ten columns, read
    from +z (lying face up, its top away from the reader). Its own texture at 6000 px/m so every stroke is sharp in
    the close-up; four nail heads. Returns the quad and the nails."""
    from kit import FONT_ZH_SANS
    digits = "0123456789"
    su = "〇〡〢〣〤〥〦〧〨〩"
    cw = (w - 0.016) / 10
    lines = []
    for k in range(10):
        cx = -w / 2 + 0.008 + cw * (k + 0.5)
        lines.append((digits[k], h * 0.3, cx, h * 0.2, None, FONT_ZH))
        lines.append((su[k], h * 0.36, cx, -h * 0.2, None, FONT_ZH_SANS))
    rules = [-w / 2 + 0.008 + cw * k for k in range(1, 10)]
    path = tex5.printed_page(K._tex(f"{name}_tex"), w, h, lines, FONT_ZH, bg=(0.66, 0.5, 0.24), ink=(0.12, 0.07, 0.03),
                             dens=min(6000.0, 2040.0 / w), rules=rules, rule_color=(0.4, 0.28, 0.12), hrules=[0.0], edge=0.25, grain=1.6)
    q = quad(name, w, h, at, material(name, tex=path, rough=0.4), rot_y=rot_y, tilt=-math.pi / 2)
    c, s = math.cos(rot_y), math.sin(rot_y)
    nails = []
    for k, (dx, dz) in enumerate(((-w / 2 + 0.004, -h / 2 + 0.006), (w / 2 - 0.004, -h / 2 + 0.006), (-w / 2 + 0.004, h / 2 - 0.006),
                                  (w / 2 - 0.004, h / 2 - 0.006))):
        nails.append(cylinder(f"{name}_nail{k}", 0.0022, 0.002, (at[0] + dx * c + dz * s, at[1] + 0.001, at[2] - dx * s + dz * c),
                              K.iron, verts=6))
    return q, nails


def strongbox_simple(K, name, x, z, rot_y=0.0, w=0.75, d=0.5, h=0.55):
    """A merchant's strongbox (银柜) on the floor: elm with iron straps and corners, a brass hasp and padlock."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, dy, z - dx * s + dz * c)

    P.detail.append(bbox(f"{name}_body", (w, h, d), at(0, h / 2 + 0.03, 0), K.brown, 0.008, 1, rot_y))
    for k, sx in enumerate((-0.3, 0.3)):
        P.detail.append(box(f"{name}_strap{k}", (0.05, h + 0.012, d + 0.012), at(sx * w, h / 2 + 0.03, 0), K.iron, rot_y))
    P.detail.append(box(f"{name}_lidline", (w + 0.01, 0.012, d + 0.01), at(0, h * 0.82, 0), K.iron, rot_y))
    for k, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        P.detail.append(box(f"{name}_foot{k}", (0.07, 0.04, 0.07), at(sx * (w / 2 - 0.05), 0.02, sz * (d / 2 - 0.05)), K.iron, rot_y))
    P.detail.append(box(f"{name}_hasp", (0.08, 0.12, 0.012), at(0, h * 0.78, d / 2 + 0.008), K.brass, rot_y))
    P.detail.append(bbox(f"{name}_lock", (0.09, 0.06, 0.03), at(0, h * 0.62, d / 2 + 0.03), K.brass, 0.005, 1, rot_y))
    return P


# ------------------------------------------------------------------ the 祠堂: tablets, burner, incense, candles, scroll

def tablet_textures(K):
    """Two worn-gilt inscriptions for the ancestral tablets (神位), each its own small texture at 3000 px/m: dark
    lacquer, the gilt worn to brown. Returns {key: material}."""
    out = {}
    for key, text in (("kao", "顯考孟公府君神位"), ("bi", "顯妣孟母太君神位"), ("zong", "孟氏堂上歷代祖先之神位")):
        w, h = (0.07, 0.25) if key != "zong" else (0.13, 0.46)
        n = len(text)
        cell = (h - 0.03) / n
        lines = [(ch, cell * 0.86, 0.0, h / 2 - 0.015 - cell * (k + 0.5), None) for k, ch in enumerate(text)]
        path = tex5.printed_page(K._tex(f"tablet_{key}"), w, h, lines, FONT_ZH, bg=(0.07, 0.035, 0.022),
                                 ink=(0.5, 0.36, 0.16), dens=3200.0, edge=0.35, grain=2.0)
        out[key] = material(f"tablet_{key}", tex=path, rough=0.5)
    return out


def tablet(K, name, x, y, z, w=0.08, h=0.28, rot_y=0.0, face_mat=None, big=False):
    """One 牌位: a stepped base, an upright board with a rounded head and a carved cap, the inscription on its front
    (face_mat, a quad) or blank. Base centre at (x, y, z), facing +z before rot_y. Returns a list of objects."""
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    t = 0.022 if not big else 0.03
    obs = [bbox(f"{name}_base", (w + 0.04, 0.035, 0.07), at(0, 0.0175, 0), K.brown, 0.004, 1, rot_y),
           bbox(f"{name}_base2", (w + 0.02, 0.025, 0.05), at(0, 0.047, 0), K.brown, 0.003, 1, rot_y),
           bbox(f"{name}_board", (w, h, t), at(0, 0.06 + h / 2, 0), K.brown, 0.003, 1, rot_y),
           cylinder(f"{name}_head", w / 2, t, at(0, 0.06 + h, 0), K.brown, axis="z", verts=12)]
    obs[-1].rotation_euler.z = rot_y
    obs.append(bbox(f"{name}_cap", (w + 0.03, 0.02, t + 0.015), at(0, 0.06 + h + w / 2 + 0.005, 0), K.brown, 0.004, 1, rot_y))
    if face_mat is not None:
        q = quad(f"{name}_face", w - 0.008, h - 0.02, at(0, 0.06 + h / 2, t / 2 + 0.0012), face_mat, rot_y=rot_y)
        obs.append(q)
    return obs


def incense_burner(K, name, x, y, z, sticks=3, stick_len=0.3, spread=0.035):
    """香炉: a round bronze burner on three feet with two handles, ash heaped inside, and `sticks` incense sticks
    standing in the ash. Each stick is its own object incense_stick<k> (origin at its foot: the game shortens it by
    scaling y) and its glowing tip incense_tip<k> (unbaked, emissive) at the top. Returns Parts and the tips' and
    feet's positions."""
    P = Parts()
    bronze = mat_cache(K, "bronze_dark", color=(0.13, 0.1, 0.06), rough=0.45)
    P.detail.append(lathe(f"{name}_bowl", [(0.0, 0.03), (0.09, 0.03), (0.12, 0.06), (0.125, 0.11), (0.115, 0.13), (0.12, 0.14),
                                          (0.105, 0.14), (0.1, 0.12), (0.0, 0.12)], (x, y, z), bronze, 20))
    P.detail.append(lathe(f"{name}_ash", [(0.0, 0.132), (0.07, 0.13), (0.1, 0.125), (0.0, 0.125)], (x, y, z),
                          mat_cache(K, "ash", color=(0.38, 0.36, 0.33), rough=1.0), 16))
    for k in range(3):
        a = math.tau * k / 3 + 0.5
        P.detail.append(cylinder(f"{name}_foot{k}", 0.012, 0.04, (x + 0.08 * math.cos(a), y + 0.02, z + 0.08 * math.sin(a)), bronze, verts=6))
    for k, sx in enumerate((-1, 1)):
        hd = lathe(f"{name}_handle{k}", [(0.018, -0.004), (0.024, 0.0), (0.018, 0.004), (0.012, 0.0)], (x + sx * 0.128, y + 0.15, z),
                   bronze, 8, axis="x")
        P.detail.append(hd)
    tip_mat = material(f"{name}_tipglow", color=(1.0, 0.35, 0.1), emit=((1.0, 0.32, 0.08), 6.0), unbaked=1, emissive=1)
    stick_mat = mat_cache(K, "incense_red", color=(0.32, 0.06, 0.04), rough=0.8)
    tips, feet = [], []
    from kit import no_baked_shadow
    for k in range(sticks):
        dx = (k - (sticks - 1) / 2) * spread
        foot = (x + dx, y + 0.128, z)
        st = cylinder(f"incense_stick{k + 1}", 0.0022, stick_len, (0, 0, 0), stick_mat, verts=5)
        me = st.data                                       # move the geometry up so the origin is the foot
        for v in me.vertices:
            v.co.z += stick_len / 2
        st.location = T(*foot)
        no_baked_shadow(st)
        P.dynamic.append(st)
        tip_at = (foot[0], foot[1] + stick_len, foot[2])
        tp = cylinder(f"incense_tip{k + 1}", 0.0035, 0.012, tip_at, tip_mat, verts=6)
        no_baked_shadow(tp)
        P.unbaked.append(tp)
        tips.append(tip_at)
        feet.append(foot)
    return P, tips, feet


def candlestick(K, name, fid, x, y, z, h=0.32, watts=6.0, color=(0.55, 0.06, 0.04)):
    """A pewter candlestick with a red candle and its flame (unbaked; node flame_<fid>, marker flame.<fid>); the
    candle's warm light is baked."""
    from kit import point_light
    P = Parts()
    pewter = mat_cache(K, "pewter", color=(0.22, 0.21, 0.2), rough=0.4)
    P.detail.append(lathe(f"{name}_stand", [(0.0, 0.0), (0.07, 0.0), (0.07, 0.015), (0.03, 0.04), (0.018, 0.08), (0.025, 0.14),
                                           (0.014, 0.2), (0.05, h - 0.02), (0.052, h), (0.0, h)], (x, y, z), pewter, 14))
    cl = 0.16
    P.detail.append(cylinder(f"{name}_candle", 0.02, cl, (x, y + h + cl / 2, z), mat_cache(K, "candle_red", color=color, rough=0.5), verts=12))
    fy = y + h + cl + 0.008
    fl = lathe(f"flame_{fid}", [(0.0, 0.0), (0.008, 0.005), (0.011, 0.016), (0.009, 0.03), (0.004, 0.045), (0.0, 0.055)],
               (x, fy, z), K.flame, 10)
    P.unbaked.append(fl)
    point_light(f"{name}_light", (x, fy + 0.04, z), watts, color=(1.0, 0.6, 0.28), radius=0.02)
    marker("flame", fid, (x, fy + 0.02, z), node=f"flame_{fid}", kind="candle", base=[x, fy, z])
    return P


def offering_plate(K, name, x, y, z, kind="fruit"):
    """A plate of offerings: five fruit (oranges) or a pyramid of steamed buns, neat."""
    P = Parts()
    P.detail.append(lathe(f"{name}_plate", [(0.0, 0.0), (0.05, 0.0), (0.06, 0.02), (0.1, 0.03), (0.105, 0.035), (0.0, 0.02)], (x, y, z),
                          mat_cache(K, "porcelain", color=(0.75, 0.74, 0.7), rough=0.3), 16))
    m = mat_cache(K, "orange", color=(0.6, 0.25, 0.05), rough=0.6) if kind == "fruit" else mat_cache(K, "bun", color=(0.8, 0.76, 0.66), rough=0.9)
    r = 0.032
    pos = [(-0.035, 0, -0.02), (0.035, 0, -0.02), (0.0, 0, 0.035), (0.0, 1, 0.0)]
    for k, (dx, lvl, dz) in enumerate(pos):
        P.detail.append(lathe(f"{name}_o{k}", [(0.0, -r), (r * 0.7, -r * 0.7), (r, 0.0), (r * 0.7, r * 0.7), (0.0, r)],
                              (x + dx, y + 0.035 + r + lvl * r * 1.4, z + dz), m, 10))
    return P


def hanging_scroll(K, name, at, w, h, rot_y=0.0, paper=None):
    """A long hanging scroll (立轴) on a wall: silk mounting (a dark border), the paper face (its own blank, drawn
    material: display), a wooden top stave and a bottom roller with knobs, a hanging cord. at = the paper's centre.
    Returns Parts and the face object."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)
    nx, nz = s, c

    def off(dx, dy, dn):
        return (at[0] + dx * c + dn * nx, at[1] + dy, at[2] - dx * s + dn * nz)

    silk = mat_cache(K, "scroll_silk", color=(0.32, 0.28, 0.2), rough=0.8)
    P.detail.append(bbox(f"{name}_mount", (w + 0.12, h + 0.5, 0.006), off(0, 0.05, 0.003), silk, 0.002, 1, rot_y))
    pm = material(f"display_{name}", tex=K._tex(paper or "paper"), rough=0.9, drawn=1)
    face = quad(f"display_{name}", w, h, off(0, 0, 0.0075), pm, rot_y=rot_y)
    from kit import no_baked_shadow
    no_baked_shadow(face)
    P.dynamic.append(face)
    top = cylinder(f"{name}_stave", 0.012, w + 0.16, off(0, h / 2 + 0.3, 0.012), K.brown, axis="x", verts=8)
    top.rotation_euler.z = rot_y
    bot = cylinder(f"{name}_roller", 0.018, w + 0.2, off(0, -h / 2 - 0.2, 0.018), K.brown, axis="x", verts=10)
    bot.rotation_euler.z = rot_y
    P.detail += [top, bot]
    for k, sx in enumerate((-1, 1)):
        P.detail.append(lathe(f"{name}_knob{k}", [(0.0, -0.02), (0.024, -0.015), (0.024, 0.015), (0.0, 0.02)],
                              off(sx * (w / 2 + 0.11), -h / 2 - 0.2, 0.018), K.batten, 8, axis="x"))
        cd = cylinder(f"{name}_cord{k}", 0.002, 0.2, off(sx * w * 0.2, h / 2 + 0.38, 0.012), K.cord, verts=4)
        cd.rotation_euler.y = sx * 0.5
        P.detail.append(cd)
    P.detail.append(cylinder(f"{name}_nail", 0.005, 0.03, off(0, h / 2 + 0.47, 0.01), K.iron, axis="z", verts=5))
    return P, face


# ------------------------------------------------------------------ the 戏台院: 礼单, paper figures, curtain, clock

def lidan(K, rid, x, y, z, rot_y=0.0, page_w=0.2, page_h=0.3):
    """The wedding gift list (礼单) lying open, read from +z: red covers; the left side is the inside of the front
    cover with a pasted paper slip (display.cover: the sorting codes, drawn per PC); the right side is the list page
    of red paper (display.<rid>: the columns, drawn per PC). Both baked blank. Returns Parts and info."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)

    redc = mat_cache(K, "lidan_cover", color=(0.36, 0.05, 0.035), rough=0.6)
    path = K._tex("red_paper")
    if not os.path.exists(path):
        tex5.paper_sheet(path, base=(0.5, 0.12, 0.075), seed=81, edge=0.12)
    P.detail.append(bbox(f"{rid}_coverboard", (page_w * 2 + 0.02, 0.006, page_h + 0.012), at(0, 0.003, 0), redc, 0.002, 1, rot_y))
    P.detail.append(bbox(f"{rid}_block", (page_w - 0.004, 0.01, page_h - 0.004), at(page_w / 2, 0.011, 0), K.paper, 0.003, 1, rot_y))
    from kit import no_baked_shadow
    dm = material(f"display_{rid}", tex=path, rough=0.9, drawn=1)
    rc = at(page_w / 2, 0.0165, 0)
    rp = quad(f"display_{rid}", page_w - 0.012, page_h - 0.012, rc, dm, rot_y=rot_y, tilt=-math.pi / 2)
    no_baked_shadow(rp)
    P.dynamic.append(rp)
    sw, sh = 0.11, 0.17
    sm = material("display_cover", tex=K._tex("paper"), rough=0.9, drawn=1)
    sc = at(-page_w / 2, 0.0075, 0.01)
    sq = quad("display_cover", sw, sh, sc, sm, rot_y=rot_y, tilt=-math.pi / 2)
    no_baked_shadow(sq)
    P.dynamic.append(sq)
    up = (-s, 0.0, -c)
    right = (c, 0.0, -s)
    return P, dict(page=rc, w=page_w - 0.012, h=page_h - 0.012, slip=sc, sw=sw, sh=sh, up=up, right=right)


def paper_figure(K, name, x, z, rot_y=0.0, h=1.32, robe=(0.5, 0.0), seed=1, atlas=None):
    """One paper figure (纸扎 servant) on a small base, facing +z before rot_y: a robe (a bell of paper over a bamboo
    frame), sleeves, a round head with a painted face whose eyes are left blank, a hat. One object, one material (the
    atlas), its origin at the centre of its feet (the game moves it along the ground). robe = the atlas cell (u0, v0)
    of its colour."""
    import random
    rnd = random.Random(seed)
    verts, faces, uvs = [], [], []

    def lathe_uv(prof, cell, seg=12, y0=0.0, off=(0.0, 0.0), fixed=None):
        b = len(verts)
        u0, v0 = cell
        for i, (r, yy) in enumerate(prof):
            for k in range(seg + 1):
                a = math.tau * k / seg
                verts.append((off[0] + r * math.sin(a), y0 + yy, off[1] + r * math.cos(a)))
        for i in range(len(prof) - 1):
            for k in range(seg):
                a0 = b + i * (seg + 1) + k
                a1 = a0 + seg + 1
                faces.append([a0, a1, a1 + 1, a0 + 1])
                uu0, uu1 = u0 + 0.5 * k / seg, u0 + 0.5 * (k + 1) / seg
                vv0 = v0 + 0.5 * (1 - i / (len(prof) - 1))
                vv1 = v0 + 0.5 * (1 - (i + 1) / (len(prof) - 1))
                uvs.append([(uu0, vv0), (uu0, vv1), (uu1, vv1), (uu1, vv0)] if fixed is None else [fixed] * 4)

    hb = h * 0.68                                          # the robe's top (shoulders)
    w = 0.21 + rnd.uniform(-0.02, 0.02)
    lathe_uv([(0.0, 0.0), (w * 1.05, 0.0), (w, hb * 0.35), (w * 0.82, hb * 0.75), (w * 0.62, hb), (0.06, hb + 0.03)], robe)
    # sleeves: two tubes hanging down the sides
    for sx in (-1, 1):
        lathe_uv([(0.045, -0.36), (0.06, -0.3), (0.055, 0.0), (0.0, 0.02)], robe, seg=8, y0=hb - 0.02,
                 off=(sx * (w * 0.66 + 0.04), 0.0))
    # head: the face cell is mapped so its front (u 0.25-0.75 of the cell) looks +z
    hr = 0.095
    hy = hb + 0.05 + hr
    prof = [(0.0, -hr)] + [(hr * math.sin(math.pi * k / 8), -hr * math.cos(math.pi * k / 8)) for k in range(1, 8)] + [(0.0, hr)]
    b = len(verts)
    seg = 16
    for i, (r, yy) in enumerate(prof):
        for k in range(seg + 1):
            a = math.tau * k / seg - math.pi                 # k = seg/2 faces +z
            verts.append((r * math.sin(a), hy + yy * 1.12, r * math.cos(a)))
    for i in range(len(prof) - 1):
        for k in range(seg):
            a0 = b + i * (seg + 1) + k
            a1 = a0 + seg + 1
            faces.append([a0, a1, a1 + 1, a0 + 1])
            uu0, uu1 = 0.5 * k / seg, 0.5 * (k + 1) / seg
            vv0, vv1 = 0.5 + 0.5 * i / (len(prof) - 1), 0.5 + 0.5 * (i + 1) / (len(prof) - 1)
            uvs.append([(uu0, vv0), (uu0, vv1), (uu1, vv1), (uu1, vv0)])
    # a small round hat (瓜皮帽) in the hair colour, and a base board
    lathe_uv([(0.0, hy + hr * 0.75), (hr * 0.95, hy + hr * 0.62), (hr * 1.02, hy + hr * 0.45), (0.0, hy + hr * 0.45)], (0.0, 0.5),
             seg=12, fixed=(0.25, 0.985))
    from kit import mesh
    ob = mesh(name, verts, faces, atlas, uvs=uvs, smooth=True)
    from kit import _fix_normals
    _fix_normals(ob)
    ob.location = T(x, 0.0, z)
    ob.rotation_euler.z = rot_y
    # put the geometry back to local (the verts were built at the origin): nothing to do, the mesh is local
    return ob


def stage_curtain_half(K, name, w, h, side, m, folds=9, depth=0.07):
    """One half of the stage's front curtain (大幕): heavy pleated cloth hanging from its top edge. Built with its
    origin at the TOP OUTER corner (side -1: the left half, its outer edge at x = 0 and the cloth towards +x; side +1
    mirrored), so the game draws it back by scaling x about the origin (or sliding it)."""
    nu, nv = folds * 4, 8

    def fn(i, j):
        u, v = i / nu, j / nv
        xx = -side * w * u
        y = -h * (1 - v)
        z = depth * math.sin(u * folds * math.tau) * (0.6 + 0.4 * (1 - v)) + 0.015 * math.sin(v * 7 + u * 3)
        return (xx, y, z)

    from kit import grid_mesh, _fix_toward
    ob = grid_mesh(name, nu, nv, fn, m, uv_fn=lambda i, j: (i / nu * 3, j / nv * 2))
    _fix_toward(ob, (0, 0, 1))
    return ob


# where the prepared clock model's own (blank, white) dial is: its centre and radius over the middle of the model's
# base, in metres, game axes (scripts/assets/floor5-models.py; measured from the dial's texels in the model)
CLOCK_MODEL_DIAL = dict(x=0.006, y=0.277, z=0.0735, r=0.085)


def mantel_clock(K, name, at, rot_y=0.0, hour=23, minute=59, model=True):
    """The clockmaker's European mantel clock (西洋座钟). model=True: the generated clock (models/props/mantel-clock.glb,
    a dark wood case with an arched top and a brass bezel, its handle cut off) with an enamel dial of Roman numerals
    laid on its blank dial; model=False: the old built clock (wood boxes, brass feet and bezel). The hands are separate
    objects with their origin at the dial centre, rotating about the dial's normal (game +z before rot_y). Returns
    (body objects, hour hand, minute hand, dial centre)."""
    x, y, z = at
    path = K._tex("clock_dial")
    if not os.path.exists(path):
        tex5.clock_dial(path, 512, font=FONT_ZH)
    dm = material("clock_dial", tex=path, rough=0.3)
    if model:
        d = CLOCK_MODEL_DIAL
        parts = [import_model(K, "mantel-clock", f"{name}_case", (x, y, z))]
        dial_c = (x + d["x"], y + d["y"], z + d["z"])
        dr = d["r"]
        # a round dial (the texture's corners are brass, the model's bezel is round): a fan of 40 triangles
        n = 40
        verts = [dial_c] + [(dial_c[0] + dr * math.cos(math.tau * k / n), dial_c[1] + dr * math.sin(math.tau * k / n), dial_c[2])
                            for k in range(n)]
        faces = [[0, 1 + k, 1 + (k + 1) % n] for k in range(n)]
        uvs = [[(0.5, 0.5), (0.5 + 0.5 * math.cos(math.tau * k / n), 0.5 + 0.5 * math.sin(math.tau * k / n)),
                (0.5 + 0.5 * math.cos(math.tau * (k + 1) / n), 0.5 + 0.5 * math.sin(math.tau * (k + 1) / n))] for k in range(n)]
        from kit import mesh as _mesh
        parts.append(_mesh(f"{name}_dial", verts, faces, dm, uvs=uvs))
    else:
        bw, bh, bd = 0.34, 0.42, 0.16
        wood = mat_cache(K, "clock_wood", color=(0.12, 0.06, 0.03), rough=0.4)
        parts = [bbox(f"{name}_plinth", (bw + 0.06, 0.04, bd + 0.05), (x, y + 0.02, z), wood, 0.008, 2),
                 bbox(f"{name}_case", (bw, bh * 0.72, bd), (x, y + 0.04 + bh * 0.36, z), wood, 0.01, 2),
                 cylinder(f"{name}_arch", bw / 2, bd, (x, y + 0.04 + bh * 0.72, z), wood, axis="z", verts=24)]
        for k, sx in enumerate((-1, 1)):
            parts.append(lathe(f"{name}_foot{k}", [(0.0, 0.0), (0.025, 0.0), (0.02, 0.02), (0.0, 0.025)], (x + sx * (bw / 2 - 0.02), y - 0.02, z), K.brass, 8))
        dial_c = (x, y + 0.04 + bh * 0.62, z + bd / 2 + 0.004)
        dr = 0.115
        parts.append(lathe(f"{name}_bezel", [(dr, -0.004), (dr + 0.016, -0.004), (dr + 0.018, 0.006), (dr + 0.002, 0.01), (dr, 0.004)],
                           dial_c, K.brass, 28, axis="z"))
        parts.append(quad(f"{name}_dial", dr * 2, dr * 2, dial_c, dm))
    steel = mat_cache(K, "steel_blue", color=(0.03, 0.035, 0.05), rough=0.35)
    from kit import mesh

    def hand(nm, length, width, tail):
        v = [(-width / 2, -tail, 0.0), (width / 2, -tail, 0.0), (width * 0.35, length * 0.8, 0.0), (0.0, length, 0.0),
             (-width * 0.35, length * 0.8, 0.0)]
        v += [(a, b, 0.003) for a, b, _ in v]
        f = [[5, 6, 7, 8, 9], [4, 3, 2, 1, 0]] + [[k, (k + 1) % 5, (k + 1) % 5 + 5, k + 5] for k in range(5)]
        ob = mesh(nm, v, f, steel)
        return ob

    hh = hand("hand_hour", dr * 0.55, 0.012, 0.015)
    hm = hand("hand_min", dr * 0.85, 0.008, 0.02)
    for ob, z_off, ang in ((hh, 0.006, -(hour % 12 + minute / 60) / 12 * math.tau), (hm, 0.011, -minute / 60 * math.tau)):
        ob.location = T(dial_c[0], dial_c[1], dial_c[2] + z_off)
        ob.rotation_euler.y = -ang                            # game rotation about +z = Blender rotation about -Y
    return parts, hh, hm, dial_c


def drum_and_gong(K, name, x, y, z):
    """Instruments set down at the side of the stage: a 堂鼓 on its stand, a gong (锣) on a frame, a small 板鼓."""
    P = Parts()
    hide = mat_cache(K, "drum_hide", color=(0.55, 0.47, 0.34), rough=0.8)
    P.detail.append(cylinder(f"{name}_drum", 0.26, 0.32, (x, y + 0.72, z), K.oxblood, verts=20))
    P.detail[-1].rotation_euler.x = 0.0
    P.detail.append(cylinder(f"{name}_head", 0.245, 0.33, (x, y + 0.72, z), hide, verts=20))
    for k in range(3):
        a = math.tau * k / 3
        lg = cylinder(f"{name}_leg{k}", 0.015, 0.7, (x + 0.2 * math.cos(a), y + 0.32, z + 0.2 * math.sin(a)), K.brown, verts=6)
        lg.rotation_euler = (0.25 * math.sin(a), 0.25 * math.cos(a), 0.0)
        P.detail.append(lg)
    gx = x + 0.9
    P.detail.append(bbox(f"{name}_frame_l", (0.04, 1.2, 0.04), (gx - 0.3, y + 0.6, z), K.brown, 0.004, 1))
    P.detail.append(bbox(f"{name}_frame_r", (0.04, 1.2, 0.04), (gx + 0.3, y + 0.6, z), K.brown, 0.004, 1))
    P.detail.append(bbox(f"{name}_frame_t", (0.68, 0.04, 0.04), (gx, y + 1.2, z), K.brown, 0.004, 1))
    gong = lathe(f"{name}_gong", [(0.0, 0.0), (0.2, 0.0), (0.24, 0.02), (0.24, 0.04), (0.0, 0.03)], (gx, y + 0.85, z), mat_cache(K, "gong_bronze", color=(0.34, 0.24, 0.1), rough=0.35), 20, axis="z")
    P.detail.append(gong)
    P.detail.append(cylinder(f"{name}_gcord", 0.003, 0.11, (gx, y + 1.12, z), K.cord, verts=4))
    return P


# ------------------------------------------------------------------ the 后堂: letter-lock box, code book, letters, rocking chair

def ring_texture(K, W, R, slots=8):
    """The lock rings' shared brass texture: across = the ring's width (u), around = its circumference (v). Each of the
    `slots` cells has a blank face for the character (drawn by the game) and its position number 1..slots engraved
    small under it. Cell k (number k + 1) is centred at angle k * 360/slots (v = (k + 0.5) / slots)."""
    L = math.tau * R
    cell = L / slots
    lines = []
    for k in range(slots):
        yc = -L / 2 + (k + 0.5) * cell
        lines.append((str(k + 1), cell * 0.26, 0.0, yc - cell * 0.33, None))
    rules = []
    path = tex5.printed_page(K._tex("lock_ring"), W, L, lines, FONT_ZH, bg=(0.5, 0.36, 0.14), ink=(0.12, 0.07, 0.02),
                             dens=min(4000.0, 1020.0 / L), rules=rules, hrules=[-L / 2 + cell * j for j in range(1, slots)],
                             rule_color=(0.3, 0.2, 0.07), edge=0.1, grain=1.2)
    return material("lock_ring", tex=path, rough=0.35)


def lock_ring(K, name, at, W, R, m, slots=8, seg=48):
    """One ring of the 字码锁: a short brass cylinder on the x axis, its origin at its centre; angle a = 0 faces +z
    and grows upwards (rotating the ring by -a_k about x brings cell k to the front). Rims a little proud."""
    verts, faces, uvs = [], [], []
    for i in range(seg + 1):
        a = math.tau * i / seg
        for x in (-W / 2, W / 2):
            verts.append((x, R * math.sin(a), R * math.cos(a)))
    for i in range(seg):
        a0, a1 = 2 * i, 2 * i + 2
        faces.append([a0, a1, a1 + 1, a0 + 1])
        v0, v1 = i / seg, (i + 1) / seg
        uvs.append([(0.0, v0), (0.0, v1), (1.0, v1), (1.0, v0)])
    b = len(verts)
    for x in (-W / 2, W / 2):                                   # flat ends (the box hides most of them)
        c = len(verts)
        verts.append((x, 0.0, 0.0))
        for i in range(seg):
            a = math.tau * i / seg
            verts.append((x, R * 0.98 * math.sin(a), R * 0.98 * math.cos(a)))
        for i in range(seg):
            faces.append([c, c + 1 + i, c + 1 + (i + 1) % seg])
            uvs.append([(0.02, 0.5)] * 3)
    del b
    ob = mesh(name, verts, faces, m, uvs=uvs, smooth=True)
    from kit import _fix_normals
    _fix_normals(ob)
    for p in ob.data.polygons:
        if len(p.vertices) == 3:
            p.use_smooth = False
    ob.location = T(*at)
    return ob


def lock_box(K, name, x, y, z, w=0.62, d=0.42, h=0.36, rings=5, R=0.034, W=0.046):
    """The strongbox on the altar table with its brass letter lock: an elm box with iron corners, a separate lid
    (box_lid, its origin on the hinge line at the back top edge), and on the front a brass plate holding `rings` rings
    on one axle (ring_r1 .. ring_rK left to right, each its own object, origin at its centre). Returns Parts, ring
    centres and the lid's hinge point."""
    P = Parts()
    lid_h = 0.09
    body_h = h - lid_h
    P.detail.append(bbox(f"{name}_body", (w, body_h, d), (x, y + body_h / 2, z), K.brown, 0.006, 1))
    for k, (sx, sz) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        P.detail.append(bbox(f"{name}_corner{k}", (0.05, body_h + 0.004, 0.05), (x + sx * (w / 2 - 0.022), y + body_h / 2, z + sz * (d / 2 - 0.022)), K.iron, 0.003, 1))
    # the lock plate: a brass frame across the front with the ring window
    pw = rings * (W + 0.008) + 0.06
    plate_z = z + d / 2 + 0.006
    ph = R * 2 + 0.05
    py = y + body_h * 0.5
    P.detail.append(bbox(f"{name}_plate", (pw, ph, 0.012), (x, py, plate_z), K.brass, 0.003, 1))
    P.detail.append(bbox(f"{name}_plate_top", (pw, 0.012, R * 1.2), (x, py + R + 0.012, plate_z + R * 0.6), K.brass, 0.003, 1))
    P.detail.append(bbox(f"{name}_plate_bot", (pw, 0.012, R * 1.2), (x, py - R - 0.012, plate_z + R * 0.6), K.brass, 0.003, 1))
    axle_z = plate_z + 0.006 + R * 0.55
    P.detail.append(cylinder(f"{name}_axle", 0.006, pw - 0.01, (x, py, axle_z), K.iron, axis="x", verts=8))
    for k, sx in enumerate((-1, 1)):
        P.detail.append(bbox(f"{name}_cheek{k}", (0.02, R * 2 + 0.03, R * 1.2), (x + sx * (pw / 2 - 0.012), py, axle_z), K.brass, 0.003, 1))
    rm = ring_texture(K, W, R)
    centres = []
    from kit import no_baked_shadow
    for k in range(rings):
        cx = x - (rings - 1) / 2 * (W + 0.008) + k * (W + 0.008)
        rg = lock_ring(K, f"ring_r{k + 1}", (cx, py, axle_z), W, R, rm)
        no_baked_shadow(rg)
        P.dynamic.append(rg)
        centres.append((cx, py, axle_z))
    # an index pointer over the rings (a small brass tongue at the top centre line)
    P.detail.append(bbox(f"{name}_index", (pw - 0.04, 0.004, 0.006), (x, py + R + 0.004, axle_z + R * 0.9), K.brass, 0.001, 1))
    # the lid: built at the hinge's origin (the back top edge) so it opens about x
    from lib.geo import empty, join as gjoin
    import bpy
    hinge = (x, y + body_h, z - d / 2)
    lp = [bbox(f"{name}_lid_a", (w + 0.012, lid_h, d + 0.012), (x, y + body_h + lid_h / 2, z), K.brown, 0.008, 2),
          bbox(f"{name}_lid_band", (w + 0.016, 0.02, d + 0.016), (x, y + body_h + 0.012, z), K.iron, 0.003, 1),
          bbox(f"{name}_lid_handle", (0.14, 0.02, 0.03), (x, y + h + 0.01, z), K.iron, 0.004, 1)]
    bpy.context.view_layer.update()
    lid = gjoin(lp, "box_lid")
    # move the origin to the hinge line
    from mathutils import Vector
    hv = T(*hinge)
    off = lid.matrix_world.inverted() @ hv
    lid.data.transform(__import__("mathutils").Matrix.Translation(-off))
    lid.location = lid.location + (lid.matrix_world.to_3x3() @ off)
    del Vector, empty
    no_baked_shadow(lid)
    P.dynamic.append(lid)
    return P, centres, hinge, (pw, ph, py, plate_z)


def letter_bundle(K, name, x, y, z, rot_y=0.3, n=9):
    """A tied bundle of letters: envelopes of slightly different sizes and paper, crossed with a red string."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)
    papers = [mat_cache(K, "env1", color=(0.72, 0.66, 0.52), rough=0.9), mat_cache(K, "env2", color=(0.62, 0.55, 0.42), rough=0.9),
              mat_cache(K, "env3", color=(0.68, 0.6, 0.5), rough=0.9)]
    yy = y
    for k in range(n):
        t = 0.006 + 0.002 * (k % 3)
        w, d = 0.105 + 0.01 * ((k * 5) % 3), 0.2 + 0.012 * ((k * 7) % 3)
        ob = bbox(f"{name}_env{k}", (w, t, d), (x + 0.004 * math.sin(k * 2.1), yy + t / 2, z + 0.005 * math.cos(k * 1.7)),
                  papers[k % 3], 0.001, 1, rot_y + 0.04 * math.sin(k * 3.3))
        P.detail.append(ob)
        yy += t
    red = mat_cache(K, "string_red", color=(0.45, 0.06, 0.04), rough=0.8)
    H = yy - y
    P.detail.append(box(f"{name}_str_a", (0.006, H + 0.006, 0.23), (x, y + H / 2, z), red, rot_y))
    P.detail.append(box(f"{name}_str_b", (0.125, H + 0.006, 0.006), (x, y + H / 2, z), red, rot_y))
    P.detail.append(lathe(f"{name}_knot", [(0.0, 0.0), (0.012, 0.002), (0.012, 0.008), (0.0, 0.01)], (x, yy, z), red, 8))
    del c, s
    return P, yy


def rocking_chair(K, name, x, z, rot_y=0.0):
    """The grandmother's rocking chair (摇椅), bentwood-and-cane style of the 1930s, one object with its origin at the
    middle of the runners' contact line (the game rocks it about its local x). A folded quilt on the seat."""
    parts = []
    rad = 1.1
    for k, sx in enumerate((-0.26, 0.26)):
        verts, faces = [], []
        n = 14
        for i in range(n + 1):
            a = -0.42 + 0.84 * i / n
            zz = rad * math.sin(a)
            yy = rad * (1 - math.cos(a))
            for dy in (0.0, 0.035):
                for dx in (-0.015, 0.015):
                    verts.append((sx + dx, yy + dy, zz))
        for i in range(n):
            b0, b1 = 4 * i, 4 * (i + 1)
            faces += [[b0, b1, b1 + 1, b0 + 1], [b0 + 2, b0 + 3, b1 + 3, b1 + 2], [b0, b0 + 2, b1 + 2, b1], [b0 + 1, b1 + 1, b1 + 3, b0 + 3]]
        rn = mesh(f"{name}_runner{k}", verts, faces, K.brown)
        from kit import _fix_normals
        _fix_normals(rn)
        parts.append(rn)
        for j, (zz, top) in enumerate(((0.22, 0.42), (-0.2, 0.42))):
            parts.append(cylinder(f"{name}_leg{k}_{j}", 0.016, top, (sx, top / 2 + 0.02, zz), K.brown, verts=8))
        back = cylinder(f"{name}_back{k}", 0.016, 0.72, (sx, 0.78, -0.3), K.brown, verts=8)
        back.rotation_euler.x = 0.28
        parts.append(back)
        arm = cylinder(f"{name}_arm{k}", 0.015, 0.5, (sx, 0.64, -0.02), K.brown, axis="z", verts=8)
        parts.append(arm)
    cane = mat_cache(K, "cane", color=(0.5, 0.4, 0.24), rough=0.8)
    parts.append(bbox(f"{name}_seat", (0.52, 0.03, 0.46), (0.0, 0.44, 0.0), cane, 0.008, 1))
    bk = bbox(f"{name}_backcane", (0.5, 0.56, 0.02), (0.0, 0.8, -0.3), cane, 0.006, 1)
    bk.rotation_euler.x = 0.28
    parts.append(bk)
    parts.append(bbox(f"{name}_crest", (0.56, 0.06, 0.04), (0.0, 1.14, -0.4), K.brown, 0.01, 2))
    parts[-1].rotation_euler.x = 0.28
    parts.append(bbox(f"{name}_quilt", (0.44, 0.08, 0.34), (0.0, 0.5, 0.03), K.quilt, 0.03, 2))
    import bpy
    from lib.geo import join as gjoin
    bpy.context.view_layer.update()
    ob = gjoin(parts, name)
    # the join keeps the first object's origin; put the origin at (0, 0, 0) of the build, then move the chair
    ob.data.transform(ob.matrix_world)
    ob.matrix_world = __import__("mathutils").Matrix.Identity(4)
    ob.location = T(x, 0.0, z)
    ob.rotation_euler.z = rot_y
    return ob


def moon_partition(K, name, cx, z, w, h, r, yc, t=0.08, n=40):
    """圆光罩: a carved wooden partition across a room, a full-height board frame with a large round opening (radius
    r, centre at height yc), its faces carved with a fret of small squares (a texture), a beaded brass ring round the
    opening. Faces +z."""
    P = Parts()
    verts, faces = [], []
    pts_in, pts_out = [], []
    for i in range(n):
        a = math.tau * i / n
        dx, dy = math.sin(a), math.cos(a)
        pts_in.append((cx + r * dx, yc + r * dy))
        # the ray to the rectangle's edge
        tx = (w / 2) / abs(dx) if abs(dx) > 1e-6 else 1e9
        ty_up = (h - yc) / dy if dy > 1e-6 else 1e9
        ty_dn = yc / -dy if dy < -1e-6 else 1e9
        tt = min(tx, ty_up, ty_dn)
        pts_out.append((cx + tt * dx, yc + tt * dy))
    for zz in (z + t / 2, z - t / 2):
        for (ax, ay), (bx, by) in zip(pts_in, pts_out):
            verts.append((ax, ay, zz))
            verts.append((bx, by, zz))
    m = 2 * n
    for i in range(n):
        j = (i + 1) % n
        a, b, c, d = 2 * i, 2 * i + 1, 2 * j + 1, 2 * j
        faces.append([a, b, c, d])                                 # front
        faces.append([m + a, m + d, m + c, m + b])                 # back
        faces.append([a, d, m + d, m + a])                         # the opening's inner face
    # the corners of the rectangle (the rays skip them): add four corner triangles front and back
    corners = [(cx - w / 2, 0.0), (cx + w / 2, 0.0), (cx + w / 2, h), (cx - w / 2, h)]
    for zz, flip in ((z + t / 2, False), (z - t / 2, True)):
        for (qx, qy) in corners:
            # nearest two outer points around this corner
            best = sorted(range(n), key=lambda i: math.hypot(pts_out[i][0] - qx, pts_out[i][1] - qy))[:2]
            i0, i1 = sorted(best)
            if i1 - i0 > 1:
                i0, i1 = i1, i0
            vb = len(verts)
            verts += [(pts_out[i0][0], pts_out[i0][1], zz), (qx, qy, zz), (pts_out[i1][0], pts_out[i1][1], zz)]
            faces.append([vb, vb + 1, vb + 2] if not flip else [vb, vb + 2, vb + 1])
    path = K._tex("fret")
    if not os.path.exists(path):
        tex5.fret(path, 512)
    fm = material(f"{name}_fret", tex=path, rough=0.6)
    ob = mesh(name, verts, faces, fm)
    from kit import _fix_normals
    _fix_normals(ob)
    world_uvs(ob, 1.6)
    P.detail.append(ob)
    P.detail.append(lathe(f"{name}_ring", [(r - 0.02, -t / 2 - 0.01), (r + 0.03, -t / 2 - 0.01), (r + 0.03, t / 2 + 0.01),
                                          (r - 0.02, t / 2 + 0.01)], (cx, yc, z), K.brass, 48, axis="z"))
    # the frame's outer posts and the top beam
    for k, sx in enumerate((-1, 1)):
        P.detail.append(bbox(f"{name}_post{k}", (0.14, h, t + 0.04), (cx + sx * (w / 2 + 0.07), h / 2, z), K.brown, 0.008, 1))
    P.detail.append(bbox(f"{name}_beam", (w + 0.28, 0.16, t + 0.06), (cx, h + 0.08, z), K.brown, 0.01, 1))
    return P


# ------------------------------------------------------------------ generated models (scripts/assets/floor5-models.ts)

MODELS_DIR = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "floors",
                                           "floor5", "models", "props"))


def import_model(K, model, name, at, rot_y=0.0, height=None):
    """One of Floor 5's prepared models (src/floors/floor5/models/props/<model>.glb: real size, origin at the middle of
    its base, facing game +z) as one object `name` at `at` (game coords), turned rot_y about game +y, optionally
    scaled to `height`. Its texture is saved beside the room's other textures and the material rebuilt with
    lib.geo.material (the bake and the export find the texture by its node name, base_tex). Each call gets its own
    mesh (each copy gets its own lightmap island)."""
    import bpy
    from mathutils import Matrix
    cache = f"_model_{model}"
    src = bpy.data.objects.get(cache)
    if src is None:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS_DIR, f"{model}.glb"))
        new = [o for o in bpy.data.objects if o not in before]
        src = next(o for o in new if o.type == "MESH")
        for o in new:
            if o is not src:
                bpy.data.objects.remove(o)
        src.parent = None
        src.data.transform(src.matrix_world)
        src.matrix_world.identity()
        img = next(n for n in src.data.materials[0].node_tree.nodes if n.type == "TEX_IMAGE").image
        path = K._tex(f"model_{model}")
        img.filepath_raw = path
        img.file_format = "PNG"
        img.save()
        m = material(f"model_{model}", tex=path, rough=0.9)
        src.data.materials.clear()
        src.data.materials.append(m)
        for c in list(src.users_collection):
            c.objects.unlink(src)
        src.name = cache
    ob = src.copy()
    ob.data = src.data.copy()
    ob.name = ob.data.name = name
    bpy.context.scene.collection.objects.link(ob)
    if height:
        dz = max(v.co.z for v in ob.data.vertices) - min(v.co.z for v in ob.data.vertices)
        k = height / dz
        ob.data.transform(Matrix.Diagonal((k, k, k, 1.0)))
    ob.rotation_euler = (0.0, 0.0, rot_y)
    ob.location = T(*at)
    bpy.context.view_layer.update()
    return ob


# ------------------------------------------------------------------ floor dressing (rooms 2 and 3: the rest view's lower third)

def brazier(K, name, x, z, r=0.24, watts=5.0, embers=True):
    """A cast-iron brazier (火盆) on three short feet, a bed of ash and, if `embers`, a few coals still glowing (self-lit)
    and a low warm light over them (baked: the floor round it is lit)."""
    import random
    from kit import Parts
    P = Parts()
    iron = mat_cache(K, "brazier_iron", color=(0.05, 0.045, 0.04), rough=0.6)
    ash = mat_cache(K, "brazier_ash", color=(0.09, 0.085, 0.08), rough=1.0)
    h = 0.2
    P.detail.append(lathe(f"{name}_pot", [(0.0, 0.06), (r * 0.7, 0.06), (r, h * 0.55 + 0.06), (r * 1.08, h + 0.06),
                                          (r * 1.0, h + 0.07), (r * 0.92, h * 0.6 + 0.06), (0.0, h * 0.5)], (x, 0.0, z), iron, 24))
    for k in range(3):
        a = math.tau * k / 3 + 0.4
        P.detail.append(cylinder(f"{name}_foot{k}", 0.018, 0.07, (x + math.sin(a) * r * 0.62, 0.035, z + math.cos(a) * r * 0.62),
                                 iron, verts=6))
    P.detail.append(cylinder(f"{name}_ash", r * 0.9, 0.012, (x, h * 0.55 + 0.06, z), ash, verts=20))
    if embers:
        glow = material(f"{name}_ember", color=(1.0, 0.32, 0.08), emit=((1.0, 0.3, 0.07), 3.0), unbaked=1, emissive=1)
        rnd = random.Random(len(name))
        for k in range(6):
            a, d = rnd.uniform(0, math.tau), rnd.uniform(0.0, r * 0.55)
            P.unbaked.append(bbox(f"{name}_coal{k}", (0.05, 0.03, 0.04), (x + math.sin(a) * d, h * 0.55 + 0.075, z + math.cos(a) * d),
                                  glow, 0.008, 1, rot_y=rnd.uniform(0, 3.0)))
        point_light(f"{name}_light", (x, h + 0.55, z), watts, color=(1.0, 0.45, 0.18), radius=0.15)
    return P


def ledger_chest(K, name, x, z, rot_y=0.0, w=0.7, d=0.42, h=0.4):
    """A camphor-wood chest (账箱) with brass corners, its lid up against the wall, old ledgers stacked inside and
    two bundles of them tied with string on the floor beside it."""
    from kit import Parts, rot_y_point
    P = Parts()
    wood = mat_cache(K, "chest_wood", color=(0.2, 0.1, 0.05), rough=0.6)

    def at(dx, dy, dz):
        ox, oz = rot_y_point(dx, dz, rot_y)
        return (x + ox, dy, z + oz)
    P.detail.append(bbox(f"{name}_body", (w, h, d), at(0, h / 2, 0), wood, 0.01, 2, rot_y=rot_y))
    P.detail.append(bbox(f"{name}_lid", (w, 0.04, d), at(0, h + 0.02, 0), wood, 0.008, 1, rot_y=rot_y))
    for k, (sx, sz) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
        P.detail.append(bbox(f"{name}_corner{k}", (0.05, h + 0.045, 0.05), at(sx * (w / 2 - 0.02), (h + 0.045) / 2, sz * (d / 2 - 0.02)),
                             K.brass, 0.004, 1, rot_y=rot_y))
    P.detail.append(bbox(f"{name}_hasp", (0.06, 0.08, 0.01), at(0, h - 0.04, d / 2 + 0.006), K.brass, 0.002, 1, rot_y=rot_y))
    for k in range(2):
        for i in range(3 + k):
            P.detail.append(bbox(f"{name}_led{k}_{i}", (0.2, 0.035, 0.28), at(w / 2 + 0.2 + k * 0.26, 0.0175 + i * 0.036, 0.05 - k * 0.1),
                                 K.paper if i % 2 else mat_cache(K, "ledger_blue", color=(0.12, 0.16, 0.24), rough=0.85), 0.003, 1,
                                 rot_y=rot_y + 0.15 * (i - 1) + k * 0.4))
    return P


def paper_basket(K, name, x, z, r=0.16, h=0.3):
    """A wicker basket of crumpled paper (spoiled pages, or paper money waiting to be burnt)."""
    import random
    from kit import Parts
    P = Parts()
    wicker = mat_cache(K, "basket_wicker", color=(0.4, 0.3, 0.16), rough=0.95)
    P.detail.append(lathe(f"{name}_basket", [(0.0, 0.0), (r * 0.85, 0.0), (r, h), (r * 0.94, h), (r * 0.8, 0.02), (0.0, 0.02)],
                          (x, 0.0, z), wicker, 16))
    rnd = random.Random(len(name) + 3)
    for k in range(5):
        a, d = rnd.uniform(0, math.tau), rnd.uniform(0, r * 0.5)
        P.detail.append(lathe(f"{name}_ball{k}", [(0.0, 0.0), (0.05, 0.02), (0.055, 0.05), (0.03, 0.085), (0.0, 0.09)],
                              (x + math.sin(a) * d, h - 0.06 + rnd.uniform(0, 0.04), z + math.cos(a) * d), K.paper, 6))
    return P


def joss_paper(K, name, x, z, rot_y=0.0, y=0.0, n=7):
    """Stacks of yellow paper money (纸钱/黄表纸) for the 冬至 rites, a few sheets slid off the top."""
    import random
    from kit import Parts
    P = Parts()
    yellow = mat_cache(K, "joss_yellow", color=(0.62, 0.46, 0.14), rough=0.95)
    rnd = random.Random(n)
    for k in range(n):
        P.detail.append(bbox(f"{name}_s{k}", (0.24, 0.02, 0.14), (x + rnd.uniform(-0.01, 0.01), y + 0.01 + k * 0.02,
                                                                 z + rnd.uniform(-0.01, 0.01)),
                             yellow, 0.002, 1, rot_y=rot_y + rnd.uniform(-0.12, 0.12)))
    for k in range(3):
        P.detail.append(bbox(f"{name}_loose{k}", (0.24, 0.003, 0.14), (x + 0.2 + 0.1 * k, y + 0.002 + k * 0.003, z + 0.08 * k - 0.05),
                             yellow, 0.001, 1, rot_y=rot_y + rnd.uniform(-0.8, 0.8)))
    return P
