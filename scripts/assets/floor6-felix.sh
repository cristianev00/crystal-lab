#!/bin/bash
# Felix with a proper nose and round ears, for Floor 6 only: src/floors/floor4/art/felix.glb -> src/floors/floor6/models/felix.glb
#   bash scripts/assets/floor6-felix.sh      (run from the project folder; needs uv)
set -euo pipefail
out=blender/out/floor6/felix
mkdir -p "$out"
pnpm exec gltf-transform copy src/floors/floor4/art/felix.glb "$out/plain.glb"
uv run --no-project --with numpy --with scipy --with pillow python scripts/assets/floor6-felix.py "$out/plain.glb" "$out/new.glb"
pnpm exec gltf-transform webp "$out/new.glb" "$out/webp.glb" --quality 92
pnpm exec gltf-transform draco "$out/webp.glb" src/floors/floor6/models/felix.glb
ls -la src/floors/floor6/models/felix.glb
