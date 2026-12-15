# clock.py  -  the old mantel clock on the teacher's desk: walnut, brass, an enamel dial with a hole the shape of the shard.
# Built at the origin (feet on y = 0, dial towards +z), baked standing on the desk of classroom.py with all its light:
# night inside the GLB, morning as a PNG beside it. Run by scripts/assets/floor6-clock.sh. The dial is painted by the game
# (src/floors/floor6/clock.js); nodes: clock_case, hour, minute (the hands turn about their own origin).
import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import numpy as np  # noqa: E402

import classroom as room  # noqa: E402  (also puts the other Blender folders on the path)
import bake5  # noqa: E402
import kit  # noqa: E402
from lib import atmos, bake as LB, geo, textures as tx  # noqa: E402
from lib.geo import T, bbox, box, lathe, material  # noqa: E402

AT, TURN = (0.36, 0.965, 2.58), -0.12         # where classroom.js puts it
CY, RAD, HW = 0.268, 0.132, 0.128             # centre and radius of the arch, half the width of the case
FRONT, DIAL = 0.055, 0.066                    # front of the case, front of the dial
HOLE = (-0.043, 0.0105, 0.02)                 # the hole: below the centre, half width, half height


def walnut(path, px=1024, seed=12):
    """Old French-polished walnut: a wandering figure, dark veins, open pores, a few scratches."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:px, 0:px] / px
    warp = tx.noise(px, 120, rng) * 0.1 + tx.noise(px, 45, rng) * 0.018
    ring = np.sin((x * 9 + warp * 9) * math.tau)
    fine = np.sin((x * 46 + warp * 46 + tx.noise(px, 14, rng) * 0.4) * math.tau)
    pores = tx.noise(px, 1.2, rng)
    pores = np.clip(np.real(np.fft.ifft(np.fft.fft(pores, axis=0) * np.exp(-(np.fft.fftfreq(px)[:, None] * 34) ** 2), axis=0)) * 5 - 0.55, 0, 1)
    k = 0.5 + 0.15 * ring + 0.12 * fine + 0.3 * tx.noise(px, 70, rng)
    a, b = np.array([0.20, 0.095, 0.05]), np.array([0.50, 0.29, 0.155])
    col = a + (b - a) * np.clip(k, 0, 1)[..., None]
    col *= 1 - 0.45 * pores[..., None]
    for _ in range(30):
        cx, cy, an, ln = rng.uniform(0, 1), rng.uniform(0, 1), rng.uniform(0, 3.2), rng.uniform(0.01, 0.07)
        u, v = (x - cx) * math.cos(an) + (y - cy) * math.sin(an), -(x - cx) * math.sin(an) + (y - cy) * math.cos(an)
        col *= 1 + (np.exp(-(u / ln) ** 4 - (v / 0.0008) ** 2) * rng.uniform(0.1, 0.35))[..., None]
    return tx.save(col, path)


def arch(hw, r, foot, seg=40):
    """The outline of the case, (x, y) anticlockwise from bottom left: straight sides, then the arch."""
    a = math.acos(hw / r)
    return [(-hw, foot), (hw, foot)] + [(r * math.cos(a + (math.pi - 2 * a) * i / seg), CY + r * math.sin(a + (math.pi - 2 * a) * i / seg)) for i in range(seg + 1)]


def slab(name, outline, z0, z1, mat, bev=0.0, seg=3):
    """A flat outline (x, y) given thickness along z."""
    n = len(outline)
    v = [(x, y, z0) for x, y in outline] + [(x, y, z1) for x, y in outline]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    ob = kit.mesh(name, v, f, mat)
    room.fix_normals(ob)
    if bev:
        geo.bevel(ob, bev, seg, 50)
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(32))
    return ob


def follow(ob, size):
    """The veneer on the sides and over the top is one sheet, bent round the arch: u runs along the curve."""
    me = ob.data
    uvl = me.uv_layers["UVMap"].data
    for f in me.polygons:
        if abs(f.normal.y) > 0.7 or f.normal.z < -0.7:        # front, back, underside (Blender axes)
            continue
        for k in f.loop_indices:
            x, y, z = me.vertices[me.loops[k].vertex_index].co
            a = math.atan2(x, z - CY) * RAD if z > CY else math.copysign(math.pi / 2 * RAD + CY - z, x)
            uvl[k].uv = ((y + 0.4) / size, a / size)


def line(name, pts, z, r, mat, closed=True):
    return room.tube(name, [(x, y, z) for x, y in pts + (pts[:1] if closed else [])], r, mat, 2)


def diamond(grow=0.0):
    y, w, h = HOLE
    w, h = w + grow, h + grow * 1.6
    return [(0, CY + y - h), (w, CY + y), (0, CY + y + h), (-w, CY + y)]


def ring(name, r, z, t, mat, at=(0, CY), steps=72):
    """A round moulding facing +z: r inner, t wide."""
    return lathe(name, [(r, 0), (r, 0.004), (r + t * 0.2, 0.0075), (r + t * 0.5, 0.0095), (r + t * 0.72, 0.0075), (r + t * 0.78, 0.005), (r + t, 0.004), (r + t, 0)], (at[0], at[1], z), mat, steps, axis="z")


def case(M):
    P = []
    for x in (-0.112, 0.112):
        for z in (-0.05, 0.05):
            P.append(lathe("foot", [(0, 0), (0.011, 0), (0.0165, 0.004), (0.018, 0.009), (0.0145, 0.0145), (0.009, 0.018), (0, 0.018)], (x, 0, z), M.brass, 24))
    for w, d, y0, y1, b in ((0.304, 0.164, 0.017, 0.043, 0.004), (0.29, 0.15, 0.043, 0.052, 0.0042), (0.28, 0.14, 0.052, 0.06, 0.003), (0.27, 0.126, 0.06, 0.072, 0.005)):
        P.append(bbox("base", (w, y1 - y0, d), (0, (y0 + y1) / 2, 0), M.wood, b, 4))
    P.append(bbox("base_brass", (0.2855, 0.0022, 0.1455), (0, 0.0525, 0), M.brass, 0.0008, 2))
    P.append(slab("body", arch(HW, RAD, 0.07), -FRONT, FRONT, M.wood, 0.0035))
    # a raised moulding round the front and the back, and the brass line let into the wood
    for z in (FRONT - 0.001, -FRONT + 0.001):
        P.append(line("mould", arch(HW - 0.0055, RAD - 0.0055, 0.0775), z, 0.0048, M.dark))
    P.append(line("inlay", arch(HW - 0.0145, RAD - 0.0145, 0.0865), FRONT, 0.0011, M.brass))
    q = [(-0.084, 0.101), (-0.078, 0.095), (0.078, 0.095), (0.084, 0.101), (0.084, 0.132), (0.07, 0.137), (-0.07, 0.137), (-0.084, 0.132)]
    P.append(line("inlay2", q, FRONT, 0.0009, M.brass))
    # dial, its brass seat and bezel with a fine bead, hinge and catch
    P.append(lathe("seat", [(0.0965, 0), (0.0965, DIAL - FRONT + 0.001), (0.099, DIAL - FRONT + 0.003), (0.101, 0)], (0, CY, FRONT), M.brass, 72, axis="z"))
    P.append(ring("bezel", 0.0985, FRONT, 0.0135, M.brass))
    for i in range(96):
        a = math.tau * i / 96
        P.append(lathe("bead", [(0, 0.0026), (0.0014, 0.0021), (0.0024, 0.0009), (0.0027, 0)], (math.cos(a) * 0.1068, CY + math.sin(a) * 0.1068, FRONT + 0.007), M.brass, 8, axis="z"))
    P.append(geo.cylinder("hinge", 0.0035, 0.022, (-0.1135, CY, FRONT + 0.004), M.brass, verts=14))
    P.append(bbox("catch", (0.009, 0.006, 0.006), (0.1145, CY, FRONT + 0.005), M.brass, 0.0015, 2))
    # the dial: a plate with a real hole; behind it, the dark
    steps, hole = 96, diamond()
    rim = [(0.0975 * math.sin(math.tau * i / steps), CY - 0.0975 * math.cos(math.tau * i / steps)) for i in range(steps)]
    edge = []
    for i in range(steps):                      # every rim point gets its partner on the diamond
        k = i / steps * 4
        j = int(k)
        (ax, ay), (bx, by) = hole[j], hole[(j + 1) % 4]
        edge.append((ax + (bx - ax) * (k - j), ay + (by - ay) * (k - j)))
    v = [(x, y, DIAL) for x, y in rim + edge] + [(x, y, FRONT + 0.0004) for x, y in edge]
    f, uvs = [], []
    for i in range(steps):
        j = (i + 1) % steps
        f.append((i, j, steps + j, steps + i))
        uvs.append([(0.5 + v[n][0] / 0.2, 0.5 + (v[n][1] - CY) / 0.2) for n in f[-1]])
    P.append(kit.mesh("dial", v, f, M.dial, uvs=uvs))
    f = [(steps + i, steps + (i + 1) % steps, 2 * steps + (i + 1) % steps, 2 * steps + i) for i in range(steps)] + [tuple(range(2 * steps, 3 * steps))]
    P.append(kit.mesh("pit", v, f, M.pit))
    P.append(line("hole_rim", diamond(0.0008), DIAL + 0.0002, 0.0011, M.brass))
    for s in (-1, 1):                           # the two winding holes
        P.append(lathe("wind", [(0.0034, 0), (0.0034, 0.0012), (0.0044, 0.0014), (0.0052, 0)], (s * 0.036, CY - 0.016, DIAL), M.brass, 24, axis="z"))
        P.append(geo.cylinder("wind_dark", 0.0036, 0.0004, (s * 0.036, CY - 0.016, DIAL + 0.0002), M.pit, axis="z", verts=20))
        P.append(box("wind_sq", (0.003, 0.003, 0.0008), (s * 0.036, CY - 0.016, DIAL + 0.0005), M.steel))
    # sides: a round brass fret to let the bell out
    for s in (-1, 1):
        x = s * HW
        P.append(lathe("fret", [(0.021, -0.001), (0.021, 0.002), (0.0235, 0.0032), (0.026, 0.002), (0.0265, -0.001)], (x, 0.215, 0), M.brass, 40, axis="x"))
        P.append(geo.cylinder("fret_dark", 0.0215, 0.0012, (x, 0.215, 0), M.pit, axis="x", verts=32))
        for k in range(-2, 3):
            h = 2 * math.sqrt(0.021 ** 2 - (k * 0.0075) ** 2)
            P.append(box("fret_bar", (0.0016, h, 0.0016), (x + s * 0.0008, 0.215, k * 0.0075), M.brass))
            P.append(box("fret_bar", (0.0016, 0.0016, h), (x + s * 0.0008, 0.215 + k * 0.0075, 0), M.brass))
    # back: an arched door on two hinges, a knob, a keyhole and an old repairer's label with nothing left to read
    P.append(slab("back_door", arch(HW - 0.02, RAD - 0.02, 0.094), -FRONT - 0.0045, -FRONT + 0.001, M.wood, 0.0018, 2))
    for y in (0.14, 0.27):
        P.append(geo.cylinder("back_hinge", 0.003, 0.026, (HW - 0.019, y, -FRONT - 0.004), M.brass, verts=12))
        P.append(bbox("back_leaf", (0.014, 0.024, 0.0014), (HW - 0.028, y, -FRONT - 0.005), M.brass, 0.0005, 1))
    P.append(lathe("knob", [(0.0035, 0), (0.003, -0.006), (0.0065, -0.01), (0.0075, -0.014), (0.005, -0.018), (0, -0.019)], (-HW + 0.034, 0.21, -FRONT - 0.004), M.brass, 24, axis="z"))
    P.append(bbox("key_plate", (0.011, 0.019, 0.0012), (-HW + 0.034, 0.18, -FRONT - 0.005), M.brass, 0.0005, 1))
    P.append(box("key_hole", (0.003, 0.007, 0.0006), (-HW + 0.034, 0.18, -FRONT - 0.0058), M.pit))
    P.append(box("paper", (0.062, 0.04, 0.0004), (0.004, 0.135, -FRONT - 0.0048), M.paper))
    for k in range(4):
        P.append(box("paper_line", (0.048 - (k == 3) * 0.02, 0.0006, 0.0002), (0.004, 0.147 - k * 0.008, -FRONT - 0.0051), M.faded))
    P.append(ring("vent", 0.02, 0, 0.007, M.brass, (0, 0.0), 40))
    P[-1].location, P[-1].rotation_euler = T(0, CY + 0.03, -FRONT - 0.004), (math.pi / 2, 0, math.pi)
    P.append(geo.cylinder("vent_dark", 0.021, 0.001, (0, CY + 0.03, -FRONT - 0.0048), M.pit, axis="z", verts=32))
    for k in range(-2, 3):
        P.append(box("vent_bar", (2 * math.sqrt(0.021 ** 2 - (k * 0.0075) ** 2), 0.0018, 0.0014), (0, CY + 0.03 + k * 0.0075, -FRONT - 0.0056), M.brass))
    return P


def hand(name, length, w, eye, M):
    """A blued steel hand, pierced near its tip, pointing up."""
    e = length * 0.72
    P = [slab("shaft", [(-w, 0), (w, 0), (w * 0.55, e - eye), (-w * 0.55, e - eye)], 0, 0.0011, M.steel, 0.0002, 1),
         slab("tip", [(-w * 0.75, e + eye * 0.9), (w * 0.75, e + eye * 0.9), (0, length)], 0, 0.0011, M.steel, 0.0002, 1),
         lathe("eye", [(eye * 0.6, 0), (eye * 0.6, 0.0011), (eye, 0.0011), (eye, 0)], (0, e, 0), M.steel, 28, axis="z"),
         slab("tail", [(-w, 0), (-w * 1.3, -0.012), (w * 1.3, -0.012), (w, 0)], 0, 0.0011, M.steel, 0.0002, 1),
         lathe("boss", [(0, 0.0016), (0.004, 0.0016), (0.0048, 0.0008), (0.0048, 0)], (0, 0, 0), M.steel, 28, axis="z")]
    if name == "minute":
        P.append(lathe("nut", [(0, 0.0042), (0.0016, 0.004), (0.0028, 0.003), (0.003, 0.0016)], (0, 0, 0), M.brass, 20, axis="z"))
    return P


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=256)
    ap.add_argument("--px", type=int, default=2048)
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out = os.path.abspath(a.out)
    S, D, U, protos, copies, lamps = room.build(out)
    bpy.data.objects.remove(bpy.data.objects["st_clock"])
    M = room.Mats()
    png = os.path.join(out, "tex", "ck_wood.png")
    walnut(png)
    M.wood = material("ck_wood", tex=png, gloss=0.3)
    M.dark = material("ck_dark", (0.03, 0.013, 0.007), gloss=0.28)
    M.brass = material("ck_brass", (0.52, 0.33, 0.12), gloss=0.3, shine=0.6)
    M.steel = material("ck_steel", (0.018, 0.026, 0.06), gloss=0.28, shine=0.4)
    M.dial = material("ck_dial", (0.68, 0.62, 0.47), gloss=0.35)
    M.pit = material("ck_pit", (0.006, 0.005, 0.004), gloss=0.9)
    M.paper = material("ck_paper", (0.46, 0.37, 0.22), gloss=0.9)
    M.faded = material("ck_faded", (0.2, 0.14, 0.08), gloss=0.9)
    body = case(M)
    for o in body:
        if o.name.split(".")[0] not in ("dial",):
            geo.world_uvs(o, 0.34)
        if o.name.split(".")[0] == "body":
            follow(o, 0.34)
    home = {"clock_case": (0, 0, 0), "hour": (0, CY, DIAL + 0.0015), "minute": (0, CY, DIAL + 0.0034)}
    c, s = math.cos(TURN), math.sin(TURN)
    parts = []
    for name, P in (("clock_case", body), ("hour", hand("hour", 0.046, 0.0021, 0.0058, M)), ("minute", hand("minute", 0.068, 0.0016, 0.0045, M))):
        x, y, z = home[name]
        parts.append(room.group(P, name, (AT[0] + x * c + z * s, AT[1] + y, AT[2] - x * s + z * c), TURN))
    LB.lightmap_uvs(parts, 0.003)
    for o in U:
        o.hide_render = True
    bpy.context.view_layer.update()
    atmos.configure(bounds=(-room.W / 2, room.W / 2, room.Z1, room.Z0), grime=0.0, ao=(0.02, 0.55), bounces=8, cam=(0.1, 1.72, 3.55))
    night = bake5.bake(parts, "clock_lightmap", a.px, a.samples, out, detail=True)
    room.sunrise(lamps, U)
    bpy.data.images.remove(bake5.bake(parts, "clock_morning", a.px, a.samples, out, detail=True))
    LB.attach_lightmap(parts, night)
    for o in [o for o in bpy.data.objects if o not in parts]:
        bpy.data.objects.remove(o)
    for o in parts:
        o.location, o.rotation_euler = T(*home[o.name]), (0, 0, 0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "clock.blend"), compress=True)
    LB.export(os.path.join(out, "clock.glb"), os.path.join(out, "clock.stats.json"))


main()
