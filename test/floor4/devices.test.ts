/* Floor 4 rooms 2-6: what each device does with the real check's results (the pure *.ticket / *.timetable /
   *.labels / *.sign modules), the notebook lines, the gate's lock-out and the ending text, over many PCs. The checks
   are the rooms' own, run on the real interpreter, like the game does. */
import { describe, expect, it } from 'vitest';
import type { CheckResult, Program, RoomLogic } from '../../src/engine/contract.ts';
import { decode, type Floor4Data, HOME, LOCKOUT, PASSWORDS, roomData } from '../../src/floors/floor4/data.ts';
import { FLAP_CHARS } from '../../src/floors/floor4/kit/board.ts';
import { cellsOf, glyphIndex } from '../../src/floors/floor4/kit/display.ts';
import { endingLines } from '../../src/floors/floor4/kit/ending.ts';
import { afterRun, FRESH_GATE, GATE_HINTS, gateRun, lockLeft } from '../../src/floors/floor4/kit/gate.ts';
import { clueText, noteFor, resultsLine, resultText } from '../../src/floors/floor4/kit/notebook.ts';
import { room2 } from '../../src/floors/floor4/rooms/room2.logic.ts';
import { fareText, ticketBeats } from '../../src/floors/floor4/rooms/room2.ticket.ts';
import { room3 } from '../../src/floors/floor4/rooms/room3.logic.ts';
import { countedCells, timetableBeats } from '../../src/floors/floor4/rooms/room3.timetable.ts';
import { labelBeats, parseGot } from '../../src/floors/floor4/rooms/room4.labels.ts';
import { room4 } from '../../src/floors/floor4/rooms/room4.logic.ts';
import { room5 } from '../../src/floors/floor4/rooms/room5.logic.ts';
import { signBeats } from '../../src/floors/floor4/rooms/room5.sign.ts';
import { room6 } from '../../src/floors/floor4/rooms/room6.logic.ts';
import { charList } from '../../src/floors/floor4/strings.ts';
import { compile } from '../../src/minic.js';

/* the carriage sign's atlas has the old '#' flaps too */
const SIGN_CHARS = `${FLAP_CHARS}#`;
const SEEDS = Array.from({ length: 30 }, (_, k) => 1 + k * 7919);
const run = (logic: RoomLogic<Floor4Data>, src: string, d: Floor4Data): CheckResult =>
    logic.check(compile(src) as unknown as Program, d);
/* every near-miss of a room, applied to its answer */
const misses = (logic: RoomLogic<Floor4Data>, d: Floor4Data): string[] =>
    (logic.nearMisses ?? [])
        .map((m) => logic.answer(d).replace(m.find(d), m.replace(d)))
        .filter((src) => src !== logic.answer(d));

describe('kit/display.ts', () => {
    it('sorts vertices into cells by their x', () => {
        const xs = [-0.04, 0.04, 0.09, 0.17, 0.21, 0.29, 5];
        expect(cellsOf(xs, 3, 0.125)).toEqual([
            [0, 1],
            [2, 3],
            [4, 5],
        ]);
    });
    it('knows a gap between two groups of cells', () => {
        expect(cellsOf([0, 0.1, 0.35], 3, 0.1, [1, 0.15])).toEqual([[0], [1], [2]]);
    });
    it('shows letters in capitals and unknown characters as the blank', () => {
        expect(glyphIndex({ chars: ' AB' }, 'b')).toBe(2);
        expect(glyphIndex({ chars: ' AB' }, '?')).toBeLessThanOrEqual(0);
    });
});

describe('room 2: the ticket printer', () => {
    it('prints the fare in three cells', () => {
        expect(fareText('30')).toBe('¥30');
        expect(fareText('6')).toBe('¥6 ');
        expect(fareText('—')).toBe('---');
        expect(fareText('1234')).toBe('234');
    });
    it('prints one ticket when right (its fare is r2), every ticket tried when wrong', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            const ok = ticketBeats(run(room2, room2.answer(d), d), d.room2.tests);
            expect(ok).toHaveLength(1);
            expect(ok[0]?.finale).toBe(true);
            expect(ok[0]?.fare.replace('¥', '').trim()).toBe(String(d.room6.results[1]));
            for (const src of [room2.starter(d), ...misses(room2, d)]) {
                const r = run(room2, src, d);
                if (r.ok) continue;
                const beats = ticketBeats(r, d.room2.tests);
                expect(beats.some((b) => b.finale)).toBe(false);
                expect(beats.at(-1)?.good).toBe(false);
            }
        }
    });
});

describe('room 3: the timetable', () => {
    it('lights the code letter, or what a wrong count most likely counted', () => {
        expect(countedCells('ANNING', 'N', 3)).toEqual({ cells: [1, 2, 4], over: false });
        expect(countedCells('ANNING', 'N', 6).cells).toHaveLength(6);
        expect(countedCells('ANNING', 'N', 3 - 0).over).toBe(false);
        expect(countedCells('ANNING', 'N', 9).over).toBe(true);
    });
    it('right: every row lights exactly the code letters; wrong: the last row is not good', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            const beats = timetableBeats(run(room3, room3.answer(d), d), d.room3.tests, d.room3.code);
            expect(beats.at(-1)?.finale).toBe(true);
            for (const b of beats) for (const c of b.cells) expect(b.name[c]).toBe(d.room3.code);
            const bad = run(room3, room3.starter(d), d);
            expect(bad.ok).toBe(false);
            expect(timetableBeats(bad, d.room3.tests, d.room3.code).at(-1)?.good).toBe(false);
        }
    });
});

describe('room 4: the luggage labels', () => {
    it('reads what repair() left and returned', () => {
        expect(parseGot('"DONGGUAN" 2')).toEqual({ text: 'DONGGUAN', count: 2 });
        expect(parseGot('"DO#G…" 0')).toEqual({ text: 'DO#G', count: 0 });
        expect(parseGot('—')).toBeNull();
    });
    it('right: the smudges become the letter and the count is the number of smudges', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            const beats = labelBeats(run(room4, room4.answer(d), d), d.room4.tests);
            expect(beats.at(-1)?.finale).toBe(true);
            for (const b of beats) {
                const blots = [...b.from].filter((c) => c === '#').length;
                expect(b.count).toBe(blots);
                expect(b.changed).toHaveLength(blots);
                for (const k of b.changed) expect(b.shows?.[k]).toBe(d.room4.fix);
            }
        }
    });
});

describe('room 5: the destination sign', () => {
    it('right: the name clacks in and the old flaps after it go blank', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            const beats = signBeats(run(room5, room5.answer(d), d), d.room5.tests, 11, SIGN_CHARS);
            expect(beats).toHaveLength(1);
            const b = beats[0];
            expect(b?.finale).toBe(true);
            expect(b?.over.startsWith(d.room5.tests[0]?.want.toUpperCase() ?? '?')).toBe(true);
            expect(b?.blank.every((k) => k >= (d.room5.tests[0]?.want.length ?? 0))).toBe(true);
        }
    });
    it('wrong: the flaps that differ from the right sign jam', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            for (const src of [room5.starter(d), ...misses(room5, d)]) {
                const r = run(room5, src, d);
                if (r.ok) continue;
                const last = signBeats(r, d.room5.tests, 11, SIGN_CHARS).at(-1);
                if (!last) continue;
                expect(last.good).toBe(false);
                if (last.shows !== null) expect(last.wrong.length).toBeGreaterThan(0);
            }
        }
    });
});

describe('the notebook', () => {
    it('writes the clue once found, the result once solved, both in one line', () => {
        const d = roomData(1);
        expect(noteFor(5, d, { clue: false, solved: false })).toBeNull();
        expect(noteFor(5, d, { clue: true, solved: false })?.zh).toBe(clueText(5, d)?.zh);
        const both = noteFor(5, d, { clue: true, solved: true });
        expect(both?.zh).toContain(`前 ${d.room5.k} 个字符`);
        expect(both?.zh).toContain(`r5 = ${d.room6.results[4]}`);
        expect(noteFor(1, d, { clue: true, solved: true })?.zh).toBe(resultText(1, d)?.zh);
    });
    it('rooms 2-4 hide nothing: no clue line, their value is in the task box (student mode too)', () => {
        for (const seed of [1, 42, 7920]) {
            const d = roomData(seed);
            for (const room of [2, 3, 4]) {
                expect(clueText(room, d)).toBeNull();
                expect(noteFor(room, d, { clue: true, solved: false })).toBeNull();
                expect(noteFor(room, d, { clue: true, solved: true })?.zh).toBe(resultText(room, d)?.zh);
            }
            const value = { 2: String(d.room2.price), 3: `'${d.room3.code}'`, 4: `'${d.room4.fix}'` } as const;
            for (const room of [2, 3, 4] as const) {
                const t = ([room2, room3, room4] as RoomLogic<Floor4Data>[])[room - 2]?.text(d, false);
                expect(t?.zh.note, `room ${room} note`).toContain(value[room]);
                expect(t?.en.note, `room ${room} note`).toContain(value[room]);
                expect(`${t?.zh.task}${t?.zh.note}`, `room ${room} asks to find nothing`).not.toMatch(/找/);
                expect(`${t?.en.task}${t?.en.note}`).not.toMatch(/\bfind\b/i);
            }
            /* room 5 still hides K in the room */
            const t5 = (room5 as RoomLogic<Floor4Data>).text(d, false);
            expect(t5?.zh.note).not.toContain(String(d.room5.k));
            expect(t5?.zh.note).toContain('柱子上');
        }
    });
    it("the codebook line has a '?' for every room not solved", () => {
        const d = roomData(1);
        const line = resultsLine(d, [1, 3]);
        expect(line.en).toContain(`${d.room6.results[0]}, ?, ${d.room6.results[2]}, ?, ?`);
    });
    it('the five results spell the password in the codebook', () => {
        for (const seed of SEEDS) {
            const d = roomData(seed);
            expect(decode(d, d.room6.results)).toBe(d.room6.word);
        }
    });
});

describe('the bonus gate', () => {
    it('counts a wrong password only once same() works', () => {
        for (const seed of SEEDS.slice(0, 10)) {
            const d = roomData(seed);
            expect(gateRun(run(room6, room6.answer(d), d))).toBe('right');
            expect(gateRun(run(room6, room6.starter(d), d))).toBe('notCounted');
            const other = PASSWORDS.find((p) => p.word !== d.room6.word)?.word as string;
            const wrong = room6.answer(d).replace(charList(d.room6.word), charList(other));
            const r = run(room6, wrong, d);
            expect(r.ok).toBe(false);
            expect(gateRun(r)).toBe('wrong');
            /* the starter's same() with the right password: same() fails first, not counted */
            const typedOnly = room6.starter(d).replace(charList('?????'), charList(d.room6.word));
            expect(typedOnly).toContain(charList(d.room6.word));
            expect(gateRun(run(room6, typedOnly, d))).toBe('notCounted');
        }
    });
    it('locks for LOCKOUT.seconds after three wrong in a row, hint 1 then hint 2', () => {
        let s = { ...FRESH_GATE };
        const locks: number[] = [];
        let now = 0;
        for (let k = 0; k < 6; k++) {
            const a = afterRun(s, 'wrong', now);
            s = a.state;
            locks.push(a.lock);
            now += 1000;
        }
        expect(locks).toEqual([0, 0, 1, 0, 0, 2]);
        expect(s.locks).toBe(2);
        expect(lockLeft(s, now - 1000)).toBe(LOCKOUT.seconds);
        expect(lockLeft(s, now + LOCKOUT.seconds * 1000)).toBe(0);
        /* not-counted runs change nothing; a right one starts the count again and keeps the hints */
        expect(afterRun(s, 'notCounted', now).state).toBe(s);
        expect(afterRun({ wrong: 2, locks: 1, until: 0 }, 'right', now).state).toEqual({
            wrong: 0,
            locks: 1,
            until: 0,
        });
        expect(GATE_HINTS).toHaveLength(2);
    });
    it('the ending names this PC’s word and its meaning', () => {
        for (const seed of SEEDS.slice(0, 10)) {
            const d = roomData(seed);
            const lines = endingLines(d);
            expect(lines).toHaveLength(6);
            expect(lines[1]?.zh).toContain(`「${d.room6.word}」`);
            expect(lines[1]?.en).toContain(d.room6.meaning.en);
            expect(lines.at(-1)?.zh).toBe('第四层通关！');
        }
    });
    it('the story: Felix is Clara’s son, his 1936 train goes home to 巩县, and no line calls her his aunt', () => {
        const lines = endingLines(roomData(1));
        expect(lines[0]?.zh).toContain('1936');
        expect(lines[2]?.zh).toContain('克拉拉的儿子');
        expect(lines[2]?.zh).toContain('巩县');
        expect(lines[3]?.zh).toContain('妈妈的歌');
        expect(lines[3]?.zh).toContain('爸爸');
        expect(HOME).toEqual({
            from: { zh: '郑州', pinyin: 'ZHENGZHOU' },
            to: { zh: '巩县', pinyin: 'GONGXIAN' },
            year: '1936',
        });
        const all = [...PASSWORDS.flatMap((p) => [p.zh, p.en]), ...lines.flatMap((l) => [l.zh, l.en])].join('\n');
        for (const old of ['姑姑', 'aunt', 'nephew', '巩义南', 'GONGYINAN', "father's clock"])
            expect(all).not.toContain(old);
        expect(PASSWORDS.find((p) => p.word === 'CLARA')?.zh).toContain('妈妈');
        expect(PASSWORDS.find((p) => p.word === 'MUSIC')?.zh).toContain('妈妈的歌');
        expect(PASSWORDS.find((p) => p.word === 'CLOCK')?.zh).toContain('舅舅');
    });
});
