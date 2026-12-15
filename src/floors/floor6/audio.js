/* audio.js - every sound of Floor 6. Most are made in code; the rest are recordings Floors 2-5 already own. */
import LENGTHS from './voice/lengths.json';
import VOICES from './voices.json';
const files = import.meta.glob(['../floor4/media/{sfx-clockbell,sfx-footsteps,sfx-gate,sfx-horn-far,sfx-train-arrive,sfx-train-doors,amb-hall,felix-sigh}.mp3', '../floor5/media/{music-finale,amb-courtyard,amb-cave,sfx-bell-ting,sfx-box-open,sfx-brush}.mp3', '../../sounds/{towerBell,page,shatter}.mp3', '../../sounds3/{boxG6,whisper}.mp3'], { eager: true, query: '?url', import: 'default' });
const short = { 'sfx-footsteps': 'steps' }, SAMPLES = Object.fromEntries(Object.entries(files).map(([k, u]) => { const n = k.split('/').at(-1).replace('.mp3', ''); return [short[n] ?? n.replace('sfx-', ''), u]; }));
const clips = import.meta.glob('./voice/*.mp3', { eager: true, query: '?url', import: 'default' });
const SPOKEN = new Map(Object.entries(VOICES).map(([name, l]) => [l.zh, name]));
/* for students with no sound: every sound that matters also says what it is (stage.js writes it on the screen) */
let tell = () => {}; export const onSound = (f) => { tell = f; };
let muted = false;
export const mute = (v) => { muted = v; if (ctx) master.gain.setTargetAtTime(v ? 0 : 0.85, ctx.currentTime, 0.02); };
let ctx = null, master, world, noiseBuf;
const buf = {};
export async function startAudio() {
    if (ctx) return ctx.resume();
    ctx = new AudioContext();
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.attack.value = 0.002;
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(lim).connect(ctx.destination);
    world = ctx.createGain(); world.connect(master); /* what goes quiet in the silences */
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    drone();
    await Promise.all(Object.entries(SAMPLES).map(async ([k, u]) => { try { buf[k] = await ctx.decodeAudioData(await (await fetch(u)).arrayBuffer()); } catch (e) { console.error('sound', k, e); } }));
}
const T = () => ctx.currentTime;
const pan = (p, out = world) => { const n = ctx.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(out); return n; };
const env = (v, a, d, out, t = T()) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; };
const osc = (type, f, g, t, d) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(g); o.start(t); o.stop(t + d); return o; };
const noise = (g, t, d, type = 'bandpass', f = 1000, q = 1) => { const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q; n.connect(b).connect(g); n.start(t, Math.random()); n.stop(t + d); return b; };
let droneGain;
function drone() {
    droneGain = ctx.createGain(); droneGain.gain.value = 0.05; droneGain.connect(world);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190; lp.connect(droneGain);
    for (const f of [41, 41.6, 61.7, 87]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
}
export const dread = (v, s = 1.5) => ctx && droneGain.gain.setTargetAtTime(0.04 + v * 0.3, T(), s / 3);
/* the world goes silent (or comes back) */
export const hush = (v, s = 0.05) => ctx && world.gain.setTargetAtTime(v, T(), s);
export function tick(v = 0.2, p = 0, low = false) {
    if (!ctx) return; const t = T(), out = pan(p);
    noise(env(v, 0.001, 0.03, out, t), t, 0.05, 'bandpass', low ? 1400 : 2600, 5);
    osc('sine', low ? 260 : 900, env(v * 0.5, 0.001, low ? 0.09 : 0.04, out, t), t, 0.12);
}
export function knock(p = 0, v = 0.7, silent = false) { if (!ctx) return; if (v >= 0.4 && !silent) tell('knock', p); const t = T(), out = pan(p, master); osc('sine', 120, env(v, 0.002, 0.14, out, t), t, 0.2).frequency.exponentialRampToValueAtTime(60, t + 0.12); noise(env(v * 0.4, 0.001, 0.05, out, t), t, 0.08, 'lowpass', 900); }
export function glass(v = 0.5) { if (!ctx) return; const t = T(); for (const f of [2100, 3170, 4480]) osc('sine', f, env(v * 0.16, 0.001, 0.35, master, t), t, 0.45); noise(env(v * 0.3, 0.001, 0.03, master, t), t, 0.05, 'highpass', 3000); }
export function heart(v = 0.5) { if (!ctx) return; for (const [d, k] of [[0, 1], [0.17, 0.7]]) { const t = T() + d; osc('sine', 62, env(v * k, 0.008, 0.15, master, t), t, 0.22).frequency.exponentialRampToValueAtTime(36, t + 0.16); } }
export function sample(name, { v = 0.6, rate = 1, p = 0, off = 0, dur, dry = false } = {}) { if (!ctx || !buf[name]) return; tell(name, p); const s = ctx.createBufferSource(); s.buffer = buf[name]; s.playbackRate.value = rate; const g = ctx.createGain(); g.gain.value = v; s.connect(g).connect(pan(p, dry ? master : world)); dur ? s.start(0, off, dur) : s.start(0, off); }
/* one footstep */
export function step(v = 0.3, p = 0, snow = false) { if (!ctx) return; const t = T(), out = pan(p); if (snow) noise(env(v * 0.7, 0.02, 0.16, out, t), t, 0.22, 'bandpass', 1500, 0.8); else { osc('sine', 95, env(v, 0.003, 0.09, out, t), t, 0.14); noise(env(v * 0.45, 0.002, 0.05, out, t), t, 0.08, 'lowpass', 1400); } }
/* Clara's song (Floor 3): 1 3 5 6 5 3 2 1. Whistled: a wavering sine and a little breath. Returns its length. */
const DEG = { 1: 784, 2: 880, 3: 987.8, 5: 1174.7, 6: 1318.5 }, SONG = [1, 3, 5, 6, 5, 3, 2, 1];
export function whistle({ notes = 8, p = 0, v = 0.16, far = false, sour = 0 } = {}) {
    const beat = 0.46; tell('whistle', p, { notes, beat }); if (!ctx) return notes * beat; quiet(); whistled = T() + notes * beat + 1;
    const out = pan(p, master), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = far ? 1500 : 6000; lp.connect(out);
    const echo = ctx.createDelay(1); echo.delayTime.value = 0.27; const eg = ctx.createGain(); eg.gain.value = far ? 0.45 : 0.22; lp.connect(echo); echo.connect(eg); eg.connect(out); eg.connect(echo);
    SONG.slice(0, notes).forEach((d, i) => {
        const t = T() + 0.05 + i * beat, len = i === 7 ? 1.1 : beat * 0.92, g = env(v, 0.05, len, lp, t), o = osc('sine', DEG[d] * 0.97, g, t, len + 0.1);
        o.frequency.exponentialRampToValueAtTime(DEG[d] * (1 - sour * 0.01), t + 0.07);
        const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.4; vg.gain.value = 9; vib.connect(vg).connect(o.frequency); vib.start(t); vib.stop(t + len + 0.1);
        noise(env(v * 0.16, 0.04, len, lp, t), t, len + 0.1, 'bandpass', DEG[d], 6);
    });
    return notes * beat + (notes === 8 ? 0.8 : 0);
}
/* the one loud sound */
export function sting(v = 1) {
    if (!ctx) return; const t = T();
    for (const f of [233, 247, 311, 466, 494, 932, 988]) { const o = osc('sawtooth', f * 1.5, env(0.1 * v, 0.008, 1.3, master, t), t, 1.5); o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 1.3); }
    noise(env(0.5 * v, 0.004, 0.7, master, t), t, 0.9, 'highpass', 1800); osc('sine', 70, env(0.9 * v, 0.004, 0.9, master, t), t, 1).frequency.exponentialRampToValueAtTime(28, t + 0.8);
}
/* clock hands dragged over glass */
export function scrape(d = 1.8, p0 = -0.5, p1 = 0.5) { if (!ctx) return; tell('scrape', p0); const t = T(), n = pan(p0, master); n.pan.linearRampToValueAtTime(p1, t + d); for (const f of [2300, 3150, 4020]) { const b = noise(env(0.16, 0.25, d, n, t), t, d + 0.3, 'bandpass', f, 26); b.frequency.linearRampToValueAtTime(f * 1.22, t + d); } }
/* the rush before something */
export function riser(d = 1.2, v = 0.4) { if (!ctx) return; const t = T(), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d); g.gain.setValueAtTime(0.0001, t + d + 0.01); g.connect(master); const b = noise(g, t, d + 0.05, 'bandpass', 250, 1); b.frequency.exponentialRampToValueAtTime(3200, t + d); }
export function doorSlam(v = 0.9) { if (!ctx) return; tell('slam', 0); knock(0, Math.min(v, 1) * 0.999, true); const t = T(); noise(env(v * 0.7, 0.002, 0.45, master, t), t, 0.6, 'lowpass', 420); osc('sine', 52, env(v, 0.003, 0.5, master, t), t, 0.6); }

/* the voices: a line on the screen is spoken if voices.json has it (numbers in it are # when the voice does not say them).
   Returns how long it takes. One voice at a time: a new line cuts the old one off. */
let mouth = null, turn = 0; export function quiet() { turn++; if (mouth && mouth.end - T() > 0.25) spoken.push(`cut ${mouth.name} ${(mouth.end - T()).toFixed(1)}s early`); mouth?.g.gain.setTargetAtTime(0, T(), 0.03); mouth?.s.stop(T() + 0.2); mouth = null; }
export function speak(zh) {
    const name = SPOKEN.get(zh) ?? SPOKEN.get(zh.replace(/\d+/g, '#')); if (!ctx || !name) return 0; quiet(); const mine = turn;
    (async () => { const b = (buf[name] ??= await ctx.decodeAudioData(await (await fetch(clips[`./voice/${name}.mp3`])).arrayBuffer())); if (mine !== turn) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 0.95; s.connect(g).connect(master); s.start(); mouth = { s, g, name, end: T() + b.duration }; spoken.push(name); })().catch((e) => console.error('voice', name, e));
    return LENGTHS[name];
}
export const spoken = []; /* for the tests */
let whistled = 0; export const whistling = () => !!ctx && T() < whistled;

/* one background at a time, fading into the next: the station, the snow, the workshop (none) */
let bed = null; export function ambience(name, v = 0.25) { if (!ctx || bed?.name === name) return; const t = T(); if (bed) { const b = bed; b.g.gain.setTargetAtTime(0, t, 0.6); b.s.stop(t + 4); } bed = null; if (!name || !buf[name]) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v, t, 0.9); s.connect(g).connect(world); s.start(); bed = { name, s, g }; }
/* music you can slow down until it is wrong */
export function music(name, v = 0.5) { const none = { rate() {}, stop() {} }; if (!ctx || !buf[name]) return none; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.loop = true; g.gain.setValueAtTime(0, T()); g.gain.setTargetAtTime(v, T(), 0.5); s.connect(g).connect(master); s.start(); return { rate(r, d = 3) { s.playbackRate.setTargetAtTime(r, T(), d / 3); }, stop(d = 1) { g.gain.setTargetAtTime(0, T(), d / 3); s.stop(T() + d * 2.5); } }; }
/* Clara's song on the music box of Floor 3, all eight notes. Returns its length */
export function song(beat = 0.62, v = 0.5, notes = 8) { if (!ctx || !buf.boxG6) return notes * beat; const N = [79, 83, 86, 88, 86, 83, 81, 79]; N.slice(0, notes).forEach((m, i) => { const t = T() + 0.05 + i * beat, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf.boxG6; s.playbackRate.value = 2 ** ((m - 91) / 12); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + beat * (i === 7 ? 3 : 1.7), 0.25); s.connect(g).connect(master); s.start(t); s.stop(t + beat * 4 + 1); }); return notes * beat + beat * 2; }
export function buzz(v = 0.2) { if (!ctx) return; const t = T(); osc('sawtooth', 100, env(v * 0.5, 0.005, 0.12, world, t), t, 0.16); noise(env(v * 0.4, 0.002, 0.06, world, t), t, 0.08, 'highpass', 4000); }
export function breath(v = 0.14, p = 0) { if (!ctx) return; const t = T(), b = noise(env(v, 0.7, 1.1, pan(p, master), t), t, 2, 'bandpass', 620, 1.2); b.frequency.linearRampToValueAtTime(380, t + 1.8); }
