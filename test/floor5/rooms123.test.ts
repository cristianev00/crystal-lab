import { describe, expect, it } from 'vitest';
import { FATHER, FELIX, pageTotal, results, roomData, suzhou } from '../../src/floors/floor5/data.ts';
import { beadsFor, digits } from '../../src/floors/floor5/kit/abacus.ts';
import { layout, noteSpot, SCROLL } from '../../src/floors/floor5/kit/lineage.ts';
import { note123, RESULT123 } from '../../src/floors/floor5/kit/notes123.ts';
import { ledgerTotal, sumText, zhYear } from '../../src/floors/floor5/kit/pages123.ts';
import { clueText } from '../../src/floors/floor5/rooms/room3.logic.ts';

/* The pure parts of the rooms 1-3 scenes: the abacus's beads for a number, the 世系图's layout, the brushed sums and
   years, and the notebook lines each room writes. */

describe('abacus beads', () => {
    it('splits a number into five rods, ten-thousands first', () => {
        expect(digits(0)).toEqual([0, 0, 0, 0, 0]);
        expect(digits(1234)).toEqual([0, 1, 2, 3, 4]);
        expect(digits(98765)).toEqual([9, 8, 7, 6, 5]);
    });
    it('raises the upper bead for 5-9 and as many lower beads as the rest', () => {
        for (let d = 0; d <= 9; d++) {
            const b = beadsFor(d);
            expect(b).toHaveLength(7);
            const upper = b.slice(5).filter(Boolean).length;
            const lower = b.slice(0, 5).filter(Boolean).length;
            expect(upper * 5 + lower).toBe(d);
        }
    });
});

describe('the 世系图 layout', () => {
    for (const seed of [1, 2, 3, 7, 42]) {
        it(`seed ${seed}: every man on the scroll, Felix alone at the bottom, the father in the middle row`, () => {
            const d = roomData(seed);
            const spots = layout(d.room3.list);
            expect(spots).toHaveLength(d.room3.list.length);
            const felix = spots.find((s) => s.name === FELIX);
            expect(felix?.gen).toBe(2);
            expect(spots.find((s) => s.name === FATHER)?.gen).toBe(1);
            for (const s of spots) {
                expect(s.x).toBeGreaterThan(0);
                expect(s.x).toBeLessThan(SCROLL.w);
                expect(s.bottom).toBeLessThan(SCROLL.h);
            }
            /* no two names of a row overlap */
            for (const a of spots)
                for (const b of spots)
                    if (a !== b && a.gen === b.gen) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(40);
            const n = noteSpot(spots);
            expect(n.x).toBeGreaterThan(0);
            expect(n.y).toBeLessThan(SCROLL.h);
        });
    }
});

describe('brushed numbers', () => {
    it('writes sums and years in Chinese numerals', () => {
        expect(sumText(18)).toBe('共十八块');
        expect(sumText(24)).toBe('共二十四块');
        expect(zhYear(1899)).toBe('一八九九');
        expect(zhYear(1925)).toBe('一九二五');
    });
    it('writes the ledger total in 苏州码子', () => {
        const d = roomData(1);
        const t = pageTotal(d.room2.pages[0]);
        expect(ledgerTotal(t)).toBe(suzhou(t));
    });
});

describe('the notebook lines of rooms 1-3', () => {
    const d = roomData(1);
    const r = results(d);
    it('one question per room', () => {
        expect(Object.keys(RESULT123).map(Number)).toEqual([1, 2, 3]);
    });
    it('nothing before the room is solved or its clue found', () => {
        for (const room of [1, 2, 3]) expect(note123(room, d, { clue: false, solved: false })).toBeNull();
    });
    it('the result once solved', () => {
        for (const room of [1, 2, 3]) {
            const value = r[room - 1];
            expect(value).not.toBeNull();
            const note = note123(room, d, { clue: false, solved: true });
            expect(note?.zh).toContain(String(value));
        }
    });
    it("room 3's clue is the 世系图 note", () => {
        const note = note123(3, d, { clue: true, solved: false });
        expect(note?.zh).toContain(clueText(d).zh);
    });
});
