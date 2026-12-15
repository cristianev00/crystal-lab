#!/bin/bash
# The chosen takes of floor6-sfx.mjs, cut to the part the game needs: media-in/floor6/sfx/*.mp3 -> src/floors/floor6/sfx/*.mp3
#   bash scripts/assets/floor6-sfx-mix.sh      (needs ffmpeg)
set -euo pipefail
src=media-in/floor6/sfx
out=src/floors/floor6/sfx
mkdir -p "$out"
# name, take, from, how long, fade out, highest peak in dB, extra filter
cut_one() {
	local f max end down
	end=$(awk "BEGIN{print $3+$4}")
	down=$(awk "BEGIN{print $4-$5}")
	f="pan=mono|c0=0.3*c0+0.3*c1,aresample=44100,atrim=$3:$end,asetpts=PTS-STARTPTS,$7,afade=t=in:d=0.004,afade=t=out:st=$down:d=$5"
	max=$(ffmpeg -nostdin -hide_banner -i "$src/$2.mp3" -af "$f,volumedetect" -f null - 2>&1 | sed -n 's/.*max_volume: \(.*\) dB/\1/p')
	ffmpeg -nostdin -hide_banner -v error -y -i "$src/$2.mp3" -af "$f,volume=$(awk "BEGIN{print $6-($max)}")dB" -ar 44100 -b:a 96k "$out/$1.mp3"
}
cut_one knock1 knock-2 0.27 0.56 0.15 -1.5 highpass=f=40
cut_one knock2 knock-2 0.84 0.54 0.15 -1.5 highpass=f=40
cut_one knock3 knock-2 1.39 0.6 0.2 -1.5 highpass=f=40
cut_one slam slam-2 0.2 2.2 0.6 -1 highpass=f=30
cut_one heart heart-1 1.1 0.62 0.15 -1.5 highpass=f=25
cut_one breath breath-2 0.3 2.9 0.5 -3 highpass=f=120
cut_one snow1 snow-2 0.58 0.48 0.12 -3 highpass=f=80
cut_one snow2 snow-2 1.55 0.42 0.12 -3 highpass=f=80
cut_one snow3 snow-2 2.88 0.6 0.15 -3 highpass=f=80
cut_one scrape scrape-2 0 3 0.4 -3 highpass=f=300
cut_one sting sting-1 0 3 0.5 -0.5 highpass=f=30
ls "$out"
