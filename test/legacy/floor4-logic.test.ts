import { expect, it } from 'vitest';
import { legacySuite } from './run-legacy';

/* test/floor4.logic.test.mjs: Floor 4's room logic over 80 PCs (starters fail, answers pass, near-misses and other PCs'
   values fail, passwords spell listed words). Exits 1 on any problem. */
legacySuite('test/floor4.logic.test.mjs', (run) => {
    it('checks 80 PCs and ends with "all good"', () => {
        expect(run().stdout).toMatch(/^80 PCs · starters fail 480 · answers pass 480/m);
        expect(run().lines).toContain('all good');
    });
});
