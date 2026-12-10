import { describe, expect, it } from 'vitest';
import type { CheckResult } from '../../src/engine/contract.ts';
import { roomData } from '../../src/floors/floor5/data.ts';
import { hourText, parseRecord, registerPlan } from '../../src/floors/floor5/kit/register.ts';
import { compile } from '../../src/floors/floor5/minic.js';
import { room4 } from '../../src/floors/floor5/rooms/room4.logic.ts';

/* what room 4's register page shows for the starter, the answer and each near miss, on several PCs: the scene's
   animation is driven by registerPlan alone, so this is the room's whole wrong/right story without a browser. */

const SEEDS = [1, 2, 3, 7, 42];

function plan(seed: number, src: string) {
    const d = roomData(seed);
    let result: CheckResult;
    try {
        // biome-ignore lint/suspicious/noExplicitAny: the interpreter's program type is untyped JS
        result = room4.check(compile(src) as any, d);
    } catch (e) {
        result = { ok: false, steps: [], message: { zh: '', en: '' }, error: e } as unknown as CheckResult;
    }
    return { d, p: registerPlan(result, d.room4.tests[0] as string[], d.room4.hour) };
}

describe('room 4 register plan', () => {
    it('reads a record and writes the hour', () => {
        expect(parseRecord('"A FU" 1 19')).toEqual({ name: 'A FU', left: 1, hour: 19 });
        expect(parseRecord('—')).toBeNull();
        expect(hourText(20)).toBe('二十点出门');
        expect(hourText(0)).toBe('零点出门');
    });

    for (const seed of SEEDS) {
        it(`seed ${seed}: answer, starter and near misses`, () => {
            const d = roomData(seed);
            const answer = plan(seed, room4.answer(d)).p;
            expect(answer.outcome).toBe('solved');
            expect(answer.lines.map((l) => l.kind)).toEqual(Array(5).fill('done'));
            expect(answer.lines[0]?.text).toBe(hourText(d.room4.hour));

            const starter = plan(seed, room4.starter(d)).p;
            expect(starter.outcome).toBe('copy');
            expect(starter.lines.every((l) => l.kind === 'fade')).toBe(true);

            const miss = (what: string) => {
                const m = room4.nearMisses?.find((x) => x.what === what);
                if (!m) throw new Error(`no near miss ${what}`);
                return plan(seed, room4.answer(d).replace(m.find(d), m.replace(d))).p;
            };
            const one = miss('only list[0] marked');
            expect(one.lines.map((l) => l.kind)).toEqual(['done', 'none', 'none', 'none', 'none']);
            expect(one.allDone).toBe(false);
            expect(miss('left set but hour not').lines.every((l) => l.kind === 'crossed')).toBe(true);
            const err = miss('s.left on a pointer');
            expect(err.outcome).toBe('error');
            expect(err.lines.every((l) => l.step === -1)).toBe(true);
        });
    }
});
