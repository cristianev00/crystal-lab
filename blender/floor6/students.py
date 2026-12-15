# students.py  -  the classmates of the offer (classroom.js): four people with an old clock where the face was.
# In: the generated models (scripts/assets/floor6-students.mjs). Out: students.glb, with for each of them a near and a far
# body, and one clock. Game axes: feet on y 0, hips over the middle of the chair, looking to +z. Run by scripts/assets/floor6-students.sh.
import argparse
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# turn: degrees that bring the model to face -y; up: sitting height; old: the clock it was made with (middle to the side and up, radius);
# r: radius of the new one; deep: how far behind the old one's front it sits
WHO = {
    "jacket": dict(src="boy-short-1", turn=0, up=0.89, old=(0.021, 1.198, 0.085), r=0.081, deep=0.052),
    "ponytail": dict(src="girl-ponytail-2", turn=-90, up=0.85, old=(0.0, 1.175, 0.075), r=0.078, deep=0.056),
    "long": dict(src="girl-long-1", turn=-90, up=0.86, old=(0.0, 1.175, 0.1), r=0.081, deep=0.062),
    "hoodie": dict(src="boy-hoodie-1", turn=0, up=0.89, old=(0.024, 1.196, 0.096), r=0.089, deep=0.05),
}
SEAT, BACK = 0.466, 0.165                       # top of the cushion under a person's weight; how far behind the middle the back is


def points(me):
    a = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def put(me, p):
    me.vertices.foreach_set("co", p.ravel())
    me.update()


def lathe(name, prof, mat, n=56):
    """Around the y axis (towards the viewer is -y): (radius, forward)."""
    v, f = [], []
    for r, d in prof:
        for k in range(n):
            a = k / n * math.tau
            v.append((math.cos(a) * r, -d, math.sin(a) * r))
    for j in range(len(prof) - 1):
        for k in range(n):
            a, b = j * n + k, j * n + (k + 1) % n
            f.append((a, b, b + n, a + n))
    return new(name, v, f, mat, smooth=True)


def new(name, v, f, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def clock(M):
    """Radius of the glass 1 (scaled for each head): a case that goes into the head, a thick bezel, a dial set back, hands, glass."""
    out = [lathe("case", [(0.9, -0.36), (0.99, -0.3), (0.99, -0.06), (1.05, 0.0), (1.075, 0.05), (1.07, 0.11), (1.035, 0.15), (1.0, 0.145), (0.985, 0.11), (0.97, 0.11), (0.955, 0.07), (0.945, -0.05), (0.93, -0.1)], M["brass"])]
    n = 56
    v = [(math.cos(k / n * math.tau) * 0.94, 0.085, math.sin(k / n * math.tau) * 0.94) for k in range(n)]
    d = new("dial", v, [list(range(n))], M["dial"])
    uv = d.data.uv_layers.new(name="UVMap")
    for lo in d.data.loops:
        x, _, z = d.data.vertices[lo.vertex_index].co
        uv.data[lo.index].uv = (0.5 + x / 1.88, 0.5 + z / 1.88)
    out.append(d)

    def hand(name, deg, parts, y):
        a = math.radians(deg)
        v, f = [], []
        for quad in parts:
            i = len(v)
            for yy in (y, y + 0.014):
                v += [(px * math.cos(a) + pz * math.sin(a), yy, -px * math.sin(a) + pz * math.cos(a)) for px, pz in quad]
            m = len(quad)
            f += [list(range(i, i + m)), list(range(i + 2 * m - 1, i + m - 1, -1))] + [(i + k, i + (k + 1) % m, i + m + (k + 1) % m, i + m + k) for k in range(m)]
        return new(name, v, f, M["hand"])

    spade = lambda ln, w: [[(-w, -0.16), (w, -0.16), (w * 0.8, ln * 0.62), (-w * 0.8, ln * 0.62)], [(-w * 0.7, ln * 0.58), (w * 0.7, ln * 0.58), (w * 3.2, ln * 0.72), (0, ln), (-w * 3.2, ln * 0.72)]]
    out += [hand("hour", 359.5, spade(0.5, 0.034), 0.055), hand("minute", 354, spade(0.82, 0.022), 0.03), lathe("pin", [(0.07, -0.06), (0.07, 0.0), (0.04, 0.02), (0.0001, 0.024)], M["hand"], 20)]
    out.append(lathe("glass", [(0.95 * math.sin(k / 8 * 1.5708), 0.1 + 0.12 * math.cos(k / 8 * 1.5708)) for k in range(9)][::-1] , M["glass"], 40))
    for o in out:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
    return out


def person(name, w, src):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(src, w["src"] + ".glb"))
    got = [o for o in bpy.data.objects if o not in before]
    o = next(o for o in got if o.type == "MESH")
    o.data.transform(Matrix.Rotation(math.radians(w["turn"]), 4, "Z") @ o.matrix_world)
    o.parent, o.matrix_world = None, Matrix.Identity(4)
    me = o.data
    bm = bmesh.new()                            # the model comes in loose patches, one for each piece of its texture: sewn together
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bm.to_mesh(me)
    bm.free()
    if me.has_custom_normals:
        bpy.context.view_layer.objects.active = o
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    p = points(me)
    p[:, 2] -= p[:, 2].min()
    H = p[:, 2].max()
    # where the body touches the chair: the lowest point of its back half, between the two sides
    hip = (p[:, 2] > 0.2 * H) & (p[:, 2] < 0.5 * H)
    by = np.percentile(p[hip, 1], 99.5)
    seat = np.percentile(p[hip & (p[:, 1] > by - 0.13) & (abs(p[:, 0] - np.median(p[:, 0])) < 0.08), 2], 1)
    s = w["up"] / (H - seat)
    p *= s
    seat *= s
    by *= s
    low = p[:, 2] < seat
    p[low, 2] *= SEAT / seat
    p[~low, 2] += SEAT - seat
    p[:, 1] += BACK - by
    # the clock the model was made with: the front of the head
    top = p[:, 2].max()
    head = p[:, 2] > top - 0.27
    fy = p[head, 1].min()
    hair = p[p[:, 2] > top - 0.12]
    mid = (np.percentile(hair[:, 0], 2) + np.percentile(hair[:, 0], 98)) / 2
    print("PERSON", name, "scale %.3f seat %.3f" % (s, seat), "top %.3f" % top, "front %.3f" % fy, "head middle %.3f" % mid)
    p[:, 0] -= mid                              # the middle of the head on the axis it turns about
    cx, cz, old = w["old"]
    put(me, p)
    front, r = fy + w["deep"], w["r"]
    # the old clock and the face behind it go, and a seat for the new one
    d = np.hypot(p[:, 0] - cx, p[:, 2] - cz)
    q = head & (((d < r) & (p[:, 1] < front + 0.022)) | ((d < r * 1.065) & (p[:, 1] < front + 0.006)))
    if name != "long":                          # (hers hangs free in the air before her face, so it goes as a whole)
        q |= head & (d < old) & (p[:, 1] < front + 0.004)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.flatnonzero(q)], context="VERTS")
    # crumbs: what hung in the air before the face
    seen, crumbs = set(), []
    for v0 in bm.verts:
        if v0 in seen:
            continue
        isle, todo = [], [v0]
        seen.add(v0)
        while todo:
            v = todo.pop()
            isle.append(v)
            for e in v.link_edges:
                u = e.other_vert(v)
                if u not in seen:
                    seen.add(u)
                    todo.append(u)
        if min(v.co.z for v in isle) > cz - old - 0.03 and all(math.hypot(v.co.x - cx, v.co.z - cz) < old + 0.02 for v in isle) and max(v.co.y for v in isle) < front + 0.03:
            crumbs += isle
    print("  cut", int(q.sum()), "crumbs", len(crumbs))
    bmesh.ops.delete(bm, geom=crumbs, context="VERTS")
    bm.to_mesh(me)
    bm.free()
    # which points are cloth that may change colour: above the seat, not skin, not hair
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE" and "Color" in n.image.name)
    W, Hh = img.size
    px = np.empty(W * Hh * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(Hh, W, 4)
    uv = np.empty(len(me.loops) * 2)
    me.uv_layers[0].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    vi = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get("vertex_index", vi)
    col = np.zeros((len(me.vertices), 3))
    col[vi] = px[np.clip((uv[:, 1] * Hh).astype(int), 0, Hh - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1), :3]
    p = points(me)
    if name == "hoodie":                        # a brand's letter on the shoes: painted over
        me.calc_loop_triangles()
        done = px[..., :3].copy()
        shoe = [t for t in me.loop_triangles if max(p[i, 2] for i in t.vertices) < 0.14]
        grey = np.median(np.array([col[i] for t in shoe for i in t.vertices]), axis=0)
        for t in shoe:
            c = uv[list(t.loops)] * (W, Hh)
            lo, hi = np.floor(c.min(0)).astype(int) - 1, np.ceil(c.max(0)).astype(int) + 2
            if (hi - lo).max() > 200:
                continue
            x0, y0, x1, y1 = max(lo[0], 0), max(lo[1], 0), min(hi[0], W), min(hi[1], Hh)
            done[y0:y1, x0:x1] = grey * 0.8 + 0.2 * np.minimum(px[y0:y1, x0:x1, :3], grey * 1.15)
        px[..., :3] = done
        img.pixels.foreach_set(px.ravel())
        img.update()
        img.pack()
    skin = (col[:, 0] > 0.33) & (col[:, 0] > col[:, 2] * 1.28) & (col[:, 0] > col[:, 1] * 1.1)
    cloth = (p[:, 2] > SEAT + 0.03) & (p[:, 2] < cz - r - 0.035) & ~skin & (col.max(1) > 0.05)
    at = me.attributes.new("_cloth", "FLOAT", "POINT")
    at.data.foreach_set("value", cloth.astype(np.float32))
    me.name = o.name = f"{name}_near"
    me.materials[0].name = f"{name}_body"
    far = o.copy()
    far.data = me.copy()
    far.name = far.data.name = f"{name}_far"
    bpy.context.scene.collection.objects.link(far)
    for ob, tris in ((o, 22000), (far, 5000)):
        m = ob.modifiers.new("less", "DECIMATE")
        m.ratio = tris / len(ob.data.polygons)
        dg = bpy.context.evaluated_depsgraph_get()
        lite = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        ob.modifiers.clear()
        ob.data = lite
        lite.name = ob.name
        for poly in lite.polygons:
            poly.use_smooth = True
        print("  ", ob.name, len(lite.polygons))
    for x in got:
        if x is not o:
            bpy.data.objects.remove(x)
    return [o, far], dict(x=cx, y=float(cz), z=float(-front), r=r / 1.0, neck=float(-(np.median(p[(p[:, 2] > cz - r - 0.05) & (p[:, 2] < cz - r - 0.02) & (abs(p[:, 0]) < 0.08), 1]))), top=float(top))


def look(out, groups):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = sc.render.resolution_y = 760
    w = sc.world = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.54, 0.6, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    for e, rot in ((2.6, (0.8, 0.35, 0.4)), (0.8, (0.9, -0.6, 0))):
        li = bpy.data.lights.new("s", "SUN")
        li.energy = e
        ob = bpy.data.objects.new("s", li)
        ob.rotation_euler = rot
        sc.collection.objects.link(ob)
    cam = sc.camera = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    sc.collection.objects.link(cam)
    cam.data.lens = 60
    base = {}
    for name, (objs, at) in groups.items():
        for o in sc.collection.all_objects:
            if o.type == "MESH":
                base.setdefault(o.name, o.location.copy())
                o.location = base[o.name] + Vector((0 if o in objs else 60, 0, 0))
        bpy.context.view_layer.update()
        for k, (a, dist, z) in enumerate(((0.0, 2.6, 0.9), (0.75, 2.6, 0.95), (0.35, 0.75, at["y"]), (1.35, 0.75, at["y"]))):
            t = Vector((0, 0, 0.72 if k < 2 else at["y"]))
            cam.location = (math.sin(a) * dist, -math.cos(a) * dist, z)
            cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
            sc.render.filepath = os.path.join(out, f"look-{name}-{k}.png")
            bpy.ops.render.render(write_still=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--look", action="store_true")
    A = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    os.makedirs(A.out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = {}
    for n, c, rough, metal in (("brass", (0.23, 0.15, 0.07), 0.38, 1.0), ("dial", (0.7, 0.66, 0.52), 0.55, 0.0), ("hand", (0.012, 0.011, 0.01), 0.4, 0.5), ("glass", (0.02, 0.02, 0.02), 0.05, 0.0)):
        m = M[n] = bpy.data.materials.new(f"clock_{n}")
        m.use_nodes = True
        b = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = (*c, 1)
        b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
        if n == "glass":
            b.inputs["Alpha"].default_value = 0.12
    parts = clock(M)
    for o in parts:
        o.name = o.data.name = f"clock_{o.name}"
    keep, groups, places = list(parts), {}, {}
    for name, w in WHO.items():
        objs, at = person(name, w, A.src)
        keep += objs
        places[name] = at
        mine = []
        for o in parts:
            c = o.copy()
            c.matrix_world = Matrix.Translation((at["x"], -at["z"], at["y"])) @ Matrix.Scale(at["r"], 4)
            bpy.context.scene.collection.objects.link(c)
            mine.append(c)
        groups[name] = (objs[:1] + mine, at)
    if A.look:
        look(A.out, groups)
        return
    import json
    json.dump(places, open(os.path.join(A.out, "students.json"), "w"), indent=1)
    bpy.ops.object.select_all(action="DESELECT")
    for o in keep:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(A.out, "students.glb"), export_format="GLB", use_selection=True, export_yup=True, export_attributes=True, export_tangents=False)


main()
