#!/bin/bash
# The old clock of Floor 6: Blender -> src/floors/floor6/models/clock.glb and its morning light map.
#   bash scripts/assets/floor6-clock.sh [--samples 256] [--px 2048]      (run from the project folder)
set -euo pipefail
out=blender/out/floor6
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
rm -f "$out/clock.glb"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/clock.py -- --out "$out" "$@" | grep -E 'TIME|EXPORTED|Error|Traceback|File|line' || true
[ -f "$out/clock.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/clock.glb" "$out/clock.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/clock.webp.glb" "$models/clock.glb"
sharp=$(echo node_modules/.pnpm/sharp@*/node_modules/sharp)
node -e 'require(process.argv[1])(process.argv[2]).webp({ quality: 92 }).toFile(process.argv[3])' "$PWD/$sharp" "$out/clock_morning.png" "$models/clock-morning.webp"
ls -la "$models"
