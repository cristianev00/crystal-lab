/* Floor 5's recorded sounds (src/floors/floor5/media): every name the floor asks for (kit/sampleNames.ts SAMPLE) has its
   file, every file is asked for, every file is the small mono MP3 the converter writes (scripts/assets/floor5-audio.ts:
   32 kHz, voices and effects 48 kb/s, ambience and music 64 kb/s, no tags), the loops carry the encoder's gapless
   information, and the whole folder stays within its size budget. The build side (only dist-floor5 carries them) is
   checked by building it (pnpm build:floor5) and by test/e2e/media.spec.ts for the other floors. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { allSampleNames, LEVEL, levelOf, SAMPLE } from '../../src/floors/floor5/kit/sampleNames.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const MEDIA = path.join(ROOT, 'src/floors/floor5/media');
const FLOOR5 = path.join(ROOT, 'src/floors/floor5');
const files = fs
    .readdirSync(MEDIA)
    .filter((f) => f.endsWith('.mp3'))
    .map((f) => f.replace(/\.mp3$/, ''))
    .sort();

const RATE = 32000;
/* the size budget: the 21 files are 1.17 MB now (1.5 MB once inlined as base64 in the one HTML file); 1.25 MB leaves
   room for a re-cut and still catches a stray stereo or 128 kb/s file. No single file is above 500 KB (the rooms'
   music, 55 s, is 441 KB). */
const BUDGET_TOTAL = 1_250_000;
const BUDGET_FILE = 500_000;
/* kb/s per category */
const kbpsOf = (name: string): number => (name.startsWith('music-') || name.startsWith('amb-') ? 64 : 48);
const LOOPS = ['amb-courtyard', 'amb-cave', 'amb-ancestral', 'music-rooms'];

interface Mp3 {
    rate: number;
    mono: boolean;
    kbps: number;
    /* the first four bytes are an ID3v2 tag, not a frame */
    tagged: boolean;
    /* the Xing/Info frame that carries the frame count and the encoder's delay and padding (gapless playback) */
    info: 'Xing' | 'Info' | null;
    frames: number;
}

/* the first MPEG audio frame (and the Xing/Info frame it usually is): version, sample rate, channel mode, bit rate */
function parse(file: string): Mp3 {
    const b = fs.readFileSync(file);
    let i = 0;
    const tagged = b.toString('latin1', 0, 3) === 'ID3';
    if (tagged) {
        const size = ((b[6] ?? 0) << 21) | ((b[7] ?? 0) << 14) | ((b[8] ?? 0) << 7) | (b[9] ?? 0);
        i = 10 + size;
    }
    while (i < b.length - 4 && !((b[i] ?? 0) === 0xff && ((b[i + 1] ?? 0) & 0xe0) === 0xe0)) i++;
    const h1 = b[i + 1] ?? 0;
    const h2 = b[i + 2] ?? 0;
    const h3 = b[i + 3] ?? 0;
    const version = (h1 >> 3) & 3; /* 3: MPEG-1, 2: MPEG-2, 0: MPEG-2.5 */
    const rates: Record<number, number[]> = {
        3: [44100, 48000, 32000],
        2: [22050, 24000, 16000],
        0: [11025, 12000, 8000],
    };
    const kbpsTable = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
    const mono = h3 >> 6 === 3;
    /* the tag sits after the 4-byte header and the side information: 17 bytes (MPEG-1 mono) or 32 (stereo) */
    const at = i + 4 + (version === 3 ? (mono ? 17 : 32) : mono ? 9 : 17);
    const id = b.toString('latin1', at, at + 4);
    const info = id === 'Xing' || id === 'Info' ? id : null;
    const hasFrames = info !== null && ((b[at + 7] ?? 0) & 1) === 1;
    return {
        rate: rates[version]?.[(h2 >> 2) & 3] ?? 0,
        mono,
        kbps: version === 3 ? (kbpsTable[h2 >> 4] ?? 0) : -1,
        tagged,
        info,
        frames: hasFrames ? b.readUInt32BE(at + 8) : 0,
    };
}
const seconds = (m: Mp3): number => (m.frames * 1152) / RATE;

describe('Floor 5 media', () => {
    it('every sample name the floor asks for has its file, and every file is asked for', () => {
        const names = allSampleNames();
        expect(
            names.filter((n) => !files.includes(n)),
            'names with no file',
        ).toEqual([]);
        expect(
            files.filter((f) => !names.includes(f)),
            'files nothing asks for',
        ).toEqual([]);
        expect(
            Object.keys(LEVEL).filter((n) => !files.includes(n)),
            'levels for no file',
        ).toEqual([]);
        expect(
            files.filter((f) => !(f in LEVEL)),
            'files with no level of their own',
        ).toEqual([]);
        /* the watchman's 3 (2 knocks, the call), 10 effects, the father's 2 lines, the clock's line, 3 ambience loops, 2 music
           tracks */
        expect(Object.keys(SAMPLE).length).toBe(21);
        expect(files.length).toBe(21);
        expect(new Set(Object.values(SAMPLE)).size).toBe(21);
    });

    it('the media folder holds only the MP3s and the licence note', () => {
        const others = fs.readdirSync(MEDIA).filter((f) => !f.startsWith('.') && !f.endsWith('.mp3'));
        expect(others).toEqual(['LICENSE.txt']);
    });

    it('every LEVEL is a gain at or under 1 (the engine has no limiter: the converter leaves the file peaks under -0.6 dBTP)', () => {
        for (const [name, level] of Object.entries(LEVEL)) {
            expect(level, name).toBeGreaterThan(0);
            expect(level, name).toBeLessThanOrEqual(1);
        }
        expect(levelOf('no-such-sample')).toBe(0.6);
    });

    it('the voices play louder than the effects, the effects louder than the music, the music louder than the beds', () => {
        const mean = (names: string[]) => names.reduce((s, n) => s + levelOf(n), 0) / names.length;
        const voices = files.filter((f) => f.startsWith('voice-father'));
        const beds = files.filter((f) => f.startsWith('amb-'));
        expect(mean(voices)).toBeGreaterThan(mean(files.filter((f) => f.startsWith('sfx-'))));
        expect(mean(files.filter((f) => f.startsWith('music-')))).toBeGreaterThan(mean(beds));
        /* the watchman is far off: his voice sits well under the father's close one */
        expect(levelOf(SAMPLE.watchman)).toBeLessThan(levelOf(SAMPLE.fatherLine1) / 2);
    });

    it('the floor asks for samples by SAMPLE name only (no name typed by hand that could miss its file)', () => {
        const sources: string[] = [];
        const walk = (dir: string) => {
            for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
                const p = path.join(dir, e.name);
                if (e.isDirectory()) {
                    if (e.name !== 'media' && e.name !== 'models') walk(p);
                } else if (e.name.endsWith('.ts') && e.name !== 'sampleNames.ts') sources.push(p);
            }
        };
        walk(FLOOR5);
        expect(sources.length).toBeGreaterThan(5);
        for (const file of sources) {
            const text = fs.readFileSync(file, 'utf8');
            /* a quoted sample name outside sampleNames.ts */
            const typed = text.match(/['"`](?:sfx|amb|music|voice)-[A-Za-z0-9-]+['"`]/g) ?? [];
            expect(typed, path.relative(ROOT, file)).toEqual([]);
            /* every SAMPLE.x used is defined */
            for (const m of text.matchAll(/\bSAMPLE\.(\w+)/g))
                expect(Object.keys(SAMPLE), `${path.relative(ROOT, file)}: SAMPLE.${m[1]}`).toContain(m[1]);
        }
    });

    it('every file is a mono MP3 at 32 kHz (ambience and music 64 kb/s, the rest 48 kb/s), without tags', () => {
        for (const f of files) {
            const m = parse(path.join(MEDIA, `${f}.mp3`));
            expect(m, f).toMatchObject({ rate: RATE, mono: true, kbps: kbpsOf(f), tagged: false });
        }
    });

    it('every file has its Xing/Info frame, so a browser trims the encoder padding (the loops are gapless)', () => {
        for (const f of files) {
            const m = parse(path.join(MEDIA, `${f}.mp3`));
            expect(m.info, f).not.toBeNull();
            expect(m.frames, f).toBeGreaterThan(0);
        }
    });

    it('every file is as long as the sound it is: the loops 5 s or more, the one-shots under 10 s', () => {
        for (const f of files) {
            const s = seconds(parse(path.join(MEDIA, `${f}.mp3`)));
            expect(s, f).toBeGreaterThan(0.1);
            if (LOOPS.includes(f)) expect(s, f).toBeGreaterThanOrEqual(5);
            else if (f !== 'music-finale') expect(s, f).toBeLessThan(10);
        }
        /* the finale's cue is the 30 s take */
        const finale = seconds(parse(path.join(MEDIA, 'music-finale.mp3')));
        expect(finale).toBeGreaterThan(29);
        expect(finale).toBeLessThan(31);
    });

    it('stays within its size budget', () => {
        let total = 0;
        for (const f of files) {
            const size = fs.statSync(path.join(MEDIA, `${f}.mp3`)).size;
            expect(size, f).toBeLessThan(BUDGET_FILE);
            total += size;
        }
        expect(total).toBeLessThan(BUDGET_TOTAL);
    });

    it('has its licence note: ElevenLabs for the voices and effects, the music credited to Google Magenta RealTime 2', () => {
        const text = fs.readFileSync(path.join(MEDIA, 'LICENSE.txt'), 'utf8');
        expect(text).toMatch(/ElevenLabs/);
        expect(text).toMatch(/Music: Google Magenta RealTime 2/);
        expect(text).toMatch(/CC BY 4\.0/);
    });
});
