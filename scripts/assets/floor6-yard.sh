#!/bin/bash
# The courtyard in the snow (Floor 6): Blender -> src/floors/floor6/models/yard.glb and yard.json
#   bash scripts/assets/floor6-yard.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/yard/yard.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/yard.py -- --out "$out" "$@" 2>&1 | grep --line-buffered -E 'TIME|CULL|CLOCKS|PART|EXPORTED|Error|Traceback|line' || true
[ -f "$out/yard/yard.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/yard/yard.glb" "$out/yard/yard.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/yard/yard.webp.glb" "$models/yard.glb"
cp "$out/yard/yard.json" "$models/yard.json"
ls -la "$models/yard.glb"
