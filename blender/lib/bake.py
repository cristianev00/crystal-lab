# bake.py  -  from a built room to a game GLB: lightmap UVs, Cycles bake, lightmaps embedded, still renders, export.
#
# A room is three sets of meshes:
#   static   architecture (walls, floor, ceiling, fixtures)          joined into  room_static  -> lightmap A
#   detail   furniture and small parts that never move               joined into  room_detail  -> lightmap B
#   dynamic  named parts the game moves (flaps, hands, door leaf)    kept as they are          -> lightmap B
#   unbaked  self-lit parts (fluorescent tubes): no lightmap, the game drives their glow
#
# The lightmap travels INSIDE the GLB: each baked material gets the lightmap as its emissiveTexture on TEXCOORD_1
# (the 'lightmap' UV layer) and the material extras { lightmap: <name>, lightmap_scale: 2 }. The game turns that into
# MeshBasicMaterial({ map, color, lightMap: emissiveMap, lightMapIntensity: lightmap_scale }) (artifacts/blender-pipeline.md).
# The texels store half the light in sRGB (so up to 2x white fits in 8 bits); lightmap_scale = 2 brings it back.
import json
import math
import os

import bmesh
import bpy
import numpy as np

from lib import atmos
from lib.geo import base_color, join, world_uvs

LIGHTMAP_SCALE = 2.0


def _select(objs, active=None):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def _split_materials(objs, suffix):
    """Give these objects their own copies of their materials, so one material never needs two lightmaps."""
    copies = {}
    for o in objs:
        for slot in o.material_slots:
            m = slot.material
            if m is None or m.get("unbaked"):
                continue
            if m.name not in copies:
                c = m.copy()
                c.name = f"{m.name}{suffix}"
                copies[m.name] = c
            slot.material = copies[m.name]


def lightmap_uvs(objs, margin=0.004, weights=None):
    """A second UV layer 'lightmap' packed over all objs together (one atlas), UVMap kept first.
    weights: {material name: texel density factor} (thin rails get more texels, far facades fewer)."""
    for o in objs:
        if "UVMap" not in o.data.uv_layers:
            world_uvs(o, 1.0)
        o.data.uv_layers[0].name = "UVMap"
        while len(o.data.uv_layers) > 1:
            o.data.uv_layers.remove(o.data.uv_layers[1])
        lm = o.data.uv_layers.new(name="lightmap")
        o.data.uv_layers.active = lm
    _select(objs)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin, correct_aspect=True, scale_to_bounds=False)
    if weights:
        bpy.ops.object.mode_set(mode="OBJECT")
        for o in objs:
            lm = o.data.uv_layers["lightmap"]
            for p in o.data.polygons:
                m = o.material_slots[p.material_index].material if o.material_slots else None
                w = weights.get(m.name, 1.0) if m else 1.0
                if w != 1.0:
                    for li in p.loop_indices:
                        lm.data[li].uv = lm.data[li].uv * w
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in objs:
        o.data.uv_layers.active = o.data.uv_layers["UVMap"]


def use_gpu(scene):
    scene.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = True
        scene.cycles.device = "GPU"
    except Exception as err:  # noqa: BLE001 - any failure means CPU, which still works
        print("GPU not available, baking on the CPU:", err)


def _bake_array(objs, name, px, kind, samples, passes=None, swap=None, margin=8):
    """One Cycles bake of `kind` ('DIFFUSE', 'EMIT', 'AO') for objs into a float image on the 'lightmap' UVs.
    swap: a material put in every slot for the pass (the aux maps). Returns (px, px, 4) float32, Blender's row order."""
    scene = bpy.context.scene
    use_gpu(scene)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.sample_clamp_indirect = 4.0
    bn = int(atmos.cfg().get("bounces", 3))
    scene.cycles.max_bounces = bn + 1
    scene.cycles.diffuse_bounces = bn
    scene.cycles.glossy_bounces = 1
    scene.cycles.transmission_bounces = 1
    scene.render.bake.margin = margin
    scene.render.bake.margin_type = "EXTEND"
    target = bpy.data.images.new(name, px, px, float_buffer=True)
    target.colorspace_settings.name = "Non-Color"
    saved = []
    if swap is not None:
        for o in objs:
            for slot in o.material_slots:
                saved.append((slot, slot.material))
                slot.material = swap
        mats = {swap}
    else:
        mats = {s.material for o in objs for s in o.material_slots if s.material}
    for m in mats:
        nt = m.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = target
        node.name = "bake_target"
        nt.nodes.active = node
    _select(objs)
    kw = dict(type=kind, uv_layer="lightmap", use_clear=True)
    if passes:
        kw["pass_filter"] = passes
    bpy.ops.object.bake(**kw)
    for m in mats:
        m.node_tree.nodes.remove(m.node_tree.nodes["bake_target"])
    for slot, m in saved:
        slot.material = m
    a = np.empty(px * px * 4, dtype=np.float32)
    target.pixels.foreach_get(a)
    bpy.data.images.remove(target)
    return a.reshape(px, px, 4)


def _aux_material(kind):
    """Emission of the world position (kind 'pos') or the world normal packed to 0..1 (kind 'nrm')."""
    m = bpy.data.materials.new(f"aux_{kind}")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    if kind == "pos":
        nt.links.new(geo.outputs["Position"], em.inputs["Color"])
    else:
        mad = nt.nodes.new("ShaderNodeVectorMath")
        mad.operation = "MULTIPLY_ADD"
        mad.inputs[1].default_value = (0.5, 0.5, 0.5)
        mad.inputs[2].default_value = (0.5, 0.5, 0.5)
        nt.links.new(geo.outputs["Normal"], mad.inputs[0])
        nt.links.new(mad.outputs[0], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    return m


def denoise(arr):
    """Open Image Denoise through the compositor, on a scratch scene. arr (h, w, 4) float32 -> same."""
    h, w = arr.shape[:2]
    sc = bpy.data.scenes.new("dn_scene")
    img = bpy.data.images.new("dn_in", w, h, float_buffer=True, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    a = np.ascontiguousarray(arr, dtype=np.float32).copy()
    a[..., 3] = 1.0
    img.pixels.foreach_set(a.ravel())
    ng = bpy.data.node_groups.new("dn_comp", "CompositorNodeTree")
    sc.compositing_node_group = ng
    n_img = ng.nodes.new("CompositorNodeImage")
    n_img.image = img
    n_dn = ng.nodes.new("CompositorNodeDenoise")
    for attr, val in (("use_hdr", True), ("prefilter", "ACCURATE"), ("quality", "HIGH")):
        try:
            setattr(n_dn, attr, val)
        except (AttributeError, TypeError):
            pass
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    n_out = ng.nodes.new("NodeGroupOutput")
    ng.links.new(n_img.outputs["Image"], n_dn.inputs["Image"])
    ng.links.new(n_dn.outputs["Image"], n_out.inputs[0])
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.use_compositing = True
    sc.render.engine = "BLENDER_WORKBENCH"
    cam = bpy.data.objects.new("dn_cam", bpy.data.cameras.new("dn_cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_depth = "32"
    tmp = os.path.join(bpy.app.tempdir or "/tmp", f"dn_{os.getpid()}_{w}.exr")
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True, scene=sc.name)
    out = bpy.data.images.load(tmp)
    b = np.empty(w * h * 4, dtype=np.float32)
    out.pixels.foreach_get(b)
    b = b.reshape(h, w, 4)
    bpy.data.images.remove(out)
    bpy.data.images.remove(img)
    bpy.data.scenes.remove(sc)
    bpy.data.node_groups.remove(ng)
    os.remove(tmp)
    return b


def _to_game(v):
    """Blender (x, y, z) arrays -> game (x, z, -y)."""
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)


ALBEDO_GUESS = {"floor": 0.45, "green": 0.26, "white": 0.8}


def compose(light, pos, nrm, ao, detail):
    """Cycles light x AO x dirt + sheen. light, pos, nrm, ao: (px, px, 4); returns (px, px, 3) light (linear)."""
    cov = nrm[..., :3].sum(-1) > 1e-6
    idx = np.flatnonzero(cov.ravel())
    L = light[..., :3].reshape(-1, 3)[idx].astype(np.float32)
    P = _to_game(pos[..., :3].reshape(-1, 3)[idx])
    N = _to_game(nrm[..., :3].reshape(-1, 3)[idx] * 2.0 - 1.0)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    s = atmos.Surface(P, N)
    dist, k = atmos.cfg()["ao"]
    a = ao[..., 0].reshape(-1)[idx]
    L *= (1.0 - k + k * np.clip(a, 0, 1) ** 1.6)[:, None]
    if detail == "yard":
        L = atmos.yard(s, L)
        out = np.zeros((light.shape[0] * light.shape[1], 3), np.float32)
        out[idx] = L
        return out.reshape(light.shape[0], light.shape[1], 3), cov
    m, wet = atmos.dirt(s, detail)
    L *= m
    if not detail:
        sh = atmos.sheen(s, wet)
        fl = s.floor
        print(f"SHEEN floor texels {int(fl.sum())}, sheen mean {float(sh[fl].mean()) if fl.any() else 0:.3f} p99 {float(np.percentile(sh[fl], 99)) if fl.any() else 0:.3f} max {float(sh.max()):.3f}; wet mean {float(wet[fl].mean()) if fl.any() else 0:.2f}")
        albedo = np.where(s.floor, ALBEDO_GUESS["floor"], np.where(s.y < 1.5, ALBEDO_GUESS["green"], ALBEDO_GUESS["white"]))
        L += sh / albedo[:, None].astype(np.float32)
    out = np.zeros((light.shape[0] * light.shape[1], 3), np.float32)
    out[idx] = L
    return out.reshape(light.shape[0], light.shape[1], 3), cov


def _save_lightmap(rgb, name, out_dir):
    """Half the light, sRGB, 8 bit: PNG on disk and an image packed into the .blend."""
    h, w = rgb.shape[:2]
    v = np.clip(rgb / LIGHTMAP_SCALE, 0, 1)
    enc = np.where(v < 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
    a = np.ones((h, w, 4), np.float32)
    a[..., :3] = enc
    out = bpy.data.images.new(name, w, h, alpha=False)
    out.pixels.foreach_set(a.ravel())
    out.filepath_raw = os.path.join(out_dir, f"{name}.png")
    out.file_format = "PNG"
    out.save()
    out.colorspace_settings.name = "sRGB"
    out.pack()
    return out


def bake(objs, name, px, samples, out_dir, detail=False):
    """The lightmap of objs (one atlas): Cycles diffuse light (direct + indirect, no surface colour), denoised, with
    AO, grime and sheen from lib.atmos. Returns the 8-bit image (half the light, sRGB), also saved as <out_dir>/<name>.png.
    F4_REUSE=1 reuses the Cycles / AO / position / normal arrays of the last run (when only lib.atmos changed)."""
    import time
    t0 = time.time()
    cache = os.path.join(out_dir, "cache")
    os.makedirs(cache, exist_ok=True)
    files = {k: os.path.join(cache, f"{name}_{k}.npy") for k in ("light", "pos", "nrm", "ao")}
    if os.environ.get("F4_REUSE") and all(os.path.exists(f) for f in files.values()):
        light, pos, nrm, ao = (np.load(files[k]) for k in ("light", "pos", "nrm", "ao"))
        print(f"TIME   {name} arrays reused")
    else:
        light = _bake_array(objs, f"{name}_light", px, "DIFFUSE", samples, {"DIRECT", "INDIRECT"})
        print(f"TIME   {name} cycles {time.time() - t0:.0f} s")
        light = denoise(light)
        print(f"TIME   {name} denoise {time.time() - t0:.0f} s")
        pos = _bake_array(objs, f"{name}_pos", px, "EMIT", 1, swap=_aux_material("pos"))
        nrm = _bake_array(objs, f"{name}_nrm", px, "EMIT", 1, swap=_aux_material("nrm"))
        wd = bpy.context.scene.world
        if wd is not None:
            wd.light_settings.distance = float(atmos.cfg()["ao"][0])
        ao = _bake_array(objs, f"{name}_ao", px, "AO", max(32, samples // 3))
        ao = denoise(ao)
        print(f"TIME   {name} aux {time.time() - t0:.0f} s")
        for k, a in zip(("light", "pos", "nrm", "ao"), (light, pos, nrm, ao)):
            np.save(files[k], a)
    rgb, cov = compose(light, pos, nrm, ao, detail)
    print(f"TIME   {name} compose {time.time() - t0:.0f} s")
    return _save_lightmap(rgb, name, out_dir)


def cull_hidden(objs, touch=0.008):
    """Delete the faces nobody can see (they only waste lightmap): faces that look out of the building, and faces that
    lie against another face (two boxes that touch). A face goes only if EVERY sample point of it is hidden, so a big
    wall face with a board over its middle stays. Returns (removed, total)."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    scene = bpy.context.scene
    removed = total = 0
    for ob in objs:
        mw = ob.matrix_world
        m3 = mw.to_3x3()
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.faces.ensure_lookup_table()
        dead = []
        for f in bm.faces:
            n = (m3 @ f.normal).normalized()
            c = f.calc_center_median()
            pts = [c] + [c + (v.co - c) * 0.6 for v in f.verts]
            hidden = True
            for p in pts:
                o = mw @ p + n * 1e-3
                hit, loc, hn, _i, _ob, _m = scene.ray_cast(dg, o, n, distance=1000.0)
                if hit and not ((loc - o).length < touch and hn.dot(n) < -0.5):
                    hidden = False
                    break
            if hidden:
                dead.append(f)
        total += len(bm.faces)
        removed += len(dead)
        bmesh.ops.delete(bm, geom=dead, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(ob.data)
        bm.free()
    return removed, total


def cull_unseen(objs, views, keep=0.05):
    """Delete the faces of outdoor parts (room 5's yard) that none of the room's views can see: faces turned away
    from every view, and faces behind something from every view (sampled at the centre and four inner points).
    views: (x, y, z) game axes. The yard has no walls round it, so cull_hidden's 'looks at nothing' rule would take
    all of it. Returns (removed, total)."""
    from lib.geo import T
    from mathutils import Vector
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    scene = bpy.context.scene
    eyes = [Vector(T(*v)) for v in views]
    removed = total = 0
    for ob in objs:
        mw = ob.matrix_world
        m3 = mw.to_3x3()
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bm.faces.ensure_lookup_table()
        dead = []
        for f in bm.faces:
            n = (m3 @ f.normal).normalized()
            c = f.calc_center_median()
            pts = [mw @ p for p in [c] + [c + (v.co - c) * 0.8 for v in f.verts]]
            seen = False
            for e in eyes:
                if n.dot(e - pts[0]) <= -keep * (e - pts[0]).length:
                    continue
                for p in pts:
                    o = p + n * 2e-3
                    d = e - o
                    dist = d.length
                    hit, loc, _hn, _i, hob, _m = scene.ray_cast(dg, o, d.normalized(), distance=dist)
                    if not hit or (loc - o).length > dist - 0.05:
                        seen = True
                        break
                if seen:
                    break
            if not seen:
                dead.append(f)
        total += len(bm.faces)
        removed += len(dead)
        bmesh.ops.delete(bm, geom=dead, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(ob.data)
        bm.free()
    return removed, total


def _views():
    """Where the room's cameras stand: every camera and focus marker, and the door shot's wide view (a little up and
    back from the rest camera)."""
    out = []
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o.type == "EMPTY" and (o.name.startswith("M.camera.") or o.name.startswith("M.focus.")):
            p = o.matrix_world.translation
            out.append((p.x, p.z, -p.y))
    rest = _rest_camera()
    if rest:
        x, y, z = rest
        out += [(x, y + 0.2, z + 0.4), (x + 0.05, y + 0.03, z), (x - 0.05, y - 0.03, z)]
    return out


def chop(ob, step=6.0):
    """Cut a mesh into pieces no longer than `step` metres along every axis and split it along the cuts, so the
    lightmap unwrap makes compact islands (a 54 m rail as one island lies across the whole atlas)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    from mathutils import Vector
    cut_edges = set()
    for axis in range(3):
        lo = min(v.co[axis] for v in bm.verts)
        hi = max(v.co[axis] for v in bm.verts)
        c = math.floor(lo / step) * step + step
        no = Vector([1.0 if i == axis else 0.0 for i in range(3)])
        while c < hi:
            co = Vector([c if i == axis else 0.0 for i in range(3)])
            geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
            r = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
            cut_edges.update(e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge))
            c += step
    edges = [e for e in cut_edges if e.is_valid and len(e.link_faces) == 2]
    bmesh.ops.split_edges(bm, edges=edges)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


YARD_WEIGHTS = {"rail_steel_y": 2.0, "rail_top_y": 3.0, "facade_a_y": 0.45, "facade_b_y": 0.45, "iron_dark_y": 1.5,
                "paint_yellow_y": 2.0}


def _rest_camera():
    ob = bpy.data.objects.get("M.camera.rest")
    if ob is None:
        return None
    bpy.context.view_layer.update()
    p = ob.matrix_world.translation
    return (p.x, p.z, -p.y)


def attach_lightmap(objs, img):
    """Wire the lightmap into each baked material as an emissive texture on the 'lightmap' UV layer."""
    mats = {s.material for o in objs for s in o.material_slots if s.material and not s.material.get("unbaked")}
    for m in mats:
        nt = m.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        uv = nt.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "lightmap"
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        t.name = "lightmap_tex"
        nt.links.new(uv.outputs["UV"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.0
        m["lightmap"] = img.name
        m["lightmap_scale"] = LIGHTMAP_SCALE


def finish(static, detail, dynamic, unbaked, out_dir, name, px=1024, samples=256, detail_px=None, cull=True, yard=None,
           yard_px=None):
    """Join, cull, unwrap, bake both atlases and wire the lightmaps. Returns the baked mesh objects.
    yard: outdoor parts (room 5's view across the tracks) joined into room_yard, culled to what the room's views see,
    baked into a third atlas <name>_yard_lightmap (yard_px) whose materials carry the extra yard: 1."""
    import time
    t0 = time.time()
    static = [o for o in static if o.type == "MESH"]
    detail = [o for o in detail if o.type == "MESH"]
    dynamic = [o for o in dynamic if o.type == "MESH"]
    for o in static + detail:
        if "UVMap" not in o.data.uv_layers:
            world_uvs(o, 1.0)
    room = join(static, "room_static")
    parts = [join(detail, "room_detail")] if detail else []
    if cull:
        r, t = cull_hidden([room] + parts)
        print(f"CULL {name}: {r} of {t} faces were hidden and are gone")
    parts += dynamic
    _split_materials(parts, "_d")
    yard = [o for o in (yard or []) if o.type == "MESH"]
    ground = []
    if yard:
        for o in yard:
            if "UVMap" not in o.data.uv_layers:
                world_uvs(o, 1.0)
        ground = [join(yard, "room_yard")]
        r, t = cull_unseen(ground, _views())
        print(f"CULL {name} yard: {r} of {t} faces no view can see are gone")
        chop(ground[0])
        _split_materials(ground, "_y")
        for s_ in ground[0].material_slots:
            if s_.material is not None and not s_.material.get("unbaked"):
                s_.material["yard"] = 1
    cache = os.path.join(out_dir, "cache")
    os.makedirs(cache, exist_ok=True)
    reuse = bool(os.environ.get("F4_REUSE")) and all(
        os.path.exists(os.path.join(cache, f"{name}_uv_{o.name}.npy")) for o in [room] + parts + ground)
    if reuse:                                     # the unwrap is not the same on every run: take the saved one
        for o in [room] + parts + ground:
            if "UVMap" not in o.data.uv_layers:
                world_uvs(o, 1.0)
            o.data.uv_layers[0].name = "UVMap"
            while len(o.data.uv_layers) > 1:
                o.data.uv_layers.remove(o.data.uv_layers[1])
            lay = o.data.uv_layers.new(name="lightmap")
            lay.data.foreach_set("uv", np.load(os.path.join(cache, f"{name}_uv_{o.name}.npy")).ravel())
            o.data.uv_layers.active = o.data.uv_layers["UVMap"]
    else:
        lightmap_uvs([room], 0.003)
        lightmap_uvs(parts, 0.004)
        if ground:
            lightmap_uvs(ground, 0.003, weights=YARD_WEIGHTS)
        for o in [room] + parts + ground:
            uv = np.empty(len(o.data.loops) * 2, np.float32)
            o.data.uv_layers["lightmap"].data.foreach_get("uv", uv)
            np.save(os.path.join(cache, f"{name}_uv_{o.name}.npy"), uv.reshape(-1, 2))
    print(f"TIME  {name} unwrap {time.time() - t0:.0f} s")
    if atmos.cfg()["cam"] is None:
        atmos.configure(cam=_rest_camera())
    hidden = [o for o in unbaked if not o.hide_render]
    for o in hidden:
        o.hide_render = True
    # the game shows every door shut: bake the light with the leaf shut (a warm crack at its edges, no spill through it),
    # then give the hinge its rest angle back for the export
    hinges = [o for o in bpy.data.objects if o.type == "EMPTY" and "ajar_rest" in o]
    for h in hinges:
        h.rotation_euler.z -= h["ajar_rest"]
    bpy.context.view_layer.update()
    lm_a = bake([room], f"{name}_lightmap", px, samples, out_dir, detail=False)
    lm_b = bake(parts, f"{name}_detail_lightmap", detail_px or px, samples, out_dir, detail=True)
    lm_y = bake(ground, f"{name}_yard_lightmap", yard_px or px, samples, out_dir, detail="yard") if ground else None
    for o in hidden:
        o.hide_render = False
    for h in hinges:
        h.rotation_euler.z += h["ajar_rest"]
    attach_lightmap([room], lm_a)
    attach_lightmap(parts, lm_b)
    if ground:
        attach_lightmap(ground, lm_y)
    return [room] + parts + ground


# ------------------------------------------------------------------ stills that show what the game will show

def _preview_material(m):
    """Emission = base colour x lightmap x scale: the game's MeshBasicMaterial with a lightMap, in Blender."""
    p = bpy.data.materials.new(m.name + "_preview")
    p.use_nodes = True
    nt = p.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    img, tint = base_color(m)
    lm = m.node_tree.nodes.get("lightmap_tex")
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    if img:
        uv = nt.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "UVMap"
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        nt.links.new(uv.outputs["UV"], t.inputs["Vector"])
        tm = nt.nodes.new("ShaderNodeMix")
        tm.data_type = "RGBA"
        tm.blend_type = "MULTIPLY"
        tm.inputs["Factor"].default_value = 1.0
        tm.inputs[7].default_value = (*tint, 1)
        nt.links.new(t.outputs["Color"], tm.inputs[6])
        nt.links.new(tm.outputs[2], mul.inputs[6])
    else:
        mul.inputs[6].default_value = (*tint, 1)
    if lm:
        uv2 = nt.nodes.new("ShaderNodeUVMap")
        uv2.uv_map = "lightmap"
        t2 = nt.nodes.new("ShaderNodeTexImage")
        t2.image = lm.image
        nt.links.new(uv2.outputs["UV"], t2.inputs["Vector"])
        nt.links.new(t2.outputs["Color"], mul.inputs[7])
        em.inputs["Strength"].default_value = LIGHTMAP_SCALE
    elif m.get("emissive"):
        bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        mul.inputs[7].default_value = tuple(bsdf.inputs["Emission Color"].default_value)
        strength = bsdf.inputs["Emission Strength"].default_value
        em.inputs["Strength"].default_value = strength if strength < 1.0 else max(1.0, strength)
    else:                                   # unbaked, not self-lit: an even light level (material extras 'light')
        mul.inputs[7].default_value = (1, 1, 1, 1)
        em.inputs["Strength"].default_value = float(m.get("light", 1.0))
    nt.links.new(mul.outputs[2], em.inputs["Color"])
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    alpha = bsdf.inputs["Alpha"].default_value
    if alpha < 0.999:                       # glass: what the game's transparent MeshBasicMaterial shows
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.inputs["Fac"].default_value = alpha
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
        try:
            p.surface_render_method = "BLENDED"
        except (AttributeError, TypeError):
            pass
    return p


def camera_from_marker(mk, name="still_cam"):
    """A Blender camera at a camera/focus marker: same position, look_at and vertical fov as the game."""
    from lib.geo import T
    cam_data = bpy.data.cameras.new(name)
    cam_data.sensor_fit = "VERTICAL"
    fov = mk.get("focus_fov", mk.get("fov", 55.0))
    cam_data.angle_y = math.radians(fov)
    cam_data.clip_start = 0.05
    cam_data.clip_end = 100
    cam = bpy.data.objects.new(name, cam_data)
    bpy.context.scene.collection.objects.link(cam)
    pos = mk.matrix_world.translation.copy()
    look = T(*mk["look_at"])
    cam.location = pos
    cam.rotation_mode = "QUATERNION"
    cam.rotation_quaternion = (look - pos).to_track_quat("-Z", "Y")
    return cam


def render_stills(shots, size=(1366, 768), samples=32):
    """shots = [(marker object, png path)]. Renders what the game shows (baked light, unlit materials) with Eevee."""
    scene = bpy.context.scene
    swaps = []
    cache = {}
    for o in bpy.data.objects:
        if o.type != "MESH" or o.hide_render:
            continue
        for slot in o.material_slots:
            m = slot.material
            if m is None:
                continue
            if m.name not in cache:
                cache[m.name] = _preview_material(m)
            swaps.append((slot, m))
            slot.material = cache[m.name]
    try:
        scene.render.engine = "BLENDER_EEVEE"
    except TypeError as err:
        print("Eevee engine name:", err)
        raise
    scene.eevee.taa_render_samples = samples
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.image_settings.file_format = "PNG"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("still_world")
    world_strength = None
    bg = scene.world.node_tree.nodes.get("Background") if scene.world.use_nodes else None
    if bg:
        world_strength = bg.inputs["Strength"].default_value
        bg.inputs["Strength"].default_value = 0.0
    hidden_lights = []
    for o in bpy.data.objects:
        if o.type == "LIGHT" and not o.hide_render:
            o.hide_render = True
            hidden_lights.append(o)
    cams = []
    for mk, path in shots:
        cam = camera_from_marker(mk)
        cams.append(cam)
        scene.camera = cam
        scene.render.filepath = path
        os.makedirs(os.path.dirname(path), exist_ok=True)
        bpy.ops.render.render(write_still=True)
        print(f"STILL {path}")
    for cam in cams:
        bpy.data.objects.remove(cam)
    for o in hidden_lights:
        o.hide_render = False
    if bg is not None:
        bg.inputs["Strength"].default_value = world_strength
    for slot, m in swaps:
        slot.material = m
    for p in cache.values():
        bpy.data.materials.remove(p)


# ------------------------------------------------------------------ export and stats

def stats():
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    draws = sum(len({p.material_index for p in o.data.polygons}) for o in meshes)
    return {"objects": len(bpy.data.objects), "meshes": len(meshes), "triangles": tris, "draw_calls": draws,
            "materials": len({s.material.name for o in meshes for s in o.material_slots if s.material})}


def export(path, stats_path=None):
    """Write the GLB with extras on (markers, lightmap info). Draco and WebP come after, from gltf-transform."""
    for o in [o for o in bpy.data.objects if o.type in ("LIGHT", "CAMERA")]:
        bpy.data.objects.remove(o)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_extras=True,                     # custom properties -> extras -> three.js userData (markers!)
        export_image_format="AUTO",             # textures and lightmaps go inside the GLB
        export_texcoords=True,
        export_normals=True,
        export_apply=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_lights=False,
        export_cameras=False,
    )
    st = stats()
    if stats_path:
        with open(stats_path, "w") as f:
            json.dump(st, f, indent=2)
    print(f"EXPORTED {path}: {st}")
    return st
