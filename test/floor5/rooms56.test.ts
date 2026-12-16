import { describe, expect, it } from 'vitest';
import type { CheckResult } from '../../src/engine/contract.ts';
import { CLOCKMAKER, LOCKOUT, roomData } from '../../src/floors/floor5/data.ts';
import { zhAmount } from '../../src/floors/floor5/kit/brush.ts';
import { CREDIT, endingLines } from '../../src/floors/floor5/kit/ending.ts';
import { lanternLine, songMidi } from '../../src/floors/floor5/kit/finale.ts';
import { lidanPlan, sideRows } from '../../src/floors/floor5/kit/lidan.ts';
import { afterRun, FRESH_LOCK, keyOf, lockLeft, lockRun, ringAngle } from '../../src/floors/floor5/kit/lock.ts';
import { compile } from '../../src/floors/floor5/minic.js';
import { room5 } from '../../src/floors/floor5/rooms/room5.logic.ts';
import { BOOK_EXAMPLE, room6 } from '../../src/floors/floor5/rooms/room6.logic.ts';

/* the pure halves of room 5's 礼单 (kit/lidan.ts) and the bonus's lock, finale and ending (kit/lock.ts, kit/finale.ts,
   kit/ending.ts), on several PCs: what the scenes show is decided here, without a browser. */

const SEEDS = [1, 2, 3, 7, 42];

function check(logic: typeof room5 | typeof room6, seed: number, src: string): CheckResult {
    const d = roomData(seed);
    try {
        // biome-ignore lint/suspicious/noExplicitAny: the interpreter's program type is untyped JS
        return (logic.check as any)(compile(src) as any, d);
    } catch (e) {
        return { ok: false, steps: [], message: { zh: '', en: '' }, error: e } as unknown as CheckResult;
    }
}

describe('room 5: the 礼单 plan', () => {
    it.each(SEEDS)('seed %i: the starter counts only, the answer lights the bride, the clockmaker last', (seed) => {
        const d = roomData(seed);
        const R = d.room5;
        const starter = lidanPlan(check(room5, seed, room5.starter(d)), d);
        expect(starter.kind).toBe('countOnly');
        expect(starter.total).toBe('');
        const right = lidanPlan(check(room5, seed, room5.answer(d)), d);
        expect(right.kind).toBe('right');
        expect(right.main).toBeGreaterThan(0);
        expect(right.light).toEqual(sideRows(d, R.bride));
        const last = right.light[right.light.length - 1] as number;
        expect(R.tests[0][last]?.from).toBe(CLOCKMAKER);
        expect(right.total).toMatch(/元$/);
        /* list 1's three sides tick its lines; list 2's tests are another list */
        expect(right.ticks.filter((t) => t.side !== null).map((t) => t.side)).toEqual([1, 2, 3]);
    });

    it.each(SEEDS)("seed %i: another side's total lights that side, then fades (kind side)", (seed) => {
        const d = roomData(seed);
        const R = d.room5;
        const src = room5.answer(d).replace(`tally(g, 6, ${R.bride})`, `tally(g, 6, ${R.groom})`);
        const p = lidanPlan(check(room5, seed, src), d);
        expect(p.kind).toBe('side');
        expect(p.light).toEqual(sideRows(d, R.groom));
    });

    it('a total that counts every gift is written, then fades (kind wrongTotal)', () => {
        const d = roomData(1);
        const src = room5.answer(d).replace('if (g[i].side == side)', 'if (1)');
        const p = lidanPlan(check(room5, 1, src), d);
        expect(p.kind).toBe('wrongTotal');
        expect(p.total).toMatch(/元$/);
    });

    it('writes amounts the way the brush does', () => {
        expect(zhAmount(25)).toBe('二十五');
        expect(zhAmount(10)).toBe('十');
        expect(zhAmount(50)).toBe('五十');
        expect(zhAmount(105)).toBe('一百〇五');
        expect(zhAmount(120)).toBe('一百二十');
        expect(zhAmount(0)).toBe('零');
    });
});

describe('the bonus lock', () => {
    it.each(SEEDS)('seed %i: the starter is not counted, a wrong key is, the answer is right', (seed) => {
        const d = roomData(seed);
        expect(lockRun(check(room6, seed, room6.starter(d)))).toBe('notCounted');
        const answer = room6.answer(d);
        expect(lockRun(check(room6, seed, answer))).toBe('right');
        const zeros = answer.replace(`{${d.room6.positions.join(', ')}}`, '{0, 0, 0, 0, 0}');
        expect(lockRun(check(room6, seed, zeros))).toBe('notCounted');
        const wrong = answer.replace(
            `{${d.room6.positions.join(', ')}}`,
            `{${[(d.room6.positions[0] % 8) + 1, ...d.room6.positions.slice(1)].join(', ')}}`,
        );
        expect(lockRun(check(room6, seed, wrong))).toBe('wrong');
    });

    it('says how many rings are right, the same words whichever ring is wrong', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            const P = d.room6.positions;
            const answer = room6.answer(d);
            const said = P.map((_, k) => {
                const key = P.map((p, j) => (j === k ? (p % 8) + 1 : p));
                const m = check(room6, seed, answer.replace(`{${P.join(', ')}}`, `{${key.join(', ')}}`)).message;
                expect(m.zh).toContain('五个环里对了 4 个');
                expect(m.en).toContain('4 of the 5 rings are right');
                return [m.zh, m.en].map((s) => s.replace(/「.*?」/, '「」')).join('|');
            });
            expect(new Set(said).size).toBe(1);
        }
    });

    it("keeps the code book's example number out of every real row", () => {
        for (let seed = 1; seed <= 300; seed++)
            for (const row of roomData(seed).room6.codebook)
                expect(row.cells.map((c) => c.n)).not.toContain(BOOK_EXAMPLE.n);
    });

    it('jams after three wrong keys in a row, hint 1 then hint 2, for LOCKOUT.seconds', () => {
        let s = { ...FRESH_LOCK };
        const now = 1_000_000;
        const locks: number[] = [];
        for (let k = 0; k < 6; k++) {
            const r = afterRun(s, 'wrong', now);
            s = r.state;
            locks.push(r.lock);
        }
        expect(locks).toEqual([0, 0, 1, 0, 0, 2]);
        expect(lockLeft(s, now)).toBe(LOCKOUT.seconds);
        expect(lockLeft(s, now + LOCKOUT.seconds * 1000)).toBe(0);
        /* a right key clears the count but keeps the hints */
        const right = afterRun({ wrong: 2, locks: 1, until: 0 }, 'right', now).state;
        expect(right).toEqual({ wrong: 0, locks: 1, until: 0 });
        expect(afterRun(s, 'notCounted', now).state).toBe(s);
    });

    it('reads the key and turns the rings', () => {
        expect(keyOf('8 7 3 3 6')).toEqual([8, 7, 3, 3, 6]);
        expect(keyOf('8 7 3')).toBeNull();
        expect(ringAngle(1)).toBe(0);
        expect(ringAngle(3)).toBeCloseTo(Math.PI / 2);
        expect(ringAngle(0)).toBe(0);
    });
});

describe('the finale', () => {
    it("plays Clara's song in G", () => {
        expect(songMidi()).toEqual([67, 71, 74, 76, 74, 71, 69, 67]);
    });

    it('keeps every lantern of the line inside the far plane, out through the door', () => {
        const rest = { x: 0.95, y: 1.5, z: 0.35 };
        const line = lanternLine(
            { x: 0.85, y: 0.95, z: -11 },
            { x: -2.15, y: 0.95, z: -49 },
            { count: 24, spacing: 1.6, maxDist: 55, rest },
        );
        expect(line.length).toBe(24);
        for (const p of line) {
            expect(Math.hypot(p.x - rest.x, p.y - rest.y, p.z - rest.z)).toBeLessThanOrEqual(55);
            expect(p.z).toBeLessThan(-11);
            expect(p.z).toBeGreaterThan(-49);
        }
        /* a longer line stops at the far end */
        expect(
            lanternLine({ x: 0, y: 1, z: -11 }, { x: 0, y: 1, z: -20 }, { count: 24, spacing: 1.6, maxDist: 55, rest })
                .length,
        ).toBeLessThan(24);
    });

    it.each(SEEDS)("seed %i: the ending card carries this PC's phrase and the credits", (seed) => {
        const d = roomData(seed);
        const lines = endingLines(d);
        expect(lines.some((l) => l.zh.includes(`「${d.room6.phrase}」`))).toBe(true);
        expect(lines[lines.length - 1]?.zh).toBe('第五层通关！');
        expect(CREDIT).toContain('Magenta RealTime 2 (CC-BY 4.0)');
        expect(CREDIT).toContain('ElevenLabs');
    });
});
