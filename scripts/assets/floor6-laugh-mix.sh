#!/bin/bash
# The chosen laughs: media-in/floor6/laugh/*.wav -> something lower laughs with him (floor6-monster.py) -> src/floors/floor6/voice/laugh/*.mp3
#   bash scripts/assets/floor6-laugh-mix.sh [giggle=giggle-2] [laugh=laugh-2] [slow=slow-1]
set -euo pipefail
py="$HOME/.cache/qwen3-tts/venv/bin/python"
out="${OUT:-src/floors/floor6/voice/laugh}"
tmp="$(mktemp -d)"
mkdir -p "$out"
[ $# -gt 0 ] || set -- giggle=giggle-2 laugh=laugh-2 slow=slow-1
for pair in "$@"; do
	name="${pair%%=*}"
	"$py" scripts/assets/floor6-monster.py cold "media-in/floor6/laugh/${pair#*=}.wav" "$tmp/$name.wav"
	ffmpeg -nostdin -hide_banner -v error -y -i "$tmp/$name.wav" -af "highpass=f=70,loudnorm=I=-16:TP=-1.5" -ar 32000 -ac 1 -b:a 64k "$out/$name.mp3"
	echo "$name $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/$name.mp3")"
done
