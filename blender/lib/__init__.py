# blender/lib  -  shared pipeline code for the Blender floors (Floor 4 onwards).
# geo: game-axis mesh helpers · markers: M.<role>.<id> empties · textures: tileable numpy textures ·
# bake: lightmap UVs, Cycles bake, GLB export, still renders · add_markers: markers into an existing .blend.
# Nothing here runs at import time, so one Blender process can build several rooms in a row.
