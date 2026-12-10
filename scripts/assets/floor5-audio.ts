/* floor5-audio.ts  -  converts Floor 5's generated audio (ElevenLabs for the voices, effects and ambience; Google
   Magenta RealTime 2 for the music, both made for this project) into the small mono MP3s that
   src/floors/floor5/media/ commits and the Floor 5 build inlines.

     pnpm tsx scripts/assets/floor5-audio.ts [source folder] [output folder]
                                  (defaults: media-in/floor5, src/floors/floor5/media)

   It converts every top-level .mp3 of the folder it is given (media-in/floor5/rejected, voice-test and music-test are
   folders, so they are never read). Floor 4's pipeline, with the changes the raw takes needed (each one measured, and
   printed below as it happens):

   Per category (artifacts/media-requests-floor5.md names the files; the loudness targets are Floor 4's):
     voice   voice-*     trim silence (47 dB under the loudest 20 ms), 8 ms fade in, 120 ms fade out (the generator
                         cuts each take while the voice is still sounding, 13-21 dB under its loudest 20 ms, so
                         Floor 4's 30 ms would chop the last syllable), -16 LUFS, 32 kHz, 48 kb/s
     sfx     sfx-*       trim silence (55 dB under the loudest 20 ms, long tails kept), -18 LUFS, 32 kHz, 48 kb/s;
                         single hits (the 梆子 and the lock) are cut after the first strike has died away, because the
                         takes carry a second echo, a second click, or 2 s of noise floor after it (see HIT below)
     amb     amb-*       12 s takes -> loops: the steadiest stretch of the take (a fade in or out at the ends of a take is
                         dropped), its last 2 s crossfaded into the 2 s before its start (no click, no dip), -30 LUFS,
                         32 kHz, 64 kb/s
     music   music-rooms the loop is cut at a quiet point found by measuring (the quietest pair of 0.5 s windows, one
                         near the start and one near the end, longer loop preferred), 0.5 s crossfade, -24 LUFS, 64 kb/s
             music-finale the take stops in the middle of a held chord (its last 0.5 s is 5 dB under the take's median,
                         nothing decays), so it gets a 2 s fade out; had it ended in silence, the trailing silence would
                         be trimmed and its natural ending kept (Floor 4's rule). -24 LUFS, 64 kb/s
   What differs from Floor 4, and why (measured on these takes, not assumed):
   - Every take is first mixed to mono with its polarity chosen by measuring: two of the stereo effects are partly
     anti-phase (sfx-bangzi-a L/R correlation -0.57, sfx-lantern-light -0.58), and (L+R)/2 would cancel most of the
     strike; a pair that correlates negatively is mixed as (L-R)/2.
   - The silence thresholds are relative to each take's own level, not -60 dBFS: sfx-bangzi-b's loudest 20 ms is
     -58.8 dBFS (it is boosted by 52 dB), so an absolute -60 dB threshold would find next to nothing of it.
   - A rumble filter (high-pass) where a take's low end is the generator's junk, below what a lab speaker plays and
     turned into a thump by the boost the take needs: 150 Hz on the knocks, the lock and the incense (sfx-bangzi-b's
     band under 100 Hz is the loudest of the take, 6 dB over its 300 Hz-1 kHz, and it is boosted by 52 dB; the
     incense's equals its crackles' band; it moves their loudness by under 0.5 dB), and 60 Hz twice on amb-ancestral
     (its band under 100 Hz is at -64 dB, everything above 100 Hz at -71 dB or lower; the loudness moves by 0.7 dB, the
     peak by 5). The lantern's and the cave's low end is their content (the 150 Hz filter would put the lantern's peak
     2 dB higher), so they are left alone.
   - Ambience is 64 kb/s as well as the music (Floor 4's was 48): at 48 kb/s LAME low-passes at about 12 kHz (white
     noise: -1 dB at 8-12 kHz, -13 dB at 12-14, -39 dB at 14-16; at 64 kb/s it is flat to 14 kHz), so the energy above
     8 kHz of the courtyard's snow hiss and the ancestral hall's thin high ring falls by 6.2 and 6.7 dB (0.8 and +1.1 at
     64 kb/s), and the finale's by 1.6. Voices and effects stay at 48 kb/s: above 8 kHz they lose 3.4 dB at worst (the
     incense; the brush and the father's first line 2.8).
   - The gain is never asked to do more than a limiter can hide: a plain gain to the category's loudness, a limiter
     (never on a loop: its delay would break the loop point) only when the peaks would then pass -1.5 dBTP by up to
     3 dB, and past that the gain is cut instead (the sound ends up quieter than its category, and says so below).
     A crest factor of 27 to 37 dB (the lock click, the incense) cannot be both -18 LUFS and clean.
   Loudness is measured with ffmpeg's loudnorm (EBU R128). Needs ffmpeg on PATH. Prints what it measured. */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { allSampleNames } from '../../src/floors/floor5/kit/sampleNames.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC = path.resolve(process.argv[2] ?? path.join(ROOT, 'media-in/floor5'));
const OUT = path.resolve(process.argv[3] ?? path.join(ROOT, 'src/floors/floor5/media'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'floor5-audio-'));

const RATE = 32000;
/* the true-peak ceiling before the MP3 encoder (which overshoots by up to about 1 dB), and the most the limiter is
   asked to take off a peak */
const CEILING = -1.5;
const LIMIT_MAX = 3;

/* ---------------------------------------------------------------- what each file is */

interface Plan {
    target: number;
    kbps: number;
    loop: boolean;
    /* rumble filter: corner in Hz, and how many 12 dB/octave sections of it (default 1) */
    hp?: number;
    hpSections?: number;
    shape: Shape;
}

type Shape =
    /* trim the silence at both ends */
    | { kind: 'ends'; below: number; lead: number; tail: number; fadeIn: number; fadeOut: number }
    /* a single strike: from its start to where it has died away `drop` dB (or to the noise floor), nothing after */
    | { kind: 'hit'; drop: number; tail: number; fadeIn: number; fadeOut: number }
    /* an ambience take -> a loop of its steady stretch */
    | { kind: 'bed'; tolerance: number; cross: number }
    /* the rooms' music -> a loop cut at a quiet point */
    | { kind: 'rooms'; cross: number }
    /* the finale: the whole take, a fade out if it does not end by itself */
    | { kind: 'finale'; fade: number };

const VOICE: Plan = {
    target: -16,
    kbps: 48,
    loop: false,
    shape: { kind: 'ends', below: 47, lead: 0.03, tail: 0.06, fadeIn: 0.008, fadeOut: 0.12 },
};
const SFX: Plan = {
    target: -18,
    kbps: 48,
    loop: false,
    shape: { kind: 'ends', below: 55, lead: 0.02, tail: 0.05, fadeIn: 0.004, fadeOut: 0.04 },
};
/* one strike, high-passed (see the header: the rumble under 150 Hz) */
const HIT_SHAPE = { kind: 'hit', drop: 30, tail: 0.05, fadeIn: 0.003, fadeOut: 0.1 } as const;
const HIT: Plan = { ...SFX, hp: 150, shape: HIT_SHAPE };
const BED: Plan = {
    target: -30,
    kbps: 64,
    loop: true,
    shape: { kind: 'bed', tolerance: 2.5, cross: 2 },
};

function planFor(name: string): Plan | null {
    if (/^voice-/.test(name)) return VOICE;
    /* the 梆子: bangzi-a has a second echo 0.55 s later (-30 dB), bangzi-b is a quiet strike on 2 s of noise floor; the
       game strings single knocks into groups, so each file is one strike with its own ring. */
    if (/^sfx-bangzi-[ab]$/.test(name)) return HIT;
    /* the lock: three clicks in 0.35 s in the take (the 2nd only 9 dB under the 1st), the 后堂 needs one per ring (five
       of them), so the cut falls 20 dB under the first click */
    if (name === 'sfx-lock-click') return { ...HIT, shape: { ...HIT_SHAPE, drop: 20 } };
    /* the lantern's whuff is the first 0.3 s; the take goes on with crackles 40 dB down for another second */
    if (name === 'sfx-lantern-light') return { ...HIT, hp: undefined, shape: { ...HIT_SHAPE, drop: 40 } };
    /* the incense take is a smouldering rumble under four crackles: only the crackles are wanted */
    if (name === 'sfx-incense-light') return { ...SFX, hp: 150 };
    if (/^sfx-/.test(name)) return SFX;
    /* the ancestral hall's take is at -67 LUFS, and its loudest band is rumble under 60 Hz, 7 dB over the "thin high
       ring" at 8 kHz and up (its next); two 60 Hz sections take that out, which moves the loudness by only 0.7 dB and
       the true peak down by 5 */
    if (name === 'amb-ancestral') return { ...BED, hp: 60, hpSections: 2 };
    if (/^amb-/.test(name)) return BED;
    if (name === 'music-rooms') return { target: -24, kbps: 64, loop: true, shape: { kind: 'rooms', cross: 0.5 } };
    if (name === 'music-finale') return { target: -24, kbps: 64, loop: false, shape: { kind: 'finale', fade: 2 } };
    return null;
}

/* ---------------------------------------------------------------- ffmpeg */

function ffmpeg(args: string[]): void {
    execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { stdio: 'inherit' });
}

const f32 = (b: Buffer): Float32Array => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

/* the file's samples as mono float at RATE, after the filters `af` */
function pcm(file: string, af: string, channels = 1): Float32Array {
    return f32(
        execFileSync(
            'ffmpeg',
            [
                '-hide_banner',
                '-v',
                'error',
                '-i',
                file,
                '-af',
                af,
                '-f',
                'f32le',
                '-ac',
                `${channels}`,
                '-ar',
                `${RATE}`,
                '-',
            ],
            { maxBuffer: 1 << 29 },
        ),
    );
}

const duration = (file: string): number =>
    Number(
        execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
            .toString()
            .trim(),
    );

const channelsOf = (file: string): number =>
    Number(
        execFileSync('ffprobe', [
            '-v',
            'error',
            '-select_streams',
            'a:0',
            '-show_entries',
            'stream=channels',
            '-of',
            'csv=p=0',
            file,
        ])
            .toString()
            .trim(),
    );

/* ffmpeg prints loudnorm's JSON on stderr. A take shorter than 0.4 s has no loudness block at all (-inf), so it is
   padded with silence to 1.2 s first: the number is then the strike's energy over a 400 ms block, which is what the
   peak limit below is for. */
function measure(file: string): { i: number; tp: number } {
    const log = spawnSync(
        'ffmpeg',
        [
            '-hide_banner',
            '-nostats',
            '-i',
            file,
            '-af',
            'apad=whole_dur=1.2,loudnorm=print_format=json',
            '-f',
            'null',
            '-',
        ],
        { encoding: 'utf8' },
    ).stderr;
    const j = JSON.parse(log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1)) as {
        input_i: string;
        input_tp: string;
    };
    return { i: Number(j.input_i), tp: Number(j.input_tp) };
}

/* ---------------------------------------------------------------- measuring a take */

const db = (power: number): number => 10 * Math.log10(power + 1e-12);

/* mean power over any stretch of a take, from prefix sums */
class Take {
    private readonly sums: Float64Array;
    readonly seconds: number;
    constructor(readonly x: Float32Array) {
        this.sums = new Float64Array(x.length + 1);
        for (let i = 0; i < x.length; i++) this.sums[i + 1] = (this.sums[i] as number) + (x[i] as number) ** 2;
        this.seconds = x.length / RATE;
    }
    /* the level (dB re full scale, RMS) of [a, b) seconds */
    level(a: number, b: number): number {
        const i = Math.max(0, Math.round(a * RATE));
        const j = Math.min(this.x.length, Math.round(b * RATE));
        return j > i ? db(((this.sums[j] as number) - (this.sums[i] as number)) / (j - i)) : -120;
    }
    /* the level of each `win`-second window, one every `hop` seconds */
    envelope(win: number, hop: number): number[] {
        const out: number[] = [];
        for (let t = 0; t + win <= this.seconds + 1e-9; t += hop) out.push(this.level(t, t + win));
        return out;
    }
}

const percentile = (v: number[], q: number): number =>
    [...v].sort((a, b) => a - b)[Math.floor(q * (v.length - 1))] as number;

interface Cut {
    /* seconds into the take */
    start: number;
    end: number;
    /* what was measured, for the printout */
    note: string;
    /* a loop: the crossfade, seconds */
    cross?: number;
    /* the fade out this cut needs, when it is not the shape's own */
    fadeOut?: number;
}

/* ---- silence at the ends, relative to the take's own loudest 20 ms */
function endsCut(t: Take, s: Extract<Shape, { kind: 'ends' }>): Cut {
    const win = 0.02;
    const hop = 0.005;
    const env = t.envelope(win, hop);
    const top = Math.max(...env);
    const floor = percentile(env, 0.1);
    /* below the loudest by `below` dB, but above the take's own noise floor, and never within 30 dB of the loudest */
    const thr = Math.min(Math.max(top - s.below, floor + 8), top - 30);
    const first = env.findIndex((v) => v >= thr);
    const last = env.length - 1 - [...env].reverse().findIndex((v) => v >= thr);
    const start = Math.max(0, first * hop - s.lead);
    const end = Math.min(t.seconds, last * hop + win + s.tail);
    return {
        start,
        end,
        note: `loudest 20 ms ${top.toFixed(1)}, floor ${floor.toFixed(1)}, threshold ${thr.toFixed(1)} dB`,
    };
}

/* ---- a single strike: the first one, until it has died away */
function hitCut(t: Take, s: Extract<Shape, { kind: 'hit' }>): Cut {
    const win = 0.02;
    const hop = 0.005;
    const env = t.envelope(win, hop);
    const top = Math.max(...env);
    const at = env.indexOf(top);
    const floor = percentile(env, 0.1);
    /* dead = `drop` dB under the strike, or 6 dB over the noise floor if that comes first; it has to stay dead for 40 ms
       (a second strike inside the ring does not count as a pause) */
    const dead = Math.max(top - s.drop, floor + 6);
    let end = env.length - 1;
    for (let i = at + 1; i + 8 < env.length; i++) {
        if (env.slice(i, i + 8).every((v) => v < dead)) {
            end = i;
            break;
        }
    }
    const first = env.findIndex((v) => v >= top - 30);
    return {
        start: Math.max(0, first * hop - 0.01),
        end: Math.min(t.seconds, end * hop + win + s.tail),
        note: `strike at ${(at * hop).toFixed(3)} s, ${top.toFixed(1)} dB, floor ${floor.toFixed(1)}, dead below ${dead.toFixed(1)} dB`,
    };
}

/* ---- an ambience take: the longest stretch whose 1 s level stays within `tolerance` dB of the take's plateau (its
   75th percentile: a take that fades in and out has more of its windows on the plateau than off it, and an event that
   stands out above the plateau breaks the stretch too, so it is not in a loop that repeats) */
function bedCut(t: Take, s: Extract<Shape, { kind: 'bed' }>): Cut {
    const hop = 0.25;
    const env = t.envelope(1, hop);
    const plateau = percentile(env, 0.75);
    let best = { from: 0, to: -1 };
    let from = -1;
    for (let i = 0; i <= env.length; i++) {
        const steady = i < env.length && Math.abs((env[i] as number) - plateau) <= s.tolerance;
        if (steady && from < 0) from = i;
        if (!steady && from >= 0) {
            if (i - 1 - from > best.to - best.from) best = { from, to: i - 1 };
            from = -1;
        }
    }
    /* windows are 1 s long: the stretch runs from the first window's start to the last window's end */
    const start = best.from * hop;
    const end = best.to * hop + 1;
    const t0 = start + s.cross;
    return {
        start: t0,
        end,
        cross: s.cross,
        note:
            `steady ${start.toFixed(2)}-${end.toFixed(2)} s (plateau ${plateau.toFixed(1)} dB, +-${s.tolerance}); the seam blends ` +
            `${(end - s.cross).toFixed(2)}-${end.toFixed(2)} s (${t.level(end - s.cross, end).toFixed(1)} dB) with ` +
            `${start.toFixed(2)}-${t0.toFixed(2)} s (${t.level(start, t0).toFixed(1)} dB)`,
    };
}

/* ---- the rooms' music: where to cut a loop. The seam blends the last `cross` seconds before the loop's end with the
   `cross` seconds before its start, so both want to be quiet (the gap between two plucked notes); the loop should be
   long, and its end well before the take's own end (the take stops mid-note). */
function roomsCut(t: Take, s: Extract<Shape, { kind: 'rooms' }>): Cut {
    const c = s.cross;
    const median = percentile(t.envelope(0.25, 0.25), 0.5);
    let best = { cost: Infinity, t0: 0, t1: 0, pre: 0, tail: 0 };
    for (let t0 = c + 0.5; t0 <= 14; t0 += 0.05) {
        for (let t1 = t.seconds * 0.66; t1 <= t.seconds - 1.5; t1 += 0.05) {
            const pre = t.level(t0 - c, t0);
            const tail = t.level(t1 - c, t1);
            const cost = db(10 ** (pre / 10) + 10 ** (tail / 10)) - 0.15 * (t1 - t0);
            if (cost < best.cost) best = { cost, t0, t1, pre, tail };
        }
    }
    return {
        start: best.t0,
        end: best.t1,
        cross: c,
        note:
            `seam blends ${(best.t1 - c).toFixed(2)}-${best.t1.toFixed(2)} s (${best.tail.toFixed(1)} dB) with ` +
            `${(best.t0 - c).toFixed(2)}-${best.t0.toFixed(2)} s (${best.pre.toFixed(1)} dB); take median ${median.toFixed(1)} dB`,
    };
}

/* out = a[T0 .. T1-C] then a[T1-C .. T1] fading out mixed with a[T0-C .. T0] fading in: the loop's end runs into what
   comes just before its start, so the jump back to the start is seamless (Floor 4's loopCut) */
function loopCut(t0: number, t1: number, cross: number): string {
    return (
        `asplit=3[a][b][p];` +
        `[a]atrim=${t0}:${t1 - cross},asetpts=PTS-STARTPTS[body];` +
        `[b]atrim=${t1 - cross}:${t1},asetpts=PTS-STARTPTS,afade=t=out:d=${cross}:curve=qsin[tail];` +
        `[p]atrim=${t0 - cross}:${t0},asetpts=PTS-STARTPTS,afade=t=in:d=${cross}:curve=qsin[pre];` +
        `[tail][pre]amix=inputs=2:normalize=0[x];[body][x]concat=n=2:v=0:a=1`
    );
}

/* the filter that cuts, fades or loops a take */
function shapeFilter(shape: Shape, cut: Cut): string {
    const fade = (start: number, end: number, fi: number, fo: number): string => {
        const length = end - start;
        return (
            `atrim=${start.toFixed(4)}:${end.toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:d=${fi}` +
            (fo > 0 ? `,afade=t=out:st=${Math.max(0, length - fo).toFixed(4)}:d=${fo}:curve=qsin` : '')
        );
    };
    switch (shape.kind) {
        case 'ends':
        case 'hit':
            return fade(cut.start, cut.end, shape.fadeIn, shape.fadeOut);
        case 'bed':
        case 'rooms':
            return loopCut(cut.start, cut.end, shape.cross);
        case 'finale':
            return fade(cut.start, cut.end, 0.02, cut.fadeOut ?? shape.fade);
    }
}

/* ---- the finale: does the take end by itself? (its last 0.5 s against the take's median). If it does, Floor 4's rule:
   trailing silence trimmed (60 dB under the loudest), the natural ending kept with a 0.3 s fade; if it is still
   sounding when the take stops, a long fade out. */
function finaleCut(t: Take, s: Extract<Shape, { kind: 'finale' }>): Cut {
    const win = 0.02;
    const hop = 0.005;
    const env = t.envelope(win, hop);
    const top = Math.max(...env);
    const first = env.findIndex((v) => v >= top - 60);
    const lastLoud = env.length - 1 - [...env].reverse().findIndex((v) => v >= top - 60);
    const median = percentile(t.envelope(0.25, 0.25), 0.5);
    const last = t.level(t.seconds - 0.5, t.seconds);
    const start = Math.max(0, first * hop - 0.02);
    if (last > median - 15)
        return {
            start,
            end: t.seconds,
            fadeOut: s.fade,
            note: `last 0.5 s ${last.toFixed(1)} dB against a median of ${median.toFixed(1)}: still sounding at the end, so a ${s.fade} s fade out`,
        };
    return {
        start,
        end: Math.min(t.seconds, lastLoud * hop + win + 0.05),
        fadeOut: 0.3,
        note: `last 0.5 s ${last.toFixed(1)} dB against a median of ${median.toFixed(1)}: it ends by itself, silence trimmed, natural ending kept`,
    };
}

/* ---------------------------------------------------------------- the stereo take as mono */

/* ElevenLabs' effects are partly anti-phase: (L+R)/2 would cancel what the two channels share. Mix with the polarity
   that adds: (L-R)/2 when the channels correlate negatively. */
function monoMix(src: string): { af: string; note: string } {
    if (channelsOf(src) === 1) return { af: 'anull', note: 'mono' };
    const x = pcm(src, 'anull', 2);
    let ll = 0;
    let rr = 0;
    let lr = 0;
    for (let i = 0; i + 1 < x.length; i += 2) {
        const l = x[i] as number;
        const r = x[i + 1] as number;
        ll += l * l;
        rr += r * r;
        lr += l * r;
    }
    const corr = lr / Math.sqrt(ll * rr || 1);
    return corr < -0.1
        ? { af: 'pan=mono|c0=0.5*c0-0.5*c1', note: `stereo, L/R correlation ${corr.toFixed(2)}: mixed as (L-R)/2` }
        : { af: 'pan=mono|c0=0.5*c0+0.5*c1', note: `stereo, L/R correlation ${corr.toFixed(2)}` };
}

/* ---------------------------------------------------------------- the seam of a loop, in the encoded file */

/* decode the MP3 and look at the jump across the wrap (last sample to first) against the steepest step anywhere
   within 20 ms of it */
function seam(file: string): string {
    const x = pcm(file, 'anull');
    const n = x.length;
    const span = Math.round(0.02 * RATE);
    const step = (i: number, j: number) => Math.abs((x[j] as number) - (x[i] as number));
    let local = 0;
    for (let i = 1; i < span; i++) local = Math.max(local, step(i - 1, i), step(n - 1 - i, n - i));
    const jump = step(n - 1, 0);
    return `seam step ${(20 * Math.log10(jump + 1e-9)).toFixed(1)} dBFS, steepest step within 20 ms ${(20 * Math.log10(local + 1e-9)).toFixed(1)} dBFS`;
}

/* ---------------------------------------------------------------- main */

if (!fs.existsSync(SRC)) {
    console.error(`${SRC} does not exist: pass the folder with the raw takes (media-in/floor5) as the first argument`);
    process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });
const rows: string[] = [];
const notes: string[] = [];
const converted: string[] = [];
let total = 0;
for (const file of fs.readdirSync(SRC).sort()) {
    if (!file.endsWith('.mp3')) continue;
    const name = file.replace(/\.mp3$/, '');
    const plan = planFor(name);
    if (!plan) {
        console.warn(`skipped ${file}: no plan for it`);
        continue;
    }
    const src = path.join(SRC, file);
    const mix = monoMix(src);
    /* 1. mono at the output rate, the rumble filter, as float */
    const mono = path.join(TMP, `${name}.mono.wav`);
    ffmpeg([
        '-i',
        src,
        '-af',
        [
            mix.af,
            ...(plan.hp ? Array.from({ length: plan.hpSections ?? 1 }, () => `highpass=f=${plan.hp}:p=2`) : []),
            `aresample=${RATE}`,
        ].join(','),
        '-ar',
        `${RATE}`,
        '-ac',
        '1',
        '-c:a',
        'pcm_f32le',
        mono,
    ]);
    /* 2. where it starts and ends, from what is in it */
    const take = new Take(pcm(mono, 'anull'));
    const s = plan.shape;
    const cut: Cut =
        s.kind === 'ends'
            ? endsCut(take, s)
            : s.kind === 'hit'
              ? hitCut(take, s)
              : s.kind === 'bed'
                ? bedCut(take, s)
                : s.kind === 'rooms'
                  ? roomsCut(take, s)
                  : finaleCut(take, s);
    const shaped = path.join(TMP, `${name}.wav`);
    ffmpeg([
        '-i',
        mono,
        '-filter_complex',
        shapeFilter(s, cut),
        '-ar',
        `${RATE}`,
        '-ac',
        '1',
        '-c:a',
        'pcm_f32le',
        shaped,
    ]);
    /* 3. a plain gain to the category's loudness; the limiter only for a one-shot whose peaks pass the ceiling by no more
       than LIMIT_MAX, and past that less gain */
    const m = measure(shaped);
    const loud = Number.isFinite(m.i) ? m.i : -70;
    let gain = plan.target - loud;
    const over = m.tp + gain - CEILING;
    let limited = 0;
    let capped = false;
    if (over > 0) {
        if (plan.loop) {
            gain -= over;
            capped = true;
        } else {
            limited = Math.min(over, LIMIT_MAX);
            if (over > LIMIT_MAX) {
                gain -= over - LIMIT_MAX;
                capped = true;
            }
        }
    }
    const filters = [`volume=${gain.toFixed(2)}dB`];
    if (limited > 0) filters.push(`alimiter=limit=${(10 ** (CEILING / 20)).toFixed(3)}:level=false:latency=true`);
    const out = path.join(OUT, file);
    ffmpeg([
        '-i',
        shaped,
        '-af',
        filters.join(','),
        '-ar',
        `${RATE}`,
        '-ac',
        '1',
        '-c:a',
        'libmp3lame',
        '-b:a',
        `${plan.kbps}k`,
        '-id3v2_version',
        '0',
        '-write_id3v1',
        '0',
        out,
    ]);
    const after = measure(out);
    const size = fs.statSync(out).size;
    total += size;
    converted.push(name);
    rows.push(
        `${name.padEnd(20)} ${m.i.toFixed(1).padStart(6)} LUFS (TP ${m.tp.toFixed(1).padStart(5)}) gain ${gain.toFixed(1).padStart(5)} dB` +
            ` -> ${after.i.toFixed(1).padStart(6)} LUFS TP ${after.tp.toFixed(1).padStart(5)}  ${duration(out).toFixed(2).padStart(6)} s ` +
            ` ${(size / 1024).toFixed(1).padStart(6)} KB${limited > 0 ? `  (limited ${limited.toFixed(1)} dB)` : ''}${capped ? '  (gain capped by the peak)' : ''}`,
    );
    notes.push(
        `  ${name}: ${mix.note}${plan.hp ? `; high-pass ${plan.hp} Hz x${plan.hpSections ?? 1}` : ''}; cut ${cut.start.toFixed(2)}-${cut.end.toFixed(2)} s of ${take.seconds.toFixed(2)} (${cut.note})` +
            (plan.loop ? `; ${seam(out)}` : ''),
    );
}
console.log(rows.join('\n'));
console.log('\nhow each was cut:');
console.log(notes.join('\n'));
console.log(`\ntotal ${(total / 1024).toFixed(1)} KB in ${rows.length} files`);
fs.rmSync(TMP, { recursive: true, force: true });
/* the game asks for these names (kit/sampleNames.ts): a raw take that is missing is an error, an extra one a warning */
const asked = allSampleNames();
const missing = asked.filter((n) => !converted.includes(n));
const extra = converted.filter((n) => !asked.includes(n));
if (extra.length) console.warn(`converted, but kit/sampleNames.ts asks for no such sound: ${extra.join(', ')}`);
if (missing.length) {
    console.error(`no raw take in ${SRC} for: ${missing.join(', ')}`);
    process.exitCode = 1;
}
