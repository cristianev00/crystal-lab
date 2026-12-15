#!/bin/bash
# The classmates with clock faces: media-in/floor6/students/*.glb -> src/floors/floor6/models/students.glb and .json (run from the project folder)
set -euo pipefail
out=blender/out/floor6/students
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
"$blender" -b --factory-startup --python-exit-code 1 --python blender/floor6/students.py -- --src media-in/floor6/students --out "$out" | grep -E 'PERSON|Error'
pnpm exec gltf-transform resize "$out/students.glb" "$out/a.glb" --width 2048 --height 2048 --pattern 'Color*'
pnpm exec gltf-transform resize "$out/a.glb" "$out/b.glb" --width 1024 --height 1024 --pattern '{Normal,ORM}*'
pnpm exec gltf-transform webp "$out/b.glb" "$out/c.glb" --quality 86
pnpm exec gltf-transform draco "$out/c.glb" src/floors/floor6/models/students.glb
cp "$out/students.json" src/floors/floor6/models/students.json
ls -la src/floors/floor6/models/students.glb
