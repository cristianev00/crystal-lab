import { expect, it } from 'vitest';
import { legacySuite, linesMatching } from './run-legacy';

/* test/minic-structs.test.js: structs and the small pointer model of Floor 5's copy of the interpreter
   (src/floors/floor5/minic.js). Prints `FAIL <name>` and "N passed, M failed"; exits 1 on a failure. 110 checks when
   this wrapper was written; the count is a floor. */
legacySuite('test/minic-structs.test.js', (run) => {
    it('prints no FAIL line', () => {
        expect(linesMatching(run(), /^FAIL /)).toEqual([]);
    });
    it('reports "N passed, 0 failed" with N at least 110', () => {
        const summary = /^(\d+) passed, (\d+) failed$/m.exec(run().stdout);
        expect(summary).not.toBeNull();
        expect(Number(summary?.[2])).toBe(0);
        expect(Number(summary?.[1])).toBeGreaterThanOrEqual(110);
    });
});
