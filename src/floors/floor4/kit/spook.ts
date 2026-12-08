/* spook.ts  -  the sounds of Floor 4's frights, built with Web Audio from the floor's own recordings (kit/samples.ts,
   src/floors/floor4/media) and from noise: nothing new is inlined, no new dependency.

   - place():     a recording somewhere around you (an HRTF panner: behind you, far down the platform), through a dull
                  filter and a long tiled-hall echo (a convolver whose impulse response is made here from noise)
   - steps():     a child's footsteps coming up behind you (sfx-footsteps, slowed, placed behind and getting closer)
   - horn():      the far horn of a train in the tunnel when there is no train (the head of sfx-train-arrive, slowed,
                  muffled, in a very long echo)
   - backwards(): a recording reversed and slowed (the announcer's broken line read backwards: not words any more)
   - crackle():   the old PA crackling on (noise bursts through a thin band)
   - thump():     one low heartbeat-like thud in the chest (filtered noise, no tone)
   - swell():     the reversed rush before the jump scare (a recording reversed, rising)
   - hit():       the jump scare's hit: a low boom, the horn's blast and a short metal screech, at once
   Every function returns quietly when sound is off, in #calm, or before the first click; the callers never depend on
   a sound having played. Everything goes through samples.fxChannel(), so the 声音 switch silences it. */
import { levelOf, SAMPLE } from './sampleNames.ts';
import * as samples from './samples.ts';

type Ctx = AudioContext;

/* ---------------------------------------------------------------- shared nodes */

let irCache: { ctx: Ctx; seconds: number; buf: AudioBuffer }[] = [];
/* a tiled hall: dense noise with an exponential tail, a little darker as it goes (two channels, decorrelated) */
function hallIR(ctx: Ctx, seconds: number): AudioBuffer {
    const have = irCache.find((c) => c.ctx === ctx && c.seconds === seconds);
    if (have) return have.buf;
    const n = Math.round(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let low = 0;
        for (let i = 0; i < n; i++) {
            const t = i / n;
            const env = (1 - t) ** 2.6 * Math.exp(-t * 3.2);
            const w = Math.random() * 2 - 1;
            low += (w - low) * (0.55 - 0.45 * t); /* darker towards the tail */
            d[i] = low * env * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1);
        }
    }
    irCache = [...irCache.filter((c) => c.ctx === ctx), { ctx, seconds, buf }].slice(-3);
    return buf;
}

const reversed = new WeakMap<AudioBuffer, AudioBuffer>();
function reverseOf(ctx: Ctx, b: AudioBuffer): AudioBuffer {
    const have = reversed.get(b);
    if (have) return have;
    const r = ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate);
    for (let ch = 0; ch < b.numberOfChannels; ch++) {
        const src = b.getChannelData(ch);
        const dst = r.getChannelData(ch);
        for (let i = 0, n = src.length; i < n; i++) dst[i] = src[n - 1 - i] as number;
    }
    reversed.set(b, r);
    return r;
}

let noiseBuf: AudioBuffer | null = null;
function noise(ctx: Ctx): AudioBuffer {
    if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
    const n = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
}

/* ---------------------------------------------------------------- placing a recording */

export interface PlaceOptions {
    volume?: number;
    delay?: number;
    offset?: number;
    /* play only this many seconds (fading out over the last 0.4) */
    length?: number;
    rate?: number;
    reverse?: boolean;
    /* low-pass cut-off in Hz (default: none) */
    dull?: number;
    /* the echo's share (0 dry … 1 all echo) and length */
    wet?: number;
    hall?: number;
    /* where it is, in metres around your head (x right, y up, z behind you); moves to `to` over its length */
    at?: [number, number, number];
    to?: [number, number, number];
    fadeIn?: number;
    /* seconds of fade at the end (default 0.4; 0.02: cut, as a swell into a hit) */
    fadeOut?: number;
}

export interface Placed {
    stop(fade?: number): void;
}

/* play a recording through the spook chain; null when it could not (not decoded yet, sound off, #calm) */
export function place(name: string, o: PlaceOptions = {}): Placed | null {
    const io = samples.fxChannel();
    const raw = samples.sampleBuffer(name);
    if (!io || !raw) return null;
    const { ctx, fx } = io;
    const buffer = o.reverse ? reverseOf(ctx, raw) : raw;
    const rate = o.rate ?? 1;
    const at = ctx.currentTime + (o.delay ?? 0);
    const offset = Math.min(Math.max(0, o.offset ?? 0), Math.max(0, buffer.duration - 0.05));
    const length = Math.min(o.length ?? Number.POSITIVE_INFINITY, (buffer.duration - offset) / rate);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const level = (o.volume ?? 1) * levelOf(name);
    const g = ctx.createGain();
    const fadeIn = o.fadeIn ?? 0.02;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + fadeIn);
    if (Number.isFinite(length)) {
        g.gain.setValueAtTime(level, at + Math.max(fadeIn, length - (o.fadeOut ?? 0.4)));
        g.gain.linearRampToValueAtTime(0, at + length);
    }
    let head: AudioNode = src;
    const chain: AudioNode[] = [g];
    if (o.dull) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = o.dull;
        head.connect(lp);
        head = lp;
        chain.push(lp);
    }
    head.connect(g);
    let out: AudioNode = g;
    if (o.at) {
        const p = ctx.createPanner();
        p.panningModel = 'HRTF';
        p.distanceModel = 'inverse';
        p.refDistance = 1.2;
        p.rolloffFactor = 0.9;
        const [x, y, z] = o.at;
        p.positionX.setValueAtTime(x, at);
        p.positionY.setValueAtTime(y, at);
        p.positionZ.setValueAtTime(z, at);
        if (o.to && Number.isFinite(length)) {
            const [x2, y2, z2] = o.to;
            p.positionX.linearRampToValueAtTime(x2, at + length);
            p.positionY.linearRampToValueAtTime(y2, at + length);
            p.positionZ.linearRampToValueAtTime(z2, at + length);
        }
        out.connect(p);
        out = p;
        chain.push(p);
    }
    out.connect(fx);
    const wet = o.wet ?? 0;
    if (wet > 0) {
        const conv = ctx.createConvolver();
        conv.buffer = hallIR(ctx, o.hall ?? 2.6);
        const wg = ctx.createGain();
        wg.gain.value = wet * 1.6;
        out.connect(conv).connect(wg).connect(fx);
        chain.push(conv, wg);
    }
    src.start(at, offset);
    if (Number.isFinite(length)) src.stop(at + length + 0.05);
    samples.noteSpook(`${name}${o.reverse ? ' (reversed)' : ''}`);
    src.onended = () => {
        setTimeout(
            () => {
                for (const n of chain) n.disconnect();
            },
            ((o.hall ?? 2.6) + 0.5) * 1000,
        );
    };
    return {
        stop(fade = 0.3) {
            const now = ctx.currentTime;
            try {
                g.gain.cancelScheduledValues(now);
                g.gain.setValueAtTime(g.gain.value, now);
                g.gain.linearRampToValueAtTime(0, now + fade);
                src.stop(now + fade + 0.05);
            } catch {
                /* already stopped */
            }
        },
    };
}

/* ---------------------------------------------------------------- noise-made pieces */

function burst(
    ctx: Ctx,
    dest: AudioNode,
    at: number,
    o: { type: BiquadFilterType; freq: number; q: number; gain: number; attack?: number; decay: number; to?: number },
): void {
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = o.type;
    f.frequency.setValueAtTime(o.freq, at);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + o.decay);
    f.Q.value = o.q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(o.gain, at + (o.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.decay);
    src.connect(f).connect(g).connect(dest);
    src.start(at, Math.random() * 1.5);
    src.stop(at + o.decay + 0.05);
}

/* one low thud, felt more than heard (a heartbeat: call twice, 0.28 s apart) */
export function thump({ volume = 1, delay = 0 }: { volume?: number; delay?: number } = {}): void {
    const io = samples.fxChannel();
    if (!io) return;
    const at = io.ctx.currentTime + delay;
    burst(io.ctx, io.fx, at, { type: 'lowpass', freq: 70, q: 1.2, gain: 0.9 * volume, attack: 0.012, decay: 0.32 });
    burst(io.ctx, io.fx, at, { type: 'lowpass', freq: 160, q: 0.7, gain: 0.25 * volume, attack: 0.006, decay: 0.12 });
}

/* the station's old PA clicking on and crackling (about `seconds` long) */
export function crackle({
    volume = 1,
    delay = 0,
    seconds = 1.2,
}: {
    volume?: number;
    delay?: number;
    seconds?: number;
} = {}): void {
    const io = samples.fxChannel();
    if (!io) return;
    const t0 = io.ctx.currentTime + delay;
    burst(io.ctx, io.fx, t0, { type: 'bandpass', freq: 900, q: 0.9, gain: 0.35 * volume, decay: 0.07 });
    const n = Math.round(seconds * 26);
    for (let k = 0; k < n; k++) {
        const at = t0 + 0.05 + (k / n) * seconds + Math.random() * 0.03;
        burst(io.ctx, io.fx, at, {
            type: 'bandpass',
            freq: 1400 + Math.random() * 1800,
            q: 2.5,
            gain: (0.04 + Math.random() * 0.08) * volume,
            decay: 0.01 + Math.random() * 0.03,
        });
    }
    /* the hiss of the line under it */
    burst(io.ctx, io.fx, t0 + 0.04, {
        type: 'bandpass',
        freq: 2600,
        q: 0.6,
        gain: 0.05 * volume,
        attack: 0.05,
        decay: seconds,
    });
}

/* ---------------------------------------------------------------- the frights' sounds */

/* a child's slow footsteps coming up behind you, from about 6 m to 1.5 m; false if the recording is not ready */
export function steps({
    volume = 1,
    delay = 0,
    side = 0.6,
}: {
    volume?: number;
    delay?: number;
    side?: number;
} = {}): boolean {
    return !!place(SAMPLE.footsteps, {
        volume: 1.5 * volume,
        delay,
        rate: 0.9,
        dull: 3200,
        wet: 0.35,
        hall: 2.2,
        at: [side * 2.2, -0.6, 6.5],
        to: [side * 0.6, -0.4, 1.4],
        fadeIn: 0.6,
    });
}

/* the far horn of a train in the tunnel, when there is no train */
export function horn({ volume = 1, delay = 0 }: { volume?: number; delay?: number } = {}): boolean {
    return !!place(SAMPLE.trainArrive, {
        volume: 0.9 * volume,
        delay,
        offset: 0,
        length: 2.6,
        rate: 0.8,
        dull: 1100,
        wet: 0.75,
        hall: 4.5,
        at: [-6, 0, -14],
        fadeIn: 0.3,
    });
}

/* a recording read backwards, slowed and far off (the broken announcement: not words any more) */
export function backwards(
    name: string,
    {
        volume = 1,
        delay = 0,
        rate = 0.78,
        length,
    }: { volume?: number; delay?: number; rate?: number; length?: number } = {},
): boolean {
    return !!place(name, { volume, delay, rate, reverse: true, dull: 2600, wet: 0.55, hall: 3.2, length, fadeIn: 0.4 });
}

/* the rush before the hit, `seconds` long: the train's rumble rising out of nothing (sfx-train-arrive 1.0 s on, where it
   grows from -46 to -13 dB), and over its last 1.25 s the horn read backwards, slowed, swelling into the hit */
export function swell({
    volume = 1,
    delay = 0,
    seconds = 2.2,
}: {
    volume?: number;
    delay?: number;
    seconds?: number;
} = {}): boolean {
    const a = place(SAMPLE.trainArrive, {
        volume: 1.2 * volume,
        delay,
        offset: 1.0,
        length: seconds,
        dull: 700,
        wet: 0.45,
        hall: 2.4,
        fadeIn: seconds * 0.6,
        fadeOut: 0.05,
    });
    const tail = Math.min(1.25, seconds);
    place(SAMPLE.trainArrive, {
        volume: 1.0 * volume,
        delay: delay + seconds - tail,
        reverse: true,
        offset: 8 - 0.75,
        rate: 0.6,
        length: tail,
        wet: 0.3,
        fadeIn: tail * 0.9,
        fadeOut: 0.02,
    });
    return !!a;
}

/* the hit of the jump scare: a low boom, a short metal screech and the horn, all at once */
export function hit({ volume = 1, delay = 0 }: { volume?: number; delay?: number } = {}): void {
    const io = samples.fxChannel();
    if (!io) return;
    const at = io.ctx.currentTime + delay;
    burst(io.ctx, io.fx, at, {
        type: 'lowpass',
        freq: 110,
        q: 0.8,
        gain: 1.4 * volume,
        attack: 0.004,
        decay: 1.1,
        to: 40,
    });
    burst(io.ctx, io.fx, at, {
        type: 'bandpass',
        freq: 3600,
        q: 9,
        gain: 0.22 * volume,
        attack: 0.01,
        decay: 0.55,
        to: 2400,
    });
    burst(io.ctx, io.fx, at, { type: 'highpass', freq: 1800, q: 0.7, gain: 0.3 * volume, attack: 0.002, decay: 0.18 });
    place(SAMPLE.trainArrive, {
        volume: 1.5 * volume,
        delay,
        offset: 0.02,
        length: 0.9,
        rate: 0.94,
        wet: 0.5,
        hall: 3,
        fadeIn: 0.005,
    });
}
