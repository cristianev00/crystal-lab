# floor4-prep.py  -  the first step of scripts/assets/floor4-art.ts for a raw generated model: real size, on the ground,
# facing the way the game expects, the textures it does not use left off. Blender (5.x), headless, a build-time tool:
#
#   blender -b --factory-startup -P scripts/assets/floor4-prep.py -- '<json>'
#
# json: { "src": raw .glb, "dst": .glb to write, "height" | "width" | "length" | "scale": the size to make it (metres:
# height up, width along x, length along x after the turn; or a plain factor), "turn": degrees about the up axis (glTF
# +y), "origin": "centre" (x and z centred on the box) | "front" (the box's -x end at x = 0, z centred), "drop":
# material inputs to leave off ("metallicRoughness", "normal"), "rigged": a skinned model (its armature is scaled with
# it, every vertex keeps at most 4 joints, weights normalised) }.
#
# The decimation is NOT done here: floor4-art.ts runs gltf-transform simplify (meshoptimizer) next, which only removes
# triangles and keeps the surviving vertices as they are, so a skinned mesh keeps its exact weights and the UV seams
# stay where they were. Prints one line "PREP {json}" with the box before and after.
import json
import math
import sys

import bpy
from mathutils import Matrix, Vector

o = json.loads(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=o["src"])
scene = bpy.context.scene
meshes = [ob for ob in scene.objects if ob.type == "MESH"]
# the importer's bone display shape (an icosphere with no material) is not part of the model
for ob in [m for m in meshes if not m.data.materials and len(m.data.vertices) < 1000]:
    bpy.data.objects.remove(ob)
meshes = [ob for ob in scene.objects if ob.type == "MESH"]
arm = next((ob for ob in scene.objects if ob.type == "ARMATURE"), None)


def box():
    """the world box of every mesh as it rests (no armature deformation: the bind pose)"""
    lo = Vector((1e9, 1e9, 1e9))
    hi = -lo
    for ob in meshes:
        for v in ob.data.vertices:
            w = ob.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    return lo, hi


before = box()
# the turn about the up axis (Blender z is glTF y; the same angle turns the same way)
turn = Matrix.Rotation(math.radians(o.get("turn", 0.0)), 4, "Z")
roots = [arm] if arm else meshes
for ob in roots:
    ob.matrix_world = turn @ ob.matrix_world
bpy.context.view_layer.update()
lo, hi = box()
size = hi - lo
if "height" in o:
    k = o["height"] / size.z
elif "width" in o or "length" in o:
    k = o.get("width", o.get("length")) / size.x
else:
    k = o.get("scale", 1.0)
# glTF z is Blender -y: "front" puts the -x end at the origin
cx = lo.x if o.get("origin") == "front" else (lo.x + hi.x) / 2
move = Matrix.Translation(Vector((-cx * k, -(lo.y + hi.y) / 2 * k, -lo.z * k))) @ Matrix.Scale(k, 4)
for ob in roots:
    ob.matrix_world = move @ ob.matrix_world
bpy.context.view_layer.update()

# bake the transforms into the data (the armature's bones and the mesh together, so the skin still fits)
bpy.ops.object.select_all(action="DESELECT")
for ob in meshes + ([arm] if arm else []):
    ob.select_set(True)
bpy.context.view_layer.objects.active = arm or meshes[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

if o.get("rigged"):
    for ob in meshes:
        print("PREPMESH", ob.name, len(ob.data.vertices), len(ob.vertex_groups))
        if not ob.vertex_groups:
            continue
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)

# the decimation, then a new texture: Blender's collapse decimate interpolates the skin weights of the vertices it
# merges, but it smears the generator's UV atlas wherever it merges across a seam (dark marks on a face, specks on a
# coat). So the decimated copy gets UVs of its own (smart project) and the full-detail model's colour (and, unless
# dropped, its surface: the normal map plus the detail the decimation took away) is baked onto it with Cycles, ray cast
# from the copy to the original. "tris": the triangles to keep; "texture": the baked maps' size; "protect": joints whose
# weighted vertices keep more of their detail (the face), held back by the decimation's inverted vertex group.
def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


drop = set(o.get("drop", []))
if o.get("tris"):
    high = meshes[0]
    assert len(meshes) == 1, "one mesh per raw model"
    low = high.copy()
    low.data = high.data.copy()
    scene.collection.objects.link(low)
    low.name = high.name
    high.name = "high"
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.select_all(action="DESELECT")
    low.select_set(True)
    # the generator splits its vertices at every seam of its UV atlas: welded, the surface is one piece again, so the
    # decimation can work across the old seams and the new UVs come out as a few large islands
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=o.get("weld", 1e-5) * max(box()[1] - box()[0]))
    bpy.ops.object.mode_set(mode="OBJECT")
    mod = low.modifiers.new("decimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = min(1.0, o["tris"] / tris(high))
    mod.use_collapse_triangulate = True
    if o.get("protect"):
        vg = low.vertex_groups.new(name="protect")
        idx = {g.index for g in low.vertex_groups if g.name in o["protect"]}
        for v in low.data.vertices:
            w = sum(g.weight for g in v.groups if g.group in idx)
            vg.add([v.index], min(1.0, w * o.get("protectAmount", 0.85)), "REPLACE")
        mod.vertex_group = "protect"
        mod.invert_vertex_group = True
        mod.vertex_group_factor = o.get("protectFactor", 8.0)
    while low.modifiers[0] != mod:
        bpy.ops.object.modifier_move_up(modifier=mod.name)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    if o.get("protect"):
        low.vertex_groups.remove(low.vertex_groups["protect"])
    print("PREPTRIS", tris(high), "->", tris(low))

    # its own UVs: one fresh map, the only one
    for uv in list(low.data.uv_layers):
        low.data.uv_layers.remove(uv)
    low.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(o.get("uvAngle", 80)), island_margin=0.004, area_weight=0.0)
    bpy.ops.object.mode_set(mode="OBJECT")

    px = int(o.get("texture", 1024))
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = int(o.get("samples", 4))
    bake = scene.render.bake
    bake.use_selected_to_active = True
    bake.use_cage = False
    size = max(after_k for after_k in (box()[1] - box()[0]))
    bake.cage_extrusion = size * o.get("extrude", 0.03)
    bake.max_ray_distance = size * o.get("reach", 0.06)
    bake.margin = 6
    src = high.data.materials[0]
    mat = bpy.data.materials.new(src.name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.8
    low.data.materials.clear()
    low.data.materials.append(mat)

    def target(name, colour):
        img = bpy.data.images.new(name, px, px, alpha=False, float_buffer=False)
        img.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        for n in nt.nodes:
            n.select = False
        node.select = True
        nt.nodes.active = node
        return img, node

    bpy.ops.object.select_all(action="DESELECT")
    high.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    base, base_node = target("base", True)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, use_clear=True)
    base.pack()
    nt.links.new(base_node.outputs["Color"], bsdf.inputs["Base Color"])
    if "normal" not in drop:
        nrm, nrm_node = target("normal", False)
        bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT", use_clear=True)
        nrm.pack()
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(nrm_node.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    bpy.data.objects.remove(high)
    meshes = [low]
else:
    # no decimation: only the inputs the game's materials do not read are left off
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        names = (["Metallic", "Roughness"] if "metallicRoughness" in drop else []) + (["Normal"] if "normal" in drop else [])
        for name in names:
            for link in list(bsdf.inputs[name].links):
                nt.links.remove(link)
        for n in list(nt.nodes):
            if n.type == "TEX_IMAGE" and not any(lk.to_node for out in n.outputs for lk in out.links):
                nt.nodes.remove(n)

after = box()
args = dict(filepath=o["dst"], export_format="GLB", export_yup=True, export_apply=False, export_animations=False,
            export_morph=False, export_skins=bool(o.get("rigged")), export_cameras=False, export_lights=False,
            export_image_format="AUTO", export_extras=False)
try:
    bpy.ops.export_scene.gltf(**args, export_all_influences=False)
except TypeError:
    bpy.ops.export_scene.gltf(**args)
r = lambda v: [round(x, 4) for x in v]  # noqa: E731
print("PREP " + json.dumps({"name": o["dst"].split("/")[-1], "k": round(k, 5), "before": [r(before[0]), r(before[1])],
                            "after": [r(after[0]), r(after[1])]}))
