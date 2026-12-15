#!/bin/bash
# The generated models of Floor 6, made light: media-in/floor6/... -> src/floors/floor6/models/ (run from the project folder)
#   bash scripts/assets/floor6-models.sh keeper|clara|maid|servant
set -euo pipefail
case "${1:-}" in
keeper) src=media-in/floor6/keeper/model-a-model_glb0.glb out=keeper triangles=60000 ;;
clara) src=media-in/floor6/family/clara-model.glb out=clara-body triangles=0 ;;
maid | servant) src=src/floors/floor5/models/props/paper-$1.glb out=household-$1 triangles=0 ;;
*)
	echo "keeper, clara, maid or servant?"
	exit 1
	;;
esac
tmp=$(mktemp -d)
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
if [ "$1" = clara ]; then # made to look like her portrait
	"$blender" -b --factory-startup --python scripts/assets/floor6-clara.py -- "$src" "$tmp/a.glb" | grep -E 'TRIANGLES|Error'
elif [ "$1" != keeper ]; then # the paper servants, with legs
	pnpm exec gltf-transform copy "$src" "$tmp/in.glb"
	"$blender" -b --factory-startup --python scripts/assets/floor6-household.py -- "$1" "$tmp/in.glb" "$tmp/a.glb" | grep -E 'TRIANGLES|Error'
else
	"$blender" -b --factory-startup --python scripts/assets/floor6-models.py -- "$src" "$tmp/a.glb" "$triangles" | grep -E 'TRIANGLES|Error'
fi
pnpm exec gltf-transform resize "$tmp/a.glb" "$tmp/b.glb" --width 2048 --height 2048
pnpm exec gltf-transform webp "$tmp/b.glb" "$tmp/c.glb" --quality 85
pnpm exec gltf-transform draco "$tmp/c.glb" "src/floors/floor6/models/$out.glb"
ls -la "src/floors/floor6/models/$out.glb"
