#!/bin/bash
# The ticket booth (Floor 6): Blender -> src/floors/floor6/models/booth.glb and booth.json
#   bash scripts/assets/floor6-booth.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/booth/booth.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/booth.py -- --out "$out" "$@" 2>&1 | grep --line-buffered -E 'TIME|CULL|CLOCKS|PART|EXPORTED|Error|Traceback|line' || true
[ -f "$out/booth/booth.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/booth/booth.glb" "$out/booth/booth.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/booth/booth.webp.glb" "$models/booth.glb"
cp "$out/booth/booth.json" "$models/booth.json"
ls -la "$models/booth.glb"
