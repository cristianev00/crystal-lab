# tower.py  -  shared Blender toolkit for Floor 2 (the clock tower).
# Every room script imports this, builds its own furniture and moving parts on top of the same shell,
# then calls finish(): the static set gets a lightmap UV, the light is baked (Cycles), and the room is
# exported as one GLB with named moving parts and animation clips. Tiled textures are not embedded:
# the game applies its shared copies by material name (plates, floor, oak), so each room file stays small.
#
# Coordinates are written in the game's system (x right, y up, z towards the camera); T() converts.
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

W, D, H = 6.0, 5.0, 3.0
BACK = -D + 1                     # the back wall is at z = -4
DOOR_W, DOOR_H = 1.05, 2.15
FPS = 30

args = sys.argv[sys.argv.index("--") + 1:]
ASSETS, OUT = args[0], args[1]
LIGHTMAP_PX = int(args[2]) if len(args) > 2 else 1024
SAMPLES = int(args[3]) if len(args) > 3 else 256
os.makedirs(OUT, exist_ok=True)


def T(x, y, z):
    return Vector((x, -z, y))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS

# ------------------------------------------------------------------ materials

def image(name):
    return bpy.data.images.load(os.path.join(ASSETS, name), check_existing=True)


def material(name, color=(0.5, 0.5, 0.5), tex=None, nor=None, rough=0.6, metal=0.0, emit=None, alpha=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap"
    if tex:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = image(tex)
        nt.links.new(uv.outputs["UV"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    if nor:
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = image(nor)
        n.image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(uv.outputs["UV"], n.inputs["Vector"])
        nt.links.new(n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*emit[0], 1)
        bsdf.inputs["Emission Strength"].default_value = emit[1]
    if alpha is not None:
        bsdf.inputs["Alpha"].default_value = alpha
    return m


PLATES = material("plates", tex="metal_plate_02_Diffuse.jpg", nor="metal_plate_02_nor_gl.jpg", rough=0.5)
FLOOR = material("floor", tex="dark_wooden_planks_Diffuse.jpg", nor="dark_wooden_planks_nor_gl.jpg", rough=0.75)
OAK = material("oak", tex="dark_wooden_planks_Diffuse.jpg", nor="dark_wooden_planks_nor_gl.jpg", rough=0.55)
CEIL = material("ceiling", color=(0.03, 0.022, 0.018), rough=0.9)
IRON = material("iron", color=(0.05, 0.055, 0.06), rough=0.45, metal=0.8)
COPPER = material("copper", color=(0.55, 0.22, 0.1), rough=0.35, metal=1.0)
BRASS = material("brass", color=(0.6, 0.42, 0.15), rough=0.32, metal=1.0)
BRONZE = material("bronze", color=(0.45, 0.27, 0.11), rough=0.3, metal=1.0)
DOOR = material("door_iron", color=(0.035, 0.033, 0.032), rough=0.5, metal=0.6)
DARK = material("dark", color=(0.02, 0.015, 0.012), rough=0.6)
TERRACOTTA = material("terracotta", color=(0.45, 0.2, 0.1), rough=0.8)
SOIL = material("soil", color=(0.08, 0.05, 0.03), rough=1.0)
CREAM = material("cream", color=(0.8, 0.74, 0.6), rough=0.5)

# ------------------------------------------------------------------ mesh helpers

def link(ob):
    scene.collection.objects.link(ob)
    return ob


def box(name, size, at, mat, rot_y=0.0):
    """size = (w along x, h along y, d along z); at = centre; game coordinates."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((size[0], size[2], size[1])), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = T(*at)
    ob.rotation_euler.z = rot_y
    return link(ob)


def cylinder(name, r, length, at, mat, axis="y", verts=20, r2=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=length)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = T(*at)
    if axis == "x":
        ob.rotation_euler.y = math.pi / 2
    elif axis == "z":
        ob.rotation_euler.x = math.pi / 2
    return link(ob)


def sphere(name, r, at, mat, segs=16):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=max(8, segs // 2), radius=r)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = T(*at)
    return link(ob)


def torus(name, major, minor, at, mat, facing="z"):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=36, minor_segments=10)
    ob = bpy.context.active_object
    ob.name = name
    ob.location = T(*at)
    if facing == "z":                       # ring faces the camera
        ob.rotation_euler.x = math.pi / 2
    elif facing == "x":                     # ring stands upright, seen edge-on from the front (a hook)
        ob.rotation_euler.y = math.pi / 2
    ob.data.materials.append(mat)           # facing "y": lies flat
    return ob


def empty(name, at, parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.location = T(*at)
    link(ob)
    if parent:
        ob.parent = parent
    return ob


def child(ob, parent, local):
    """Parent ob and place it at a local offset (game coordinates relative to the parent)."""
    ob.parent = parent
    ob.location = T(*local)
    return ob


def tile_uvs(ob, size=1.5):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=size, correct_aspect=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def cut(target, cutter):
    """Boolean difference, applied; the cutter is removed."""
    mod = target.modifiers.new("cut", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    mod.solver = "EXACT"
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


def import_glb(path, name, at, height, rot_y=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in new:
        o.select_set(True)
    bpy.context.view_layer.objects.active = new[0]
    if len(new) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    for o in [o for o in bpy.data.objects if o not in before and o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
    ob.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(ob.data.polygons) > 1500:                 # props seen from a few metres away: keep a third of the detail
        dec = ob.modifiers.new("slim", "DECIMATE")
        dec.ratio = 0.35
        bpy.ops.object.modifier_apply(modifier=dec.name)
    corners = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo = min(c.z for c in corners)
    hi = max(c.z for c in corners)
    s = height / (hi - lo)
    cx = sum(c.x for c in corners) / 8
    cy = sum(c.y for c in corners) / 8
    for v in ob.data.vertices:
        v.co = Vector(((v.co.x - cx) * s, (v.co.y - cy) * s, (v.co.z - lo) * s))
    ob.location = T(*at)
    ob.rotation_euler.z = rot_y
    return ob


def fit_glb(path, name, at, size):
    """Import a model and stretch it to size = (w, h, d) in game axes, bottom-centred at `at`."""
    ob = import_glb(path, name, at, 1.0)
    dims = ob.dimensions                    # Blender axes: x, y (depth), z (height)
    ob.scale = (size[0] / dims.x, size[2] / dims.y, size[1] / dims.z)
    return ob

# ------------------------------------------------------------------ the shared shell

def shell(door_x, holes=(), corridor=True, rails=True):
    """Floor, ceiling, walls, the door frame, copper rail and pipes, beams.
    holes: extra openings in the back wall: ("rect", x, y, w, h) or ("circle", x, y, r).
    Returns the list of static objects."""
    t = 0.04
    static = [
        box("floor", (W, t, D), (0, -t / 2, BACK + D / 2), FLOOR),
        box("ceiling", (W, t, D), (0, H + t / 2, BACK + D / 2), CEIL),
        box("wall_left", (t, H, D), (-W / 2 - t / 2, H / 2, BACK + D / 2), PLATES),
        box("wall_right", (t, H, D), (W / 2 + t / 2, H / 2, BACK + D / 2), PLATES),
    ]
    back = box("wall_back", (W, H, t), (0, H / 2, BACK - t / 2), PLATES)
    for kind, *p in [("rect", door_x, DOOR_H / 2, DOOR_W, DOOR_H)] + list(holes):
        if kind == "rect":
            x, y, w, h = p
            cutter = box("cutter", (w, h, 0.4), (x, y, BACK), DARK)
        else:
            x, y, r = p
            cutter = cylinder("cutter", r, 0.4, (x, y, BACK), DARK, axis="z", verts=64)
        cut(back, cutter)
    static.append(back)
    for ob in static:
        tile_uvs(ob, 1.5 if ob.name != "floor" else 2.0)

    if corridor:                              # a short corridor behind the door, seen when it opens
        cz0, cz1 = BACK - 0.05, BACK - 1.6
        cor = [
            box("cor_floor", (1.3, t, cz0 - cz1), (door_x, -t / 2, (cz0 + cz1) / 2), FLOOR),
            box("cor_ceil", (1.3, t, cz0 - cz1), (door_x, 2.35, (cz0 + cz1) / 2), CEIL),
            box("cor_l", (t, 2.35, cz0 - cz1), (door_x - 0.65, 1.175, (cz0 + cz1) / 2), PLATES),
            box("cor_r", (t, 2.35, cz0 - cz1), (door_x + 0.65, 1.175, (cz0 + cz1) / 2), PLATES),
            box("cor_end", (1.3, 2.35, t), (door_x, 1.175, cz1), PLATES),
        ]
        for ob in cor:
            tile_uvs(ob)
        static += cor

    hl, hr = door_x - DOOR_W / 2, door_x + DOOR_W / 2
    static += [
        box("door_frame_top", (DOOR_W + 0.16, 0.1, 0.12), (door_x, DOOR_H + 0.05, BACK + 0.04), OAK),
        box("door_frame_l", (0.08, DOOR_H, 0.12), (hl - 0.04, DOOR_H / 2, BACK + 0.04), OAK),
        box("door_frame_r", (0.08, DOOR_H, 0.12), (hr + 0.04, DOOR_H / 2, BACK + 0.04), OAK),
        cylinder("pipe_top", 0.045, W, (0, 2.78, BACK + 0.12), COPPER, axis="x"),
        cylinder("pipe_riser", 0.04, 2.78, (W / 2 - 0.12, 1.39, BACK + 0.12), COPPER),
        cylinder("pipe_clamp_a", 0.065, 0.08, (-W / 2 + 0.8, 2.78, BACK + 0.12), BRASS, axis="x"),
        cylinder("pipe_clamp_b", 0.065, 0.08, (W / 2 - 1.2, 2.78, BACK + 0.12), BRASS, axis="x"),
    ]
    if hl > -W / 2 + 0.1:
        static.append(box("skirt_a", (hl + W / 2, 0.14, 0.04), ((-W / 2 + hl) / 2, 0.07, BACK + 0.02), OAK))
        if rails:                           # the copper rail at waist height (not where a hole is cut through the wall)
            static.append(box("rail_a", (hl - 0.07 + W / 2, 0.05, 0.05), ((-W / 2 + hl - 0.07) / 2, 0.95, BACK + 0.04), COPPER))
    if hr < W / 2 - 0.1:
        static.append(box("skirt_b", (W / 2 - hr, 0.14, 0.04), ((hr + W / 2) / 2, 0.07, BACK + 0.02), OAK))
        if rails:
            static.append(box("rail_b", (W / 2 - hr - 0.07, 0.05, 0.05), ((hr + 0.07 + W / 2) / 2, 0.95, BACK + 0.04), COPPER))
    for k in range(3):
        z = 0.5 - k * (0.5 - (BACK + 0.4)) / 2
        static.append(box(f"beam_{k}", (W, 0.18, 0.2), (0, H - 0.09, z), OAK))
    return static


def crates(side=-1):
    """Old chests piled in a back corner (Poly Haven), imported once and copied."""
    path = os.path.join(ASSETS, "wooden_crate_02.glb")
    cx = side * (W / 2 - 0.55)
    a = import_glb(path, f"crate_a{side}", (cx, 0, BACK + 0.45), 0.5, -side * 0.25)
    out = [a]
    for name, at, scale, rot in [("crate_b", (cx + side * 0.05, 0.5, BACK + 0.45), 0.9, side * 0.2),
                                 ("crate_c", (cx - side * 0.62, 0, BACK + 0.35), 0.84, -side * 1.4)]:
        c = a.copy()
        c.data = a.data.copy()
        c.name = f"{name}{side}"
        c.location = T(*at)
        c.rotation_euler.z = rot
        c.scale = (scale, scale, scale)
        link(c)
        out.append(c)
    return out


def table(at, size):
    """The metal-and-wood work cabinet (Poly Haven), stretched to size = (w, h, d)."""
    return fit_glb(os.path.join(ASSETS, "WoodenTable_03.glb"), "table", at, size)

# ------------------------------------------------------------------ the iron door and its clip

def door(door_x):
    hl = door_x - DOOR_W / 2
    hinge = empty("door_hinge", (hl, 0, BACK + 0.05))
    leaf = box("door_leaf", (DOOR_W, DOOR_H, 0.06), (0, 0, 0), DOOR)
    child(leaf, hinge, (DOOR_W / 2, DOOR_H / 2, 0))
    for k, (py, ph) in enumerate([(DOOR_H * 0.72, DOOR_H * 0.32), (DOOR_H * 0.3, DOOR_H * 0.32)]):
        inset = box(f"door_inset_{k}", (DOOR_W * 0.72, ph, 0.02), (0, 0, 0), DOOR)
        child(inset, hinge, (DOOR_W / 2, py, 0.04))
    for ry in (0.25, 1.9):
        for rx in (0.12, 0.93):
            child(sphere(f"rivet_{rx}_{ry}", 0.018, (0, 0, 0), IRON, 8), hinge, (rx, ry, 0.04))
    wheel = empty("door_wheel", (0, 0, 0), hinge)
    wheel.location = T(DOOR_W / 2, 1.1, 0.09)
    rim = torus("wheel_rim", 0.17, 0.018, (0, 0, 0), IRON)
    rim.parent = wheel
    rim.location = Vector((0, 0, 0))
    for k in range(3):
        spoke = box(f"wheel_spoke_{k}", (0.34, 0.022, 0.022), (0, 0, 0), IRON)
        spoke.parent = wheel
        spoke.location = Vector((0, 0, 0))
        spoke.rotation_euler = (0, k * math.pi / 3, 0)
    hub = cylinder("wheel_hub", 0.04, 0.05, (0, 0, 0), BRASS, axis="z", verts=14)
    hub.parent = wheel
    hub.location = Vector((0, -0.01, 0))
    clip("door_open", [(wheel, "rotation_euler", 1, [(1, 0.0), (24, -math.pi * 1.5)]),
                       (hinge, "rotation_euler", 2, [(1, 0.0), (24, 0.0), (63, -1.47)])])
    return hinge


def clip(name, channels):
    """An animation clip made of keyframed channels: (object, data path, index, [(frame, value), ...]).
    Each object's keys go on an NLA track with the clip's name; the exporter merges same-named tracks."""
    for ob, path, index, frames in channels:
        for f, v in frames:
            getattr(ob, path)[index] = v
            ob.keyframe_insert(path, index=index, frame=f)
        act = ob.animation_data.action
        act.name = f"{name}_{ob.name}"
        track = ob.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, int(frames[0][0]), act)
        ob.animation_data.action = None
        getattr(ob, path)[index] = frames[0][1]

# ------------------------------------------------------------------ lights for the bake

def point(name, at, watts, color=(1.0, 0.74, 0.46), radius=0.05):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy = watts
    ld.color = color
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    ob.location = T(*at)
    return link(ob)


def area(name, at, watts, size, color=(1.0, 0.82, 0.62), tilt_deg=70):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = watts
    ld.size = size
    ld.color = color
    ob = bpy.data.objects.new(name, ld)
    ob.location = T(*at)
    ob.rotation_euler = (math.radians(tilt_deg), 0, 0)
    return link(ob)


def standard_lights(lamp_at, lamp_watts=260, corridor_x=None, world=0.6):
    point("lamp_bulb", lamp_at, lamp_watts, (1.0, 0.74, 0.46), 0.06)       # the caged ceiling lamp (live copy in the game)
    area("stairs_fill", (0, 2.2, 0.9), 220, 2.5)                             # soft light up the stairs, behind the player
    if corridor_x is not None:
        point("corridor", (corridor_x, 2.0, BACK - 1.2), 70, (1.0, 0.8, 0.55), 0.2)
    wd = bpy.data.worlds.new("world")
    wd.use_nodes = True
    wd.node_tree.nodes["Background"].inputs["Color"].default_value = (0.05, 0.035, 0.025, 1)
    wd.node_tree.nodes["Background"].inputs["Strength"].default_value = world
    scene.world = wd

# ------------------------------------------------------------------ bake and export

def _join(objs, oname):
    for ob in objs:
        if ob.type == "MESH" and not ob.data.uv_layers:
            tile_uvs(ob, 1.0)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.join()
    room = bpy.context.view_layer.objects.active
    room.name = oname
    room.data.uv_layers[0].name = "UVMap"
    while len(room.data.uv_layers) > 1:
        room.data.uv_layers.remove(room.data.uv_layers[1])
    lm = room.data.uv_layers.new(name="lightmap")
    room.data.uv_layers.active = lm
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.006, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    return room


def _bake(room, image_name, px):
    img = bpy.data.images.new(image_name, px, px, float_buffer=True)
    for slot in room.material_slots:
        nt = slot.material.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        node.name = "bake_target"
        nt.nodes.active = node
    bpy.ops.object.select_all(action="DESELECT")
    room.select_set(True)
    bpy.context.view_layer.objects.active = room
    bake = scene.render.bake
    bake.use_pass_direct = True
    bake.use_pass_indirect = True
    bake.use_pass_color = False
    bake.margin = 6
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, uv_layer="lightmap")

    pix = list(img.pixels)                       # store half the light in sRGB; the game multiplies it back
    for i in range(0, len(pix), 4):
        for c in range(3):
            v = pix[i + c] * 0.5
            pix[i + c] = (v if v < 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055) if v > 0 else 0.0
    out = bpy.data.images.new(f"{image_name}_8bit", px, px)
    out.pixels = pix
    out.filepath_raw = os.path.join(OUT, f"{image_name}.png")
    out.file_format = "PNG"
    out.save()
    for slot in room.material_slots:
        nt = slot.material.node_tree
        if "bake_target" in nt.nodes:
            nt.nodes.remove(nt.nodes["bake_target"])


def finish(name, static, detail=(), draco=False):
    """Join the static scene and bake its light. detail: optional finely detailed objects (props, turned parts)
    joined into a second mesh, room_detail, with its own lightmap (<name>_detail_lightmap), so their thousands of
    small UV islands do not take the resolution away from the walls and floor."""
    detail = [o for o in detail if o in static]
    static = [o for o in static if o not in detail]
    room = _join(static, "room_static")
    extra = _join(detail, "room_detail") if detail else None

    scene.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = True
        scene.cycles.device = "GPU"
    except Exception as err:
        print("GPU not available:", err)
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = False
    _bake(room, f"{name}_lightmap", LIGHTMAP_PX)
    if extra:
        _bake(extra, f"{name}_detail_lightmap", LIGHTMAP_PX)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(OUT, f"{name}.blend")))
    for ob in [o for o in bpy.data.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(ob)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, f"{name}.glb"),
        export_format="GLB",
        export_image_format="NONE",            # textures come from the game's shared copies
        export_texcoords=True,
        export_normals=True,
        export_apply=True,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_lights=False,
        export_cameras=False,
        **(dict(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,   # Floor 3: about 5x smaller
                export_draco_position_quantization=14, export_draco_normal_quantization=10,
                export_draco_texcoord_quantization=12) if draco else {}),
    )
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"BUILT {name}: tris~{tris} lightmap={LIGHTMAP_PX}px samples={SAMPLES}")

# ------------------------------------------------------------------ the clockmaker's ghost

def ghost(spot, drift):
    """The veiled ghost (made by build_ghost.py with cloth simulation), standing at spot = (x, z),
    holding his pocket watch. His one repeated moment is the clip 'ghost_loop': he glides a few steps,
    looks down at the watch, shakes it, looks again, and lifts his head. The game plays it on every glimpse.
    He is hidden from the bake, so he never leaves a shadow in the walls."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, "ghost.glb"))
    parts = [o for o in bpy.data.objects if o not in before]
    root = empty("ghost_root", (spot[0], 0, spot[1]))
    for o in parts:
        if o.type == "MESH":
            o.parent = root                          # keep its own offset (eyes at head height) relative to the root
            o.matrix_parent_inverse.identity()
        else:
            bpy.data.objects.remove(o, do_unlink=True)
    watch = empty("ghost_watch", (0, 0, 0), root)    # an invisible marker: where his hands hold the watch
    watch.location = T(0.0, 1.02, 0.2)
    for o in [root] + list(root.children_recursive):
        o.hide_render = True
    x0 = spot[0]
    clip("ghost_loop", [
        (root, "location", 0, [(1, x0), (60, x0 + drift)]),
        (root, "rotation_euler", 0, [(1, 0.0), (60, 0.0), (75, 0.22), (112, 0.22), (128, 0.0)]),
        (root, "rotation_euler", 1, [(1, 0.0), (76, 0.0), (79, 0.05), (82, -0.05), (85, 0.05), (88, -0.05), (91, 0.0)]),
        (watch, "location", 2, [(1, watch.location.z), (76, watch.location.z), (79, watch.location.z + 0.02), (82, watch.location.z - 0.02),
                                (85, watch.location.z + 0.02), (88, watch.location.z), (128, watch.location.z)]),
    ])
    return root
