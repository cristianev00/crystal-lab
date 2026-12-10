import { expect, it } from 'vitest';
import { legacySuite } from './run-legacy';

/* test/floor5.logic.test.mjs: Floor 5's room logic (room 4, the pilot) over 100 PCs with Floor 5's own interpreter
   (starter fails, answer passes, near-misses and other PCs' hours fail, the data's shape, three pinned seeds). Exits
   1 on any problem. */
legacySuite('test/floor5.logic.test.mjs', (run) => {
    it('checks 100 PCs and ends with "all good"', () => {
        expect(run().stdout).toMatch(/^100 PCs · starters fail 100 · answers pass 100 \(mains print 100\)/m);
        expect(run().lines).toContain('all good');
    });
});
