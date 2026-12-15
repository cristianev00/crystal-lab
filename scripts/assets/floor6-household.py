# The two servants of Floor 5 as they were when they lived: the paper figures without their wooden base and bamboo sticks,
# with legs, shoes, a neck and whole sleeves. Nothing is painted: every new part takes its colour from a spot of the same picture.
#   blender -b --factory-startup --python scripts/assets/floor6-household.py -- maid|servant in.glb out.glb
# x: their left and right, y: -front/+back, z: up, in metres.
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

WHO, SRC, OUT = sys.argv[sys.argv.index("--") + 1 :][:3]
MAID = WHO == "maid"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
bpy.context.view_layer.update()
body = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.polygons))
body.data.transform(body.matrix_world)
body.parent = None
body.matrix_world.identity()
P = np.array([v.co for v in body.data.vertices])
UVL = body.data.uv_layers[0].data
uv_of = {}
for lo in body.data.loops:
    uv_of.setdefault(lo.vertex_index, tuple(UVL[lo.index].uv))
pic = next(n.image for m in body.data.materials for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and n.outputs["Color"].links and n.outputs["Color"].links[0].to_socket.name == "Base Color")
w, h = pic.size
px = np.array(pic.pixels[:]).reshape(h, w, -1)[..., :3]
col = np.array([px[min(h - 1, max(0, int(uv_of.get(i, (0, 0))[1] * h))), min(w - 1, max(0, int(uv_of.get(i, (0, 0))[0] * w)))] for i in range(len(P))])


def spot(want, box):
    """the place in the picture, near `box`, whose colour is closest to `want`"""
    ok = np.all([(P[:, i] >= a) & (P[:, i] <= b) for i, (a, b) in enumerate(box)], 0)
    i = np.nonzero(ok)[0]
    j = i[np.argmin(np.abs(col[i] - want).sum(1))]
    print("SPOT", want, col[j].round(2))
    return uv_of[int(j)]


ALL = (-9, 9)
SKIN = spot((0.86, 0.76, 0.64), ((-0.05, 0.05), (-9, 0), (1.26, 1.34)))
BLACK = spot((0.06, 0.06, 0.06), (ALL, ALL, (1.36, 1.5)))
WHITE = spot((0.80, 0.76, 0.68), (ALL, ALL, (1.17, 1.23)))
RED = spot((0.55, 0.16, 0.14), (ALL, ALL, (0.95, 1.12)))
BLUE = spot((0.17, 0.22, 0.28), (ALL, ALL, (0.4, 1.0))) if not MAID else BLACK
V, F, UV = [], [], []


def tube(line, radii, uv, n=20, flat=1.0):
    """a smooth sleeve of skin round a line of points"""
    line = [Vector(p) for p in line]
    first = len(V)
    for i, (p, r) in enumerate(zip(line, radii)):
        t = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        a = t.cross(Vector((0, 1, 0))).normalized()
        b = a.cross(t)
        V.extend(p + (a * math.cos(k / n * math.tau) + b * math.sin(k / n * math.tau) * flat) * r for k in range(n))
    for i in range(len(line) - 1):
        for k in range(n):
            q = (k + 1) % n
            F.append((first + i * n + k, first + i * n + q, first + (i + 1) * n + q, first + (i + 1) * n + k))
            UV.append(uv)


def shoe(x, yaw):
    """a black cloth shoe with a white sole, the heel under the ankle"""
    c, s = math.cos(yaw), math.sin(yaw)
    outline = [(-0.145, 0.014), (-0.138, 0.026), (-0.115, 0.036), (-0.08, 0.041), (-0.04, 0.038), (0.0, 0.034), (0.035, 0.034), (0.058, 0.026), (0.066, 0.012)]
    rings = ((0.0, 0.97, WHITE), (0.014, 1.03, WHITE), (0.0145, 1.0, BLACK), (0.034, 1.0, BLACK), (0.052, 0.86, BLACK), (0.064, 0.5, BLACK))
    first, n = len(V), len(outline) * 2
    for z, k, _ in rings:
        for y, r in outline + [(y, -r) for y, r in outline[::-1]]:
            up = 0.045 * max(0.0, (y + 0.03) / 0.09) * max(0.0, (z - 0.034) / 0.03)  # higher at the heel
            X, Y = r * k, (y + 0.03) * (k if z > 0.04 else 1) - 0.03 + (0.035 if z > 0.06 else 0)
            V.append(Vector((x + X * c - Y * s, X * s + Y * c, z + up)))
    for i in range(len(rings) - 1):
        for k in range(n):
            q = (k + 1) % n
            F.append((first + i * n + k, first + i * n + q, first + (i + 1) * n + q, first + (i + 1) * n + k))
            UV.append(rings[i + 1][2])
    F.append(tuple(first + (len(rings) - 1) * n + k for k in range(n)))
    UV.append(BLACK)


hem = 0.131 if MAID else 0.224
for s in (-1, 1):
    x = s * (0.062 if MAID else 0.07)
    if MAID:  # white stockings under the long skirt
        tube([(x, 0, 0.34), (x, 0, 0.2), (x, 0.004, 0.11), (x, 0.006, 0.05)], [0.05, 0.046, 0.036, 0.034], WHITE)
    else:  # wide trousers, tied at the ankle over white socks
        tube([(x, 0, 0.5), (x, 0, 0.3), (x, 0, 0.17), (x, 0.002, 0.125), (x, 0.004, 0.108)], [0.072, 0.066, 0.06, 0.054, 0.036], BLUE)
        tube([(x, 0.004, 0.135), (x, 0.006, 0.08), (x, 0.006, 0.045)], [0.034, 0.032, 0.034], WHITE)
    shoe(x, s * 0.16)
# the arm that lost its sleeve: the new one follows the sticks
side = 1 if MAID else -1
lo, hi = (0.80, 1.06) if MAID else (0.80, 1.03)
line = []
for z in np.linspace(hi, lo, 7):
    near = P[(np.abs(P[:, 2] - z) < 0.03) & (P[:, 0] * side > 0.135)]
    line.append(Vector((near[:, 0].mean() if len(near) else side * 0.19, near[:, 1].mean() if len(near) else 0, z)))
for _ in range(2):
    line = [line[0]] + [(a + b * 2 + c) / 4 for a, b, c in zip(line, line[1:], line[2:])] + [line[-1]]
tube(line, [0.030, 0.043, 0.048, 0.050, 0.050, 0.046, 0.030], RED if MAID else BLUE)
if not MAID:
    tube([(0.004, 0.036, 1.35), (0.004, 0.038, 1.30), (0.004, 0.042, 1.25), (0.004, 0.046, 1.21), (0.004, 0.05, 1.175)], [0.046, 0.046, 0.047, 0.049, 0.053], SKIN, 24)

bm = bmesh.new()
bm.from_mesh(body.data)
bm.verts.ensure_lookup_table()
sticks = (P[:, 2] > 1.18) & (P[:, 2] < np.where(P[:, 1] < 0.0, 1.235, 1.30)) & (np.abs(P[:, 0]) < 0.075) & (col[:, 2] < col[:, 0] * 0.68) & (not MAID)  # the bamboo of the neck
if not MAID:  # and the sticks of the bare arm
    sticks |= (P[:, 2] > lo) & (P[:, 2] < hi) & (P[:, 0] * side > 0.135) & (col[:, 2] < col[:, 0] * 0.62)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < hem or sticks[v.index]], context="VERTS")
bm.to_mesh(body.data)
bm.free()
me = bpy.data.meshes.new("made")
me.from_pydata([tuple(v) for v in V], [], F)
ul = me.uv_layers.new(name=body.data.uv_layers[0].name)
for p, uv in zip(me.polygons, UV):
    p.use_smooth = True
    for i in p.loop_indices:
        k = me.loops[i].vertex_index
        ul.data[i].uv = (uv[0] + 0.002 * math.sin(k * 2.4), uv[1] + 0.002 * math.cos(k * 1.7)) if uv in (RED, BLUE) else uv
me.materials.append(body.data.materials[0])
made = bpy.data.objects.new("made", me)
bpy.context.scene.collection.objects.link(made)
bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(me)
bm.free()
for o in bpy.context.scene.objects:
    o.select_set(o in (body, made))
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
print("TRIANGLES", sum(len(f.vertices) - 2 for f in body.data.polygons))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_yup=True)
