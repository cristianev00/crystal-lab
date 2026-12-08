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

import bpy
import numpy as np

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


def lightmap_uvs(objs, margin=0.004):
    """A second UV layer 'lightmap' packed over all objs together (one atlas), UVMap kept first."""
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


def bake(objs, name, px, samples, out_dir):
    """Bake diffuse light (direct + indirect, no surface colour) for objs into one image. Returns the 8-bit image
    (half the light, sRGB), also saved as <out_dir>/<name>.png."""
    scene = bpy.context.scene
    use_gpu(scene)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.render.bake.margin = 8
    scene.render.bake.margin_type = "EXTEND"
    target = bpy.data.images.new(name + "_float", px, px, float_buffer=True)
    mats = {s.material for o in objs for s in o.material_slots if s.material}
    for m in mats:
        nt = m.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = target
        node.name = "bake_target"
        nt.nodes.active = node
    _select(objs)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, uv_layer="lightmap", use_clear=True)
    for m in mats:
        m.node_tree.nodes.remove(m.node_tree.nodes["bake_target"])
    a = np.empty(px * px * 4, dtype=np.float32)
    target.pixels.foreach_get(a)
    a = a.reshape(-1, 4)
    v = np.clip(a[:, :3] / LIGHTMAP_SCALE, 0, 1)
    a[:, :3] = np.where(v < 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)
    a[:, 3] = 1
    out = bpy.data.images.new(name, px, px, alpha=False)
    out.pixels.foreach_set(a.ravel())
    out.filepath_raw = os.path.join(out_dir, f"{name}.png")
    out.file_format = "PNG"
    out.save()
    bpy.data.images.remove(target)
    out.colorspace_settings.name = "sRGB"
    out.pack()
    return out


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


def finish(static, detail, dynamic, unbaked, out_dir, name, px=1024, samples=256, detail_px=None):
    """Join, unwrap, bake both atlases and wire the lightmaps. Returns the baked mesh objects."""
    static = [o for o in static if o.type == "MESH"]
    detail = [o for o in detail if o.type == "MESH"]
    dynamic = [o for o in dynamic if o.type == "MESH"]
    for o in static + detail:
        if "UVMap" not in o.data.uv_layers:
            world_uvs(o, 1.0)
    room = join(static, "room_static")
    parts = [join(detail, "room_detail")] if detail else []
    parts += dynamic
    _split_materials(parts, "_d")
    lightmap_uvs([room], 0.003)
    lightmap_uvs(parts, 0.004)
    hidden = [o for o in unbaked if not o.hide_render]
    for o in hidden:
        o.hide_render = True
    lm_a = bake([room], f"{name}_lightmap", px, samples, out_dir)
    lm_b = bake(parts, f"{name}_detail_lightmap", detail_px or px, samples, out_dir)
    for o in hidden:
        o.hide_render = False
    attach_lightmap([room], lm_a)
    attach_lightmap(parts, lm_b)
    return [room] + parts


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
