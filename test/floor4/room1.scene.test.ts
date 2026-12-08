/* Floor 4 room 1: what the departure board shows for the real check's results (room1.board.ts, kit/board.ts), over
   many PCs. The check is the room's own (room1.logic.ts), run on the real interpreter, like the game does. */
import { describe, expect, it } from 'vitest';
import { atlasCell } from '../../src/engine/assets/bakedRoom.ts';
import type { Program } from '../../src/engine/contract.ts';
import { roomData, STATIONS } from '../../src/floors/floor4/data.ts';
import { boardText, FLAP_CHARS, flipPath, padRow } from '../../src/floors/floor4/kit/board.ts';
import { knownStations, stationName } from '../../src/floors/floor4/kit/stations.ts';
import { boardBeats, restRow } from '../../src/floors/floor4/rooms/room1.board.ts';
import { room1 } from '../../src/floors/floor4/rooms/room1.logic.ts';
import { compile } from '../../src/minic.js';

const COUNT = 8; /* cells in the top row of the board (M.flapRow.r0 count) */
const SEEDS = Array.from({ length: 40 }, (_, k) => 1 + k * 7919);
const check = (src: string, seed: number) => {
    const d = roomData(seed);
    return { d, result: room1.check(compile(src) as unknown as Program, d) };
};

describe('kit/board.ts', () => {
    it('reads what the array spells from a step, up to the stop, padded with blank flaps', () => {
        expect(boardText('"YANAN0G"', 8)).toBe('YANAN0G ');
        expect(boardText('"YANAN"', 8)).toBe('YANAN   ');
        expect(boardText('"YANANNG…"', 8)).toBe('YANANNG ');
        expect(boardText('"YANAN G"', 8)).toBe('YANAN G ');
        expect(boardText('"yan#n"', 8)).toBe('YAN-N   ');
        expect(boardText('"ABCDEFGHIJ"', 8)).toBe('ABCDEFGH');
        expect(boardText('—', 8)).toBeNull();
    });

    it('turns flaps forward through the atlas and always ends on the target', () => {
        expect(flipPath('A', 'A')).toEqual([]);
        expect(flipPath('A', 'C')).toEqual(['B', 'C']);
        const long = flipPath('N', '0');
        expect(long.length).toBeLessThanOrEqual(5);
        expect(long.at(-1)).toBe('0');
        for (const a of FLAP_CHARS)
            for (const b of 'AZ0 ') {
                const p = flipPath(a, b, 4);
                if (a !== b) expect(p.at(-1)).toBe(b);
                expect(p.length).toBeLessThanOrEqual(4);
            }
    });

    it('finds a glyph in the 8 x 5 atlas', () => {
        const atlas = { chars: FLAP_CHARS, cols: 8 };
        expect(atlasCell(atlas, ' ')).toEqual([0, 0]);
        expect(atlasCell(atlas, 'Y')).toEqual([1, 3]);
        expect(atlasCell(atlas, '0')).toEqual([3, 3]);
        expect(atlasCell(atlas, '#')).toEqual([0, 0]);
    });
});

describe('room1.board.ts over 40 PCs', () => {
    it('rests on the old long name', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            expect(restRow(d.room1.tests, COUNT)).toBe(padRow(d.room1.tests[0].old, COUNT));
        }
    });

    it('starter: the board shows the digit 0 at s[n] and the old letters after it stay', () => {
        for (const seed of SEEDS) {
            const { d, result } = check(room1.starter(roomData(seed)), seed);
            const t = d.room1.tests[0];
            const beats = boardBeats(result, d.room1.tests, COUNT);
            expect(result.ok).toBe(false);
            expect(beats).toHaveLength(1);
            const [b] = beats;
            expect(b.tape).toBe(padRow(t.tape, COUNT));
            expect(b.shows).toBe(padRow(`${t.word}0${t.tape.slice(t.word.length + 1)}`, COUNT));
            expect(b.shows?.[t.word.length]).toBe('0');
            expect(b.wrong).toContain(t.word.length);
            expect(b.finale).toBe(false);
        }
    });

    it('answer: one beat, the finale, blanking exactly the old flaps after the name', () => {
        for (const seed of SEEDS) {
            const { d, result } = check(room1.answer(roomData(seed)), seed);
            const t = d.room1.tests[0];
            const beats = boardBeats(result, d.room1.tests, COUNT);
            expect(result.ok).toBe(true);
            expect(beats).toHaveLength(1);
            const [b] = beats;
            expect(b.finale).toBe(true);
            expect(b.shows).toBe(padRow(t.word, COUNT));
            const after = [...b.tape];
            for (const k of b.blank) after[k] = ' ';
            expect(after.join('')).toBe(b.shows);
            expect(stationName(t.word).zh).not.toBe(t.word); /* every name has its Chinese name for the voice */
        }
    });

    it('near misses: the board shows what the array spells, and the wrong cells are named', () => {
        for (const seed of SEEDS.slice(0, 10)) {
            const d0 = roomData(seed);
            for (const miss of room1.nearMisses ?? []) {
                const src = room1.answer(d0).replace(miss.find(d0), miss.replace(d0));
                const { d, result } = check(src, seed);
                const beats = boardBeats(result, d.room1.tests, COUNT);
                expect(result.ok, miss.what).toBe(false);
                const last = beats.at(-1);
                expect(last?.good, miss.what).toBe(false);
                expect(last?.wrong.length, miss.what).toBeGreaterThan(0);
            }
        }
    });

    it('knows every station of data.ts', () => {
        expect(knownStations().sort()).toEqual([...STATIONS].sort());
    });
});
