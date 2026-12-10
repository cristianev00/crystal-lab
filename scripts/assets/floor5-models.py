# floor5-models.py  -  Floor 5's generated models made game-ready (run by scripts/assets/floor5-models.ts):
#
#   blender -b --factory-startup --python scripts/assets/floor5-models.py -- <src dir> <out dir> [--debug <png dir>]
#
# For each raw fal.ai model (media-in/floor5/fal/3d, gitignored): merge the split UV-seam vertices, the model's own
# fixes (the clock: the bent handle cut off, decimated to <= 15k triangles; the paper figures: the painted eyes taken
# out of the texture, so they stand with their eyes undotted), real-world size, the origin at the middle of its base,
# facing game +z (glTF +z = Blender -y, the way the models were generated), the base colour texture only (the game
# draws baked rooms with MeshBasicMaterial: metal, roughness and normal maps are never read), downsized to TEX px.
# Writes <out>/<name>.glb (uncompressed; floor5-models.ts adds WebP and Draco) and prints "MODEL {json}" per model.
import json
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

MODELS = {
    # name: (source, height in m, texture px, max triangles or None)
    "father": ("father-0.glb", 1.70, 1024, None),
    "paper-servant": ("paper-servant-0.glb", 1.50, 1024, None),
    "paper-maid": ("paper-maid-0.glb", 1.48, 1024, None),
    "mantel-clock": ("mantel-clock-0.glb", 0.45, 1024, 12000),
}
CLOCK_HANDLE_Z = 0.905          # in the raw clock (0 .. 0.99 m tall): the dome's crown is at 0.90, the handle above it


def args():
    a = sys.argv[sys.argv.index("--") + 1:]
    dbg = a[a.index("--debug") + 1] if "--debug" in a else None
    return a[0], a[1], dbg


def tris(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def import_one(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    ob = next(o for o in bpy.data.objects if o.type == "MESH")
    # bake the importer's transform into the mesh, drop its parents
    mw = ob.matrix_world.copy()
    ob.parent = None
    ob.data.transform(mw)
    ob.matrix_world = Matrix.Identity(4)
    for o in [o for o in bpy.data.objects if o is not ob]:
        bpy.data.objects.remove(o)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def base_image(ob):
    m = ob.data.materials[0]
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    link = bsdf.inputs["Base Color"].links[0]
    return link.from_node.image


def only_base_colour(ob, name):
    """One plain material: the base colour texture on UVMap, rough, not metal (what the game and the bake use)."""
    img = base_image(ob)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.9
    bsdf.inputs["Metallic"].default_value = 0.0
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = img
    t.name = "base_tex"
    nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    ob.data.materials.clear()
    ob.data.materials.append(m)
    return img


def cut_handle(ob):
    """The clock's carrying handle came out bent (a crumpled strip over the dome): take off every face that reaches
    above the dome's crown; what is left of its feet are flat brass scraps on the dome, read as fittings."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    gone = [f for f in bm.faces if any(v.co.z > CLOCK_HANDLE_Z for v in f.verts)]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(ob.data)
    bm.free()
    return len(gone)


def decimate(ob, target):
    n = tris(ob.data)
    if n <= target:
        return
    mod = ob.modifiers.new("dec", "DECIMATE")
    mod.ratio = target / n * 0.98
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)


def _raster(mask, tri):
    H, W = mask.shape
    xs = [p[0] * W for p in tri]
    ys = [(1 - p[1]) * H for p in tri]
    x0, x1 = int(max(0, min(xs))), int(min(W - 1, max(xs) + 1))
    y0, y1 = int(max(0, min(ys))), int(min(H - 1, max(ys) + 1))
    if x1 < x0 or y1 < y0:
        return
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = zip(xs, ys)
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-12:
        return
    l1 = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
    l2 = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
    mask[y0:y1 + 1, x0:x1 + 1] |= (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)


def _box(a, r):
    """mean over a (2r+1)^2 window (summed-area table), edges clamped"""
    p = np.pad(a, r + 1, mode="edge").cumsum(0).cumsum(1)
    k = 2 * r + 1
    s = p[k:, k:] - p[:-k, k:] - p[k:, :-k] + p[:-k, :-k]
    return s[: a.shape[0], : a.shape[1]] / (k * k)


def blank_eyes(ob, img, zmin, zmax):
    """Paint the eyes out of the face: the texels of the front of the head (game +z, Blender -y) between the brows and
    the nose that are much darker than the skin around them (the eyes and the brows; the hat and the hair are big dark
    areas, left as they are) take the colour of the skin around them."""
    me = ob.data
    W, H = img.size
    uv = me.uv_layers.active.data
    h = zmax - zmin
    mask = np.zeros((H, W), bool)
    for p in me.polygons:
        c = p.center
        f = (c.z - zmin) / h
        if 0.80 < f < 0.93 and abs(c.x) < 0.1 * h and c.y < 0 and p.normal.y < -0.2:
            _raster(mask, [uv[li].uv for li in p.loop_indices])
    px = np.array(img.pixels[:], np.float32).reshape(H, W, 4)
    flip = mask[::-1]                                   # image rows run bottom-up in Blender
    lum = px[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)
    skin = np.median(lum[flip]) if flip.any() else 0.7
    dark = flip & (lum < skin * 0.62)
    # thin strokes only: around an eye most of the window is skin; around the hat or the hair it is not
    near_dark = _box(dark.astype(np.float32), 12)
    strokes = dark & (near_dark < 0.42)
    # grow the strokes a little to take the soft edges with them
    grow = _box(strokes.astype(np.float32), 3) > 0.0
    grow &= flip & (lum < skin * 0.92)
    fill = flip & ~grow
    wsum = _box(fill.astype(np.float32), 16)
    for ch in range(3):
        avg = _box(px[..., ch] * fill, 16) / np.maximum(wsum, 1e-6)
        px[..., ch] = np.where(grow & (wsum > 0.02), avg, px[..., ch])
    img.pixels[:] = px.ravel()
    img.update()
    return int(grow.sum())


def place(ob, height):
    """Real size, the origin at the middle of the base (x and y centred, the lowest point at 0)."""
    co = np.array([v.co[:] for v in ob.data.vertices])
    mn, mx = co.min(0), co.max(0)
    s = height / (mx[2] - mn[2])
    c = Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]))
    ob.data.transform(Matrix.Diagonal((s, s, s, 1.0)) @ Matrix.Translation(-c))
    co = np.array([v.co[:] for v in ob.data.vertices])
    return [round(float(a), 3) for a in co.max(0) - co.min(0)]


def debug_render(ob, path, side=False):
    """A quick front (and side) look at the model under even light, for checking the eyes and the handle."""
    sc = bpy.context.scene
    try:
        sc.render.engine = "BLENDER_EEVEE"
    except TypeError:
        sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x, sc.render.resolution_y = 600, 800
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.6
    sc.world = w
    co = np.array([v.co[:] for v in ob.data.vertices])
    hgt = co[:, 2].max()
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = hgt * 1.1
    if side:
        cam.location = (hgt * 3, -hgt * 2, hgt * 0.5)
    else:
        cam.location = (0, -hgt * 4, hgt * 0.5)
    d = Vector((0, 0, hgt * 0.5)) - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


def main():
    src, out, dbg = args()
    os.makedirs(out, exist_ok=True)
    for name, (file, height, tex_px, max_tris) in MODELS.items():
        ob = import_one(os.path.join(src, file))
        ob.name = ob.data.name = name
        raw = tris(ob.data)
        info = {"name": name, "raw_triangles": raw}
        img = only_base_colour(ob, name)
        if name == "mantel-clock":
            info["handle_faces_cut"] = cut_handle(ob)
        if name.startswith("paper-"):
            co = np.array([v.co[:] for v in ob.data.vertices])
            info["eye_texels"] = blank_eyes(ob, img, co[:, 2].min(), co[:, 2].max())
        if max_tris:
            decimate(ob, max_tris)
        info["size_m"] = place(ob, height)
        if img.size[0] > tex_px:
            img.scale(tex_px, tex_px)
        img.name = name
        info["triangles"] = tris(ob.data)
        info["texture"] = list(img.size)
        # pack the edited pixels so the exporter writes them, not the file on disk
        img.pack()
        if dbg:
            os.makedirs(dbg, exist_ok=True)
            debug_render(ob, os.path.join(dbg, f"{name}-front.png"))
            debug_render(ob, os.path.join(dbg, f"{name}-side.png"), side=True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(out, f"{name}.glb"), export_format="GLB",
                                  export_image_format="AUTO", export_texcoords=True, export_normals=True,
                                  export_apply=True, export_animations=False, export_lights=False,
                                  export_cameras=False, export_extras=False)
        print("MODEL " + json.dumps(info))


main()
