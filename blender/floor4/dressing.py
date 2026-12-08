# dressing.py  -  the things people leave behind in a station at midnight (Floor 4's set dressing).
#
# Everything here is plain static furniture for the room_detail atlas (nothing the game moves, no markers): an umbrella
# against a bench, a child's shoe under it, a thermos, a wet-floor sign, a mop bucket, cables and pipes on the ceiling,
# a horn loudspeaker, a CCTV camera, a boiler for hot water, a fire extinguisher, a ceiling fan, litter on the floor.
# All shapes are low-poly (a few dozen triangles each); small parts are joined into one mesh per prop.
# Game axes: x right, y up, z towards the player. Each function returns Parts (detail).
import math
import random

import bmesh
import bpy
from mathutils import Vector

import kit
import props
from kit import Parts
from lib.geo import T, _mesh_object, apply_transform, bbox, box, cylinder, join, lathe, material
from lib.lettering import Line, quad


def materials(K):
    """The few extra materials the dressing needs (once per room, after kit.setup)."""
    if getattr(K, "_dressing", False):
        return K
    if not hasattr(K, "paper"):
        props.materials(K)
    p = K._tex
    from lib import textures
    textures.rust(p("rust_iron"), base=(0.06, 0.06, 0.055), seed=61)
    textures.rust(p("rust_steel"), base=(0.14, 0.26, 0.2), seed=62, peel=0.5)
    textures.newsprint(p("newsprint"), seed=63)
    K.iron_rust = material("iron_rust", tex=p("rust_iron"), rough=0.6)
    K.steel_rust = material("steel_rust", tex=p("rust_steel"), rough=0.5)
    K.news = material("newsprint", tex=p("newsprint"), rough=0.9)
    K.red_paint = material("paint_red", color=(0.34, 0.035, 0.03), rough=0.4)
    K.can_red = material("can_red", color=(0.42, 0.05, 0.04), rough=0.3)
    K.warn_yellow = material("warn_yellow", color=(0.78, 0.58, 0.04), rough=0.5)
    K.zinc = material("zinc", color=(0.36, 0.38, 0.39), rough=0.4)
    K.bakelite = material("bakelite", color=(0.05, 0.04, 0.035), rough=0.4)
    K.plastic_blue = material("plastic_blue", color=(0.05, 0.12, 0.26), rough=0.5)
    K.shoe_red = material("shoe_red", color=(0.38, 0.04, 0.05), rough=0.5)
    K.coat = material("coat_dark", tex=p("canvas"), rough=0.95, tint=(0.4, 0.46, 0.44))
    K.signal_red = material("signal_red", color=(0.4, 0.02, 0.02), emit=((1.0, 0.09, 0.04), 1.6), unbaked=1, emissive=1)
    K.counter_top = material("counter_top", tex=p("bench_wood"), rough=0.5, tint=(1.6, 1.45, 1.2))
    K._dressing = True
    return K


# ------------------------------------------------------------------ geometry helpers

def tube_path(name, pts, r, mat, seg=8, cap=True):
    """A round tube swept along the polyline pts (game axes), radius r. One smooth mesh."""
    path = [Vector(T(*p)) for p in pts]
    n = len(path)
    bm = bmesh.new()
    rings, prev = [], None
    for i, p in enumerate(path):
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        if prev is None:
            a = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            nrm = t.cross(a).normalized()
        else:
            nrm = (prev - t * prev.dot(t)).normalized()
        binorm = t.cross(nrm)
        prev = nrm
        rings.append([bm.verts.new(p + (nrm * math.cos(k * math.tau / seg) + binorm * math.sin(k * math.tau / seg)) * r)
                      for k in range(seg)])
    for i in range(n - 1):
        for k in range(seg):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
    if cap:
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _mesh_object(name, bm, mat, smooth=True)


def along(objs, name, base, direction, roll=0.0, axis="y"):
    """Join objs (built about the game origin: standing up along +y, or with axis='z' pointing along +z) and lay the
    result so that axis points along `direction`, its origin at `base`."""
    from mathutils import Matrix, Quaternion
    bpy.context.view_layer.update()
    for o in objs:
        apply_transform(o)
    ob = join(objs, name)
    bpy.context.view_layer.update()
    ob.data.transform(ob.matrix_world)                      # the joined mesh keeps its first part's origin: reset it
    ob.matrix_world = Matrix.Identity(4)
    d = T(*direction).normalized()
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = d.to_track_quat("Z", "Y") if axis == "y" else d.to_track_quat("-Y", "Z")
    if roll:
        ob.rotation_quaternion = ob.rotation_quaternion @ Quaternion((0, 0, 1) if axis == "y" else (0, -1, 0), roll)
    ob.location = T(*base)
    return ob


def _rng(seed):
    return random.Random(seed)


# ------------------------------------------------------------------ the left-behind things

def umbrella(K, name, x, z, lean=(0.22, 0.0), y=0.0, length=0.86, mat=None, roll=0.0):
    """A furled black umbrella, its crook up, leaning (lean = how far the top goes in x and z per metre of height)
    with its tip on the floor at (x, y, z)."""
    P = Parts()
    mat = mat or K.black
    top = length
    pieces = [
        cylinder(f"{name}_shaft", 0.006, length, (0, length / 2, 0), K.chrome, verts=6),
        lathe(f"{name}_cloth", [(0.004, 0.0), (0.022, 0.05), (0.036, 0.22), (0.032, 0.42), (0.012, 0.56), (0.006, 0.6)],
              (0, 0.14, 0), mat, 12),
        cylinder(f"{name}_ferrule", 0.009, 0.05, (0, 0.025, 0), K.brass, verts=6),
        tube_path(f"{name}_crook", [(0.0, top + (math.sin(a) * 0.045), -0.045 + math.cos(a) * 0.045) for a in
                                    [k * math.pi / 6 for k in range(0, 7)]], 0.012, K.wood_dark, seg=6),
        cylinder(f"{name}_strap", 0.019, 0.02, (0, 0.5, 0), K.bakelite, verts=8),
    ]
    d = (lean[0], 1.0, lean[1])
    P.detail.append(along(pieces, name, (x, y, z), d, roll))
    return P


def child_shoe(K, name, x, z, rot_y=0.0, y=0.0, mat=None):
    """A small child's red shoe lying on its side: sole, upper, a strap and a buckle. About 15 cm long."""
    P = Parts()
    mat = mat or K.shoe_red
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    parts = [
        bbox(f"{name}_sole", (0.145, 0.016, 0.058), at(0, 0.011, 0), K.rubber, 0.006, 1, rot_y),
        bbox(f"{name}_toe", (0.06, 0.04, 0.056), at(0.04, 0.036, 0), mat, 0.016, 2, rot_y),
        bbox(f"{name}_upper", (0.07, 0.05, 0.054), at(-0.022, 0.044, 0), mat, 0.014, 2, rot_y),
        bbox(f"{name}_heel", (0.04, 0.05, 0.054), at(-0.052, 0.04, 0), mat, 0.012, 2, rot_y),
        box(f"{name}_strap", (0.014, 0.012, 0.058), at(-0.012, 0.074, 0), K.black, rot_y),
        box(f"{name}_buckle", (0.011, 0.011, 0.012), at(-0.012, 0.074, 0.03), K.brass, rot_y),
    ]
    P.detail.append(props.merged(parts, name))
    return P


def satchel(K, name, x, z, rot_y=0.0, y=0.0, mat=None):
    """A child's school satchel (书包) lying on its back: a rounded box, a flap with a brass clasp, a front pocket and a
    strap trailing over the floor. About 30 cm wide."""
    P = Parts()
    mat = mat or K.plastic_blue
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    parts = [
        bbox(f"{name}_body", (0.3, 0.11, 0.24), at(0, 0.055, 0), mat, 0.035, 2, rot_y),
        bbox(f"{name}_flap", (0.31, 0.014, 0.17), at(0, 0.116, 0.035), mat, 0.005, 1, rot_y),
        box(f"{name}_clasp", (0.03, 0.012, 0.03), at(0, 0.125, 0.1), K.brass, rot_y),
        bbox(f"{name}_pocket", (0.2, 0.07, 0.04), at(0, 0.045, 0.135), mat, 0.012, 1, rot_y),
        bbox(f"{name}_handle", (0.1, 0.02, 0.02), at(-0.16, 0.11, 0.0), K.black, 0.006, 1, rot_y),
    ]
    P.detail.append(props.merged(parts, name))
    P.detail.append(tube_path(f"{name}_strap", [at(0.14, 0.06, -0.12), at(0.26, 0.012, -0.2), at(0.42, 0.007, -0.16),
                                               at(0.52, 0.007, -0.05), at(0.62, 0.007, -0.02)], 0.009, K.black, seg=6))
    return P


def umbrella_stand(K, name, x, z, n=7, seed=3, r=0.17, height=0.45):
    """A zinc bucket full of unclaimed umbrellas, crooks up, leaning out every which way."""
    P = Parts()
    rg = _rng(seed)
    P.detail.append(lathe(f"{name}_bucket", [(0.0, 0.0), (r * 0.9, 0.0), (r, 0.02), (r * 1.12, height), (r * 1.12 + 0.012, height + 0.008),
                                             (r * 1.12 - 0.006, height), (r * 0.95, 0.05), (0.0, 0.05)], (x, 0, z), K.zinc, 20))
    mats = [K.black, K.black, K.red_paint, K.plastic_blue, K.black, K.wood_dark, K.black, K.red_paint]
    for k in range(n):
        a = k * math.tau / n + rg.uniform(-0.3, 0.3)
        t = rg.uniform(0.12, 0.34)
        ln = rg.uniform(0.78, 0.96)
        P += umbrella(K, f"{name}_u{k}", x + math.cos(a) * 0.06, z + math.sin(a) * 0.06, lean=(math.cos(a) * t, math.sin(a) * t),
                      y=0.06, length=ln, mat=mats[k % len(mats)], roll=rg.uniform(0, math.tau))
    return P


def coat_on_hook(K, name, x, y, z, rot_y=0.0):
    """A dark padded coat hanging from a wall hook (y = the hook): collar, torso, two sleeves, buttons. Faces +z."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    parts = [
        bbox(f"{name}_plate", (0.08, 0.1, 0.02), at(0, 0.0, 0.01), K.iron, 0.004, 1, rot_y),
        cylinder(f"{name}_hook", 0.009, 0.07, at(0, 0.0, 0.05), K.iron, axis="z", verts=6),
        bbox(f"{name}_hanger", (0.42, 0.014, 0.014), at(0, -0.07, 0.065), K.wood_dark, 0.004, 1, rot_y),
        bbox(f"{name}_torso", (0.4, 0.74, 0.11), at(0, -0.46, 0.09), K.coat, 0.05, 2, rot_y),
        bbox(f"{name}_collar", (0.2, 0.06, 0.075), at(0, -0.1, 0.1), K.coat, 0.02, 1, rot_y),
        bbox(f"{name}_sleeve_l", (0.12, 0.62, 0.1), at(-0.27, -0.45, 0.08), K.coat, 0.045, 2, rot_y),
        bbox(f"{name}_sleeve_r", (0.12, 0.62, 0.1), at(0.27, -0.45, 0.08), K.coat, 0.045, 2, rot_y),
    ]
    for k in range(3):
        parts.append(cylinder(f"{name}_button{k}", 0.012, 0.01, at(0.03, -0.26 - k * 0.15, 0.148), K.brass, axis="z", verts=8))
    P.detail.append(props.merged(parts, name))
    return P


def ladder(K, name, x, y_top, z_top, z_foot, width=0.42, rungs=7, along_x=False):
    """A wooden step ladder leaning on a wall: two round rails and rungs. By default it leans on a wall at the back (top at
    z_top, foot at z_foot, centred on x); with along_x it leans on a side wall: top at x=z_top, foot at x=z_foot, centred on
    z=x (the parameters are then: x = the z it stands at)."""
    P = Parts()

    def pt(across, up, out):
        return (out, up, across) if along_x else (across, up, out)
    for side, dx in (("l", -width / 2), ("r", width / 2)):
        P.detail.append(tube_path(f"{name}_rail_{side}", [pt(x + dx, 0.0, z_foot), pt(x + dx, y_top, z_top)], 0.022, K.wood_dark, seg=6))
    for k in range(rungs):
        t = (k + 0.5) / rungs
        out = z_foot + (z_top - z_foot) * t
        P.detail.append(tube_path(f"{name}_rung{k}", [pt(x - width / 2, y_top * t, out), pt(x + width / 2, y_top * t, out)], 0.014, K.wood_dark, seg=6))
    return P


def boxes_stack(K, name, x, z, rot_y=0.0, y=0.0):
    """Three unclaimed cardboard boxes stacked askew, tape across the top one."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    P.detail += [
        bbox(f"{name}_a", (0.6, 0.36, 0.42), at(0, 0.18, 0), K.manila, 0.008, 1, rot_y),
        bbox(f"{name}_b", (0.46, 0.28, 0.36), at(0.04, 0.5, 0.0), K.manila, 0.008, 1, rot_y + 0.2),
        bbox(f"{name}_c", (0.34, 0.22, 0.3), at(-0.02, 0.75, 0.02), K.manila, 0.008, 1, rot_y - 0.15),
        box(f"{name}_tape", (0.05, 0.004, 0.31), at(-0.02, 0.862, 0.02), K.tape, rot_y - 0.15),
    ]
    return P


def consolidate(K, P, name="dressing"):
    """Join all the static pieces of a room's dressing into one mesh: one draw call per material, not one per prop.
    (Nothing here is ever moved by the game or looked up by name; the lettering faces stay apart: kit.Lettering packs their
    textures and gives them their UVs when the room is finished.)"""
    faces = {f[0].name for f in K.letters.faces}
    objs = [o for o in P.detail if getattr(o, "type", "") == "MESH" and o.name not in faces]
    rest = [o for o in P.detail if o not in objs]
    if objs:
        P.detail = [props.merged(objs, name)] + rest
    return P


def barrow(K, name, x, z, rot_y=0.0, load=True):
    """A railway luggage barrow (行李车): a wooden bed on an iron frame, two big iron wheels, a long push handle, a leather
    trunk strapped on. About 1.3 m long, its handle towards +z (before rot_y)."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, dy, z - dx * s + dz * c)
    parts = [
        bbox(f"{name}_bed", (0.64, 0.05, 1.25), at(0, 0.5, 0.0), K.wood_dark, 0.01, 1, rot_y),
        bbox(f"{name}_rail_l", (0.04, 0.06, 1.3), at(-0.3, 0.45, 0.0), K.iron, 0.006, 1, rot_y),
        bbox(f"{name}_rail_r", (0.04, 0.06, 1.3), at(0.3, 0.45, 0.0), K.iron, 0.006, 1, rot_y),
        bbox(f"{name}_nose", (0.64, 0.12, 0.04), at(0, 0.52, -0.62), K.iron, 0.006, 1, rot_y),
        bbox(f"{name}_foot", (0.5, 0.04, 0.05), at(0, 0.02, -0.5), K.iron, 0.006, 1, rot_y),
        bbox(f"{name}_leg_l", (0.035, 0.45, 0.035), at(-0.26, 0.25, -0.5), K.iron, 0.005, 1, rot_y),
        bbox(f"{name}_leg_r", (0.035, 0.45, 0.035), at(0.26, 0.25, -0.5), K.iron, 0.005, 1, rot_y),
        cylinder(f"{name}_axle", 0.016, 0.8, at(0, 0.3, 0.2), K.iron, axis="x", verts=8),
    ]
    parts[-1].rotation_euler.z = rot_y
    for sd in (-1, 1):
        w = cylinder(f"{name}_wheel{sd}", 0.3, 0.05, at(sd * 0.4, 0.3, 0.2), K.rubber, axis="x", verts=20)
        w.rotation_euler.z = rot_y
        parts.append(w)
        hub = cylinder(f"{name}_hub{sd}", 0.06, 0.07, at(sd * 0.4, 0.3, 0.2), K.zinc, axis="x", verts=10)
        hub.rotation_euler.z = rot_y
        parts.append(hub)
        parts.append(tube_path(f"{name}_handle{sd}", [at(sd * 0.27, 0.52, 0.6), at(sd * 0.27, 0.95, 1.15), at(sd * 0.27, 1.05, 1.3)], 0.018, K.wood_dark, seg=6))
    parts.append(tube_path(f"{name}_grip", [at(-0.27, 1.05, 1.3), at(0.27, 1.05, 1.3)], 0.022, K.wood_dark, seg=6))
    if load:
        parts += props.suitcase(K, f"{name}_trunk", *at(0.0, 0.0, -0.05)[:1], 0.525, at(0, 0, -0.05)[2], 0.52, 0.7, 0.3, K.leather, rot_y=rot_y)
    P.detail.append(props.merged(parts, name))
    return P


def bulkhead(K, name, x, y, z, rot_y=0.0, watts=30.0):
    """A caged bulkhead lamp on a wall (an old incandescent bulb behind a wire cage), facing +z before rot_y: back plate, iron
    dome, a self-lit bulb (not baked) and a warm baked light in front of it."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    P.detail += [
        bbox(f"{name}_plate", (0.2, 0.2, 0.025), at(0, 0, 0.0125), K.iron, 0.01, 2, rot_y),
        bbox(f"{name}_dome", (0.15, 0.15, 0.1), at(0, 0, 0.075), K.iron, 0.03, 2, rot_y),
        bbox(f"{name}_cage_h", (0.17, 0.012, 0.012), at(0, 0.0, 0.135), K.zinc, 0.003, 1, rot_y),
        bbox(f"{name}_cage_v", (0.012, 0.17, 0.012), at(0, 0.0, 0.135), K.zinc, 0.003, 1, rot_y),
    ]
    P.unbaked.append(cylinder(f"{name}_bulb", 0.04, 0.06, at(0, 0, 0.1), K.bulb_warm, axis="z", verts=12))
    P.unbaked[-1].rotation_euler.z = rot_y
    kit.warm_light(f"bake_{name}", at(0, 0, 0.2), watts, 0.04)
    return P


def open_corridor(K, name, x, z_wall, w=1.2, h=2.2, length=6.0, watts=25.0):
    """A dark way off the room through the back wall at z_wall (an opening in it, made by the caller): a steel frame, a short
    tiled corridor with a bare bulb far inside it (so the opening is a dim warm rectangle in the dark). Statics + a bulb."""
    P = Parts()
    hl, hr = x - w / 2, x + w / 2
    P.static += [
        bbox(f"{name}_frame_top", (w + 0.16, 0.08, 0.16), (x, h + 0.04, z_wall + 0.01), K.steel, 0.01, 2),
        bbox(f"{name}_frame_l", (0.08, h, 0.16), (hl - 0.04, h / 2, z_wall + 0.01), K.steel, 0.01, 2),
        bbox(f"{name}_frame_r", (0.08, h, 0.16), (hr + 0.04, h / 2, z_wall + 0.01), K.steel, 0.01, 2),
    ]
    zc0, zc1 = z_wall - 0.05, z_wall - length
    ww = w + 0.5
    cor = [box(f"{name}_floor", (ww, 0.1, length), (x, -0.05, (zc0 + zc1) / 2), K.terrazzo),
           box(f"{name}_ceil", (ww, 0.1, length), (x, h + 0.2 + 0.05, (zc0 + zc1) / 2), K.ceiling)]
    from lib.geo import world_uvs
    world_uvs(cor[0], 1.0)
    world_uvs(cor[1], 2.0)
    P.static += cor
    P += kit.wall(K, f"{name}_l", "left", x - ww / 2, (zc1, zc0))
    P += kit.wall(K, f"{name}_r", "right", x + ww / 2, (zc1, zc0))
    P += kit.wall(K, f"{name}_end", "back", zc1, (x - ww / 2, x + ww / 2))
    P.unbaked.append(cylinder(f"{name}_bulb", 0.05, 0.08, (x, h - 0.05, zc1 + 0.8), K.bulb_warm, verts=12))
    P.static.append(cylinder(f"{name}_bulb_cap", 0.06, 0.1, (x, h + 0.04, zc1 + 0.8), K.iron, verts=12))
    kit.warm_light(f"{name}_light", (x, h - 0.2, zc1 + 0.9), watts)
    return P


def signal(K, name, x, y, z):
    """A railway signal on a post by the track: iron post, a black housing, one dull red lens (self-lit, not baked)."""
    P = Parts()
    P.detail += [
        cylinder(f"{name}_post", 0.05, y + 1.5, (x, (y - 0.9) / 2, z), K.iron, verts=8),
        bbox(f"{name}_head", (0.3, 0.7, 0.2), (x, y + 0.3, z), K.black, 0.02, 2),
    ]
    P.unbaked.append(cylinder(f"{name}_lens", 0.09, 0.03, (x, y + 0.5, z + 0.11), K.signal_red, axis="z", verts=14))
    return P


def pendant(K, name, x, z, drop=0.9, watts=45.0, shade=True):
    """A bare bulb on a cloth flex from the ceiling, in a little enamel shade: the self-lit bulb is not baked, the warm light is."""
    from kit import H
    P = Parts()
    y = H - drop
    P.detail += [
        cylinder(f"{name}_rose", 0.045, 0.03, (x, H - 0.015, z), K.zinc, verts=10),
        cylinder(f"{name}_flex", 0.004, drop - 0.1, (x, H - 0.03 - (drop - 0.1) / 2, z), K.black, verts=6),
        cylinder(f"{name}_socket", 0.022, 0.07, (x, y + 0.1, z), K.bakelite, verts=10),
    ]
    if shade:
        P.detail.append(lathe(f"{name}_shade", [(0.026, 0.0), (0.05, -0.03), (0.11, -0.12), (0.125, -0.15), (0.118, -0.152), (0.045, -0.032)],
                              (x, y + 0.08, z), K.enamel_white, 18))
    P.unbaked.append(cylinder(f"{name}_bulb", 0.035, 0.07, (x, y, z), K.bulb_warm, verts=12))
    kit.warm_light(f"bake_{name}", (x, y - 0.12, z), watts, 0.04)
    return P


def thermos_on(K, name, x, y, z, mat=None, tip=0.0):
    """The old tin thermos flask (props.thermos) as a Parts; tip lays it over by this angle about x."""
    P = Parts()
    P.detail += props.thermos(K, name, x, y, z, mat or K.cloth)
    return P


def mop_bucket(K, name, x, z, rot_y=0.0):
    """A grey plastic mop bucket on castors with a wringer, and a wooden mop leaning on the wall behind it."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, dy, z - dx * s + dz * c)
    bucket = lathe(f"{name}_body", [(0.0, 0.03), (0.15, 0.03), (0.17, 0.05), (0.22, 0.32), (0.23, 0.34), (0.215, 0.34),
                                    (0.205, 0.32), (0.15, 0.06), (0.0, 0.06)], at(0, 0, 0), K.plastic_blue, 20)
    water = cylinder(f"{name}_water", 0.2, 0.01, at(0, 0.25, 0), K.dark, verts=18)
    wr = [bbox(f"{name}_wringer", (0.2, 0.18, 0.04), at(0, 0.28, 0.2), K.zinc, 0.01, 1, rot_y),
          bbox(f"{name}_handle", (0.02, 0.03, 0.28), at(0.17, 0.36, 0.02), K.zinc, 0.006, 1, rot_y)]
    for k, (dx, dz) in enumerate(((0.1, 0.1), (-0.1, 0.1), (0.1, -0.1), (-0.1, -0.1))):
        wr.append(cylinder(f"{name}_castor{k}", 0.018, 0.02, at(dx, 0.018, dz), K.black, axis="x", verts=8))
    P.detail += [bucket, water] + wr
    stick = cylinder(f"{name}_stick", 0.012, 1.3, (0.0, 0.65, 0.0), K.wood_dark, verts=6)
    head = lathe(f"{name}_head", [(0.0, 0.0), (0.05, 0.0), (0.075, 0.12), (0.03, 0.2), (0.0, 0.22)], (0, 0, 0), K.canvas, 12)
    P.detail.append(along([stick, head], f"{name}_mop", at(0.28, 0.0, -0.12), (0.0, 1.0, -0.1)))
    return P


def wet_sign(K, name, x, z, rot_y=0.0, y=0.0, zh="小心地滑", en="CAUTION  WET FLOOR"):
    """A yellow A-frame 'wet floor' sign (the Chinese is an ordinary notice: careful, slippery). 60 cm tall, facing +z."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)
    lean = 0.21

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    for sgn in (1, -1):
        slab = bbox(f"{name}_leaf{sgn}", (0.27, 0.58, 0.012), at(0, 0.29, sgn * 0.06), K.warn_yellow, 0.005, 1, rot_y)
        slab.rotation_euler.x = -sgn * lean
        P.detail.append(slab)
    nz, ny = math.cos(lean) * 0.0075, math.sin(lean) * 0.0075
    P.detail.append(K.letters.face(f"{name}_face", 0.235, 0.54, at(0, 0.29 + ny, 0.06 + nz), [
        Line(zh, kit.FONT_ZH, 0.07, 0, 0.14), Line(en, kit.FONT_EN, 0.027, 0, -0.02),
        Line("!", kit.FONT_EN, 0.11, 0, -0.16)], bg=(0.74, 0.55, 0.05), ink=(0.06, 0.05, 0.04), rot_y=rot_y,
        tilt=-lean, grime=0.5))
    return P


def extinguisher(K, name, x, y, z, rot_y=0.0):
    """A red fire extinguisher on a wall bracket (y = bottom): body, neck, valve, hose, a steel strap."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    P.detail += [
        lathe(f"{name}_body", [(0.0, 0.0), (0.055, 0.0), (0.075, 0.03), (0.078, 0.2), (0.07, 0.34), (0.03, 0.4), (0.0, 0.4)], at(0, 0, 0), K.red_paint, 16),
        cylinder(f"{name}_valve", 0.018, 0.07, at(0, 0.44, 0), K.brass, verts=8),
        bbox(f"{name}_lever", (0.1, 0.014, 0.02), at(0.04, 0.485, 0), K.black, 0.004, 1, rot_y),
        bbox(f"{name}_strap", (0.17, 0.03, 0.17), at(0, 0.24, 0), K.zinc, 0.006, 1, rot_y),
        tube_path(f"{name}_hose", [at(0.0, 0.43, 0.02), at(0.07, 0.38, 0.06), at(0.09, 0.2, 0.07), at(0.07, 0.1, 0.05)], 0.007, K.black, seg=6),
    ]
    return P


def horn_speaker(K, name, x, y, z, aim=(0.0, -0.3, 1.0), r=0.14, length=0.3):
    """A 1990s PA horn loudspeaker (圆号喇叭): a metal trumpet on a bracket. (x, y, z) is the throat; it opens along aim."""
    P = Parts()
    horn = lathe(f"{name}_horn", [(0.02, 0.0), (0.035, 0.04), (0.06, 0.12), (0.1, 0.22), (r, length), (r - 0.008, length), (0.095, 0.22),
                                  (0.055, 0.12), (0.03, 0.04), (0.012, 0.0)], (0, 0, 0), K.zinc, 20)
    can = cylinder(f"{name}_driver", 0.06, 0.1, (0, -0.05, 0), K.bakelite, verts=14)
    brk = bbox(f"{name}_bracket", (0.02, 0.02, 0.2), (0, -0.04, -0.1), K.iron, 0.004, 1)
    P.detail.append(along([horn, can, brk], name, (x, y, z), aim))
    return P


def cctv(K, name, x, y, z, aim=(0.0, -0.4, 1.0), wall_z=None):
    """A CCTV camera in a box housing on a short arm (the 1990s grey one), aimed along `aim`."""
    P = Parts()
    body = bbox(f"{name}_body", (0.09, 0.09, 0.3), (0, 0, 0.15), K.grey, 0.012, 2)
    hood = bbox(f"{name}_hood", (0.11, 0.015, 0.32), (0, 0.054, 0.16), K.grey, 0.005, 1)
    lens = cylinder(f"{name}_lens", 0.028, 0.03, (0, 0, 0.31), K.black, axis="z", verts=12)
    mount = bbox(f"{name}_mount", (0.03, 0.12, 0.03), (0, 0.075, 0.02), K.iron, 0.006, 1)
    plate = bbox(f"{name}_plate", (0.1, 0.02, 0.1), (0, 0.14, 0.02), K.iron, 0.006, 1)
    P.detail.append(along([body, hood, lens, mount, plate], name, (x, y, z), aim, 0.0, axis="z"))
    return P


def boiler(K, name, x, z, rot_y=0.0):
    """A stainless-steel hot-water boiler (开水炉) with a tap and a stand, 1.1 m tall; the old tin cup hangs on a chain."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, dy, z - dx * s + dz * c)
    P.detail += [
        lathe(f"{name}_body", [(0.0, 0.5), (0.2, 0.5), (0.25, 0.56), (0.26, 0.95), (0.23, 1.04), (0.1, 1.1), (0.0, 1.1)], at(0, 0, 0), K.chrome, 24),
        bbox(f"{name}_stand", (0.46, 0.5, 0.46), at(0, 0.25, 0), K.grey, 0.02, 2, rot_y),
        bbox(f"{name}_tap", (0.04, 0.04, 0.12), at(0, 0.7, 0.3), K.brass, 0.008, 1, rot_y),
        cylinder(f"{name}_spout", 0.012, 0.06, at(0, 0.66, 0.35), K.brass, verts=8),
        bbox(f"{name}_tray", (0.34, 0.02, 0.2), at(0, 0.5, 0.3), K.iron, 0.005, 1, rot_y),
        cylinder(f"{name}_pipe", 0.02, 1.0, at(0.0, 0.5, -0.27), K.zinc, verts=8),
    ]
    P.detail.append(lathe(f"{name}_cup", [(0.0, 0.0), (0.035, 0.0), (0.045, 0.08), (0.042, 0.08), (0.032, 0.005), (0.0, 0.005)],
                          at(0.34, 0.52, 0.3), K.enamel_white, 14))
    return P


def ceiling_fan(K, name, x, z, rod=0.45, blade=0.62, drop_from=None):
    """An old three-blade ceiling fan, switched off: a rod from the ceiling, a motor drum, three wooden blades."""
    from kit import H
    P = Parts()
    top = H
    y = top - rod
    pieces = [
        cylinder(f"{name}_rod", 0.012, rod, (x, top - rod / 2, z), K.iron, verts=8),
        cylinder(f"{name}_canopy", 0.05, 0.04, (x, top - 0.02, z), K.zinc, verts=14),
        lathe(f"{name}_motor", [(0.0, 0.0), (0.09, 0.0), (0.115, 0.04), (0.115, 0.1), (0.07, 0.14), (0.0, 0.15)], (x, y - 0.15, z), K.zinc, 18),
    ]
    for k in range(3):
        a = k * math.tau / 3 + 0.5
        b = bbox(f"{name}_blade{k}", (blade, 0.012, 0.14), (x + math.cos(a) * (blade / 2 + 0.1), y - 0.1, z + math.sin(a) * (blade / 2 + 0.1)), K.wood_dark, 0.004, 1, -a)
        pieces.append(b)
    P.detail += pieces
    return P


def fuse_box(K, name, x, y, z, w=0.4, h=0.55, rot_y=0.0, open_door=0.6):
    """A grey electrical cabinet on the wall with its door ajar (rust at the foot), dark inside."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    P.detail += [
        bbox(f"{name}_case", (w, h, 0.14), at(0, h / 2, 0.07), K.grey, 0.01, 2, rot_y),
        box(f"{name}_inside", (w - 0.06, h - 0.06, 0.01), at(0, h / 2, 0.146), K.dark, rot_y),
    ]
    dw = w - 0.02
    d = bbox(f"{name}_door", (dw, h - 0.02, 0.014), (0, 0, 0), K.grey, 0.006, 1)
    d.location = T(*at(-w / 2 + 0.01 + (dw / 2) * math.cos(open_door), h / 2, 0.15 + (dw / 2) * math.sin(open_door)))
    d.rotation_euler.z = rot_y - open_door
    P.detail.append(d)
    P.detail.append(box(f"{name}_warn", (0.07, 0.05, 0.004), at(w / 4, h * 0.75, 0.152), K.warn_yellow, rot_y))
    return P


def pipes_along(K, name, pts, r=0.035, sleeves=True):
    """A run of pipe (or conduit) along a polyline with a collar every metre or so."""
    P = Parts()
    P.detail.append(tube_path(name, pts, r, K.iron_rust, seg=10))
    if sleeves:
        for k in range(len(pts) - 1):
            a, b = Vector(pts[k]), Vector(pts[k + 1])
            n = max(1, int((b - a).length / 1.1))
            for j in range(1, n + 1):
                m = a + (b - a) * (j / (n + 1))
                d = (b - a).normalized()
                col = cylinder(f"{name}_collar{k}_{j}", r * 1.25, 0.04, (m.x, m.y, m.z), K.zinc, verts=10)
                col.rotation_mode = "QUATERNION"
                col.rotation_quaternion = T(*d).to_track_quat("Z", "Y")
                P.detail.append(col)
    return P


def cable_run(K, name, pts, r=0.007, mat=None):
    """A black cable on the floor or along a wall: a thin tube through the points."""
    P = Parts()
    P.detail.append(tube_path(name, pts, r, mat or K.rubber, seg=6))
    return P


def newspaper(K, name, x, y, z, rot_y=0.0, w=0.4, d=0.28):
    """A folded newspaper left on a seat (two flat sheets, one slightly rumpled)."""
    P = Parts()
    for k, (dx, dz, a) in enumerate(((0, 0, 0.0), (0.03, 0.02, 0.35))):
        P.detail.append(quad(f"{name}_{k}", w, d, (x + dx, y + 0.003 * (k + 1), z + dz), K.news, rot_y + a, tilt=-math.pi / 2))
    return P


def litter(K, name, seed, count, area, avoid=(), y=0.0):
    """Scatter litter on the floor: paper scraps, crushed cans, cups, ticket stubs. area = (x0, x1, z0, z1);
    avoid = [(x, z, r)] circles to keep clear. Deterministic for a seed."""
    P = Parts()
    rg = _rng(seed)
    x0, x1, z0, z1 = area
    made = 0
    tries = 0
    while made < count and tries < count * 20:
        tries += 1
        x, z = rg.uniform(x0, x1), rg.uniform(z0, z1)
        if any((x - ax) ** 2 + (z - az) ** 2 < ar * ar for ax, az, ar in avoid):
            continue
        kind = rg.choice(["paper", "paper", "paper", "can", "cup", "stub", "news", "paper"])
        a = rg.uniform(0, math.tau)
        nm = f"{name}_{made}"
        if kind == "paper":
            w, d = rg.uniform(0.08, 0.22), rg.uniform(0.08, 0.2)
            P.detail.append(quad(nm, w, d, (x, y + 0.002, z), K.paper, a, tilt=-math.pi / 2))
        elif kind == "news":
            w, d = rg.uniform(0.2, 0.34), rg.uniform(0.14, 0.24)
            P.detail.append(quad(nm, w, d, (x, y + 0.002, z), K.news, a, tilt=-math.pi / 2))
        elif kind == "stub":
            P.detail.append(quad(nm, 0.06, 0.035, (x, y + 0.002, z), K.ticket_card, a, tilt=-math.pi / 2))
        elif kind == "can":
            cn = cylinder(nm, 0.033, 0.11, (x, y + 0.033, z), K.can_red if rg.random() < 0.6 else K.chrome, axis="x", verts=10)
            cn.rotation_euler.z = a
            P.detail.append(cn)
        else:
            P.detail.append(lathe(nm, [(0.0, 0.0), (0.028, 0.0), (0.04, 0.09), (0.036, 0.09), (0.025, 0.004), (0.0, 0.004)],
                                  (x, y, z), K.enamel_white, 10))
        made += 1
    return P


def board_with_notes(K, name, x, y, z, w, h, notes, rot_y=0.0):
    """A wooden notice board with a dark frame and several pinned sheets. notes = [(w, h, dx, dy, tilt, lines)]
    (lines are lettering Lines on the sheet). Faces +z before rot_y."""
    P = Parts()
    c, s = math.cos(rot_y), math.sin(rot_y)

    def at(dx, dy, dz):
        return (x + dx * c + dz * s, y + dy, z - dx * s + dz * c)
    P.detail.append(bbox(f"{name}_frame", (w + 0.06, h + 0.06, 0.04), at(0, 0, 0), K.wood_dark, 0.008, 1, rot_y))
    P.detail.append(box(f"{name}_cork", (w, h, 0.012), at(0, 0, 0.02), K.canvas, rot_y))
    for k, (nw, nh, dx, dy, tilt, lines) in enumerate(notes):
        face = K.letters.face(f"{name}_note{k}", nw, nh, at(dx, dy, 0.03 + 0.001 * k), lines, bg=(0.84, 0.82, 0.74),
                              ink=(0.13, 0.11, 0.11), rot_y=rot_y, grime=0.3, tex="paper")
        face.rotation_euler.y += tilt
        P.detail.append(face)
    return P
