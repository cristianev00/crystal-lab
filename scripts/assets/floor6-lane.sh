#!/bin/bash
# The lane in the snow (Floor 6): Blender -> src/floors/floor6/models/lane.glb and lane.json
#   bash scripts/assets/floor6-lane.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/lane/lane.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/lane.py -- --out "$out" "$@" 2>&1 | grep --line-buffered -E 'TIME|CULL|CLOCKS|PART|EXPORTED|Error|Traceback|line' || true
[ -f "$out/lane/lane.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/lane/lane.glb" "$out/lane/lane.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/lane/lane.webp.glb" "$models/lane.glb"
cp "$out/lane/lane.json" "$models/lane.json"
ls -la "$models/lane.glb"
