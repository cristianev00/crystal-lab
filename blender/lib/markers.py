# markers.py  -  the marker convention (artifacts/architecture.md §6, artifacts/blender-pipeline.md).
#
# Every spot the game code needs is an Empty named  M.<role>.<id>  with custom properties:
#   role, id           always
#   anything else      the data the room code needs: focus_fov, fov, look_at, w, h, cell, count, max, nudge_after ...
# The glTF exporter's export_extras=True writes the custom properties as node extras; three.js's GLTFLoader copies
# them into object.userData; src/engine/assets/markers.ts indexes them by role and id.
#
# Orientation: a marker that looks somewhere (camera, focus, character, door) is turned so that, in three.js, its
# local -Z points at look_at and its local +Y is up, exactly like a three.js camera. look_at is also kept as a prop.
# All positions here are GAME axes (x right, y up, z towards the player).
import bpy
from mathutils import Vector

from lib.geo import T, link

ROLES = {
    "camera",      # the room's rest view. props: look_at, fov
    "focus",       # a close-up shot. props: look_at, focus_fov
    "door",        # the way to the next room. props: leaf (node to swing), to (room number), open (radians)
    "character",   # where a character stands (Felix). props: look_at, who
    "lamp",        # a light fixture. props: mesh (the tube node), flicker (0/1), w
    "flapRow",     # a split-flap row. props: count, cell [w, h], pitch, prefix, atlas_chars, atlas_cols, atlas_rows, text
    "numberRow",   # a row of number cells (Floor 3 style). props: count, cell, pitch
    "clue",        # a per-PC clue spot. props: w, h, nudge_after
    "pickable",    # something to click. props: w, h, node
    "flame",       # a flickering flame
    "path",        # a point on a character's path. props: index, t
    "clock",       # a clock. props: hour (node), minute (node), time
    "display",     # a row of letter cells in one mesh (timetable, ticket, label). props: node, count, cell, pitch, text,
                   #   atlas, atlas_chars, atlas_cols, atlas_rows, lit_rows, axis, normal
    "part",        # a node the game moves (shutter, ticket, falling suitcase). props: node, and how it moves
    "scare",       # a spot on the floor where Felix may appear (kit/apparition.ts reads these). props: look_at (the way he
                   #   faces), note
    "fx",          # a place for an effect the game may add (drip, dust, steam, spark ...). props: kind, radius, note
}

_made = []


def reset():
    _made.clear()


def _check(role, mid):
    if role not in ROLES:
        raise ValueError(f"marker role '{role}' is not one of {sorted(ROLES)}")
    if not mid or any(c in str(mid) for c in " ./:[]"):
        raise ValueError(f"marker id '{mid}' must be a plain word (no spaces, dots, slashes or brackets)")


def orient(ob, at, look_at, up=(0.0, 1.0, 0.0)):
    """Turn ob so its glTF local -Z faces look_at and its local +Y is `up` (in Blender: local +Y forward, +Z up)."""
    d = T(*look_at) - T(*at)
    if d.length < 1e-6:
        return ob
    q = d.to_track_quat("Y", "Z")
    u = T(*up)
    if abs(d.normalized().dot(u.normalized())) > 0.999:          # looking straight up or down
        q = d.to_track_quat("Y", "X")
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = q
    return ob


def marker(role, mid, at, look_at=None, parent=None, size=0.15, **props):
    """Place an Empty M.<role>.<id> at `at` (game axes). Extra keyword props become glTF extras.
    Lists of numbers are fine (exported as arrays); so are strings, ints, floats."""
    _check(role, mid)
    name = f"M.{role}.{mid}"
    if name in bpy.data.objects:
        raise ValueError(f"marker {name} placed twice")
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_type = "ARROWS" if look_at else "PLAIN_AXES"
    ob.empty_display_size = size
    link(ob)
    ob.location = T(*at)
    if look_at is not None:
        orient(ob, at, look_at)
        props["look_at"] = [float(v) for v in look_at]
    ob["role"] = role
    ob["id"] = str(mid)
    for k, v in props.items():
        if isinstance(v, tuple):
            v = list(v)
        ob[k] = v
    if parent is not None:
        bpy.context.view_layer.update()
        mw = ob.matrix_world.copy()
        ob.parent = parent
        ob.matrix_world = mw
    _made.append(ob)
    return ob


def placed():
    """[(role, id, name)] of every marker in the scene (read from the objects, so add_markers.py can use it too)."""
    out = []
    for ob in bpy.data.objects:
        if "role" in ob and "id" in ob:
            out.append((ob["role"], ob["id"], ob.name))
    return sorted(out)


def check_required(required):
    """required = [{'role': ..., 'id': ...}]. Returns a list of problems (empty when all present)."""
    have = {(r, i) for r, i, _ in placed()}
    by_id = {}
    for r, i, _ in placed():
        by_id.setdefault(i, []).append(r)
    bad = []
    for want in required:
        key = (want["role"], want["id"])
        if key in have:
            continue
        other = by_id.get(want["id"])
        bad.append(f"marker {want['role']}.{want['id']} missing" + (f" (found id '{want['id']}' with role {other})" if other else ""))
    return bad


def world_of(ob):
    """Game-axis position of an object (for prints and the report)."""
    p = ob.matrix_world.translation
    return Vector((p.x, p.z, -p.y))
