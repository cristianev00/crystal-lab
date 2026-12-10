/* notes123.ts  -  the notebook line of rooms 1 (门房), 2 (账房) and 3 (祠堂). kit/notebook.ts writes only room 4's (its
   RESULT and clueText know room 4 alone, and that file is not these rooms' to change), so this is the same shape for
   rooms 1-3: "clue · result", e.g. for room 3 "墙上的世系图：孟乐安旁边写着 父 · 第二十三号（X = 23） · 本间结果 r3 = 1899
   （父亲生于哪一年）". note123() is pure (the tests use it); withNote() wraps a room scene as withResult does. */
import type {
    Bilingual,
    BuiltRoom,
    CheckResult,
    PlayContext,
    RoomScene,
    SceneContext,
} from '../../../engine/contract.ts';
import { type Floor5Data, results } from '../data.ts';
import { clueText as room3Clue } from '../rooms/room3.logic.ts';
import { isFound, jot, solvedRooms } from './notebook.ts';

export const RESULT123: Record<number, Bilingual> = {
    1: { zh: '灯笼花了几块大洋', en: 'what the lanterns cost' },
    2: { zh: '这一页一共几块大洋', en: "the ledger page's total" },
    3: { zh: '父亲生于哪一年', en: "the father's birth year" },
};

export function note123(room: number, d: Floor5Data, has: { clue: boolean; solved: boolean }): Bilingual | null {
    const parts: Bilingual[] = [];
    if (has.clue && room === 3) parts.push(room3Clue(d));
    const r = results(d)[room - 1];
    const what = RESULT123[room];
    if (has.solved && r !== null && r !== undefined && what)
        parts.push({ zh: `本间结果 r${room} = ${r}（${what.zh}）`, en: `room result r${room} = ${r} (${what.en})` });
    if (!parts.length) return null;
    return { zh: parts.map((b) => b.zh).join(' · '), en: parts.map((b) => b.en).join(' · ') };
}

export function jotRoom123(room: number, d: Floor5Data, solvedNow = false): void {
    jot(note123(room, d, { clue: isFound(room), solved: solvedNow || solvedRooms().includes(room) }));
}

/* kit/notebook.ts withResult, for rooms 1-3: once the room is solved (after its own play), its result goes into the
   notebook */
export function withNote<B extends object>(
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
            if (result.ok && d) jotRoom123(room, d, true);
        },
    };
}
