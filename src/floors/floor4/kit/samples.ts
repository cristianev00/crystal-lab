/* samples.ts  -  Floor 4's recorded sounds (src/floors/floor4/media, generated with ElevenLabs for this project; see
   its LICENSE.txt): the announcer, the station names, the train, the gate, the hall and platform ambience, the music.

   Only this floor's build inlines them: the glob below lives inside src/floors/floor4, which only Floor 4's entry
   imports, so Floors 1-3 do not grow (test/e2e/media.spec.ts checks both).

   - Nothing is fetched or decoded before the student's first click or key (browsers forbid sound before it), and then
     only what a room asks for (prefetch, setBed, setMusic), one file at a time, so the page never stalls.
   - play() returns null when the sample is not decoded yet (it starts decoding it): the caller then plays its sound
     made in code (kit/sound.ts), so nothing is ever missing, only plainer.
   - #calm (the tests' and screenshots' mode) plays none of them: the floor sounds exactly as it did before them.
   - Everything goes through the engine's main volume (engine/audio/sound.ts audioOut), so the 声音 switch silences
     it; one-shots also check soundOn() and do not start while it is off.
   - The ambience bed and the music loop on their own channels and carry on from room to room; a voice with duck: true
     lowers the music while it speaks.
   QA: window.__FLOOR4_AUDIO__() says what is decoded, what played and when, and any decode error or missing name. */
import { audioOut, soundOn } from '../../../engine/audio/sound.ts';
import { isCalm } from '../../../engine/flags.ts';
import { useFilmSound } from './filmSound.ts';
import { levelOf } from './sampleNames.ts';

const files = import.meta.glob<string>('../media/*.mp3', { eager: true, query: '?url', import: 'default' });
const URLS = new Map<string, string>(
    Object.entries(files).map(([p, url]) => [(p.split('/').pop() as string).replace(/\.mp3$/, ''), url]),
);

const activated = (): boolean => {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    return ua ? ua.hasBeenActive : true;
};
const enabled = (): boolean => !isCalm() && activated();

interface Buses {
    ctx: AudioContext;
    /* one-shots */
    fx: GainNode;
    /* the ambience bed */
    bed: GainNode;
    /* music (the rooms' loop and the finale's cue): ducked under announcements */
    music: GainNode;
}
let buses: Buses | null = null;
function bus(): Buses | null {
    if (!enabled()) return null;
    let a: { ctx: AudioContext; out: GainNode } | null = null;
    try {
        a = audioOut();
    } catch {
        a = null;
    }
    if (!a) return null;
    if (!buses || buses.ctx !== a.ctx) {
        const make = () => {
            const g = (a as { ctx: AudioContext }).ctx.createGain();
            g.connect((a as { out: GainNode }).out);
            return g;
        };
        buses = { ctx: a.ctx, fx: make(), bed: make(), music: make() };
    }
    return buses;
}

/* ---------------- decoding: on demand, one at a time ---------------- */

const buffers = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<AudioBuffer | null>>();
/* asked for before the first click: decoded then */
const later = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();
const qa = {
    played: [] as { name: string; at: number }[],
    errors: [] as string[],
    missing: [] as string[],
};
const since = (): number => Math.round(performance.now()) / 1000;

function load(name: string): Promise<AudioBuffer | null> {
    const have = buffers.get(name);
    if (have) return Promise.resolve(have);
    const going = loading.get(name);
    if (going) return going;
    const url = URLS.get(name);
    if (!url) {
        if (!qa.missing.includes(name)) qa.missing.push(name);
        return Promise.resolve(null);
    }
    const b = bus();
    if (!b) {
        later.add(name);
        return Promise.resolve(null);
    }
    const job = queue.then(async () => {
        try {
            const data = await (await fetch(url)).arrayBuffer();
            const buffer = await new Promise<AudioBuffer>((ok, fail) => b.ctx.decodeAudioData(data, ok, fail));
            buffers.set(name, buffer);
            return buffer;
        } catch (e) {
            qa.errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`);
            return null;
        }
    });
    queue = job;
    loading.set(name, job);
    return job;
}

/* decode these now (or right after the first click), so they are ready when the room needs them */
export function prefetch(...names: string[]): void {
    for (const n of names) load(n);
}

export const hasSample = (name: string): boolean => URLS.has(name);
export const ready = (name: string): boolean => buffers.has(name);

/* For the sounds kit/spook.ts builds from the recordings (reversed, slowed, placed behind you, in a long echo): the
   decoded buffer (null until it is decoded: decoding starts) and the effects channel, both null when sound is off or
   in #calm. */
export function sampleBuffer(name: string): AudioBuffer | null {
    if (!soundOn() || !hasSample(name)) return null;
    const have = buffers.get(name);
    if (have) return have;
    load(name);
    return null;
}
export function fxChannel(): { ctx: AudioContext; fx: GainNode } | null {
    if (!soundOn()) return null;
    const b = bus();
    return b ? { ctx: b.ctx, fx: b.fx } : null;
}
/* a scare's hush: the ambience bed and the music fall to k of their level (1: back), over about `seconds` */
export function hush(k: number, seconds = 0.6): void {
    const b = buses;
    if (!b) return;
    const now = b.ctx.currentTime;
    for (const g of [b.bed, b.music]) {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(Math.max(0, k), now, Math.max(0.01, seconds / 3));
    }
}
export function noteSpook(name: string): void {
    qa.played.push({ name, at: since() });
}

/* ---------------- one-shots ---------------- */

/* how a voice sounds in the station: radio = the broken platform speaker (thin, a little echo); hall = the station's
   loudspeaker down the hall (echo); soft = a soft voice far off in the hall (dull, a short echo) */
export type Speaker = 'radio' | 'hall' | 'soft';
const SPEAKER: Record<Speaker, { hp: number; lp: number; delay: number; feedback: number; wet: number }> = {
    radio: { hp: 420, lp: 2900, delay: 0.19, feedback: 0.32, wet: 0.3 },
    hall: { hp: 170, lp: 5200, delay: 0.23, feedback: 0.3, wet: 0.28 },
    soft: { hp: 90, lp: 4200, delay: 0.17, feedback: 0.22, wet: 0.24 },
};

export interface PlayOptions {
    volume?: number;
    delay?: number;
    /* start this many seconds into the sample */
    offset?: number;
    rate?: number;
    /* a group to stop together (stopTag), e.g. the finale's */
    tag?: string;
    speaker?: Speaker;
    /* lower the music while it plays (announcements) */
    duck?: boolean;
    /* play on the music channel (ducked with it) instead of the effects channel */
    music?: boolean;
    fadeIn?: number;
}

export interface Playing {
    name: string;
    /* seconds from now until it ends */
    left(): number;
    stop(fade?: number): void;
}

const live = new Set<{ tag?: string; p: Playing }>();
let ducks = 0;

function duck(b: Buses, at: number, seconds: number): void {
    ducks++;
    b.music.gain.setTargetAtTime(0.4, at, 0.08);
    setTimeout(
        () => {
            ducks = Math.max(0, ducks - 1);
            if (!ducks) b.music.gain.setTargetAtTime(1, b.ctx.currentTime, 0.45);
        },
        Math.max(0, at - b.ctx.currentTime + seconds) * 1000,
    );
}

/* play a sample once. null when it is not decoded yet (decoding starts), sound is off, or #calm: play the code-made
   sound instead */
export function play(name: string, o: PlayOptions = {}): Playing | null {
    if (!hasSample(name)) {
        if (!qa.missing.includes(name)) qa.missing.push(name);
        return null;
    }
    if (!soundOn()) return null;
    const b = bus();
    if (!b) return null;
    const buffer = buffers.get(name);
    if (!buffer) {
        load(name);
        return null;
    }
    const { ctx } = b;
    const { volume = 1, delay = 0, offset = 0, rate = 1, tag, speaker, fadeIn = 0 } = o;
    const at = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const level = levelOf(name) * volume;
    const g = ctx.createGain();
    if (fadeIn > 0) {
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(level, at + fadeIn);
    } else g.gain.value = level;
    const dest = o.music ? b.music : b.fx;
    const extra: AudioNode[] = [];
    if (speaker) {
        const s = SPEAKER[speaker];
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = s.hp;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = s.lp;
        const echo = ctx.createDelay(1);
        echo.delayTime.value = s.delay;
        const fb = ctx.createGain();
        fb.gain.value = s.feedback;
        const dull = ctx.createBiquadFilter();
        dull.type = 'lowpass';
        dull.frequency.value = Math.min(s.lp, 2400);
        const wet = ctx.createGain();
        wet.gain.value = s.wet;
        src.connect(hp).connect(lp).connect(g);
        g.connect(dest);
        g.connect(echo);
        echo.connect(dull).connect(fb).connect(echo);
        dull.connect(wet).connect(dest);
        extra.push(hp, lp, echo, fb, dull, wet);
    } else src.connect(g).connect(dest);
    const start = Math.min(Math.max(0, offset), Math.max(0, buffer.duration - 0.05));
    src.start(at, start);
    const length = (buffer.duration - start) / rate;
    const endsAt = at + length;
    if (o.duck) duck(b, at, length);
    qa.played.push({ name, at: since() + delay });
    const entry: { tag?: string; p: Playing } = {
        tag,
        p: {
            name,
            left: () => Math.max(0, endsAt - ctx.currentTime),
            stop(fade = 0.3) {
                const now = ctx.currentTime;
                try {
                    g.gain.cancelScheduledValues(now);
                    g.gain.setValueAtTime(g.gain.value, now);
                    g.gain.setTargetAtTime(0, now, Math.max(0.01, fade / 3));
                    src.stop(now + fade + 0.05);
                } catch {
                    /* already stopped */
                }
            },
        },
    };
    live.add(entry);
    src.onended = () => {
        live.delete(entry);
        /* the echo rings on a little after the sample ends */
        setTimeout(() => {
            g.disconnect();
            for (const n of extra) n.disconnect();
        }, 2500);
    };
    return entry.p;
}

/* fade out and stop every sample of a group (the finale's, when it is skipped or the room is left) */
export function stopTag(tag: string, fade = 0.5): void {
    for (const e of [...live]) {
        if (e.tag !== tag) continue;
        e.p.stop(fade);
        live.delete(e);
    }
}

/* ---------------- the loops: the ambience bed and the music ---------------- */

interface Loop {
    name: string;
    src: AudioBufferSourceNode;
    gain: GainNode;
}
const loops: Record<'bed' | 'music', { now: Loop | null; wanted: string | null }> = {
    bed: { now: null, wanted: null },
    music: { now: null, wanted: null },
};

/* where the sound starts and ends in a decoded MP3 (a decoder that keeps the encoder's padding leaves a few ms of
   digital silence at either end; the loops are noise or music, never silent, so this finds the loop points) */
function bounds(buffer: AudioBuffer): [number, number] {
    const d = buffer.getChannelData(0);
    const n = d.length;
    const far = Math.min(n, 8192);
    let a = 0;
    while (a < far && Math.abs(d[a] as number) < 1e-4) a++;
    let z = n - 1;
    while (z > n - far && Math.abs(d[z] as number) < 1e-4) z--;
    /* a few quiet samples are only the wave crossing zero; padding is hundreds (Chrome trims it: then this is a no-op) */
    if (a < 64) a = 0;
    if (n - 1 - z < 64) z = n - 1;
    if (a >= z) return [0, buffer.duration];
    return [a / buffer.sampleRate, (z + 1) / buffer.sampleRate];
}

function applyLoop(kind: 'bed' | 'music'): void {
    const slot = loops[kind];
    const b = bus();
    if (!b) return;
    const want = slot.wanted;
    if (slot.now && slot.now.name === want) return;
    if (slot.now) {
        const old = slot.now;
        old.gain.gain.cancelScheduledValues(b.ctx.currentTime);
        old.gain.gain.setTargetAtTime(0, b.ctx.currentTime, 0.9);
        setTimeout(() => {
            try {
                old.src.stop();
            } catch {
                /* already stopped */
            }
            old.gain.disconnect();
        }, 5000);
        slot.now = null;
    }
    if (!want) return;
    const buffer = buffers.get(want);
    if (!buffer) {
        load(want).then((ok) => {
            if (ok && slot.wanted === want) applyLoop(kind);
        });
        return;
    }
    const src = b.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true; /* the loops were cut and crossfaded to be seamless (scripts/assets/floor4-audio.ts) */
    const [from, to] = bounds(buffer);
    src.loopStart = from;
    src.loopEnd = to;
    const gain = b.ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(kind === 'bed' ? b.bed : b.music);
    src.start(b.ctx.currentTime, from);
    gain.gain.setTargetAtTime(levelOf(want), b.ctx.currentTime, kind === 'bed' ? 1.2 : 1.6); /* fades in slowly */
    slot.now = { name: want, src, gain };
    qa.played.push({ name: want, at: since() });
}

/* the room's ambience bed and music (null: none). They carry on when the next room wants the same. */
export function setBed(name: string | null): void {
    loops.bed.wanted = name;
    applyLoop('bed');
}
export function setMusic(name: string | null): void {
    loops.music.wanted = name;
    applyLoop('music');
}
/* is a recorded ambience playing now? (the tubes' hum made in code then stays quieter: the bed has its own hum) */
export const bedPlaying = (): boolean => !!loops.bed.now;

/* the first click or key: decode what was asked for so far and start the loops */
function wake(): void {
    if (!enabled()) return;
    for (const n of [...later]) {
        later.delete(n);
        load(n);
    }
    applyLoop('bed');
    applyLoop('music');
}
window.addEventListener('pointerdown', wake);
window.addEventListener('keydown', wake);

/* the films' sound beds (kit/reel.ts) play through here */
useFilmSound({ prefetch, play });

(window as unknown as { __FLOOR4_AUDIO__: unknown }).__FLOOR4_AUDIO__ = () => ({
    enabled: enabled(),
    files: [...URLS.keys()].sort(),
    decoded: [...buffers.keys()].sort(),
    durations: Object.fromEntries([...buffers].map(([n, buf]) => [n, +buf.duration.toFixed(3)])),
    played: qa.played.slice(),
    errors: qa.errors.slice(),
    missing: qa.missing.slice(),
    bed: loops.bed.now?.name ?? null,
    music: loops.music.now?.name ?? null,
    ducked: ducks > 0,
    /* one-shots playing now, with their group */
    live: [...live].filter((e) => e.p.left() > 0).map((e) => ({ name: e.p.name, tag: e.tag ?? null })),
});
