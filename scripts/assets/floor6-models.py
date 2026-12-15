# A generated model of Floor 6 (media-in/floor6) made light enough for the game. The bones are made in the game: keeper.js, family.js.
#   blender -b --factory-startup --python scripts/assets/floor6-models.py -- in.glb out.glb triangles
# then: npx gltf-transform (resize, webp, draco), see scripts/assets/floor6-models.sh
import sys

import bpy

src, out, want = sys.argv[sys.argv.index("--") + 1 :]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
assert len(meshes) == 1, meshes
o = meshes[0]
bpy.context.view_layer.objects.active = o
o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
m = o.modifiers.new("less", "DECIMATE")
m.ratio = int(want) / len(o.data.polygons)
bpy.ops.object.modifier_apply(modifier=m.name)
o.name = o.data.name = "body"
print("TRIANGLES", len(o.data.polygons), "SIZE", tuple(o.dimensions))
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True)
