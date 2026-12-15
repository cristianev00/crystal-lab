#!/bin/bash
# The room of a thousand clocks (Floor 6, room 1): Blender -> src/floors/floor6/models/store.glb and store.json
#   bash scripts/assets/floor6-store.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/store/store.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/store.py -- --out "$out" "$@" 2>&1 | grep --line-buffered -E 'TIME|CULL|CLOCKS|PART|EXPORTED|Error|Traceback|line' || true
[ -f "$out/store/store.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/store/store.glb" "$out/store/store.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/store/store.webp.glb" "$models/store.glb"
cp "$out/store/store.json" "$models/store.json"
ls -la "$models/store.glb"
