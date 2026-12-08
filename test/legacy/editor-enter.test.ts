import { expect, it } from 'vitest';
import { countLines, legacySuite, linesMatching } from './run-legacy';

/* test/editor-enter.test.js: simulates typing in the editor (CodeMirror state only) and checks the indentation.
   It prints `ok   <case>` or `BAD <case>` (with got and want lines) and "N/M as expected", and it exits 0 even
   when a case is bad, so the exit code alone proves nothing. It had 45 cases when this wrapper was written. */
const CASES = 45;

legacySuite('test/editor-enter.test.js', (run) => {
    it('prints no BAD case', () => {
        expect(linesMatching(run(), /^BAD /)).toEqual([]);
    });

    it(`reports "${CASES}/${CASES} as expected" and one ok line for each case`, () => {
        expect(run().lines).toContain(`${CASES}/${CASES} as expected`);
        expect(countLines(run(), /^ok {3}/)).toBe(CASES);
    });
});
