#!/bin/bash
# The workshop with the two Felixes (Floor 6, room 3): Blender -> src/floors/floor6/models/shop.glb and shop.json
#   bash scripts/assets/floor6-shop.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/shop/shop.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/shop.py -- --out "$out" "$@" 2>&1 | grep --line-buffered -E 'TIME|CULL|CLOCKS|PART|EXPORTED|Error|Traceback|line' || true
[ -f "$out/shop/shop.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/shop/shop.glb" "$out/shop/shop.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/shop/shop.webp.glb" "$models/shop.glb"
cp "$out/shop/shop.json" "$models/shop.json"
ls -la "$models/shop.glb"
