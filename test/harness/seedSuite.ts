import { describe, expect, it } from 'vitest';
import type { NearMiss, Program, RoomLogic } from '../../src/engine/contract.ts';
import { CError, compile } from '../../src/minic.js';

/* The generic per-room test over many simulated PCs (artifacts/architecture.md §10, item 2). It takes a floor's rooms
   as they are written (a list of RoomLogic) and a function that makes one PC's numbers from a seed, and for every seed
   it asks each room's OWN check() the same five questions:

     1. the starter fails                      (the student has something to fix)
     2. the answer passes, and its main runs   (the teacher's answer is really an answer)
     3. every declared near-miss fails         (a plausible wrong fix is not accepted)
     4. another PC's answer fails              (a number read off the neighbour's screen does not work here)
     5. the hidden values vary across seeds    (so there is something to find, and it differs from PC to PC)

   Nothing here knows a floor: no room source is read, no message is matched. Floors 2, 3 and 4 call it with their own
   rooms. The checks go through the interpreter (src/minic.js), exactly as the game does. */

export interface SeedSuiteOptions<D> {
    /** the describe() title */
    name: string;
    rooms: readonly RoomLogic<D>[];
    /** one PC's numbers: pure, the same seed gives the same numbers */
    data(seed: number): D;
    /** default: 80 seeds, 1 + k * 7919 (the seeds of the golden record) */
    seeds?: number[];
    /** how many different hidden values a room must show over the seeds, by room id (default 2) */
    variety?: Record<number, number>;
    /** the totals the whole run must reach: pins the suite so a list that silently shrinks fails */
    totals?: Partial<SeedTotals>;
}

export interface SeedTotals {
    starters: number;
    answers: number;
    mains: number;
    nearMisses: number;
    otherPcs: number;
}

export const DEFAULT_SEEDS: number[] = Array.from({ length: 80 }, (_, k) => 1 + k * 7919);

/** The answer with one near-miss applied (every occurrence of `find`). A pattern that is not in the answer is a mistake. */
export function applyNearMiss<D>(answer: string, nearMiss: NearMiss<D>, d: D): string {
    const find = nearMiss.find(d);
    if (!answer.includes(find))
        throw new Error(`near-miss "${nearMiss.what}": ${JSON.stringify(find)} is not in the answer`);
    return answer.split(find).join(nearMiss.replace(d));
}

/** Does this source pass the room's check for this PC? A program the interpreter refuses counts as not passing. */
export function passes<D>(room: RoomLogic<D>, source: string, d: D): boolean {
    let program: Program;
    try {
        program = compile(source) as unknown as Program;
    } catch (e) {
        if (e instanceof CError) return false;
        throw e;
    }
    return room.check(program, d).ok;
}

const hiddenOf = <D>(room: RoomLogic<D>, d: D): string | null => (room.hidden ? String(room.hidden(d)) : null);

/** Registers the suite's tests. Call it at the top level of a *.test.ts file. */
export function seedSuite<D>(options: SeedSuiteOptions<D>): void {
    const { rooms, data } = options;
    const seeds = options.seeds ?? DEFAULT_SEEDS;
    const pcs = seeds.map((seed) => ({ seed, d: data(seed) }));
    const tally: SeedTotals = { starters: 0, answers: 0, mains: 0, nearMisses: 0, otherPcs: 0 };

    describe(`${options.name}: ${rooms.length} rooms over ${seeds.length} PCs`, () => {
        it('gives the same numbers for the same seed', () => {
            for (const { seed, d } of pcs) expect(JSON.stringify(data(seed)), `seed ${seed}`).toBe(JSON.stringify(d));
        });

        for (const room of rooms) {
            describe(`room ${room.id}`, () => {
                it('the starter fails on every PC', () => {
                    const wrong: string[] = [];
                    for (const { seed, d } of pcs) {
                        if (room.starter(d) === room.answer(d)) wrong.push(`seed ${seed}: starter is the answer`);
                        else if (passes(room, room.starter(d), d)) wrong.push(`seed ${seed}: the starter PASSES`);
                        else tally.starters++;
                    }
                    expect(wrong).toEqual([]);
                });

                it('the answer passes on every PC, and its main runs', () => {
                    const wrong: string[] = [];
                    for (const { seed, d } of pcs) {
                        if (passes(room, room.answer(d), d)) tally.answers++;
                        else wrong.push(`seed ${seed}: the answer FAILS`);
                        try {
                            (compile(room.answer(d)) as unknown as Program).run('main', []);
                            tally.mains++;
                        } catch (e) {
                            wrong.push(`seed ${seed}: the answer's main stops: ${(e as { en?: string }).en ?? e}`);
                        }
                    }
                    expect(wrong).toEqual([]);
                });

                it('the answer is judged the same every time, and "ok" means every step was good', () => {
                    for (const { seed, d } of pcs.slice(0, 10)) {
                        const program = compile(room.answer(d)) as unknown as Program;
                        const a = room.check(program, d);
                        const b = room.check(program, d);
                        expect(JSON.stringify(b), `seed ${seed}`).toBe(JSON.stringify(a));
                        expect(a.ok, `seed ${seed}`).toBe(true);
                        expect(a.steps.length, `seed ${seed}: steps`).toBeGreaterThan(0);
                        expect(
                            a.steps.every((s) => s.good),
                            `seed ${seed}: every step of a passing answer is good`,
                        ).toBe(true);
                        expect(a.message.zh && a.message.en, `seed ${seed}: the solved message`).toBeTruthy();
                    }
                });

                it('every near-miss fails on every PC', () => {
                    const wrong: string[] = [];
                    for (const { seed, d } of pcs) {
                        for (const nearMiss of room.nearMisses ?? []) {
                            let source: string;
                            try {
                                source = applyNearMiss(room.answer(d), nearMiss, d);
                            } catch (e) {
                                wrong.push(`seed ${seed}: ${(e as Error).message}`);
                                continue;
                            }
                            if (passes(room, source, d))
                                wrong.push(`seed ${seed}: near-miss "${nearMiss.what}" PASSES`);
                            else tally.nearMisses++;
                        }
                    }
                    expect(wrong).toEqual([]);
                });

                it("another PC's answer fails here", () => {
                    if (!room.hidden) return;
                    const wrong: string[] = [];
                    const half = Math.min(30, Math.floor(pcs.length / 2));
                    for (const a of pcs.slice(0, half)) {
                        for (const b of pcs.slice(half, half * 2)) {
                            if (hiddenOf(room, a.d) === hiddenOf(room, b.d)) continue;
                            if (passes(room, room.answer(a.d), b.d))
                                wrong.push(`seed ${a.seed}'s answer passes on seed ${b.seed}`);
                            else tally.otherPcs++;
                        }
                    }
                    expect(wrong).toEqual([]);
                });

                it('the hidden value differs from PC to PC', () => {
                    if (!room.hidden) return;
                    const seen = new Set(pcs.map(({ d }) => hiddenOf(room, d)));
                    const want = options.variety?.[room.id] ?? 2;
                    expect([...seen].length, `distinct hidden values: ${[...seen].join(' | ')}`).toBeGreaterThanOrEqual(
                        want,
                    );
                });
            });
        }

        it('ran every check', () => {
            const summary = `${seeds.length} PCs · starters fail ${tally.starters} · answers pass ${tally.answers} · mains run ${tally.mains} · near-misses fail ${tally.nearMisses} · other PCs' numbers fail ${tally.otherPcs}`;
            if (options.totals) expect(tally).toMatchObject(options.totals);
            expect(tally.starters).toBe(seeds.length * rooms.length);
            expect(tally.answers).toBe(seeds.length * rooms.length);
            expect(tally.mains).toBe(seeds.length * rooms.length);
            console.log(summary);
        });
    });
}
