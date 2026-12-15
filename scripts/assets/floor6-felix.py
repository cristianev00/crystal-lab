"""Felix's face for Floor 6: the model of Floor 4 (not changed) with its faults corrected.

The generated model had a thin, long ridge for a nose, with a lump beside it, and the nose painted on his skin was not in
the same place. His ears ran out into points, and bits of the red scarf were printed on his jaw.
Here the nose is taken off, the face under it is closed, and a boy's nose is put on the true middle of the face (between
the eyes, over the mouth); skin, nostrils and normal map are painted to match. Run by scripts/assets/floor6-felix.sh:
  python floor6-felix.py in.glb out.glb        (both without draco)
It prints SKIN: the colour of the skin around the mouth, which boy.js uses to take his lips away when he smiles.
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

XC = 0.002                                    # the middle of his face
Y0, Y1, TIP = 1.2375, 1.286, 1.2468           # under the nose, between the eyes, the tip


def step(a, b, v):
    k = np.clip((v - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def read(path):
    raw = open(path, "rb").read()
    n = struct.unpack("<I", raw[12:16])[0]
    return json.loads(raw[20:20 + n]), bytearray(raw[20 + n + 8:])


def view(js, buf, k):
    a = js["accessors"][k]
    v = js["bufferViews"][a["bufferView"]]
    t = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a["componentType"]]
    c = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    size = np.dtype(t).itemsize * c
    stride = v.get("byteStride", size)
    at = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.ndarray((a["count"], c), t, buf, at, (stride, np.dtype(t).itemsize))


def nose(dx, y):
    """How far the nose stands out from the face."""
    ys = [1.2335, 1.2372, 1.2405, 1.2438, TIP, 1.2505, 1.257, 1.266, 1.276, 1.286, 1.294]
    hs = [0.0, 0.0012, 0.0062, 0.0108, 0.0122, 0.0118, 0.0104, 0.0086, 0.0063, 0.0034, 0.0]
    ws = [0.0085, 0.0085, 0.0088, 0.0092, 0.0094, 0.0092, 0.0086, 0.0082, 0.0084, 0.0092, 0.01]
    fine = np.linspace(ys[0], ys[-1], 400)
    h = gaussian_filter(np.interp(fine, ys, hs), 5)
    w = gaussian_filter(np.interp(fine, ys, ws), 8)
    ridge = np.interp(y, fine, h, 0, 0) * np.exp(-np.abs(dx / np.interp(y, fine, w)) ** 2.3)
    wing = 0.007 * np.exp(-(((np.abs(dx) - 0.0102) / 0.0046) ** 2) - ((y - 1.2432) / 0.0046) ** 2)
    return (ridge ** 3 + wing ** 3) ** (1 / 3)


def region(dx, y, grow=0.0):
    """1 where the old nose was, 0 away from it."""
    s = np.clip((y - Y0) / (Y1 - Y0), 0, 1)
    half = 0.0185 - 0.006 * s + grow
    return (1 - step(half, half + 0.006, np.abs(dx))) * step(1.2285 - grow, 1.2345 - grow, y) * (1 - step(1.285, 1.293, y))


def poly(u, v, n):
    return np.stack([u ** i * v ** j for i in range(n + 1) for j in range(n + 1 - i)], -1)


def main():
    js, buf = read(sys.argv[1])
    pr = js["meshes"][0]["primitives"][0]
    P, N, UV = (view(js, buf, pr["attributes"][k]) for k in ("POSITION", "NORMAL", "TEXCOORD_0"))
    F = view(js, buf, pr["indices"]).reshape(-1, 3).astype(int)
    old = P.copy()
    dx, y, z = P[:, 0] - XC, P[:, 1], P[:, 2]

    # ---- the shape: the face without a nose (a smooth surface through what is around it), then the new nose on it
    front = (z > 0.055) & (np.abs(dx) < 0.034) & (y > 1.222) & (y < 1.3)
    near = front & (region(dx, y, 0.0015) < 0.02)
    u, v = dx / 0.03, (y - 1.26) / 0.035
    A = poly(u, v, 4)
    c = np.linalg.lstsq(A[near], z[near], rcond=None)[0]
    for _ in range(4):                        # hair and eyelashes do not count
        r = z - A @ c
        ok = near & (np.abs(r) < 0.003)
        c = np.linalg.lstsq(A[ok], z[ok], rcond=None)[0]
    m = np.where(front, region(dx, y), 0)
    P[:, 2] = z * (1 - m) + (A @ c + nose(dx, y)) * m
    print("FACE", int(ok.sum()), "points, tip at z %.4f" % P[front][:, 2].max())

    # its normals, from the same formula: smoother than the triangles
    def height(dx, y):
        return poly(dx / 0.03, (y - 1.26) / 0.035, 4) @ c + nose(dx, y)

    e = 0.0009
    s = np.stack([height(dx - e, y) - height(dx + e, y), height(dx, y - e) - height(dx, y + e), np.full(len(y), 2 * e)], -1)
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    k = np.where(front, step(0, 0.6, region(dx, y, 0.001)), 0)[:, None]
    n = N * (1 - k) + s * k
    N[:] = n / np.linalg.norm(n, axis=1, keepdims=True)

    # ---- the paint: where on his head is every point of the picture?
    tex = js["materials"][pr["material"]]
    src = []
    for t in (tex["pbrMetallicRoughness"]["baseColorTexture"], tex["normalTexture"]):
        t = js["textures"][t["index"]]
        if "extensions" in t:                 # webp: they are written back as png
            t["source"] = t.pop("extensions")["EXT_texture_webp"]["source"]
        src.append(t["source"])
    for k in ("extensionsUsed", "extensionsRequired"):
        js.pop(k, None)

    def picture(i):
        b = js["bufferViews"][js["images"][i]["bufferView"]]
        o = b.get("byteOffset", 0)
        return np.asarray(Image.open(io.BytesIO(bytes(buf[o:o + b["byteLength"]]))).convert("RGB")).astype(float) / 255

    col, nor = picture(src[0]), picture(src[1])
    px = col.shape[0]
    where = np.full((px, px, 3), np.nan)
    head = old[F][:, :, 1].min(1) > 1.17
    for f in F[head]:
        t = UV[f] * px - 0.5
        a, b = np.floor(t.min(0)).astype(int) - 2, np.ceil(t.max(0)).astype(int) + 3
        a, b = np.maximum(a, 0), np.minimum(b, px)
        gx, gy = np.meshgrid(np.arange(a[0], b[0]), np.arange(a[1], b[1]))
        e1, e2 = t[1] - t[0], t[2] - t[0]
        d = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(d) < 1e-9:
            continue
        qx, qy = gx - t[0, 0], gy - t[0, 1]
        l1, l2 = (qx * e2[1] - qy * e2[0]) / d, (e1[0] * qy - e1[1] * qx) / d
        l0 = 1 - l1 - l2
        low = np.minimum(np.minimum(l0, l1), l2)
        size = max(1.0, abs(d) ** 0.5)
        cell = where[a[1]:b[1], a[0]:b[0]]
        put = (low >= -1e-6) | ((low > -2.5 / size) & np.isnan(cell[..., 0]))
        q = l0[..., None] * old[f[0]] + l1[..., None] * old[f[1]] + l2[..., None] * old[f[2]]
        cell[put] = q[put]
    I = np.argwhere(~np.isnan(where[..., 0]))
    Q, C, B = where[I[:, 0], I[:, 1]], col[I[:, 0], I[:, 1]].copy(), nor[I[:, 0], I[:, 1]].copy()
    qx, qy, qz = Q.T
    dx = qx - XC
    lum = C @ [0.3, 0.59, 0.11]
    red = (C[:, 0] > 1.75 * C[:, 1]) & (C[:, 0] > 0.15)
    skin = (lum > 0.42) & (C[:, 0] < 1.65 * C[:, 1]) & (C[:, 0] > 1.12 * C[:, 2])

    # the nose: plain skin as on the cheeks beside it, a little red at the tip, nostrils, a soft line round the wings
    face = (qz > 0.055) & (np.abs(dx) < 0.04)
    ring = face & skin & (region(dx, qy, 0.002) < 0.05) & (qy > 1.229) & (qy < 1.285) & (np.abs(dx) < 0.034) & ~((qy > 1.262) & (np.abs(dx) > 0.013))
    cc = np.linalg.lstsq(poly(dx[ring] / 0.03, (qy[ring] - 1.25) / 0.03, 1), C[ring], rcond=None)[0]
    new = poly(np.abs(dx) / 0.03 * 0, (qy - 1.25) / 0.03, 1) @ cc
    new = new * (1 + 0.05 * np.exp(-(dx / 0.0035) ** 2) * step(1.238, 1.25, qy))[:, None]
    tip = np.exp(-(dx / 0.011) ** 2 - ((qy - 1.2455) / 0.0075) ** 2)
    new = new * (1 - tip[:, None] * np.array([0.0, 0.09, 0.08]))
    ax = np.abs(dx)
    crease = np.exp(-((np.hypot((ax - 0.0098) / 1.0, (qy - 1.2432) / 1.05) - 0.0058) / 0.0017) ** 2) * step(0.0098, 0.0125, ax) * step(1.2385, 1.2415, qy)
    under = np.exp(-((qy - 1.2372) / 0.0016) ** 2) * (1 - step(0.008, 0.0125, ax))
    new = new * (1 - 0.09 * crease[:, None] * [0.7, 1, 1]) * (1 - 0.16 * under[:, None] * [0.7, 1, 1])
    hole = 1 - step(0.55, 1.25, np.hypot((ax - 0.0064) / 0.0032, (qy - 1.2393 - (ax - 0.0064) * 0.22) / 0.00135))
    new = new + (np.array([0.16, 0.07, 0.055]) - new) * 0.75 * hole[:, None]
    k = np.where(face, region(dx, qy, 0.0015) * (1 - step(1.268, 1.284, qy)), 0)[:, None]
    C = C * (1 - k) + new * k
    B = B * (1 - k) + np.array([0.5, 0.5, 1.0]) * k

    # ears without points: what runs on past a round ear is hair
    hair = np.array([0.085, 0.06, 0.048])
    a = (0.0057 - qz) * 0.66 + (qy - 1.2386) * 0.75               # along the left ear, from its lobe
    b = (0.0057 - qz) * 0.75 - (qy - 1.2386) * 0.66
    past = (qx > 0.05) & (qz < 0.0) & (a > 0.026) & (np.hypot((a - 0.026) / 0.0245, (b - 0.001) / 0.02) > 1)
    past |= (qx < -0.05) & (qz < -0.018) & (qy > 1.283) & (np.hypot((qz + 0.018) / 0.022, (qy - 1.272) / 0.019) > 1)
    fair = (lum > 0.2) & (C[:, 0] > 1.18 * C[:, 2])                  # skin, not the grey cap
    past &= (qy > 1.255) & (qy < np.where(qx > 0, 1.315, 1.298)) & (fair | (C[:, 0] > 1.6 * C[:, 1]))
    past |= (qz > 0.0812) & (qy > 1.293) & (qy < 1.345) & (dx < -0.0135) & fair      # a pale edge on his fringe
    past |= (cKDTree(Q[past]).query(Q)[0] < 0.0012) & (lum > 0.12) & (C[:, 0] > 1.15 * C[:, 2]) & ((qy > 1.262) & (np.abs(qx) > 0.05) | (qz > 0.0812) & (qy > 1.293) & (dx < -0.0135))
    C[past] = hair * (0.85 + 0.3 * np.random.default_rng(1).random(past.sum()))[:, None]

    # no scarf on his jaw: the colour of the nearest clean skin
    jaw = (np.abs(qx) > np.where(qy > 1.2, 0.034, 0.012)) & (qz > -0.005) & (qy > 1.183 + (0.05 - qz) * 0.62) & (qy < 1.24)
    tree = cKDTree(Q[red & jaw]) if (red & jaw).any() else None
    if tree:
        bad = jaw & (tree.query(Q)[0] < 0.0035)
        good = jaw & skin & ~bad
        d, i = cKDTree(Q[good]).query(Q[bad], 60)
        g = 1 / (d + 0.002)
        C[bad] = (C[good][i] * g[..., None]).sum(1) / g.sum(1)[:, None]
        B[bad] = [0.5, 0.5, 1]
        print("JAW", int(bad.sum()))
    print("EARS", int(past.sum()))

    # the skin round his mouth, in linear light, for the smile
    lin = np.where(C <= 0.04045, C / 12.92, ((C + 0.055) / 1.055) ** 2.4)
    mx, my = qx - 0.0028, qy - 1.217
    r = np.hypot(mx / 0.028, my / 0.013)
    ring = face & skin & (r > 1.05) & (r < 1.7) & (qy < 1.234) & (qy > 1.195)
    c = np.linalg.lstsq(poly(mx[ring] / 0.03, my[ring] / 0.03, 2), lin[ring], rcond=None)[0]
    print("SKIN", json.dumps(np.round(c, 4).tolist()), "(1, y, yy, x, xy, xx)")

    for img, val in ((col, C), (nor, B)):
        img[I[:, 0], I[:, 1]] = val
    buf = bytearray(buf)                      # a copy: numpy still looks at the first one
    for i, img in zip(src, (col, nor)):
        o = io.BytesIO()
        Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(o, "PNG")
        data = o.getvalue()
        while len(buf) % 4:
            buf.append(0)
        b = js["bufferViews"][js["images"][i]["bufferView"]]
        b["byteOffset"], b["byteLength"] = len(buf), len(data)
        js["images"][i]["mimeType"] = "image/png"
        buf += data
    while len(buf) % 4:
        buf.append(0)
    js["buffers"][0]["byteLength"] = len(buf)
    for a in (pr["attributes"]["POSITION"],):
        js["accessors"][a]["min"], js["accessors"][a]["max"] = [float(x) for x in P.min(0)], [float(x) for x in P.max(0)]
    t = json.dumps(js).encode()
    t += b" " * (-len(t) % 4)
    with open(sys.argv[2], "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(t) + len(buf)) + struct.pack("<I4s", len(t), b"JSON") + t + struct.pack("<I4s", len(buf), b"BIN\0") + bytes(buf))


main()
