import { expect, it } from 'vitest';
import { legacySuite, linesMatching } from './run-legacy';

/* test/minic.test.js: the interpreter's own checks. It prints `FAIL <name>` for a failing check and a final
   "N passed, M failed" line, but it exits 0 even when something failed, so the exit code alone proves nothing.
   It had 61 checks when this wrapper was written. Other work may add checks (the string work does); none may go
   missing, so the count is a floor, not an exact number. */
const CHECKS_AT_THE_START = 61;

legacySuite('test/minic.test.js', (run) => {
    it('prints no FAIL line', () => {
        expect(linesMatching(run(), /^FAIL /)).toEqual([]);
    });

    it(`reports "N passed, 0 failed" with N at least ${CHECKS_AT_THE_START}`, () => {
        const summary = /^(\d+) passed, (\d+) failed$/m.exec(run().stdout);
        expect(summary, 'the summary line "N passed, M failed" is missing').not.toBeNull();
        expect(Number(summary?.[2]), 'checks that failed').toBe(0);
        expect(Number(summary?.[1])).toBeGreaterThanOrEqual(CHECKS_AT_THE_START);
    });
});
