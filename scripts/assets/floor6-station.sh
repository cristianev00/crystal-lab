#!/bin/bash
# The platform of Floor 6: Blender -> src/floors/floor6/models/station.glb and models/station/ (one grey light map per lamp).
#   bash scripts/assets/floor6-station.sh [--samples 256] [--px 2048]      (run from the project folder)
#   PACK_ONLY=1 bash scripts/assets/floor6-station.sh                      (the Blender files are there: only pack them)
set -euo pipefail
out="${STATION_OUT:-blender/out/floor6/station}"
models=src/floors/floor6/models
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
if [ -z "${PACK_ONLY:-}" ]; then
	rm -f "$out/station.glb"
	"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/station.py -- --out "$(dirname "$out")" "$@" 2>&1 | grep -E 'TIME|CULL|PART|EXPORTED|Error|Traceback' || true
fi
[ -f "$out/station.glb" ] || {
	echo "Blender did not finish"
	exit 1
}
pnpm exec gltf-transform webp "$out/station.glb" "$out/station.webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/station.webp.glb" "$models/station.glb"
mkdir -p "$models/station"
for f in "$out"/st-*.png; do
	cwebp -quiet -q 86 -m 6 "$f" -o "$models/station/$(basename "$f" .png).webp"
done
cp "$out/st.json" "$models/station/scale.json"
du -sh "$models/station" "$models/station.glb"
