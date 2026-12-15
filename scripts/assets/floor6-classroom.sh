#!/bin/bash
# The classroom of Floor 6: Blender -> src/floors/floor6/models/classroom.glb and its two morning light maps.
#   bash scripts/assets/floor6-classroom.sh [--samples 256] [--px 4096]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/classroom.py -- --out "$out" "$@" | grep -E 'TIME|PROTO|EXPORTED|CULL|Error|Traceback' || true
[ "$out/classroom.glb" -nt blender/floor6/classroom.py ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/classroom.glb" "$out/classroom.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/classroom.webp.glb" "$models/classroom.glb"
sharp=$(echo node_modules/.pnpm/sharp@*/node_modules/sharp)
for m in classroom_morning classroom_detail_morning; do
	node -e 'require(process.argv[1])(process.argv[2]).webp({ quality: 92 }).toFile(process.argv[3])' "$PWD/$sharp" "$out/$m.png" "$models/${m//_/-}.webp"
done
ls -la "$models"
