import { expect, it } from 'vitest';
import { legacySuite } from './run-legacy';

/* test/floor3.test.js: Floor 3, every one of its 80 PCs. It exits 1 on any problem and prints one summary line.
   These are the numbers it printed when this wrapper was written; they must stay exactly the same. */
const SUMMARY = "80 PCs · starters fail 480 · answers pass 480 · near-misses fail 1280 · other PCs' numbers fail 3226";
const EXAMPLE = 'example PC 1: start 2, stub 18, cracked 2, sour 3, programme {8,8,150,4,3}';

legacySuite('test/floor3.test.js', (run) => {
    it('prints the same summary line', () => {
        expect(run().lines).toContain(SUMMARY);
    });

    it('prints the same numbers for the example PC, and ends with "all good"', () => {
        expect(run().lines).toContain(EXAMPLE);
        expect(run().lines).toContain('all good');
    });

    it('reports no problems', () => {
        expect(run().stdout).not.toMatch(/problem\(s\)/);
    });
});
