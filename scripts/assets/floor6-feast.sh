#!/bin/bash
# The family's table in the snow (Floor 6's ending): Blender -> src/floors/floor6/models/feast.glb
#   bash scripts/assets/floor6-feast.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/feast/feast.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/feast.py -- --out "$out" "$@" 2>&1 | grep -E 'TIME|CULL|EXPORTED|Error|Traceback|File|line' || true
[ -f "$out/feast/feast.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/feast/feast.glb" "$out/feast/feast.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/feast/feast.webp.glb" "src/floors/floor6/models/feast.glb"
ls -la src/floors/floor6/models
