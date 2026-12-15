#!/bin/bash
# The studio with the drawings (Floor 6, room 2): Blender -> src/floors/floor6/models/gallery.glb and gallery.json
#   bash scripts/assets/floor6-gallery.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/gallery/gallery.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/gallery.py -- --out "$out" "$@" 2>&1 | grep --line-buffered -E 'TIME|CULL|CLOCKS|PART|EXPORTED|Error|Traceback|line' || true
[ -f "$out/gallery/gallery.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/gallery/gallery.glb" "$out/gallery/gallery.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/gallery/gallery.webp.glb" "$models/gallery.glb"
cp "$out/gallery/gallery.json" "$models/gallery.json"
ls -la "$models/gallery.glb"
