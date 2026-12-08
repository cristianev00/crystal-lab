import { expect, it } from 'vitest';
import { legacySuite, linesMatching } from './run-legacy';

/* test/minic-strings.test.js: the interpreter's string checks (Floor 4). Prints `FAIL <name>` and "N passed, M failed";
   exits 1 on a failure. 49 checks when this wrapper was written; the count is a floor. */
legacySuite('test/minic-strings.test.js', (run) => {
    it('prints no FAIL line', () => {
        expect(linesMatching(run(), /^FAIL /)).toEqual([]);
    });
    it('reports "N passed, 0 failed" with N at least 49', () => {
        const summary = /^(\d+) passed, (\d+) failed$/m.exec(run().stdout);
        expect(summary).not.toBeNull();
        expect(Number(summary?.[2])).toBe(0);
        expect(Number(summary?.[1])).toBeGreaterThanOrEqual(49);
    });
});
