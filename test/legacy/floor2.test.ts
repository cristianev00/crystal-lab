import { expect, it } from 'vitest';
import { countLines, legacySuite, linesMatching } from './run-legacy';

/* test/floor2.test.js: Floor 2. 20 lines said "(good)" when this wrapper was written:
   6 rooms (starter fails, answer passes), 2 never-ending-loop starters, 9 near misses that must fail,
   and 3 runs of room 6 with a cuckoo every 3, 4 and 5 minutes. */
const EXPECTED = {
    rooms: 6,
    loopStarters: 2,
    nearMisses: 9,
    cuckooRuns: 3,
};
const GOOD_LINES = EXPECTED.rooms + EXPECTED.loopStarters + EXPECTED.nearMisses + EXPECTED.cuckooRuns;

legacySuite('test/floor2.test.js', (run) => {
    it('prints no (bad) line, and ends with "all good"', () => {
        expect(linesMatching(run(), /\(bad\)/)).toEqual([]);
        expect(run().lines).toContain('all good');
    });

    it(`has exactly ${GOOD_LINES} (good) lines`, () => {
        expect(countLines(run(), /\(good\)/)).toBe(GOOD_LINES);
    });

    it('covers every room, loop starter, near miss and cuckoo run that it covered before', () => {
        const r = run();
        expect(countLines(r, /^room \d: starter fails \(good\), answer passes \(good\)/)).toBe(EXPECTED.rooms);
        expect(countLines(r, /^room \d starter: stops with the never-ending-loop message \(good\)$/)).toBe(
            EXPECTED.loopStarters,
        );
        expect(countLines(r, /^near miss room \d ".*": fails \(good\)$/)).toBe(EXPECTED.nearMisses);
        expect(
            countLines(
                r,
                /^room 6 with a cuckoo every \d minutes: answer passes \(good\), other numbers fail \(good\)$/,
            ),
        ).toBe(EXPECTED.cuckooRuns);
    });
});
