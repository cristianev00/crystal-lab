/* notebook.ts  -  what Floor 5 writes into the clue notebook (engine/notebook.ts: window event 'clue-found', detail
   { zh, en }, ONE line per room, shown in the task box). Like Floor 4's kit/notebook.ts, a room's line is made of what
   it has: its hidden clue once found (room 4: the 水牌 by the gate, clueText of room4.logic.ts) and its result r4 once
   solved (data.ts results(): r4 = H), e.g. "院门边的水牌：十九点全院出门（H = 19） · 本间结果 r4 = 19（几点出门）".
   Which clues were found is kept under 'escape5.found' (inside the floor's save slot, so the teacher's "clear" and the
   6-hour fresh start drop it with the progress); the solved rooms are the engine's own 'escape5.solved'.
   noteFor() is pure, so the tests use it. */
import type {
    Bilingual,
    BuiltRoom,
    CheckResult,
    PlayContext,
    RoomScene,
    SceneContext,
} from '../../../engine/contract.ts';
import { type Floor5Data, results } from '../data.ts';
import { clueText as room4Clue } from '../rooms/room4.logic.ts';
import { clueText as room5Clue } from '../rooms/room5.logic.ts';

export const SLOT = 'escape5.';
const FOUND = `${SLOT}found`;
const SOLVED = `${SLOT}solved`;

function read<T>(key: string, fallback: T): T {
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : (JSON.parse(v) as T);
    } catch {
        return fallback;
    }
}

export const isFound = (room: number): boolean => read<number[]>(FOUND, []).includes(room);

export function markFound(room: number): void {
    const all = read<number[]>(FOUND, []);
    if (all.includes(room)) return;
    all.push(room);
    try {
        localStorage.setItem(FOUND, JSON.stringify(all));
    } catch {
        /* private window */
    }
}

export const solvedRooms = (): number[] => read<number[]>(SOLVED, []);

/* each room's hidden clue as the notebook writes it (room 4: the 水牌; room 5: the slip inside the 礼单's cover) */
const CLUES: Record<number, (d: Floor5Data) => Bilingual> = { 4: room4Clue, 5: room5Clue };
export function clueText(room: number, d: Floor5Data): Bilingual | null {
    return CLUES[room]?.(d) ?? null;
}

/* what each room's result means (artifacts/floor5-concepts.md: the 字码锁 meta reads them) */
const RESULT: Record<number, Bilingual> = {
    4: { zh: '几点出门', en: 'the hour they left' },
    5: { zh: '女方亲友的礼金合计', en: "the bride's side's total" },
};

export function resultText(room: number, d: Floor5Data): Bilingual | null {
    const r = results(d)[room - 1];
    const what = RESULT[room];
    if (r === null || r === undefined || !what) return null;
    return { zh: `本间结果 r${room} = ${r}（${what.zh}）`, en: `room result r${room} = ${r} (${what.en})` };
}

export function noteFor(room: number, d: Floor5Data, has: { clue: boolean; solved: boolean }): Bilingual | null {
    const parts = [has.clue ? clueText(room, d) : null, has.solved ? resultText(room, d) : null].filter(
        (b): b is Bilingual => !!b,
    );
    if (!parts.length) return null;
    return { zh: parts.map((b) => b.zh).join(' · '), en: parts.map((b) => b.en).join(' · ') };
}

export function jot(note: Bilingual | null): void {
    if (note) window.dispatchEvent(new CustomEvent('clue-found', { detail: note }));
}

/* write the room's line now (after its clue is found, or when it is solved: `solvedNow`) */
export function jotRoom(room: number, d: Floor5Data, solvedNow = false): void {
    jot(noteFor(room, d, { clue: isFound(room), solved: solvedNow || solvedRooms().includes(room) }));
}

/* A room scene that, once its room is solved (after its own play), writes the room's result into the notebook. */
export function withResult<B extends object>(
    room: number,
    scene: {
        markers: readonly string[];
        build(ctx: SceneContext, d: Floor5Data): B;
        play(result: CheckResult, built: B, ctx: PlayContext): Promise<void>;
    },
): RoomScene<Floor5Data> {
    const data = new WeakMap<object, Floor5Data>();
    return {
        markers: scene.markers,
        build(ctx, d) {
            const b = scene.build(ctx, d);
            data.set(b, d);
            return b as unknown as BuiltRoom;
        },
        async play(result, built, ctx) {
            await scene.play(result, built as unknown as B, ctx);
            const d = data.get(built as object);
            if (result.ok && d) jotRoom(room, d, true);
        },
    };
}
