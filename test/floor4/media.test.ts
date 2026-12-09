/* Floor 4's recorded sounds (src/floors/floor4/media): every name the floor asks for has its file, every file is
   asked for, every station room 1 can show has its voice, and every file is the small mono MP3 the converter writes
   (scripts/assets/floor4-audio.ts). The build side (only dist-floor4 carries them) is test/e2e/media.spec.ts. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { roomData, SAID, STATIONS } from '../../src/floors/floor4/data.ts';
import { allSampleNames, LEVEL, SAMPLE, stationSample } from '../../src/floors/floor4/kit/sampleNames.ts';
import { knownStations, recordedStations } from '../../src/floors/floor4/kit/stations.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const MEDIA = path.join(ROOT, 'src/floors/floor4/media');
const FLOOR4 = path.join(ROOT, 'src/floors/floor4');
const files = fs
    .readdirSync(MEDIA)
    .filter((f) => f.endsWith('.mp3'))
    .map((f) => f.replace(/\.mp3$/, ''))
    .sort();

/* the first MPEG audio frame header after an ID3v2 tag: version, sample rate, channel mode */
function firstFrame(file: string): { rate: number; mono: boolean; kbps: number } {
    const b = fs.readFileSync(file);
    let i = 0;
    if (b.toString('latin1', 0, 3) === 'ID3') {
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
    const rate = rates[version]?.[(h2 >> 2) & 3] ?? 0;
    const kbpsTable = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
    return { rate, mono: h3 >> 6 === 3, kbps: version === 3 ? (kbpsTable[h2 >> 4] ?? 0) : -1 };
}

describe('Floor 4 media', () => {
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
        /* 6 + 12 station names, 5 announcements, 10 effects (with the far horn), 2 ambience loops, 2 music, Felix's
           3, the 4 films' beds */
        expect(files.length).toBe(44);
    });

    it('every station room 1 can show has its voice, on every PC', () => {
        expect([...STATIONS].sort()).toEqual([...knownStations()].sort());
        expect([...SAID].sort()).toEqual([...recordedStations()].sort());
        for (let seed = 1; seed < 400; seed += 7) {
            for (const t of roomData(seed).room1.tests)
                expect(files, `station ${t.word} (seed ${seed})`).toContain(stationSample(t.word));
        }
    });

    it('the rooms ask for samples by SAMPLE name only (no name typed by hand that could miss its file)', () => {
        const sources: string[] = [];
        const walk = (dir: string) => {
            for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
                const p = path.join(dir, e.name);
                if (e.isDirectory()) walk(p);
                else if (e.name.endsWith('.ts') && e.name !== 'sampleNames.ts') sources.push(p);
            }
        };
        walk(FLOOR4);
        for (const file of sources) {
            const text = fs.readFileSync(file, 'utf8');
            /* a quoted sample name outside sampleNames.ts */
            const typed = text.match(/['"`](?:sfx|amb|music|announcer|station)-[A-Za-z-]+['"`]/g) ?? [];
            expect(typed, path.relative(ROOT, file)).toEqual([]);
            /* every SAMPLE.x used is defined */
            for (const m of text.matchAll(/\bSAMPLE\.(\w+)/g))
                expect(Object.keys(SAMPLE), `${path.relative(ROOT, file)}: SAMPLE.${m[1]}`).toContain(m[1]);
        }
    });

    it('every file is a small mono MP3 at 32 kHz (music 64 kb/s, the rest 48 kb/s)', () => {
        let total = 0;
        for (const f of files) {
            const p = path.join(MEDIA, `${f}.mp3`);
            const frame = firstFrame(p);
            expect(frame, f).toMatchObject({ rate: 32000, mono: true, kbps: f.startsWith('music-') ? 64 : 48 });
            total += fs.statSync(p).size;
        }
        /* the budget: about 1.7 MB of MP3 (2.2 MB once inlined as base64) */
        expect(total).toBeLessThan(2_000_000);
    });

    it('has its licence note', () => {
        expect(fs.readFileSync(path.join(MEDIA, 'LICENSE.txt'), 'utf8')).toMatch(/ElevenLabs/);
    });
});
