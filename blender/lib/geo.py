# geo.py  -  mesh and material helpers in GAME axes: x right, y up, z towards the player (metres).
# T() turns a game point into Blender's (x, -z, y); the glTF exporter turns it back, so a point written here is the
# point three.js sees. Every function links what it makes into the current scene and returns it.
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector


def T(x, y, z):
    return Vector((x, -z, y))


def scene():
    return bpy.context.scene


def reset():
    """An empty scene with nothing from the user's preferences (same result on every machine)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.fps = 30
    s.unit_settings.system = "METRIC"
    return s


def link(ob):
    scene().collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ materials

def material(name, color=(0.5, 0.5, 0.5), tex=None, rough=0.6, metal=0.0, emit=None, tint=None, alpha=1.0, **extras):
    """A Principled material. tex: an image path (tiled on UVMap); tint multiplies the texture.
    emit = ((r, g, b), strength). Keyword extras become custom properties (exported as glTF material extras).
    Keep metal at 0 on anything that is baked: a diffuse bake of a metal is black."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if tex:
        uv = nt.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "UVMap"
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(tex, check_existing=True)
        t.name = "base_tex"
        nt.links.new(uv.outputs["UV"], t.inputs["Vector"])
        if tint:
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs[7].default_value = (*tint, 1)
            nt.links.new(t.outputs["Color"], mix.inputs[6])
            nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        else:
            nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    if alpha < 1.0:                     # glass: exported as a BLEND material (the game draws it transparent)
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except (AttributeError, TypeError):
            pass
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*emit[0], 1)
        bsdf.inputs["Emission Strength"].default_value = emit[1]
    for k, v in extras.items():
        m[k] = v
    return m


def base_color(m):
    """(image or None, rgb tint) that a game MeshBasicMaterial would show for material m."""
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = nt.nodes.get("base_tex")
    tint = (1.0, 1.0, 1.0)
    mix = next((n for n in nt.nodes if n.type == "MIX" and n.blend_type == "MULTIPLY"), None)
    if mix:
        tint = tuple(mix.inputs[7].default_value[:3])
    if tex:
        return tex.image, tint
    return None, tuple(bsdf.inputs["Base Color"].default_value[:3])


# ------------------------------------------------------------------ meshes

def _mesh_object(name, bm, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if mat is not None:
        me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return link(bpy.data.objects.new(name, me))


def box(name, size, at, mat, rot_y=0.0):
    """size = (w along x, h along y, d along z); at = centre. rot_y turns it about the vertical axis."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((size[0], size[2], size[1])), verts=bm.verts)
    ob = _mesh_object(name, bm, mat)
    ob.location = T(*at)
    ob.rotation_euler.z = rot_y
    return ob


def bevel(ob, w=0.01, seg=2, angle=40):
    """Round the hard edges (applied), so edges catch the light."""
    mod = ob.modifiers.new("bevel", "BEVEL")
    mod.width = w
    mod.segments = seg
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(angle)
    apply_modifiers(ob)
    return ob


def apply_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    me.name = old.name
    if old.users == 0:
        bpy.data.meshes.remove(old)


def bbox(name, size, at, mat, w=0.01, seg=2, rot_y=0.0):
    return bevel(box(name, size, at, mat, rot_y), w, seg)


def cylinder(name, r, length, at, mat, axis="y", verts=20, r2=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=length)
    ob = _mesh_object(name, bm, mat, smooth)
    ob.location = T(*at)
    if axis == "x":
        ob.rotation_euler.y = math.pi / 2
    elif axis == "z":
        ob.rotation_euler.x = math.pi / 2
    if smooth:
        ob.data.set_sharp_from_angle(angle=math.radians(40))
    return ob


def lathe(name, prof, at, mat, steps=24, axis="y"):
    """Turn a profile [(radius, height), ...] round the vertical axis (or round x / z)."""
    bm = bmesh.new()
    prev, edges = None, []
    for r, y in prof:
        v = bm.verts.new((max(r, 0.0005), 0, y))
        if prev:
            edges.append(bm.edges.new((prev, v)))
        prev = v
    bmesh.ops.spin(bm, geom=list(bm.verts) + edges, angle=math.tau, steps=steps, axis=(0, 0, 1), cent=(0, 0, 0))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = _mesh_object(name, bm, mat, True)
    ob.data.set_sharp_from_angle(angle=math.radians(50))
    ob.location = T(*at)
    if axis == "z":
        ob.rotation_euler.x = math.pi / 2
    elif axis == "x":
        ob.rotation_euler.y = math.pi / 2
    return ob


def empty(name, at, parent=None, size=0.1):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = size
    link(ob)
    if parent:
        ob.parent = parent
        ob.location = T(*at)
    else:
        ob.location = T(*at)
    return ob


def child(ob, parent, local):
    """Parent ob and place it at a local offset (game axes, relative to the parent)."""
    ob.parent = parent
    ob.location = T(*local)
    return ob


def text_mesh(name, body, at, size, mat, font=None, align="CENTER", depth=0.002, facing="z", rot_y=0.0):
    """Painted lettering: a text object turned into a flat mesh. facing='z' reads from +z (the player);
    'x' / '-x' reads from +x / -x (a side wall)."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = depth / 2
    cu.align_x = align
    cu.align_y = "CENTER"
    if font and os.path.exists(font):
        cu.font = bpy.data.fonts.load(font, check_existing=True)
    tob = bpy.data.objects.new(name + "_txt", cu)
    link(tob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tob.evaluated_get(dg))
    bpy.data.objects.remove(tob)
    bpy.data.curves.remove(cu)
    me.materials.clear()
    me.materials.append(mat)
    ob = link(bpy.data.objects.new(name, me))
    ob.location = T(*at)
    ob.rotation_euler.x = math.pi / 2            # text lies in Blender's xy plane: stand it up to face game +z
    if facing == "x":
        ob.rotation_euler.z = math.pi / 2
    elif facing == "-x":
        ob.rotation_euler.z = -math.pi / 2
    ob.rotation_euler.z += rot_y
    return ob


def world_uvs(ob, size=1.0, layer="UVMap", offset=(0.0, 0.0)):
    """Box-project UVs from WORLD positions, so tiles line up across separate pieces of a wall.
    size = metres per texture repeat. Walls facing x use (z, y), walls facing z use (x, y), floors use (x, z)."""
    me = ob.data
    uvl = me.uv_layers.get(layer) or me.uv_layers.new(name=layer)
    mw = ob.matrix_basis.copy()                  # matrix_world is stale until the depsgraph updates
    par = ob.parent
    while par is not None:
        mw = par.matrix_basis @ mw
        par = par.parent
    nm = mw.to_3x3().inverted_safe().transposed()
    for p in me.polygons:
        n = (nm @ p.normal).normalized()
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            gx, gy, gz = co.x, co.z, -co.y          # back to game axes
            if ax == 2:                              # Blender z = game y: floor / ceiling
                u, v = gx, -gz
            elif ax == 1:                            # Blender y = game -z: walls facing z
                u, v = gx * (1 if n[1] < 0 else -1), gy
            else:                                    # walls facing x
                u, v = gz * (1 if n[0] > 0 else -1), gy
            uvl.data[li].uv = ((u + offset[0]) / size, (v + offset[1]) / size)
    return ob


def apply_transform(ob):
    """Bake location-free rotation and scale into the mesh (needed before joining or world UVs)."""
    if ob.type != "MESH":
        return ob
    rs = Matrix.LocRotScale(None, ob.matrix_basis.to_quaternion(), ob.matrix_basis.to_scale())
    ob.data.transform(rs)
    ob.rotation_euler = (0, 0, 0)
    ob.scale = (1, 1, 1)
    return ob


def join(objs, name):
    """Join meshes into one object (materials merged into slots)."""
    objs = [o for o in objs if o.type == "MESH"]
    for o in objs:
        if not o.data.uv_layers:
            world_uvs(o, 1.0)
    ctx = {"active_object": objs[0], "selected_editable_objects": objs, "selected_objects": objs}
    with bpy.context.temp_override(**ctx):
        bpy.ops.object.join()
    room = objs[0]
    room.name = name
    room.data.name = name
    return room
