/* finale.ts  -  two pieces of the back hall's finale (room6.scene.ts):
   - claraSong(): Clara's song (Floor 3's SONG, degrees 1 3 5 6 5 3 2 1) in G on Floor 3's music box (src/sounds3
     boxG6.mp3, a real recording, CC0, pitched per note); a soft sine music box when the recording cannot be fetched.
     It goes out on the fx channel, so it plays with 声音 on only; the caller lowers the music bed around it.
   - lanternLine(): where the line of lanterns into the snow stands, from the fx.lanterns marker (count, spacing, the far
     end): evenly spaced from the door towards the far end, never past it and never further than max_dist_from_rest
     from the rest camera (the camera's far plane is 60 m). Pure, so the tests use it. */
/* the finale's beats, seconds (room6.scene.ts): Run to the ending card about 25 s with the program's own run and the
   rings (the 10 s ending film comes on top, before the card); about 2.5 s more when the father's two lines are heard
   in full, one after the other */
export const FINALE_BEATS = {
    /* the rings lit, then the lid */
    start: 0.6,
    lid: 1.4,
    /* to the letter, it unfolds, its two halves are brushed in. The first half is brushed in for as long as his first
       line is heard (4.6 s, when the recording plays; B.line1 without it), then a breath, then the second line */
    toLetter: 1.0,
    unfold: 0.7,
    line1: 2.2,
    lineGap: 0.5,
    line2: 3.6,
    /* the song goes on under the door's opening by this much */
    songOverlap: 0.6,
    /* to the door, it opens, the lanterns light one by one, a moment on them */
    toDoor: 1.4,
    doorOpen: 1.1,
    lamp: 0.05,
    hold: 2.2,
} as const;

/* the fx channel (kit/samples.ts fxChannel()), passed in so this file stays free of the audio (the tests import it) */
export type Channel = { ctx: AudioContext; fx: GainNode } | null;

/* G major from G4 (MIDI 67): the degrees 1-8 */
const G_MAJOR = [0, 67, 69, 71, 72, 74, 76, 78, 79];
export const SONG = [1, 3, 5, 6, 5, 3, 2, 1] as const;
export const songMidi = (): number[] => SONG.map((d) => G_MAJOR[d] as number);

/* the music box recording is G6 (MIDI 91): play it two octaves down for G4 … */
const BOX_ROOT = 91;
const files = import.meta.glob<string>('../../../sounds3/boxG6.mp3', { eager: true, query: '?url', import: 'default' });
const BOX_URL = Object.values(files)[0] ?? null;
let box: AudioBuffer | null = null;
let fetching: Promise<void> | null = null;

export function prefetchSong(ch: Channel): void {
    if (!ch || !BOX_URL || box || fetching) return;
    fetching = fetch(BOX_URL)
        .then((r) => r.arrayBuffer())
        .then((a) => ch.ctx.decodeAudioData(a))
        .then((b) => {
            box = b;
        })
        .catch(() => {
            /* the sine fallback */
        });
}

/* play the song from `delay` s, a note every `beat` s; returns its length in seconds (0: no sound) */
export function claraSong(ch: Channel, { delay = 0, beat = 0.62, volume = 0.5 } = {}): number {
    if (!ch) return 0;
    const { ctx, fx } = ch;
    const t0 = ctx.currentTime + delay;
    songMidi().forEach((midi, i) => {
        /* the last note held twice as long */
        const at = t0 + i * beat;
        const hold = i === SONG.length - 1 ? beat * 3 : beat * 1.6;
        const g = ctx.createGain();
        g.connect(fx);
        if (box) {
            const src = ctx.createBufferSource();
            src.buffer = box;
            /* an octave up from G4 sits where a music box sings: G5 … G6 */
            src.playbackRate.value = 2 ** ((midi + 12 - BOX_ROOT) / 12);
            g.gain.setValueAtTime(volume, at);
            g.gain.setTargetAtTime(0, at + hold, 0.25);
            src.connect(g);
            src.start(at);
            src.stop(at + hold + 1.2);
        } else {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.value = 440 * 2 ** ((midi + 12 - 69) / 12);
            g.gain.setValueAtTime(0, at);
            g.gain.linearRampToValueAtTime(volume * 0.35, at + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, at + hold);
            o.connect(g);
            o.start(at);
            o.stop(at + hold + 0.05);
        }
    });
    return delay + SONG.length * beat + beat * 2;
}

export interface V3 {
    x: number;
    y: number;
    z: number;
}

/* count lanterns from `from`, `spacing` apart, along the line to `far`; any that would stand past the far end or more
   than maxDist from `rest` are left out */
export function lanternLine(
    from: V3,
    far: V3,
    o: { count: number; spacing: number; maxDist: number; rest: V3; jitter?: (i: number) => number },
): V3[] {
    const dx = far.x - from.x;
    const dz = far.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const out: V3[] = [];
    for (let i = 0; i < o.count; i++) {
        const s = 1.2 + i * o.spacing;
        if (s > len) break;
        /* a little left and right of the path, alternating, as hands would carry them */
        const side = (i % 2 ? 1 : -1) * (0.55 + (o.jitter?.(i) ?? 0));
        const p = { x: from.x + ux * s - uz * side, y: from.y, z: from.z + uz * s + ux * side };
        if (Math.hypot(p.x - o.rest.x, p.y - o.rest.y, p.z - o.rest.z) > o.maxDist) break;
        out.push(p);
    }
    return out;
}
