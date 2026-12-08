/* sound.ts  -  Floor 4's station sounds, made in code with Web Audio (nothing downloaded, nothing inlined):
   - clack():  one split-flap flap landing: a short, dry plastic tick over a soft thump
   - hum():    the fluorescent tubes (100 Hz mains hum and its overtone, as filtered noise, very quiet), for as long as
               the room is on stage; level() follows a flickering tube
   - chime():  the station's announcement chime, three soft bell notes far away down the hall, with its echo
   - buzz():   the crackle of a ballast when the lights falter
   - say():    a soft voice saying a station name (the browser's own Chinese voice when the PC has one, else silence:
               the subtitle carries the line either way)
   Everything goes through the engine's main volume (engine/audio/sound.ts audioOut), so the 声音 switch silences it.
   Nothing plays before the student's first click or key (browsers forbid it, and creating the audio context earlier
   only logs a warning). */
import { audioOut, soundOn } from '../../../engine/audio/sound.ts';

type Out = { ctx: AudioContext; out: GainNode };

const activated = (): boolean => {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    return ua ? ua.hasBeenActive : true;
};

function io(): Out | null {
    if (!soundOn() || !activated()) return null;
    try {
        return audioOut();
    } catch {
        return null;
    }
}

let noise: AudioBuffer | null = null;
function white(ctx: AudioContext): AudioBuffer {
    if (noise && noise.sampleRate === ctx.sampleRate) return noise;
    const len = ctx.sampleRate * 2;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noise;
}

/* a short burst of filtered noise with a fast attack and an exponential fall */
function burst(
    a: Out,
    dest: AudioNode,
    at: number,
    { type, freq, q, gain, decay }: { type: BiquadFilterType; freq: number; q: number; gain: number; decay: number },
): void {
    const src = a.ctx.createBufferSource();
    src.buffer = white(a.ctx);
    const f = a.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    src.connect(f).connect(g).connect(dest);
    src.start(at, Math.random() * 1.5);
    src.stop(at + decay + 0.02);
}

let lastClack = 0;
/* one flap landing; pitch varies a little so a row clacking round sounds mechanical, not looped */
export function clack({ volume = 1, delay = 0 }: { volume?: number; delay?: number } = {}): void {
    const a = io();
    if (!a) return;
    const at = a.ctx.currentTime + delay;
    if (delay === 0 && at - lastClack < 0.016) return; /* a whole row lands at once: a few clacks are enough */
    lastClack = at;
    const p = 0.9 + Math.random() * 0.25;
    const v = 0.55 * volume;
    burst(a, a.out, at, { type: 'bandpass', freq: 2300 * p, q: 1.3, gain: 0.32 * v, decay: 0.028 });
    burst(a, a.out, at, { type: 'lowpass', freq: 420 * p, q: 0.8, gain: 0.5 * v, decay: 0.05 });
    burst(a, a.out, at + 0.011, { type: 'highpass', freq: 3800, q: 0.7, gain: 0.08 * v, decay: 0.014 });
}

/* the crackle of a ballast when the lights falter */
export function buzz({ volume = 1, delay = 0 }: { volume?: number; delay?: number } = {}): void {
    const a = io();
    if (!a) return;
    const at = a.ctx.currentTime + delay;
    burst(a, a.out, at, { type: 'bandpass', freq: 120, q: 3, gain: 0.25 * volume, decay: 0.22 });
    for (let k = 0; k < 4; k++)
        burst(a, a.out, at + Math.random() * 0.18, {
            type: 'highpass',
            freq: 2500,
            q: 0.7,
            gain: 0.05 * volume,
            decay: 0.012,
        });
}

/* the tubes' hum while the room is on stage. Returns stop() and level(k) (0..1, a flickering tube's light). */
export function hum(volume = 1): { stop(): void; level(k: number): void } {
    let parts: { src: AudioBufferSourceNode; bus: GainNode; ctx: AudioContext } | null = null;
    let wanted = 1;
    const start = () => {
        const a = io();
        if (!a || parts) return;
        const bus = a.ctx.createGain();
        bus.gain.value = 0;
        bus.gain.setTargetAtTime(volume * wanted, a.ctx.currentTime, 1.2);
        bus.connect(a.out);
        const src = a.ctx.createBufferSource();
        src.buffer = white(a.ctx);
        src.loop = true;
        for (const [freq, q, gain] of [
            [100, 30, 0.05],
            [200, 24, 0.018],
            [4200, 0.9, 0.0016],
        ] as const) {
            const f = a.ctx.createBiquadFilter();
            f.type = 'bandpass';
            f.frequency.value = freq;
            f.Q.value = q;
            const g = a.ctx.createGain();
            g.gain.value = gain;
            src.connect(f).connect(g).connect(bus);
        }
        src.start();
        parts = { src, bus, ctx: a.ctx };
    };
    /* sound is only allowed after the first click: try again now and then until it is */
    const retry = setInterval(() => {
        start();
        if (parts) clearInterval(retry);
    }, 700);
    start();
    return {
        stop() {
            clearInterval(retry);
            if (!parts) return;
            const { src, bus, ctx } = parts;
            bus.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
            setTimeout(() => {
                try {
                    src.stop();
                } catch {
                    /* already stopped */
                }
                bus.disconnect();
            }, 1500);
            parts = null;
        },
        level(k) {
            wanted = 0.35 + 0.65 * k;
            if (parts) parts.bus.gain.setTargetAtTime(volume * wanted, parts.ctx.currentTime, 0.02);
        },
    };
}

/* The announcement chime, far away: three bell notes falling, each with two inharmonic partials, through a dull
   filter and a hall echo. */
export function chime({ volume = 1, delay = 0 }: { volume?: number; delay?: number } = {}): void {
    const a = io();
    if (!a) return;
    const { ctx } = a;
    const t0 = ctx.currentTime + delay;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 1900;
    const dry = ctx.createGain();
    dry.gain.value = 0.05 * volume;
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 1100;
    dull.connect(dry).connect(a.out);
    dry.connect(echo);
    echo.connect(echoTone).connect(fb).connect(echo);
    echoTone.connect(a.out);
    const notes = [659.25, 523.25, 392.0];
    notes.forEach((hz, k) => {
        const at = t0 + k * 0.62;
        for (const [ratio, gain] of [
            [1, 1],
            [2.76, 0.18],
            [5.4, 0.05],
        ] as const) {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.value = hz * ratio;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 2.1 / ratio ** 0.3);
            o.connect(g).connect(dull);
            o.start(at);
            o.stop(at + 2.3);
        }
    });
    setTimeout(
        () => {
            dry.disconnect();
            echoTone.disconnect();
            fb.disconnect();
        },
        (delay + 7) * 1000,
    );
}

/* a soft voice says `text` (Chinese) once, if this PC has a Chinese voice; quiet and slow, as if from far away */
export function say(text: string, { delay = 0 }: { delay?: number } = {}): void {
    if (!soundOn() || !activated()) return;
    const synth = (window as Window & { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;
    setTimeout(() => {
        try {
            const voice = synth.getVoices().find((v) => /^zh[-_](CN|Hans)/i.test(v.lang) || /^zh$/i.test(v.lang));
            if (!voice) return;
            const u = new SpeechSynthesisUtterance(text);
            u.voice = voice;
            u.lang = voice.lang;
            u.volume = 0.45;
            u.rate = 0.7;
            u.pitch = 1.1;
            synth.cancel();
            synth.speak(u);
        } catch {
            /* no voice: the subtitle carries it */
        }
    }, delay * 1000);
}

/* Chrome loads its voice list lazily: ask once early, so the list is there when a room is solved */
export function primeVoices(): void {
    try {
        (window as Window & { speechSynthesis?: SpeechSynthesis }).speechSynthesis?.getVoices();
    } catch {
        /* no speech */
    }
}
