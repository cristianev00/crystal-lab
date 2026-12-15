"""Floor 6's voices, acted on this Mac by Qwen3-TTS 1.7B (a native Chinese model; free, offline).

    ~/.cache/qwen3-tts/venv/bin/python scripts/assets/floor6-voices.py [names ...]

No names: every line of src/floors/floor6/voices.json that has no take yet. A name: a new take of it.
"how" in voices.json is the direction for the actor. Raw takes go to media-in/floor6/feel/ (older takes: acted/ = boy voice, woman/ = first try); then run node scripts/assets/floor6-voices-mix.mjs.
"""

import json
import os
import pathlib
import sys

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model
from scipy.signal import butter, sosfiltfilt

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / os.environ.get("TAKES_DIR", "media-in/floor6/feel")
# Felix is a boy of 13, played by a young woman (as boys often are in anime): clear, never cute
FELIX = (os.environ.get("FELIX_VOICE", "vivian"), "年轻女声优配音的十三岁少年，声音清亮、偏中性，不嗲、不可爱、不撒娇。表演要全情投入，情绪强烈而真实，像恐怖电影里的演员：可以有呼吸声、颤抖、哽咽、停顿。语气：")
ACTORS = {"clara": ("serena", "年轻的母亲。表演全情投入，情绪真实。语气："), "father": ("uncle_fu", "中年父亲。表演全情投入，情绪真实。语气：")}  # the Keeper is not a person: his voice is described
KEEPER = "一个古老的、非人的怪物，恐怖片里的反派。男性，声音极其低沉、沙哑、干裂，像生锈的铁门和碎石，带着沉重的呼吸声。语速很慢，咬字清楚。语气："
TAKES = 4


def pitch(a, sr):
    """the middle pitch of a take, in Hz; 0: a whisper"""
    a = sosfiltfilt(butter(4, [70, 900], "band", fs=sr, output="sos"), a)
    n, far, out, top = int(0.03 * sr), int(sr / 75), [], np.abs(a).max()
    lags = np.arange(int(sr / 480), far)
    for i in range(0, len(a) - n - far, int(0.01 * sr)):
        w = a[i : i + n]
        if np.sqrt((w**2).mean()) < 0.08 * top:
            continue
        c = np.array([np.dot(w, a[i + k : i + k + n]) / np.sqrt(np.dot(w, w) * np.dot(a[i + k : i + k + n], a[i + k : i + k + n]) + 1e-9) for k in lags])
        if c.max() >= 0.8:
            out.append(sr / lags[np.argmax(c > c.max() - 0.03)])
    pitch.spread = float(np.std(12 * np.log2(np.array(out) / np.median(out)))) if len(out) > 5 else 0.0
    return float(np.median(out)) if len(out) > 5 else 0.0


def strange(hz, speed, how, who):
    """how far a take is from what the line needs"""
    if who == "keeper":
        return max(0, np.log2((hz or 90) / 130)) * 2 + max(0, 1.2 - speed) + max(0, speed - 4)
    want = (290 if "喊" in how else 235) * (1 if FELIX[0] == "dylan" else 1.15)
    off = 0 if not hz and "耳语" in how else abs(np.log2((hz or 400) / want)) if who not in ACTORS else 0
    return max(0, off - 0.12) + max(0, 2.2 - speed) * 0.6 + max(0, speed - 8) * 0.3


OUT.mkdir(parents=True, exist_ok=True)
lines = json.loads((ROOT / "src/floors/floor6/voices.json").read_text())
names = sys.argv[1:]
todo = [(n, l) for n, l in lines.items() if (n in names if names else not (OUT / f"{n}.wav").exists())]
for kind in ("CustomVoice", "VoiceDesign"):
    mine = [(n, l) for n, l in todo if (l["by"] == "keeper") == (kind == "VoiceDesign")]
    if not mine:
        continue
    model = load_model(os.path.expanduser(f"~/.cache/qwen3-tts/1.7B-{kind}-8bit"))
    for name, line in mine:
        text, who, best = line.get("say", line["zh"]).replace("——", "，").strip("…"), line["by"], None
        letters = max(2, sum(ch.isalnum() for ch in text))
        actor, about = ACTORS.get(who, FELIX)
        for _ in range(TAKES):
            mx.random.seed(int.from_bytes(os.urandom(4), "little"))
            if who == "keeper":
                parts = model.generate_voice_design(text=text, instruct=KEEPER + line["how"], language="chinese", temperature=0.8, max_tokens=250)
            else:
                parts = model.generate_custom_voice(text=text, speaker=actor, instruct=about + line["how"], language="chinese", temperature=0.8, max_tokens=250)
            a = np.concatenate([np.array(p.audio) for p in parts])
            sr = model.sample_rate
            on = np.where(np.abs(a) > 0.04 * np.abs(a).max())[0]
            hz, speed = pitch(a, sr), letters / ((on[-1] - on[0]) / sr + 0.05)
            off = strange(hz, speed, line["how"], who) - 0.08 * min(pitch.spread, 5)
            if best is None or off < best[0]:
                best = (off, round(hz), a, speed)
        off, hz, a, speed = best
        sf.write(OUT / f"{name}.wav", a, sr)
        print(name, who, round(len(a) / sr, 2), "s", hz, "Hz", round(speed, 1), "/s", round(float(off), 2), flush=True)
