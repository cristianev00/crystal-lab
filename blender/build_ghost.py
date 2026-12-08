# build_ghost.py  -  the clockmaker's ghost for Floor 2: a tall veiled figure.
# A long cloth falls over an invisible head-and-shoulders form (Blender cloth simulation), so the veil
# takes real folds: the head, the shoulders, the arms held a little forward, the hem pooling on the floor.
# Then a silhouette is rendered for the shadow that crosses the walls.
# Run from crystal-lab/:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python blender/build_ghost.py -- <out_dir>
import math
import os
import sys

import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1]
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, 140


def collider(ob):
    mod = ob.modifiers.new("collide", "COLLISION")
    ob.collision.thickness_outer = 0.012
    ob.collision.cloth_friction = 8
    return ob


# ------------------------------------------------------------------ the hidden form under the veil (Blender z-up, metres)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(0, 0, 1.72))
head = collider(bpy.context.active_object)
head.scale = (0.9, 1.0, 1.15)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.22, location=(0, 0, 1.47))
shoulders = collider(bpy.context.active_object)
shoulders.scale = (1.0, 0.55, 0.42)
bpy.ops.mesh.primitive_cylinder_add(radius=0.16, depth=1.0, location=(0, 0, 0.98))
torso = collider(bpy.context.active_object)
torso.scale = (1.0, 0.7, 1.0)
for side in (-1, 1):                                        # arms held a little forward, hands together at the waist
    bpy.ops.mesh.primitive_cylinder_add(radius=0.045, depth=0.55, location=(side * 0.16, -0.1, 1.2))
    arm = collider(bpy.context.active_object)
    arm.rotation_euler = (math.radians(-35), math.radians(-side * 12), 0)
form = [head, shoulders, torso] + [o for o in scene.objects if o.name.startswith("Cylinder.")]
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
ground = collider(bpy.context.active_object)

# ------------------------------------------------------------------ the veil: a long cloth dropped from above
bpy.ops.mesh.primitive_grid_add(x_subdivisions=40, y_subdivisions=84, size=1, location=(0, 0, 1.95))
veil = bpy.context.active_object
veil.name = "ghost"
veil.scale = (1.7, 3.6, 1)            # a long veil laid over the head: falls to the floor in front and behind
bpy.ops.object.transform_apply(scale=True)
cloth = veil.modifiers.new("veil", "CLOTH")
s = cloth.settings
s.quality = 8
s.mass = 0.15
s.tension_stiffness = 8
s.compression_stiffness = 8
s.bending_stiffness = 0.05
s.air_damping = 2.0
cloth.collision_settings.distance_min = 0.008
cloth.collision_settings.use_self_collision = True
cloth.collision_settings.self_distance_min = 0.006
bpy.context.view_layer.objects.active = veil
bpy.ops.object.shade_smooth()

for f in range(1, scene.frame_end + 1):                    # run the simulation
    scene.frame_set(f)

bpy.ops.object.select_all(action="DESELECT")
veil.select_set(True)
bpy.context.view_layer.objects.active = veil
bpy.ops.object.modifier_apply(modifier="veil")             # keep the draped shape
sub = veil.modifiers.new("smooth", "SUBSURF")
sub.levels = 1
bpy.ops.object.modifier_apply(modifier="smooth")
dec = veil.modifiers.new("slim", "DECIMATE")
dec.ratio = 0.12
bpy.ops.object.modifier_apply(modifier="slim")

# the face: just darkness under the veil, and two faint points of light
mat = bpy.data.materials.new("ghost_veil")
mat.use_nodes = True
mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.75, 0.82, 0.9, 1)
veil.data.materials.append(mat)
eyes = []
for side in (-1, 1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.012, location=(side * 0.04, -0.125, 1.72))
    e = bpy.context.active_object
    e.name = f"ghost_eye_{'l' if side < 0 else 'r'}"
    em = bpy.data.materials.new("ghost_eye")
    em.use_nodes = True
    em.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (0.7, 0.9, 1.0, 1)
    em.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 4
    e.data.materials.append(em)
    eyes.append(e)

for ob in form + [ground]:
    bpy.data.objects.remove(ob, do_unlink=True)

tris = sum(len(p.vertices) - 2 for p in veil.data.polygons)
lo = min((veil.matrix_world @ Vector(c)).z for c in veil.bound_box)
hi = max((veil.matrix_world @ Vector(c)).z for c in veil.bound_box)
print(f"GHOST veil tris={tris} height={hi - lo:.2f} m")

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "ghost.blend"))
bpy.ops.object.select_all(action="DESELECT")
veil.select_set(True)
for e in eyes:
    e.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "ghost.glb"), export_format="GLB", use_selection=True,
                          export_apply=True, export_animations=False, export_normals=True, export_texcoords=False)

# ------------------------------------------------------------------ the silhouette for the wall shadow
for e in eyes:
    e.hide_render = True
black = bpy.data.materials.new("shadow")
black.use_nodes = True
black.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1)
black.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
veil.data.materials[0] = black
cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 2.4
cam = bpy.data.objects.new("cam", cam_data)
cam.location = (0.25, -4, 1.1)                    # a little from the side: the shape reads as a walking figure
cam.rotation_euler = (math.radians(90), 0, math.radians(4))
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items} else "BLENDER_EEVEE"
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 256, 512
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = os.path.join(OUT, "ghost_shadow.png")
bpy.ops.render.render(write_still=True)
print("GHOST done")
