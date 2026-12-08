/* sound.ts  -  event sounds and room ambience.
   Event sounds: short CC0 samples from Kenney's audio packs (src/sounds, KENNEY-AUDIO-LICENSE.txt)
   and BigSoundBank recordings (BIGSOUNDBANK-LICENSE.txt): bulbs, and for Floor 2 a real church bell, a grandfather
   clock, coins, a chain hoist, footsteps on wood, a page, an iron door, and the ghost's whisper,
   inlined into the single HTML file. No generated beeps: if a sample is not ready yet, nothing plays.
   Ambience: filtered noise generated live (room tone, wind, lift motor) plus a few quiet samples
   (the clock's tick-tock, a far-off creak in the vault). No pure tones, so nothing whines or beeps.
   Browsers only allow sound after a click, so everything starts on the first click on the page. */

import type { SoundOptions } from '../contract.ts';

const urls = import.meta.glob<string>('../../sounds/*.mp3', { eager: true, query: '?url', import: 'default' });

let on = true;
let audio: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<string, AudioBuffer>();
let loading: Promise<unknown> | null = null;

/* how loud each sample plays (they are recorded at different levels) */
const LEVEL: Record<string, number> = {
    key: 0.45,
    tick: 0.4,
    tock: 0.4,
    buzz: 0.75,
    win: 0.5,
    bulb1: 0.6,
    bulb2: 0.6,
    bulb3: 0.6,
    doorOpen: 0.7,
    latch: 0.7,
    creak: 0.55,
    creakFar: 0.5,
    click: 0.6,
    crack: 0.7,
    shatter: 0.8,
    clank: 0.6,
    thud: 0.7,
    bell: 0.45,
    liftDoor: 0.6,
    /* Floor 2 (BigSoundBank) */
    towerBell: 0.55,
    tickReal: 0.5,
    tockReal: 0.5,
    chime: 0.45,
    coinDrop: 0.5,
    coinDrop2: 0.5,
    coinDrop3: 0.5,
    chain: 0.45,
    ratchet: 0.5,
    step1: 0.5,
    step2: 0.5,
    step3: 0.5,
    squeak: 0.4,
    page: 0.5,
    ironDoor: 0.55,
    whisper: 0.35,
    wail: 0.25,
    musicRooms: 0.32,
    musicBonus: 0.34 /* OpenGameArt, CC0: quiet, under everything */,
};

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

function context(): AudioContext {
    if (!audio) {
        audio = new (window.AudioContext || (window as WebkitWindow).webkitAudioContext)();
        master = audio.createGain();
        master.gain.value = on ? 1 : 0;
        master.connect(audio.destination);
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
}

function loadSamples(): Promise<unknown> {
    if (loading) return loading;
    const ctx = context();
    loading = Promise.all(
        Object.entries(urls).map(async ([path, url]) => {
            const name = (path.split('/').pop() as string).replace(/\.mp3$/, '');
            try {
                const data = await (await fetch(url)).arrayBuffer();
                buffers.set(name, await new Promise<AudioBuffer>((ok, fail) => ctx.decodeAudioData(data, ok, fail)));
            } catch {
                /* that sound stays a tone */
            }
        }),
    );
    return loading;
}

export const soundOn = (): boolean => on;
/* For music made in code (Floor 3's instruments and voice): the audio context and the main volume, once sound is allowed. */
export function audioOut(): { ctx: AudioContext; out: GainNode } | null {
    try {
        context();
    } catch {
        return null;
    }
    return { ctx: audio as AudioContext, out: master as GainNode };
}
export const setSound = (value: unknown): void => {
    on = !!value;
    if (master && audio) master.gain.setTargetAtTime(on ? 1 : 0, audio.currentTime, 0.05);
};

function play(name: string, out: AudioNode, { volume = 1, rate = 1, delay = 0 }: SoundOptions = {}): void {
    const buffer = buffers.get(name);
    if (!buffer || !audio) return; /* not loaded yet: stay quiet rather than beep */
    const src = audio.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate * (0.96 + Math.random() * 0.08); /* a little variation, never the same twice */
    const gain = audio.createGain();
    gain.gain.value = (LEVEL[name] ?? 0.6) * volume;
    src.connect(gain).connect(out);
    src.start(audio.currentTime + delay);
}

/* Play one event sound. options: volume (0..1+), rate (pitch/speed), delay (seconds). */
export function sound(name: string, options?: SoundOptions): void {
    if (!on) return;
    try {
        context();
        loadSamples();
        /* 'spark': a real recording of a faulty bulb flashing (BigSoundBank, CC0), one of three at random */
        if (name === 'spark') name = `bulb${1 + Math.floor(Math.random() * 3)}`;
        if (name === 'cuckoo') {
            cuckoo(master as GainNode, options);
            return;
        }
        play(name, master as GainNode, options);
    } catch {
        /* no sound */
    }
}

/* The cuckoo's call, made the way a real cuckoo clock makes it: two little wooden pipes, each blown by a bellows,
   the high one then the low one ("cu-ckoo"), a breathy whistle a third apart. (No CC0 recording was available.) */
function cuckoo(out: AudioNode, { volume = 1, delay = 0 }: SoundOptions = {}): void {
    const ctx = audio as AudioContext;
    const t0 = ctx.currentTime + delay;
    const breath = noiseBuffer(ctx, 1, false);
    for (const [k, freq] of [
        [0, 784],
        [1, 659],
    ]) {
        /* G5, then E5 */
        const t = t0 + k * 0.34;
        const pipe = ctx.createOscillator();
        pipe.type = 'triangle';
        pipe.frequency.setValueAtTime(freq * 0.985, t);
        pipe.frequency.linearRampToValueAtTime(freq, t + 0.04); /* the bellows pushes the pitch up a little */
        const air = ctx.createBufferSource();
        air.buffer = breath;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = freq * 2;
        band.Q.value = 6;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(0.32 * volume, t + 0.025);
        env.gain.setValueAtTime(0.32 * volume, t + 0.2);
        env.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        const airGain = ctx.createGain();
        airGain.gain.value = 0.35;
        const body = ctx.createBiquadFilter(); /* a wooden pipe, not a pure tone */
        body.type = 'lowpass';
        body.frequency.value = freq * 3;
        pipe.connect(body).connect(env);
        air.connect(band).connect(airGain).connect(env);
        env.connect(out);
        pipe.start(t);
        pipe.stop(t + 0.32);
        air.start(t);
        air.stop(t + 0.32);
    }
}

/* ---------------- music ---------------- */
/* Floor 2 has quiet background music on its own channel: it keeps playing from room to room (it does not restart
   with every room) and crossfades when the track changes (the bonus room has its own). */
interface Track {
    name: string;
    src: AudioBufferSourceNode;
    gain: GainNode;
}
let music: Track | null = null; /* { name, src, gain } now playing */
let musicWanted: string | null = null;
function setMusicTrack(name: string | null): void {
    const ctx = audio as AudioContext;
    musicWanted = name;
    if (music && music.name === name) return;
    if (music) {
        const old = music;
        old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.9);
        setTimeout(() => {
            try {
                old.src.stop();
            } catch {
                /* already stopped */
            }
            old.gain.disconnect();
        }, 5000);
        music = null;
    }
    if (!name) return;
    const start = () => {
        if (musicWanted !== name || (music && music.name === name)) return;
        const buffer = buffers.get(name);
        if (!buffer) return;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true; /* the loops were made seamless */
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain).connect(master as GainNode);
        src.start();
        gain.gain.setTargetAtTime(LEVEL[name] ?? 0.3, ctx.currentTime, 1.6); /* fades in slowly */
        music = { name, src, gain };
    };
    if (buffers.has(name)) start();
    else loadSamples().then(start);
}

/* ---------------- ambience ---------------- */

interface Noise {
    src: AudioScheduledSourceNode;
    f?: BiquadFilterNode;
    g?: GainNode;
}
interface Ambience {
    bus: GainNode;
    nodes: Noise[];
    timers: ReturnType<typeof setTimeout>[];
}
let amb: Ambience | null = null; /* { nodes: [], timers: [] } of the current room */
let wanted = 'house';

function noiseBuffer(ctx: BaseAudioContext, seconds = 4, brown = true): AudioBuffer {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (brown) {
            last = (last + 0.02 * white) / 1.02;
            d[i] = last * 3.5;
        } else d[i] = white;
    }
    return buf;
}

interface NoiseOptions {
    brown?: boolean;
    type?: BiquadFilterType;
    freq?: number;
    q?: number;
    gain?: number;
}
function loopNoise(
    ctx: AudioContext,
    out: AudioNode,
    { brown = true, type = 'lowpass', freq = 400, q = 0.7, gain = 0.05 }: NoiseOptions,
): Required<Noise> & { src: AudioBufferSourceNode } {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 4, brown);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(out);
    src.start();
    return { src, f, g };
}

function stopAmbience(): void {
    if (!amb) return;
    const { bus, nodes, timers } = amb;
    for (const t of timers) {
        clearInterval(t);
        clearTimeout(t);
    }
    const now = (audio as AudioContext).currentTime;
    bus.gain.setTargetAtTime(0, now, 0.4);
    setTimeout(() => {
        for (const n of nodes) {
            try {
                n.src.stop();
            } catch {
                /* already stopped */
            }
        }
        bus.disconnect();
    }, 2000);
    amb = null;
}

function startAmbience(kind: string): void {
    const ctx = context();
    stopAmbience();
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(master as GainNode);
    bus.gain.setTargetAtTime(1, ctx.currentTime, 0.8); /* fade in */
    const nodes: Noise[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    /* every room of Floor 1: a low, dark room tone (filtered noise, no tones). Floor 2 has music instead, no hiss */
    const tower = kind.startsWith('tower');
    const hall = kind === 'hall'; /* Floor 3, the music room: silence, her humming and the old boards */
    setMusicTrack(kind === 'towerBonus' ? 'musicBonus' : tower ? 'musicRooms' : null);
    if (!tower && !hall) nodes.push(loopNoise(ctx, bus, { freq: 220, gain: 0.05 }));
    if (kind === 'house' || kind === 'clock')
        nodes.push(loopNoise(ctx, bus, { freq: 90, gain: 0.03 })); /* old house rumble */
    /* Floor 2, the clock tower: no air, no wind, no hiss: only the quiet music, a clock ticking and now and then a creak */
    if (tower || hall) {
        if (kind === 'towerClock' || kind === 'towerBonus') {
            /* a real grandfather clock ticking somewhere in the room */
            let k = 0;
            timers.push(
                setInterval(() => {
                    play(k++ % 2 ? 'tockReal' : 'tickReal', bus, { volume: 0.18 });
                }, 1000),
            );
        }
        const settle = () => {
            /* the old tower settles: a board, a far creak */
            play(Math.random() < 0.5 ? 'squeak' : 'creakFar', bus, { volume: 0.25, rate: 0.6 + Math.random() * 0.3 });
            timers.push(setTimeout(settle, 9000 + Math.random() * 9000));
        };
        timers.push(setTimeout(settle, 5000));
    }
    if (kind === 'clock') {
        /* the big clock: a soft wooden tick-tock every second */
        let k = 0;
        timers.push(
            setInterval(() => {
                play(k++ % 2 ? 'tock' : 'tick', bus, { volume: 0.3, rate: k % 2 ? 1.5 : 1.3 });
            }, 1000),
        );
    }
    if (kind === 'wind') {
        /* cold wind moaning past the frozen door */
        const w = loopNoise(ctx, bus, { brown: false, type: 'bandpass', freq: 500, q: 1.4, gain: 0.025 });
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.09;
        const depth = ctx.createGain();
        depth.gain.value = 260;
        lfo.connect(depth).connect(w.f.frequency);
        lfo.start();
        const lfo2 = ctx.createOscillator();
        lfo2.frequency.value = 0.13;
        const depth2 = ctx.createGain();
        depth2.gain.value = 0.015;
        lfo2.connect(depth2).connect(w.g.gain);
        lfo2.start();
        nodes.push(w, { src: lfo }, { src: lfo2 });
    }
    if (kind === 'basement') {
        /* now and then something old creaks in the dark */
        const creak = () => {
            play('creakFar', bus, { volume: 0.45, rate: 0.55 + Math.random() * 0.25 });
            timers.push(setTimeout(creak, 7000 + Math.random() * 8000));
        };
        timers.push(setTimeout(creak, 4000));
    }
    if (kind === 'lift') {
        /* the lift motor rumbles behind the wall */
        nodes.push(loopNoise(ctx, bus, { freq: 110, q: 2.5, gain: 0.05 }));
        nodes.push(loopNoise(ctx, bus, { brown: false, type: 'bandpass', freq: 180, q: 3, gain: 0.01 }));
    }
    amb = { bus, nodes, timers };
}

/* Set the ambience for the room on stage. It starts (or changes) once sound is allowed. */
export function setAmbience(kind = 'house'): void {
    wanted = kind;
    if (audio && audio.state !== 'suspended') startAmbience(kind);
}

/* The first click anywhere unlocks audio: load the samples and start the room ambience. */
function unlock(): void {
    try {
        context();
        loadSamples();
        startAmbience(wanted);
    } catch {
        /* no sound */
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
}
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

/* QA: what the sound system is doing (read by the browser checks, harmless in class) */
(window as unknown as { __SOUND_DIAGNOSTICS__: unknown }).__SOUND_DIAGNOSTICS__ = () => ({
    state: audio ? audio.state : 'not started',
    samples: [...buffers.keys()].sort(),
    expected: Object.keys(urls).length,
    ambience: amb ? wanted : null,
    music: music ? music.name : null,
    on,
});
