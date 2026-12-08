/* music.js  -  Floor 3's instruments and the singer's voice (Web Audio).
   Every note is a number 1..8: the steps of a major scale (1 = do, 8 = the next do). The arrays in the rooms hold these
   numbers, so what students fix is literally the song.
   The instruments are real recordings (src/sounds3, from VSCO 2 Community Edition, CC0): an upright piano, a chamber
   organ, a glockenspiel for the music-box comb, tubular bells for the hand bells. Each note uses the nearest recording,
   shifted to the exact pitch, the way a sampler works. Until they are decoded (after the first click) the old
   synthesized versions play instead. Her hum and the small sounds of the rooms (a key knock, a counter click, distant
   applause, a bellows creak, a whisper, a breath on the mirror) were made with ElevenLabs sound effects.
   Sound only plays after the first click (browsers allow it then); everything stays quiet before that. */
import { audioOut, soundOn } from '../../sound.js';

const SCALE = [0, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25];   /* C major, from middle C */
export const freq = (n) => SCALE[Math.max(1, Math.min(8, Math.round(n)))] || SCALE[1];

/* her song: the tune the whole floor is about (an original eight-note phrase) */
export const SONG = [1, 3, 5, 6, 5, 3, 2, 1];

/* ---------------- the recordings ---------------- */
const files = import.meta.glob('../../sounds3/*.mp3', { eager: true, query: '?url', import: 'default' });
const MIDI = [0, 60, 62, 64, 65, 67, 69, 71, 72];                  /* the scale steps as MIDI notes, from middle C */
const SETS = {                                                    /* sample name -> the MIDI note it sounds */
    piano: { pianoC4: 60, pianoG4: 67, pianoC5: 72 },
    box: { boxG6: 91, boxC7: 96 },                                 /* a glockenspiel sounds an octave above its name */
    organ: { organC2: 36 },
    bell: { bellC4: 60, bellG4: 67 },
    voice: { voiceHum: 61.45 },                                   /* her hum (ElevenLabs), about C#4 */
};
const buffers = new Map();
let loading = null;
function loadSamples(ctx) {
    if (loading) return loading;
    loading = Promise.all(Object.entries(files).map(async ([path, url]) => {
        const name = path.split('/').pop().replace(/\.mp3$/, '');
        try {
            const data = await (await fetch(url)).arrayBuffer();
            buffers.set(name, await new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail)));
        } catch { /* a missing sample just keeps the synthesized fallback */ }
    }));
    return loading;
}
/* QA: which recordings are decoded (open the console: __floor3Samples()) */
if (typeof window !== 'undefined') window.__floor3Samples = () => [...buffers.keys()].sort();
/* the recording nearest to a MIDI note, and the playback rate that puts it on that note */
function pick(set, midi) {
    let best = null;
    for (const [name, root] of Object.entries(SETS[set])) {
        if (!buffers.has(name)) continue;
        if (!best || Math.abs(root - midi) < Math.abs(best.root - midi)) best = { name, root };
    }
    return best && { buffer: buffers.get(best.name), rate: Math.pow(2, (midi - best.root) / 12) };
}
/* play a recording: attack is in the recording; hold > 0 keeps it at full level that long, then a release */
function sample(a, set, midi, { volume = 1, delay = 0, hold = 0, release = 0.4, detune = 0 } = {}) {
    const p = pick(set, midi);
    if (!p) return false;
    const { ctx, out } = a;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = p.buffer;
    src.playbackRate.value = p.rate;
    src.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    const len = p.buffer.duration / p.rate;
    src.connect(g).connect(out);
    src.start(t);                                     /* start first: a source cannot be stopped before it is started */
    if (hold > 0) {
        const end = Math.min(len - 0.05, hold);
        g.gain.setValueAtTime(volume, t + end);
        g.gain.exponentialRampToValueAtTime(0.0008, t + end + release);
        src.stop(t + end + release + 0.05);
    }
    return true;
}

/* a Floor 3 sound effect from src/sounds3 (the box-office service bell, the music-box winder) */
/* subtitles: her spoken lines also appear as text, so nothing is lost with the sound off */
const LINES = {
    clara_who: ['是谁……在弹我的琴？', 'Who… is playing my piano?'],
    clara_box: ['我的音乐盒……还记得这首歌。', 'My music box… still remembers this song.'],
    clara_tickets: ['那一周，每一晚都坐满了人。', 'That week, every night was sold out.'],
    clara_remember: ['这个音……我想起来了。', 'This note… I remember now.'],
    clara_found: ['你找到了。', 'You found it.'],
    clara_almost: ['快了……只差最后几个音。', 'Almost… only the last few notes are missing.'],
    clara_thanks: ['谢谢你，把我的歌还给我。', 'Thank you for giving my song back to me.'],
};
let captionEl = null, captionTimer = 0;
function caption([zh, en], delay) {
    setTimeout(() => {
        const scene = document.getElementById('scene'); if (!scene) return;
        if (!captionEl || !captionEl.isConnected) { captionEl = document.createElement('div'); captionEl.className = 'caption'; scene.appendChild(captionEl); }
        captionEl.innerHTML = `「${zh}」<span>${en}</span>`;
        captionEl.classList.add('on');
        clearTimeout(captionTimer);
        captionTimer = setTimeout(() => captionEl.classList.remove('on'), 3200 + zh.length * 120);
    }, delay * 1000);
}

export function sfx(name, { volume = 1, rate = 1, delay = 0 } = {}) {   /* hoisted: piano() uses it */
    if (LINES[name]) caption(LINES[name], delay);
    const a = io(); if (!a || !buffers.has(name)) return;
    const src = a.ctx.createBufferSource(); src.buffer = buffers.get(name); src.playbackRate.value = rate;
    const g = a.ctx.createGain(); g.gain.value = volume;
    src.connect(g).connect(a.out); src.start(a.ctx.currentTime + delay);
}

function io() {
    if (!soundOn()) return null;
    const a = audioOut();
    if (!a || a.ctx.state !== 'running') return null;
    loadSamples(a.ctx);
    return a;
}

function env(ctx, out, t, attack, peak, decay, hold = 0) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    if (hold) g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0008, t + attack + hold + decay);
    g.connect(out);
    return g;
}

function partial(ctx, dest, f, t, stop, type = 'sine', gain = 1, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(stop);
}

/* an old upright piano: a struck string that fades */
export function piano(n, { volume = 1, delay = 0 } = {}) {
    const a = io(); if (!a) return;
    if (sample(a, 'piano', MIDI[Math.max(1, Math.min(8, Math.round(n)))], { volume: 0.9 * volume, delay })) { sfx('pianoKey', { volume: 0.22 * volume, delay }); return; }
    const { ctx, out } = a; const t = ctx.currentTime + delay; const f = freq(n);
    const g = env(ctx, out, t, 0.006, 0.28 * volume, 1.6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 2, t + 1.2);
    lp.connect(g);
    for (const [k, amp, det] of [[1, 1, 0], [1, 0.5, 4], [2, 0.35, 0], [3, 0.15, 0], [4, 0.08, 0]]) partial(ctx, lp, f * k, t, t + 1.7, k === 1 ? 'triangle' : 'sine', amp, det);
}

/* a music-box comb: a tiny bright metal tooth, two octaves up */
export function musicBox(n, { volume = 1, delay = 0 } = {}) {
    const a = io(); if (!a) return;
    if (sample(a, 'box', MIDI[Math.max(1, Math.min(8, Math.round(n)))] + 24, { volume: 0.55 * volume, delay })) return;   /* two octaves up: C6..C7 */
    const { ctx, out } = a; const t = ctx.currentTime + delay; const f = freq(n) * 4;
    const g = env(ctx, out, t, 0.002, 0.16 * volume, 1.1);
    partial(ctx, g, f, t, t + 1.2, 'sine', 1);
    partial(ctx, g, f * 2.76, t, t + 0.35, 'sine', 0.25);          /* the tooth's metallic overtone */
}

/* the great organ: a pipe that sounds while the key is held, an octave down */
export function organ(n, { volume = 1, delay = 0, hold = 0.6 } = {}) {
    const a = io(); if (!a) return;
    if (sample(a, 'organ', MIDI[Math.max(1, Math.min(8, Math.round(n)))] - 24, { volume: 0.8 * volume, delay, hold: hold + 0.1, release: 0.45 })) return;   /* a deep chapel organ: C2..C3 */
    const { ctx, out } = a; const t = ctx.currentTime + delay; const f = freq(n) / 2;
    const g = env(ctx, out, t, 0.09, 0.14 * volume, 0.5, hold);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f * 5; lp.connect(g);
    const stop = t + 0.09 + hold + 0.55;
    for (const [k, amp] of [[0.5, 0.5], [1, 1], [2, 0.45], [3, 0.2], [4, 0.12]]) partial(ctx, lp, f * k, t, stop, 'sine', amp);
    partial(ctx, lp, f, t, stop, 'sawtooth', 0.05);                 /* a little breath in the pipe */
}

/* a hand bell; an out-of-tune one is sour (its partials do not agree) */
export function handBell(n, { volume = 1, delay = 0, inTune = true } = {}) {
    const a = io(); if (!a) return;
    const m = MIDI[Math.max(1, Math.min(8, Math.round(n)))];        /* C4..C5: the tubular-bell recordings stay close to their own pitch */
    if (inTune ? sample(a, 'bell', m, { volume: 0.7 * volume, delay })
        : (sample(a, 'bell', m, { volume: 0.45 * volume, delay, detune: 38 }), sample(a, 'bell', m, { volume: 0.45 * volume, delay, detune: -31 }))) return;   /* sour: two voices that beat */
    const { ctx, out } = a; const t = ctx.currentTime + delay; const f = freq(n) * 2;
    const g = env(ctx, out, t, 0.003, 0.16 * volume, 1.8);
    const sour = inTune ? 0 : 45;
    for (const [k, amp, det] of [[1, 1, 0], [2.0, 0.4, sour], [2.4, 0.3, -sour], [3.0, 0.2, sour * 2], [4.2, 0.12, 0]]) partial(ctx, g, f * k, t, t + 1.9, 'sine', amp, det);
}

/* her voice: a soft hummed "oo", made from a breathy tone through two vowel filters, with a slow vibrato */
export function voice(n, { volume = 1, delay = 0, dur = 0.8 } = {}) {
    const a = io(); if (!a) return;
    if (sample(a, 'voice', MIDI[Math.max(1, Math.min(8, Math.round(n)))], { volume: 0.55 * volume, delay, hold: dur + 0.15, release: 0.45 })) return;
    const { ctx, out } = a; const t = ctx.currentTime + delay; const f = freq(n);
    const g = env(ctx, out, t, 0.18, 0.11 * volume, 0.45, Math.max(0, dur - 0.4));
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 380; f1.Q.value = 5;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 900; f2.Q.value = 6;
    const mix = ctx.createGain(); mix.gain.value = 1;
    f1.connect(mix); f2.connect(mix); mix.connect(g);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
    const vibAmt = ctx.createGain(); vibAmt.gain.value = f * 0.012;
    vib.connect(vibAmt).connect(o.frequency);
    o.connect(f1); o.connect(f2);
    const stop = t + dur + 0.7;
    o.start(t); vib.start(t); o.stop(stop); vib.stop(stop);
    const pure = ctx.createOscillator(); pure.type = 'sine'; pure.frequency.value = f;   /* a pure core so it sounds sung, not buzzed */
    const pg = ctx.createGain(); pg.gain.value = 0.35;
    vibAmt.connect(pure.frequency);
    pure.connect(pg).connect(g);
    pure.start(t); pure.stop(stop);
}

/* Floor 3's own success and fail sounds: a rising music-box flourish (do mi sol do), a soft sour piano chord */
export function winSting() { [1, 3, 5, 8].forEach((n, k) => musicBox(n, { volume: 0.9, delay: k * 0.11 })); }
export function sourChord() { piano(1, { volume: 0.55 }); piano(2, { volume: 0.5, delay: 0.015 }); }

/* play a row of notes one after another on an instrument; resolves when the last one has started */
export function phrase(play, notes, { gap = 0.42, volume = 1 } = {}) {
    notes.forEach((n, k) => play(n, { volume, delay: k * gap }));
    return new Promise((r) => setTimeout(r, notes.length * gap * 1000));
}
