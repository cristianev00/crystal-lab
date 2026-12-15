# Clara for Floor 6: the generated body made to look like her portrait (src/models3/clara_portrait_full.jpg).
#   blender -b --factory-startup --python scripts/assets/floor6-clara.py -- body.glb out.glb
# body.glb: the generated body (media-in/floor6/family). Her face is reshaped and painted here after the portrait: oval, large brown
# eyes, straight dark brows, a small smile. Her hair is made lock by lock: a bob of 1920s water waves under a band of pearls.
# x: her left and right, y: -front/+back, z: up, in metres.
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

BODY, OUT = sys.argv[sys.argv.index("--") + 1 :][:2]
rng = np.random.default_rng(6)


def step(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def lerp(a, b, k):
    return a + (b - a) * k


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    o = max((o for o in new if o.type == "MESH"), key=lambda o: len(o.data.polygons))
    o.data.transform(o.matrix_world)
    o.parent = None
    o.matrix_world = Matrix()
    for x in new:
        if x != o:
            bpy.data.objects.remove(x)
    return o


def points(o):
    p = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", p)
    return p.reshape(-1, 3)


def put(o, p):
    o.data.vertices.foreach_set("co", p.ravel())
    o.data.update()


def picture(o):
    node = next(n for m in o.data.materials for n in m.node_tree.nodes if n.type == "TEX_IMAGE" and not any(w in n.image.name for w in ("rough", "normal")))
    i = node.image
    a = np.empty(i.size[0] * i.size[1] * 4, np.float32)
    i.pixels.foreach_get(a)
    return a.reshape(i.size[1], i.size[0], 4)[..., :3].copy()


def colours(o, pic):
    """the colour of every point, from the picture"""
    n = len(o.data.loops)
    uv, vi = np.empty(n * 2), np.empty(n, int)
    o.data.uv_layers[0].data.foreach_get("uv", uv)
    o.data.loops.foreach_get("vertex_index", vi)
    uv = uv.reshape(-1, 2)
    h, w = pic.shape[:2]
    c = np.zeros((len(o.data.vertices), 3))
    c[vi] = pic[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
    return c


def keep(o, good):
    """throw away every face that has a bad point"""
    b = bmesh.new()
    b.from_mesh(o.data)
    b.verts.ensure_lookup_table()
    bmesh.ops.delete(b, geom=[v for v in b.verts if not good[v.index]], context="VERTS")
    b.to_mesh(o.data)
    b.free()


def fewer(o, n, spare=None):
    if len(o.data.polygons) <= n:
        return
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new("less", "DECIMATE")
    m.ratio = n / len(o.data.polygons)
    if spare:
        m.vertex_group, m.invert_vertex_group, m.vertex_group_factor = spare.name, True, 8.0
    bpy.ops.object.modifier_apply(modifier=m.name)


bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------- the body: slimmer, a longer neck, a narrower face
body = load(BODY)
pic = picture(body)
p = points(body)
p = (p - [0, 0, p[:, 2].min()]) * (1.68 / np.ptp(p[:, 2]))
c = colours(body, pic)
x, y, z = p.T
light = c.mean(1)
wine = (c[:, 0] > c[:, 1] * 1.9) & (c[:, 0] > c[:, 2] * 1.15) & (light < 0.33) & (z < 1.42) & (z > 0.4)
print("WINE", wine.sum(), "z", z[wine].min(), z[wine].max())
arm = step(0.0, 0.03, np.abs(x) - np.where(z < 1.17, lerp(0.168, 0.275, np.clip((1.17 - z) / 0.29, 0, 1)), 0.18)) * (z > 0.6)
neck = step(1.38, 1.46, z)
sx = lerp(0.85 - 0.06 * np.exp(-(((z - 1.07) / 0.1) ** 2)) * (1 - arm), 0.9, neck)
# an oval face: the jaw narrower than the cheekbones, a small chin, a slender nose
oval = np.interp(z, [1.38, 1.42, 1.437, 1.452, 1.475, 1.50, 1.53, 1.56, 1.62], [0.86, 0.82, 0.74, 0.75, 0.80, 0.87, 0.925, 0.95, 0.95])
sx = np.where(z > 1.38, lerp(sx, oval, step(1.38, 1.42, z)), sx)
front = step(0.0, -0.06, y) * (z > 1.42)
MID, EYES, EYE_Z = -0.0016, ((-1, -0.0341), (1, 0.0309)), 1.5432
smile = np.exp(-(((np.abs(x - MID) - 0.029) / 0.010) ** 2) - ((z - 1.4834) / 0.009) ** 2) * front
nose = np.exp(-(((x - MID) / 0.02) ** 4) - ((z - 1.515) / 0.026) ** 4) * front
ex_, ez_ = np.zeros_like(x), np.zeros_like(x)
for s_, c_ in EYES:  # larger eyes
    g = 0.24 * np.exp(-(((x - c_) / 0.024) ** 2) - ((z - EYE_Z) / 0.017) ** 2) * front
    ex_ += (x - c_) * g
    ez_ += (z - EYE_Z) * g
skirt = np.where(wine & (arm < 0.5), np.clip((0.93 - z) / 0.44, 0, 1), 0)
turn = np.arctan2(x, -y)
wide = 1 + skirt * (0.2 + 0.05 * np.sin(13 * turn) + 0.025 * np.sin(29 * turn + 1))
x2 = (x + ex_ + (MID - x) * 0.2 * nose + np.sign(x - MID) * 0.0015 * smile) * sx * wide
y2 = y * lerp(0.86, 0.94, neck) * wide
z2 = z + 0.026 * step(1.34, 1.43, z) + 0.0042 * smile + ez_ - 0.11 * skirt**1.2
where0 = p.astype(np.float32)
SKULL, SR = np.array([-0.001, 0.004, 1.591]), np.array([0.066, 0.084, 0.094])
new = np.stack([x2, y2, z2], 1)
# the hair she was generated with goes flat against her head: the real hair is made below
old = (z > 1.40) & ((light < 0.3) | ((z > 1.6) & (light > 0.3) & ((z > 1.625) | (np.abs(x) > 0.075)))) & ~((np.abs(x) < 0.058) & (y < -0.045) & (z < 1.574))
ed = np.empty(len(body.data.edges) * 2, int)
body.data.edges.foreach_get("vertices", ed)
ea, eb = ed.reshape(-1, 2).T
hairy = (z > 1.45) & ((y > -0.05) | (z > 1.60)) & ((np.abs(x) > 0.05) | (y > 0.02) | (z > 1.6))
for _ in range(7):  # and its ragged edge
    grow = old.copy()
    grow[ea] |= old[eb]
    grow[eb] |= old[ea]
    old |= grow & hairy
far = np.linalg.norm((new - SKULL) / SR, axis=1)
flatter = SKULL + (new - SKULL) / np.maximum(far, 1)[:, None]
nape = np.array([-0.001, 0.020])  # below the skull: flat against the neck
rn = np.linalg.norm((new[:, :2] - nape) / [0.043, 0.046], axis=1)
low_ = np.column_stack([nape + (new[:, :2] - nape) / np.maximum(rn, 1)[:, None], new[:, 2]])
kz = step(1.475, 1.515, new[:, 2])[:, None]
new = np.where(old[:, None], lerp(low_, flatter, kz), new)
# her forehead, where the old hair met it: smooth
zone = (np.abs(x) < 0.075) & (y < -0.015) & (z > 1.572) & (z < 1.66)
soft_ = zone * step(1.572, 1.59, z)
_, one, back_ = np.unique(np.round(p, 5), axis=0, return_index=True, return_inverse=True)  # points split along the seams are one point
back_ = back_.ravel()
ua, ub, sm, n_ = back_[ea], back_[eb], new[one], len(one)
deg_, k_ = np.bincount(ua, minlength=n_) + np.bincount(ub, minlength=n_), soft_[one][:, None] * 0.9
for _ in range(260):
    mean = np.stack([(np.bincount(ua, sm[ub, i], n_) + np.bincount(ub, sm[ua, i], n_)) / np.maximum(deg_, 1) for i in range(3)], 1)
    sm = lerp(sm, mean, k_)
new = np.where(soft_[:, None] > 0, sm[back_], new)
put(body, new)
at = body.data.attributes.new("at", "FLOAT_VECTOR", "POINT")
at.data.foreach_set("vector", where0.ravel())

# where on the body every spot of the picture is
N = pic.shape[0]
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = 1
mat = body.data.materials[0]
nt = mat.node_tree
target = bpy.data.images.new("where", N, N, float_buffer=True)
tn = nt.nodes.new("ShaderNodeTexImage")
tn.image = target
em, an = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeAttribute")
an.attribute_name = "at"
nt.links.new(an.outputs["Vector"], em.inputs["Color"])
nt.links.new(em.outputs[0], next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
nt.nodes.active = tn
bpy.context.view_layer.objects.active = body
body.select_set(True)
# an emission cannot be negative, so everything is moved up by one first
at.data.foreach_set("vector", (where0 + 1).ravel())
bpy.ops.object.bake(type="EMIT", margin=0)
w = np.empty(N * N * 4, np.float32)
target.pixels.foreach_get(w)
w = w.reshape(N, N, 4)[..., :3] - 1
X, Y, Z = w[..., 0], w[..., 1], w[..., 2]
L = pic.mean(2)
R, G, B = pic[..., 0], pic[..., 1], pic[..., 2]


def paint(mask, colour, k=1.0):
    m = (mask * k)[..., None]
    pic[:] = pic * (1 - m) + np.asarray(colour, np.float32) * m


TURN = np.arctan2(X, -Y)
FRONT = step(0.0, -0.06, Y)
M_wine = (R > G * 1.9) & (R > B * 1.15) & (L < 0.33) & (Z < 1.42) & (Z > 0.4)
M_hair = (L < 0.25) & (Z > 1.40) & ~((np.abs(X) < 0.058) & (Y < -0.045) & (Z < 1.574))
M_band = (L > 0.3) & (Z > 1.6) & ((Z > 1.625) | (np.abs(X) > 0.075))
M_lace = (L > 0.5) & (R - B < 0.24) & (Z > 1.17) & (Z < 1.425) & (np.hypot(X, Y + 0.0) > 0.07) & (np.abs(X) < 0.17)
M_cuff = (L > 0.45) & (R - B < 0.24) & (np.abs(X) > 0.17) & (Z > 1.1) & (Z < 1.24)
M_rope = (L > 0.3) & (np.abs(X) < 0.19) & (Z < 1.12) & (Z > 0.85)
# velvet: deep red, lighter where the pile catches the light, with lines of tiny pearls
fold = 0.5 + 0.28 * np.sin(13 * TURN + 6 * Z) + 0.22 * np.sin(31 * TURN - 9 * Z + 2)
velvet = np.stack([0.30 + 0.20 * fold, 0.035 + 0.03 * fold, 0.07 + 0.04 * fold], -1)
cloth = (M_wine | M_rope)[..., None]
pic[:] = np.where(cloth, velvet * (0.8 + 0.2 * np.clip(L / 0.18, 0, 1.4))[..., None], pic)
wave = TURN * 26 / (2 * np.pi)
dots = (np.abs(wave - np.round(wave)) < 0.06) & (np.abs((Z * 120) % 1 - 0.5) < 0.2) & (Z > 0.93) & (Z < 1.33) & (np.abs(X) < 0.165)
paint((M_wine | M_rope) & dots, (0.86, 0.78, 0.64), 0.85)
# lace: flowers and small holes, the velvet showing through
for mask in (M_lace, M_cuff):
    U, W_ = TURN * 0.13, (Z if mask is M_cuff else np.hypot(X, Y))
    row = np.round(W_ / 0.030)
    cu, cv = U - (np.round(U / 0.034 - 0.5 * (row % 2)) + 0.5 * (row % 2)) * 0.034, W_ - row * 0.030
    r, a = np.hypot(cu, cv) / 0.0105, np.arctan2(cv, cu)
    rose = r < 1 + 0.1 * np.cos(8 * a)
    ring = (np.abs(r - 0.62) < 0.07) | (np.abs(r - 0.3) < 0.06) | ((r > 0.62) & (np.abs(np.sin(4 * a)) < 0.16))
    k1, k2 = (U + W_) / 0.0042, (U - W_) / 0.0042
    hole = (np.abs(k1 - np.round(k1)) < 0.33) & (np.abs(k2 - np.round(k2)) < 0.33) & (r > 1.22)
    pic[:] = np.where(mask[..., None], np.array([0.86, 0.77, 0.61]) * (0.82 + 0.18 * L)[..., None], pic)
    paint(mask & hole, (0.36, 0.11, 0.11), 0.85)
    paint(mask & rose, (0.95, 0.88, 0.75), 0.85)
    paint(mask & rose & ring, (0.62, 0.47, 0.33), 0.75)
# the hair under the curls; her forehead and her neck are bare skin
bare = M_hair & (((np.abs(X) < 0.056) & (Y < -0.035) & (Z < 1.652)) | (Z < 1.452))
bare |= M_band & (np.abs(X) < 0.056) & (Y < -0.035) & (Z < 1.652)
M_hair &= ~bare
M_band &= ~bare
strand = (0.5 + 0.5 * np.sin(X * 900 + 5 * np.sin(Z * 60)))[..., None] * 0.14 + np.clip(L / 0.12, 0, 1)[..., None] * 0.5
pic[:] = np.where((M_hair | M_band)[..., None], np.array([0.16, 0.075, 0.042]) + np.array([0.24, 0.14, 0.08]) * strand, pic)
# her face: warm skin, rosy cheeks, red lips, soft eyes
skin = (L > 0.33) & (R > B * 1.12) & ~M_lace & ~M_cuff & ~M_band & ~M_rope
face = FRONT * (Z > 1.43) * (np.abs(X) < 0.066)
tone = np.median(pic[(face > 0.9) & skin & (np.abs(Z - 1.515) < 0.01) & (np.abs(np.abs(X) - 0.04) < 0.008)], 0)
soft = lambda dx, dz, rx, rz, n=2: np.exp(-(np.abs(dx / rx) ** n) - np.abs(dz / rz) ** n)  # noqa: E731
edge_ = (np.abs(X) < 0.057) & (Y < -0.035) & (Z > 1.585) & (Z < 1.652)
paint(edge_ | bare, tone)
skin |= edge_ | bare
for s_, c_ in EYES:  # the old eyes and brows go
    paint(np.clip(soft(X - c_ - s_ * 0.002, Z - 1.549, 0.025, 0.0225, 4) * 1.6, 0, 1) * face * (Z < 1.59), tone)
    paint(np.clip(soft(X - c_ - s_ * 0.021, Z - 1.563, 0.012, 0.014, 4) * 1.6, 0, 1) * step(-0.01, -0.03, Y), tone)
pic[:] = np.where(skin[..., None], pic * np.array([1.0, 0.95, 0.88]), pic)
for s_, c_ in EYES:
    u, v = (X - c_) * s_ / 0.0168, Z - EYE_Z  # u: -1 at the nose, +1 at the temple
    base = 0.0011 * u
    body_ = np.clip(1 - np.abs(u) ** 2.3, 0, 1)
    up, low = base + 0.0056 * body_ ** 0.75, base - 0.0047 * body_ ** 0.9
    paint(soft(u * 0.0168 - 0.001, v - 0.0065, 0.018, 0.0052) * face, (0.50, 0.29, 0.21), 0.5)  # the shade of the lid
    paint(soft(u * 0.0168, v + 0.008, 0.015, 0.0035) * face, (0.62, 0.36, 0.29), 0.28)
    inside = step(-0.0006, 0.0006, up - v) * step(-0.0006, 0.0006, v - low) * (np.abs(u) < 1) * face
    paint(inside, (0.86, 0.81, 0.75))
    paint(inside * np.clip(np.abs(u) - 0.45, 0, 1), (0.66, 0.45, 0.40), 0.8)
    r = np.hypot(X - c_ - 0.0004, v - 0.0012)
    ray = 0.5 + 0.5 * np.sin(np.arctan2(v - 0.0012, X - c_ - 0.0004) * 23)
    paint(inside * step(0.0074, 0.0067, r), (0.085, 0.04, 0.02))
    paint(inside * step(0.0063, 0.005, r) * (0.55 + 0.45 * ray) * np.clip(0.75 - v * 70, 0.25, 1), (0.40, 0.205, 0.085))
    paint(inside * step(0.0033, 0.0027, r), (0.012, 0.008, 0.006))
    paint(inside * step(0.0, 0.0035, v - up + 0.0035), (0.10, 0.06, 0.05), 0.5)  # the lid's shadow on the eye
    paint(step(0.0017, 0.0009, np.hypot(X - c_ + 0.0023, v - 0.0036)) * face, (1, 0.98, 0.93))
    lash = np.exp(-(((v - up - 0.0004) / (0.0011 + 0.0007 * np.clip(u, 0, 1))) ** 2)) * step(1.16, 0.98, np.abs(u))
    paint(lash * face, (0.035, 0.018, 0.012), 0.96)
    paint(np.exp(-(((v - low + 0.0003) / 0.0007) ** 2)) * (np.abs(u) < 1) * face, (0.24, 0.11, 0.08), 0.5)
    paint(np.exp(-(((v - up - 0.0045) / 0.0008) ** 2)) * step(1.05, 0.8, np.abs(u)) * face, (0.34, 0.17, 0.12), 0.6)  # the fold
    q = np.clip(((X - MID) * s_ - 0.0135) / 0.041, -0.2, 1.2)  # the brow: straight, dark, thin at the temple
    mid = 1.5590 + 0.0050 * np.sin(np.clip(q, 0, 1) * 2.2)
    thick = 0.0037 * (1 - 0.72 * np.clip(q, 0, 1) ** 1.6)
    hairs = 0.72 + 0.28 * np.sin((X * s_ * 1.0 - (Z - mid) * 1.3) * 5200)
    paint(step(1.25, 0.6, np.abs(Z - mid) / thick) * step(-0.03, 0.08, q) * step(1.02, 0.9, q) * hairs * face, (0.075, 0.036, 0.022), 0.93)
cheek = soft(np.abs(X - MID) - 0.041, Z - 1.507, 0.017, 0.013) * FRONT
paint(cheek * skin, (0.84, 0.36, 0.28), 0.30)
paint(soft(X - MID, Z - 1.497, 0.009, 0.006) * FRONT, (0.80, 0.42, 0.34), 0.2)
# red lips, the line between them darker, the corners turned up
NEAR = step(-0.01, -0.035, Y)
w_ = (X - MID) / 0.0262
line_ = 1.4815 + 0.0026 * w_**2 - 0.0007 * np.cos(w_ * 5)
top_ = line_ + 0.0058 * np.clip(1 - np.abs(w_) ** 1.7, 0, 1) * (1 - 0.16 * np.exp(-((w_ / 0.14) ** 2)))
under_ = line_ - 0.0082 * np.clip(1 - np.abs(w_) ** 2.0, 0, 1) ** 0.85
paint(soft(X - MID, Z - 1.4795, 0.033, 0.015, 4) * NEAR, tone * np.array([1.0, 0.95, 0.88]), 0.95)
lips = step(-0.0007, 0.0007, top_ - Z) * step(-0.0007, 0.0007, Z - under_) * (np.abs(w_) < 1) * NEAR
paint(lips, (0.62, 0.165, 0.145), 0.85)
paint(lips * step(0, 0.002, Z - line_), (0.50, 0.11, 0.10), 0.6)
paint(lips * soft(X - MID - 0.002, Z - 1.4745, 0.009, 0.0022), (0.86, 0.42, 0.36), 0.45)
paint(np.exp(-(((Z - line_) / 0.0007) ** 2)) * step(1.12, 1.0, np.abs(w_)) * NEAR, (0.16, 0.03, 0.03), 0.9)
paint(soft(np.abs(w_) - 1.1, Z - line_ - 0.0006, 0.1, 0.0022) * NEAR, (0.45, 0.20, 0.15), 0.5)

# past the edge of each island the colour goes on, so no dark line shows at a seam
got = np.empty(N * N * 4, np.float32)
target.pixels.foreach_get(got)
got = got.reshape(N, N, 4)[..., :3].max(-1) > 0.02
for _ in range(14):
    total, count = np.zeros_like(pic), np.zeros((N, N), np.float32)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        g_ = np.roll(got, (dy, dx), (0, 1))
        total += np.roll(pic, (dy, dx), (0, 1)) * g_[..., None]
        count += g_
    new = ~got & (count > 0)
    pic[new] = total[new] / count[new][:, None]
    got |= new

# ---------- her hair, lock by lock. Locks leave the parting, pass under the band and fall in waves that run on from lock to lock
BAND_C, TILT = np.array([-0.001, 0.004, 1.617]), math.radians(19)
BAND_N = np.array([0, math.sin(TILT), math.cos(TILT)])
PART = 0.013


def lock_path(phi0, lift, jitter, length, n):
    """phi0: where it leaves the parting, 0 the forehead, +-180 the back of the head"""
    side, a0 = (1 if phi0 >= 0 else -1), abs(phi0)
    end = 1.497 - 0.016 * float(step(90, 170, a0)) + length
    drop = SKULL[2] - end
    total = 1.57 * 0.092 + drop
    out = []
    for i in range(n):
        k = i / (n - 1)
        d = total * k
        th = min(d / 0.092, math.pi / 2)
        below = max(0.0, d - 1.57 * 0.092)
        deg = math.degrees(th)
        late = 17 * float(step(48, 12, a0))  # in front the hair falls over the corners of her forehead
        sweep = float(step(34 + late, 86 + late * 0.2, deg)) ** 1.25
        a = math.radians(lerp(a0, 47 + a0 * 133 / 180, sweep)) * side
        wave = float(step(0.055, 0.1, d))
        ph = d / 0.050 * 2 * math.pi + 0.9 * math.sin(a * 2) + jitter
        vol = 0.008 + 0.009 * float(step(0.012, 0.07, d)) + 0.011 * float(step(0.08, 0.16, d)) + 0.012 * float(step(60, 150, a0)) * float(step(0.08, 0.16, d)) + lift
        vol += 0.0062 * wave * math.sin(ph)
        a += lerp(side, 1, float(step(115, 172, a0))) * (0.0072 * wave * math.cos(ph)) / 0.085
        dirv = np.array([math.sin(th) * math.sin(a), -math.sin(th) * math.cos(a), math.cos(th)])
        near = k - 0.86
        if near > 0:  # the ends turn in, towards the neck
            vol -= 0.020 * (near / 0.14) ** 1.6
        q_ = SKULL + dirv * (SR + vol)
        q_[2] -= below
        q_[0] += PART * (1 - math.sin(th)) ** 2
        h = float((q_ - BAND_C) @ BAND_N)
        press = math.exp(-((h / 0.0125) ** 2)) * float(step(150, 110, a0))
        q_ -= dirv * max(0.0, vol - 0.0065) * press
        out.append((q_, dirv))
    return out


HV, HF, HUV = [], [], []


def lock(phi0, lift, width, thick, jitter=0.0, length=0.0, n=38, m=4, curl=0.0, tip=0.12):
    path = lock_path(phi0, lift, jitter, length, n)
    if curl:  # a ring at the end
        (a_, _), (b_, dirv) = path[-2], path[-1]
        fwd = (b_ - a_) / np.linalg.norm(b_ - a_)
        outw = np.array([dirv[0], dirv[1], 0.0])
        outw /= np.linalg.norm(outw)
        for j in range(1, 15):
            t = j / 14 * math.pi * 2 * 1.15
            r_ = curl * (1 - 0.35 * j / 14)
            path.append((b_ + fwd * math.sin(t) * r_ + outw * (1 - math.cos(t)) * r_, outw * math.cos(t) - fwd * math.sin(t)))
    pts = np.array([q_ for q_, _ in path])
    N0, rows_ = len(HV), len(path)
    u0 = rng.random() * 0.82
    for i, (q_, nrm_) in enumerate(path):
        t_ = pts[min(i + 1, rows_ - 1)] - pts[max(i - 1, 0)]
        t_ /= np.linalg.norm(t_) + 1e-9
        s__ = np.cross(t_, nrm_)
        s__ /= np.linalg.norm(s__) + 1e-9
        o_ = np.cross(s__, t_)
        k = i / (rows_ - 1)
        w__ = width * (0.45 + 0.55 * float(step(0, 0.25, k))) * lerp(1, tip, float(step(0.72, 1.0, k)) ** 1.5)
        h__ = thick * lerp(1, 0.35, float(step(0.75, 1.0, k)))
        for j in range(m):
            a_ = j / m * 2 * math.pi
            HV.append(q_ + s__ * math.cos(a_) * w__ + o_ * math.sin(a_) * h__)
    for i in range(rows_ - 1):
        for j in range(m):
            jj = (j + 1) % m
            HF.append((N0 + i * m + j, N0 + i * m + jj, N0 + (i + 1) * m + jj, N0 + (i + 1) * m + j))
            a_, b_ = u0 + 0.17 * j / m, u0 + 0.17 * (j + 1) / m
            HUV.append([(a_, i / (rows_ - 1)), (b_, i / (rows_ - 1)), (b_, (i + 1) / (rows_ - 1)), (a_, (i + 1) / (rows_ - 1))])


for k in range(46):  # under: wide and close, so no skin shows
    lock(-176 + k * 352 / 45, -0.006, 0.0125, 0.0035, n=20, m=4, length=0.004, tip=0.5)
for k in range(74):
    lock(-178 + k * 356 / 73 + rng.uniform(-1.2, 1.2), rng.uniform(-0.001, 0.002), rng.uniform(0.0062, 0.0086), 0.0032, rng.uniform(-0.3, 0.3), rng.uniform(-0.009, 0.009), curl=rng.uniform(0.007, 0.0115) if rng.random() < 0.6 else 0)
for k in range(58):
    lock(rng.uniform(-178, 178), rng.uniform(0.002, 0.0048), rng.uniform(0.0022, 0.0042), 0.0017, rng.uniform(-0.3, 0.3), rng.uniform(-0.004, 0.012), m=3, curl=rng.uniform(0.005, 0.0085) if rng.random() < 0.5 else 0)
for k in range(48):  # loose hairs
    lock(rng.uniform(-178, 178), rng.uniform(0.002, 0.0055), 0.0005, 0.0004, rng.uniform(-0.7, 0.7), rng.uniform(-0.012, 0.014), n=34, m=3, curl=rng.uniform(0.005, 0.011) if rng.random() < 0.4 else 0, tip=0.4)
hm = bpy.data.meshes.new("hair")
hm.from_pydata([tuple(v_) for v_ in HV], [], HF)
hm.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array(HUV).reshape(-1))
hm.update()
hair = bpy.data.objects.new("hair", hm)
sc.collection.objects.link(hair)
bm_ = bmesh.new()
bm_.from_mesh(hm)
bmesh.ops.recalc_face_normals(bm_, faces=bm_.faces)
bm_.to_mesh(hm)
bm_.free()
q = points(hair)
print("HAIR", q.min(0), q.max(0), len(HF) * 2)
# the picture of the hair: fine lines that follow the lock, chestnut with copper where the light catches
gx = np.linspace(0, 1, 1024)
lines = sum(a_ * np.interp(gx * f_, np.arange(f_ + 2), rng.random(f_ + 2)) for f_, a_ in ((24, 0.35), (90, 0.35), (330, 0.3)))
gy = np.linspace(0, 1, 1024)[:, None]
lines = np.clip((lines[None] - 0.5) * 1.9 + 0.5 + 0.025 * np.sin(gy * 25 + gx[None] * 40), 0, 1)[..., None]
hp = np.array([0.115, 0.05, 0.026]) * (1 - lines) + np.array([0.56, 0.29, 0.14]) * lines
hp = hp * (0.72 + 0.28 * step(0.0, 0.25, gy))[..., None]


def joined(o):
    """one skin: points that lie on each other become one, so no cracks open along the seams"""
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-5)
    b.to_mesh(o.data)
    b.free()


joined(body)
# her face keeps its points, so nothing painted on it is pulled out of shape
bp = points(body)
vg = body.vertex_groups.new(name="face")
front_ = (bp[:, 1] < -0.03) & (bp[:, 2] > 1.455) & (bp[:, 2] < 1.60) & (np.abs(bp[:, 0]) < 0.055)
vg.add([int(i) for i in np.nonzero(front_)[0]], 1.0, "REPLACE")
print("FACE", front_.sum(), "points")
fewer(body, 40000 + int(front_.sum() * 2 * 0.5), vg)
body.vertex_groups.clear()

# ---------- pearls, gold and lace, made here
solid = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
curls = BVHTree.FromObject(hair, bpy.context.evaluated_depsgraph_get())
V, F, UV = [], [], []
PEARL, GOLD, GAUZE = (0.02, 0.10), (0.14, 0.22), (0.26, 0.48)


def grid(rows, tile, closed=True, vv=None):
    """skin between rows of points"""
    n0, m = len(V), len(rows[0])
    for r_ in rows:
        V.extend(r_)
    for i in range(len(rows) - 1):
        for j in range(m if closed else m - 1):
            k = (j + 1) % m
            F.append((n0 + i * m + j, n0 + i * m + k, n0 + (i + 1) * m + k, n0 + (i + 1) * m + j))
            a_, b_ = (j / m, (j + 1) / m)
            u0, u1 = lerp(*tile, a_), lerp(*tile, b_)
            v0, v1 = (i / (len(rows) - 1), (i + 1) / (len(rows) - 1))
            UV.append([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def pearl(at_, r_, tile=PEARL):
    rows = [[Vector(at_) + Vector((math.cos(t), math.sin(t), 0)) * r_ * math.cos(h) + Vector((0, 0, r_ * math.sin(h))) for t in np.arange(6) / 6 * 2 * math.pi] for h in (-1.45, -0.6, 0.35, 1.45)]
    grid(rows, tile)


def spaced(line, gap, closed=False):
    line = [Vector(v) for v in line] + ([Vector(line[0])] if closed else [])
    d = np.concatenate([[0], np.cumsum([(b_ - a_).length for a_, b_ in zip(line, line[1:])])])
    n = max(2, round(d[-1] / gap))
    t = np.linspace(0, d[-1], n, endpoint=not closed)
    return [Vector([np.interp(v, d, [c_[i] for c_ in line]) for i in range(3)]) for v in t]


def smooth(a_, n=3):
    a_ = np.asarray(a_, float)
    for _ in range(n):
        a_ = (np.roll(a_, 1, 0) + a_ * 2 + np.roll(a_, -1, 0)) / 4
    return a_


def ring_on(trees, centre, ex, ey, n=72, out=0.004, default=0.1):
    """a closed line lying on the outside of something"""
    rad = []
    for t in np.arange(n) / n * 2 * math.pi:
        d = (ex * math.cos(t) + ey * math.sin(t)).normalized()
        hit = [h[3] for h in (tr.ray_cast(centre + d * 0.6, -d, 0.59) for tr in trees) if h[0]]
        rad.append(0.6 - min(hit) if hit else default)
    rad = np.maximum(smooth(rad, 6), np.asarray(rad) - 0.002) + out
    return [centre + (ex * math.cos(t) + ey * math.sin(t)).normalized() * r_ for t, r_ in zip(np.arange(n) / n * 2 * math.pi, rad)]


def band(line, up, width, r_):
    up = [u_.normalized() for u_ in up]
    grid([[a_ - u_ * width / 2 for a_, u_ in zip(line, up)], [a_ + u_ * width / 2 for a_, u_ in zip(line, up)]], GOLD)
    for s_ in (-1, 1):
        for q_ in spaced([a_ + u_ * s_ * width / 2 for a_, u_ in zip(line, up)], r_ * 2.15, True):
            pearl(q_, r_)
    for q_ in spaced(line, width * 0.8, True):
        pearl(q_, r_ * 1.5, GOLD)


# the band: over the top of her forehead, down behind the temples, its ends under the curls
nrm = Vector(BAND_N)
ex = Vector((1, 0, 0))
ey = nrm.cross(ex).normalized()
if ey.y < 0:
    ey = -ey
HC = Vector(BAND_C)
sides = [[(a_ - (HC + nrm * h)).length for a_ in ring_on([solid, curls], HC + nrm * h, ex, ey, 120, 0.0)] for h in (-0.011, -0.005, 0, 0.005, 0.011)]
wide_ = smooth(np.max(sides, 0), 5)
whole = [HC + (ex * math.cos(t) + ey * math.sin(t)).normalized() * (r_ + 0.0012) for t, r_ in zip(np.arange(120) / 120 * 2 * math.pi, wide_)]
head = [whole[i % 120] for i in range(120 - 68, 120 + 9)]  # the part in front
head = [a_ - (a_ - HC).normalized() * 0.016 * float(step(0.86, 1.0, abs(2 * i / (len(head) - 1) - 1))) for i, a_ in enumerate(head)]


def strip(line, up, width, r_):
    rows = [[a_ + up * width * k + (a_ - HC).normalized() * h for a_ in line] for k, h in ((-0.5, -0.002), (-0.45, 0.001), (0.45, 0.001), (0.5, -0.002))]
    grid(rows, GOLD, False)
    for s_ in (-1, 1):
        for q_ in spaced([a_ + up * s_ * width / 2 for a_ in line], r_ * 2.1):
            pearl(q_ + (q_ - HC).normalized() * 0.0012, r_)
    for j, q_ in enumerate(spaced(line, 0.0062)):
        pearl(q_ + (q_ - HC).normalized() * 0.0016, 0.0021 if j % 2 else 0.0013, PEARL if j % 2 else GOLD)


strip(head, nrm, 0.0155, 0.0017)


def jewel(c_, n_, up, rx, ry, petals=14):
    """an oval stone in gold with pearls round it"""
    n_ = n_.normalized()
    sx_ = up.cross(n_).normalized()
    uy = n_.cross(sx_)
    ringp = lambda k, h: [c_ + (sx_ * math.cos(t) * rx + uy * math.sin(t) * ry) * k + n_ * h for t in np.arange(petals) / petals * 2 * math.pi]
    grid([ringp(1.0, 0), ringp(0.92, 0.006), ringp(0.6, 0.007)], GOLD)
    grid([ringp(0.62, 0.006), ringp(0.5, 0.011), ringp(0.05, 0.014)], PEARL)
    for q_ in ringp(1.05, 0.004):
        pearl(q_, min(rx, ry) * 0.2)


i = int(np.argmin([(a_ - Vector((-0.085, -0.045, a_.z))).length for a_ in head]))
jewel(head[i] + (head[i] - HC).normalized() * 0.001, (head[i] - HC), nrm, 0.0135, 0.0135)

# the jewelled belt on her hips, with its fan of pearls
BC, flat = Vector((0, 0.0, 0.955)), (Vector((1, 0, 0)), Vector((0, 1, 0)))


def torso(z_, n=72, out=0.005, drop=0.0):
    rad = []
    for t in np.arange(n) / n * 2 * math.pi:
        d = Vector((math.cos(t), math.sin(t), 0))
        o_, far = Vector((0, 0.0, z_)), 0
        for _ in range(4):
            h = solid.ray_cast(o_ + d * (far + 1e-4), d, 0.24 - far)
            if not h[0]:
                break
            far += h[3] + 1e-4
            if h[1].dot(d) > 0.2:
                break
        rad.append(far or 0.12)
    rad = np.maximum(smooth(rad, 5), np.asarray(rad) - 0.003) + out
    return [Vector((math.cos(t) * r_, math.sin(t) * r_, z_ - drop * max(0, -math.sin(t)) ** 3)) for t, r_ in zip(np.arange(n) / n * 2 * math.pi, rad)]


belt = torso(0.955, drop=0.02)
band(belt, [Vector((0, 0, 1))] * len(belt), 0.024, 0.0036)
fr = min(belt, key=lambda a_: abs(a_.x) + (9 if a_.y > 0 else 0))
jewel(fr + Vector((0, -0.003, 0)), Vector((0, -1, 0.05)), Vector((0, 0, 1)), 0.017, 0.026, 16)
for side, cz, spread in ((0, 0.895, 1.0),):
    for a_ in np.linspace(-0.95, 0.95, 9):
        for j in range(1, 8):
            xz = Vector((side + math.sin(a_) * 0.0095 * j, -0.5, cz - math.cos(a_) * 0.0095 * j))
            h = solid.ray_cast(xz, Vector((0, 1, 0)), 1)
            if h[0]:
                pearl(h[0] + Vector((0, -0.002, 0)), 0.0026 + 0.0002 * j)

# the long pearls
line = []
for t in np.linspace(0, math.pi, 60):
    xz = Vector((-math.cos(t) * 0.066 * (0.75 + 0.25 * math.sin(t)), -0.5, 1.425 - 0.34 * math.sin(t) ** 0.7))
    h = solid.ray_cast(xz, Vector((0, 1, 0)), 1)
    line.append((h[0] if h[0] else Vector((xz.x, -0.02, xz.z))) + Vector((0, -0.005, 0)))
ys = smooth([a_.y for a_ in line], 4)
for a_, yy in zip(line, ys):
    a_.y = min(a_.y, yy)
ends, back = (line[0].copy(), line[-1].copy()), []
for t in np.linspace(0, 1, 30):
    a_ = math.pi * t
    d = Vector((-math.cos(a_), math.sin(a_), 0))
    z_ = lerp(ends[0].z, ends[1].z, t) + 0.028 * math.sin(a_)
    h = solid.ray_cast(Vector((0, 0.0, z_)) + d * 0.3, -d, 0.3)
    back.append((h[0] if h[0] else Vector((0, 0, z_)) + d * 0.06) + d * 0.004)
for j in range(3):
    back = [back[0]] + [(a_ + b_ * 2 + c_) / 4 for a_, b_, c_ in zip(back, back[1:], back[2:])] + [back[-1]]
line = back[::-1][:-1] + line
for j in range(14):  # one closed string
    line = [(line[i - 1] + line[i] * 2 + line[(i + 1) % len(line)]) / 4 for i in range(len(line))]
for q_ in spaced(line, 0.0102, True):
    pearl(q_, 0.005)

# the thin lace that falls from her sleeves
bp = points(body)
for s_ in (-1, 1):
    S0, S1 = Vector((s_ * 0.145, 0, 1.35)), Vector((s_ * 0.334, 0, 0.888))
    ax = (S1 - S0).normalized()
    rel = bp - np.array(S0)
    along = rel @ np.array(ax) / (S1 - S0).length
    e1 = ax.cross(Vector((0, 1, 0))).normalized()
    e2 = ax.cross(e1)
    rows = []
    for q_ in np.linspace(0.36, 0.66, 7):
        near = bp[(np.abs(along - q_) < 0.03) & (bp[:, 0] * s_ > 0.14)]
        c_ = Vector(near.mean(0)) if len(near) else S0.lerp(S1, q_)
        r_ = np.percentile(np.linalg.norm(near - np.array(c_) - np.outer((near - np.array(c_)) @ np.array(ax), np.array(ax)), axis=1), 92) if len(near) else 0.04
        k = (q_ - 0.36) / 0.3
        rows.append([c_ + (e1 * math.cos(t) + e2 * math.sin(t)) * (r_ + 0.004 + k * 0.026 + k * 0.008 * math.sin(7 * t + s_)) + ax * 0.012 * k * math.sin(14 * t) + Vector((0, 0, -0.02 * k * k)) for t in np.arange(42) / 42 * 2 * math.pi])
    grid(rows, GAUZE)
made = bpy.data.meshes.new("made")
made.from_pydata(V, [], F)
ul = made.uv_layers.new(name="UVMap")
ul.data.foreach_set("uv", np.array(UV).reshape(-1))
made.update()
extra = bpy.data.objects.new("made", made)
sc.collection.objects.link(extra)
print("MADE", len(F) * 2)

# ---------- what every point belongs to, for the bones: red the dress, green the head
def mark(o, red=0.0, green=0.0):
    a_ = o.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    n = len(o.data.vertices)
    c_ = np.zeros((n, 4), np.float32)
    c_[:, 0], c_[:, 1], c_[:, 3] = red, green, 1
    a_.data.foreach_set("color", c_.ravel())


bc = colours(body, pic)
bp = points(body)
isred = (bc[:, 0] > bc[:, 1] * 1.9) & (bc.mean(1) < 0.4) & (bp[:, 2] < 1.45)
mark(body, isred & (bp[:, 2] < 1.0) & (np.abs(bp[:, 0]) < 0.21))
mark(hair, 0, 1)
vp = points(extra)
mark(extra, (vp[:, 2] < 1.0) & (np.abs(vp[:, 0]) < 0.2), vp[:, 2] > 1.5)

# ---------- one picture for everything: the body above, the curls and the swatches below
A = np.zeros((N, N, 3), np.float32)
cut = N // 4
src = (np.arange(N - cut) * N / (N - cut)).astype(int)
A[cut:] = pic[src]
hs = hp.shape[0]
half = N // 2
A[:cut, :half] = hp[(np.arange(cut) * hs / cut).astype(int)][:, (np.arange(half) * hs / half).astype(int)]
tv = np.linspace(0, 1, cut)[:, None, None]


def swatch(tile, low, high, pattern=None):
    a_, b_ = int(N * (0.5 + tile[0] / 2)), int(N * (0.5 + tile[1] / 2))
    img = np.asarray(low) * (1 - tv) + np.asarray(high) * tv
    img = np.repeat(img, b_ - a_, 1)
    if pattern is not None:
        img = pattern(img, *np.meshgrid(np.linspace(0, 1, b_ - a_), np.linspace(0, 1, cut)))
    A[:cut, a_:b_] = img


swatch((0.0, 0.12), (0.52, 0.42, 0.32), (1.0, 0.95, 0.85))
swatch((0.12, 0.24), (0.58, 0.45, 0.28), (0.92, 0.81, 0.58))


def gauze(img, u, v):
    a_ = u * 42
    hole = (np.sin(a_ * 12) ** 2 + np.sin(v * 190) ** 2) < 0.7
    img = np.where(hole[..., None], img * 0.72, img)
    edge = (np.abs(v - 0.94 - 0.03 * np.sin(a_ * 2)) < 0.03) | (np.abs(v - 0.8) < 0.012)
    flower = np.hypot((a_ / 3 + 0.5) % 1 - 0.5, (v - 0.87) * 4.5) < 0.22
    return np.where((edge | flower)[..., None], np.array([0.97, 0.9, 0.78]), img)


swatch((0.24, 0.5), (0.80, 0.62, 0.52), (0.86, 0.74, 0.60), gauze)



def move_uv(o, fx, fy):
    d = o.data.uv_layers[0].data
    a_ = np.empty(len(d) * 2)
    d.foreach_get("uv", a_)
    a_ = a_.reshape(-1, 2)
    a_[:, 0], a_[:, 1] = fx(a_[:, 0]), fy(a_[:, 1])
    d.foreach_set("uv", a_.ravel())


r4 = cut / N
move_uv(body, lambda u_: u_, lambda v_: r4 + np.clip(v_, 0, 1) * (1 - r4))
move_uv(hair, lambda u_: np.clip(u_, 0.002, 0.998) * 0.5, lambda v_: np.clip(v_, 0.004, 0.996) * r4)
move_uv(extra, lambda u_: 0.5 + u_ * 0.5, lambda v_: np.clip(v_, 0.02, 0.98) * r4)

for o in (body, hair, extra):
    for x_ in [u_ for u_ in o.data.attributes if u_.name == "at"]:
        o.data.attributes.remove(x_)
    o.data.uv_layers[0].name = "UVMap"
    o.data.materials.clear()
for o in bpy.context.scene.objects:
    o.select_set(o in (body, hair, extra))
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = body.data.name = "body"
for poly in body.data.polygons:
    poly.use_smooth = True
m = bpy.data.materials.new("clara")
m.use_nodes = True
nt = m.node_tree
bs, outn = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
bs.inputs["Roughness"].default_value = 0.8
body.data.materials.append(m)
# soft shadows, kept in the picture: under the curls, the collar, the skirt
sh = bpy.data.images.new("shade", 2048, 2048)
tn = nt.nodes.new("ShaderNodeTexImage")
tn.image = sh
nt.nodes.active = tn
sc.cycles.samples = 48
sc.world = bpy.data.worlds.new("w")
sc.world.light_settings.distance = 0.12
bpy.ops.object.bake(type="AO", margin=8)
a_ = np.empty(2048 * 2048 * 4, np.float32)
sh.pixels.foreach_get(a_)
a_ = a_.reshape(2048, 2048, 4)[..., 0]
a_ = np.repeat(np.repeat(a_, N // 2048, 0), N // 2048, 1)
a_[:cut, half:] = 1
face = ((Z > 1.36) & skin)[src]
a_[cut:][face] = np.maximum(a_[cut:][face], 0.86)
A *= (0.42 + 0.58 * np.clip(a_, 0, 1))[..., None]
im = bpy.data.images.new("clara", N, N)
im.pixels.foreach_set(np.concatenate([np.clip(A, 0, 1), np.ones((N, N, 1), np.float32)], -1).astype(np.float32).ravel())
im.pack()
tn.image = im
nt.links.new(tn.outputs["Color"], bs.inputs["Base Color"])
pp = points(body)
print("TRIANGLES", sum(len(f.vertices) - 2 for f in body.data.polygons), "HEIGHT", np.ptp(pp[:, 2]), "LOW", pp[:, 2].min())
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False)
