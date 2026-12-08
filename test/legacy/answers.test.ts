import { expect, it } from 'vitest';
import { countLines, legacySuite, linesMatching } from './run-legacy';

/* test/answers.test.js: Floor 1. For each of its 7 levels the starter must fail and the answer must pass. */
const FLOOR1_LEVELS = 7;

legacySuite('test/answers.test.js', (run) => {
    it('prints no (bad) line', () => {
        expect(linesMatching(run(), /\(bad\)/)).toEqual([]);
    });

    it(`says "starter fails (good), answer passes (good)" for all ${FLOOR1_LEVELS} levels`, () => {
        const good = /^level \d+: starter fails \(good\), answer passes \(good\)$/;
        expect(countLines(run(), good)).toBe(FLOOR1_LEVELS);
        expect(countLines(run(), /^level \d+:/)).toBe(FLOOR1_LEVELS);
    });
});
