"""The voices of Floor 6 that are not human.

    python scripts/assets/floor6-monster.py keeper|cold in.wav out.wav     (called by floor6-voices-mix.mjs)

keeper: the Keeper. Very low and slow, rough like a throat full of gravel; somebody whispers the same words over it; a dark hall.
cold:   the false Felix when he stops pretending. Still the boy, but something much lower speaks with him.
"""

import sys

import numpy as np
import soundfile as sf
from scipy.linalg import solve_toeplitz
from scipy.signal import butter, fftconvolve, istft, lfilter, resample_poly, sosfilt, stft

SR = 44100
rng = np.random.default_rng(6)


def rms(a):
    return np.sqrt((a**2).mean()) + 1e-9


def band(a, lo=None, hi=None, n=2):
    if lo:
        a = sosfilt(butter(n, lo, "high", fs=SR, output="sos"), a)
    return sosfilt(butter(n, hi, "low", fs=SR, output="sos"), a) if hi else a


def slower(a, k):
    """k times longer, the pitch kept (phase vocoder)"""
    n, hop = 2048, 256
    _, _, z = stft(a, nperseg=n, noverlap=n - hop)
    at = np.arange(0, z.shape[1] - 1.001, 1 / k)
    i, f = at.astype(int), at % 1
    mag = np.abs(z[:, i]) * (1 - f) + np.abs(z[:, i + 1]) * f
    turn = (2 * np.pi * hop * np.arange(z.shape[0]) / n)[:, None]
    d = np.angle(z[:, i + 1]) - np.angle(z[:, i]) - turn
    d = turn + d - 2 * np.pi * np.round(d / (2 * np.pi))
    ph = np.angle(z[:, :1]) + np.concatenate([np.zeros((len(d), 1)), np.cumsum(d, 1)[:, :-1]], 1)
    return istft(mag * np.exp(1j * ph), nperseg=n, noverlap=n - hop)[1]


def voice(a, pitch, length):
    """pitch and throat size times `pitch`, length times `length`"""
    return resample_poly(slower(a, length * pitch), 1000, int(round(1000 * pitch)))


def whisper(a):
    """the same words without a voice: the shape of the throat, filled with breath"""
    n, hop, order = 1024, 256, 44
    win, out = np.hanning(n), np.zeros(len(a) + n)
    for i in range(0, len(a) - n, hop):
        w = a[i : i + n] * win
        e = rms(w)
        if e < 1e-4:
            continue
        w = np.append(w[0], w[1:] - 0.95 * w[:-1])
        r = np.correlate(w, w, "full")[n - 1 : n + order]
        r[0] *= 1.001
        c = solve_toeplitz(r[:-1], r[1:])
        y = lfilter([1], np.concatenate([[1], -c]), rng.standard_normal(n))
        out[i : i + n] += y * win * e / rms(y)
    return band(out[: len(a)], 350)


def fit(*parts):
    out = np.zeros(max(len(p) for p, _ in parts))
    for p, k in parts:
        out[: len(p)] += p / rms(p) * k
    return out


def hall(a, seconds, wet, dark):
    n = int(seconds * 1.3 * SR)
    ir = rng.standard_normal(n) * 10 ** (-3 * np.arange(n) / (seconds * SR))
    ir[: int(0.02 * SR)] = 0
    w = fftconvolve(a, band(ir, 120, dark))
    a = np.pad(a, (0, n - 1))
    return a + w * wet * rms(a) / rms(w)


kind, src, dst = sys.argv[1:]
a, sr = sf.read(src)
a = resample_poly(a if a.ndim == 1 else a.mean(1), SR, sr)
loud = np.where(np.abs(a) > 0.036 * np.abs(a).max())[0]
a = a[max(0, loud[0] - 900) : loud[-1] + 3000]

if kind == "keeper":
    body = voice(a, 0.88, 1.2)  # the main voice
    below = band(voice(a, 0.58, 1.2), None, 700)  # a cellar under it
    t = np.arange(len(body)) / SR
    beat = np.sin(2 * np.pi * np.cumsum(27 + 5 * np.sin(2 * np.pi * 0.7 * t)) / SR)
    gravel = 0.5 + 0.5 * np.sign(beat) * np.abs(beat) ** 0.5
    rough = np.tanh(body / rms(body) * 1.8) * (0.6 + 0.4 * gravel)
    breath = whisper(voice(a, 1.0, 1.2))
    late = np.pad(whisper(voice(a, 1.12, 1.2)), (int(0.09 * SR), 0))  # a second whisper, just behind
    out = fit((band(body, 45), 0.75), (band(rough, 60, 4500), 0.5), (below, 0.42), (breath, 0.55), (late, 0.12))
    # it breathes in before it speaks: the first word, backwards
    first = hall(band(breath[: int(0.4 * SR)], 300, 5000), 0.9, 1.6, 5000)[::-1][-int(0.75 * SR) :]
    first = first * np.linspace(0, 1, len(first)) ** 2
    first *= 0.45 * rms(out) / rms(first)
    out = hall(np.concatenate([first, out]), 1.5, 0.28, 2600)
    out = out[: len(first) + len(body) + int(1.3 * SR)]
else:
    body = voice(a, 0.93, 1.06)
    below = band(voice(a, 0.56, 1.06), 50, 1600)
    out = hall(fit((body, 0.9), (below, 0.42), (whisper(body), 0.26)), 0.8, 0.26, 3500)
    out = out[: len(body) + int(0.7 * SR)]
out *= 0.8 / np.abs(out).max()
fade = int(0.35 * SR)
out[-fade:] *= np.linspace(1, 0, fade) ** 2
sf.write(dst, out, SR)
