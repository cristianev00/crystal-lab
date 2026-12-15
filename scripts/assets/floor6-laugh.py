"""The false Felix laughs: raw takes by Qwen3-TTS 1.7B on this Mac (free, offline), the same actor as his lines.

    ~/.cache/qwen3-tts/venv/bin/python scripts/assets/floor6-laugh.py [takes]      -> media-in/floor6/laugh/<kind>-<n>.wav
"""

import os
import pathlib
import sys

import mlx.core as mx
import numpy as np
import soundfile as sf
from mlx_audio.tts.utils import load_model

OUT = pathlib.Path(__file__).resolve().parents[2] / "media-in/floor6/laugh"
WHO = "年轻女声优配音的十三岁少年，声音清亮、偏中性，不嗲、不可爱。恐怖电影里被附身的孩子。只有笑声，不说话。"
KINDS = {
    "giggle": ("嘻嘻……嘻嘻嘻……", "压低声音偷偷地笑，憋着笑，气声，阴森诡异，慢"),
    "laugh": ("哈……哈哈……哈哈哈哈哈！", "先是轻轻地笑，越笑越大声，越来越疯狂，真实的大笑，令人毛骨悚然"),
    "slow": ("呵……呵……呵呵呵……", "非常慢，冰冷，空洞，没有感情的笑，阴森"),
}
OUT.mkdir(parents=True, exist_ok=True)
model = load_model(os.path.expanduser("~/.cache/qwen3-tts/1.7B-CustomVoice-8bit"))
for kind, (text, how) in KINDS.items():
    for n in range(int(sys.argv[1]) if len(sys.argv) > 1 else 6):
        mx.random.seed(int.from_bytes(os.urandom(4), "little"))
        a = np.concatenate([np.array(p.audio) for p in model.generate_custom_voice(text=text, speaker="vivian", instruct=WHO + how, language="chinese", temperature=0.95, max_tokens=120)])
        sf.write(OUT / f"{kind}-{n}.wav", a, model.sample_rate)
        print(kind, n, round(len(a) / model.sample_rate, 2), "s", flush=True)
