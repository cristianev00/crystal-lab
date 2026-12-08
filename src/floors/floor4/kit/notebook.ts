/* notebook.ts  -  what Floor 4 writes into the clue notebook (engine/notebook.ts: window event 'clue-found', detail
   { zh, en }, kept per room, shown in the task box).

   The engine keeps ONE line per room, so a room's line is made of what it has: its clue once found, and its result
   (r1 … r5 of the story, data.room6.results) once solved, e.g. "票价牌：每个字母 ¥6 · 本间结果 r2 = 30". The bonus room
   reads the results there for the codebook. Which clues were found is kept here under 'escape4.found' (inside the
   floor's save slot, so the teacher's "clear" and the 6-hour fresh start drop it with the progress); which rooms are
   solved is the engine's own 'escape4.solved'. noteFor() is pure, so the tests use it. */
import type {
    Bilingual,
    BuiltRoom,
    CheckResult,
    PlayContext,
    RoomScene,
    SceneContext,
} from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';

export const SLOT = 'escape4.';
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

/* the rooms solved on this PC (the engine saves them; a room being solved right now is not in it yet) */
export const solvedRooms = (): number[] => read<number[]>(SOLVED, []);

/* what each room's clue says, as the notebook writes it */
export function clueText(room: number, d: Floor4Data): Bilingual | null {
    switch (room) {
        case 2:
            return {
                zh: `票价牌：每个字母 ¥${d.room2.price}`,
                en: `rate card: ${d.room2.price} yuan per letter`,
            };
        case 3:
            return {
                zh: `长椅上刻着 ${d.room3.code}：只数 '${d.room3.code}'`,
                en: `scratched on the bench: ${d.room3.code} (count only '${d.room3.code}')`,
            };
        case 4:
            return {
                zh: `台灯下的字条：墨点下面都是 ${d.room4.fix}`,
                en: `the note under the lamp: every smudge was ${d.room4.fix}`,
            };
        case 5:
            return {
                zh: `柱子上的说明：车次占前 ${d.room5.k} 个字符`,
                en: `the pillar notice: a train number is the first ${d.room5.k} characters`,
            };
        default:
            return null;
    }
}

/* what each room's result means (story doc: "Result for the codebook") */
const RESULT: Record<number, Bilingual> = {
    1: { zh: '新站名的字母数', en: 'letters in the new name' },
    2: { zh: '第一张票的票价', en: 'the fare of the first ticket' },
    3: { zh: '第一个站名里那个字母的个数', en: 'how many times the letter is in the first name' },
    4: { zh: '第一张标签改了几个字母', en: 'letters the first label needed' },
    5: { zh: '牌子上的字母数', en: 'letters that went onto the sign' },
};

export function resultText(room: number, d: Floor4Data): Bilingual | null {
    const r = d.room6.results[room - 1];
    const what = RESULT[room];
    if (r === undefined || !what) return null;
    return { zh: `本间结果 r${room} = ${r}（${what.zh}）`, en: `room result r${room} = ${r} (${what.en})` };
}

/* the room's notebook line: its clue if found, its result if solved (null: nothing to write yet) */
export function noteFor(room: number, d: Floor4Data, has: { clue: boolean; solved: boolean }): Bilingual | null {
    const parts = [has.clue ? clueText(room, d) : null, has.solved ? resultText(room, d) : null].filter(
        (b): b is Bilingual => !!b,
    );
    if (!parts.length) return null;
    return { zh: parts.map((b) => b.zh).join(' · '), en: parts.map((b) => b.en).join(' · ') };
}

/* the codebook's notebook line in the bonus room: the five results, '?' for a room not solved yet */
export function resultsLine(d: Floor4Data, solved: readonly number[]): Bilingual {
    const r = d.room6.results.map((n, k) => (solved.includes(k + 1) ? String(n) : '?'));
    return {
        zh: `密码本：第 k 个字母看第 k 行 · 五个结果 ${r.join('、')}`,
        en: `codebook: letter k is in row k · the five results ${r.join(', ')}`,
    };
}

export function jot(note: Bilingual | null): void {
    if (note) window.dispatchEvent(new CustomEvent('clue-found', { detail: note }));
}

/* write the room's line now (call after a clue is found, or when the room is solved: `solvedNow`) */
export function jotRoom(room: number, d: Floor4Data, solvedNow = false): void {
    jot(noteFor(room, d, { clue: isFound(room), solved: solvedNow || solvedRooms().includes(room) }));
}

/* A room scene that, once its room is solved (after its own play), writes the room's result into the notebook.
   The manifest wraps every room's scene in this, room 1's too (its scene file belongs to another task). */
export function withResult<B extends object>(
    room: number,
    scene: {
        markers: readonly string[];
        build(ctx: SceneContext, d: Floor4Data): B;
        play(result: CheckResult, built: B, ctx: PlayContext): Promise<void>;
        verdictMessage?(result: CheckResult, built: B): Bilingual | undefined;
    },
): RoomScene<Floor4Data> {
    const data = new WeakMap<object, Floor4Data>();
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
        verdictMessage: scene.verdictMessage
            ? (result, built) => scene.verdictMessage?.(result, built as unknown as B)
            : undefined,
    };
}
