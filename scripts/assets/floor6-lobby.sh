#!/bin/bash
# The hall with the two doors that change places (Floor 6, room 4): Blender -> src/floors/floor6/models/lobby.glb and lobby.json
#   bash scripts/assets/floor6-lobby.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/lobby/lobby.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/lobby.py -- --out "$out" "$@" 2>&1 | grep --line-buffered -E 'TIME|CULL|CLOCKS|PART|EXPORTED|Error|Traceback|line' || true
[ -f "$out/lobby/lobby.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/lobby/lobby.glb" "$out/lobby/lobby.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/lobby/lobby.webp.glb" "$models/lobby.glb"
cp "$out/lobby/lobby.json" "$models/lobby.json"
ls -la "$models/lobby.glb"
