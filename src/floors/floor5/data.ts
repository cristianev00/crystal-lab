/* data.ts  -  Floor 5's records, different on every PC (pure: no DOM, no interpreter, so the tests use it too).
   One seed per PC makes every room's records and every hidden clue, so a neighbour's answer does not work here.
   The floor is the 孟 manor in 巩县, 冬至 night 1936 (artifacts/floor5-concepts.md). Names are short uppercase pinyin;
   the game passes records to C as plain objects (the Floor 5 interpreter's run(): see artifacts/minic-notes.md
   "Structs for Floor 5"), and the scene shows the Chinese form next to them.

   room 1  门房 gate house          (designed, not built yet)
   room 2  账房 counting house      (designed, not built yet)
   room 3  祠堂 ancestral hall      (designed, not built yet)
   room 4  下人院 servants' rooms   hour H (the 水牌 by the gate) + servant lists   mark_all(list, n) via mark_left(&list[i], H)
   room 5  戏台院 opera stage       (designed, not built yet)
   bonus   后堂 back hall           (designed, not built yet; the 字码锁 meta lives here)

   THE DRAW ORDER. Every room draws from its own random stream, rng(seed * 7 + room number), so adding rooms 1-3, 5
   and 6 later (or changing what one of them draws) never moves another room's values. test/floor5.logic.test.mjs
   pins room 4's values for three seeds to catch it if it ever does. */

/* the same generator as Floor 4 (src/floors/floor4/data.ts), copied so this floor's data never depends on that one */
export function rng(seed: number): () => number {
    let s = (Math.abs(Math.floor(seed)) * 2654435761) % 2147483647 || 1; /* spread nearby seeds apart */
    const next = () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
    for (let k = 0; k < 8; k++) next(); /* warm up */
    return next;
}

/* one room's own stream (see THE DRAW ORDER above) */
export const roomRng = (seed: number, room: number): (() => number) => rng(seed * 7 + room);

/* the servants of the 孟 manor: pinyin (as C sees it, at most 11 letters so it fits char name[12]) and Chinese (for
   the scene: the doors, the bell tags and the register) */
export const SERVANTS: { name: string; zh: string }[] = [
    { name: 'A FU', zh: '阿福' },
    { name: 'LI SHU', zh: '李叔' },
    { name: 'ZHANG MA', zh: '张妈' },
    { name: 'XIAO TAO', zh: '小桃' },
    { name: 'CHEN BO', zh: '陈伯' },
    { name: 'LAO ZHOU', zh: '老周' },
    { name: 'GUI ZHI', zh: '桂枝' },
    { name: 'WANG SAO', zh: '王嫂' },
    { name: 'ER GOU', zh: '二狗' },
    { name: 'CUI ER', zh: '翠儿' },
    { name: 'SHUN ZI', zh: '顺子' },
    { name: 'LIU MA', zh: '刘妈' },
    { name: 'DA NIU', zh: '大牛' },
    { name: 'QIU SHENG', zh: '秋生' },
];
/* pinyin -> Chinese, e.g. SERVANT_ZH['A FU'] === '阿福' */
export const SERVANT_ZH: Record<string, string> = Object.fromEntries(SERVANTS.map((s) => [s.name, s.zh]));

/* the hours of the evening the household went out (the 水牌 says which one) */
export const HOURS = [18, 19, 20, 21];
/* room 4's first list is the one main uses and the scene draws on the doors and bells: always 5 (5 doors, 5 bells) */
export const DOORS = 5;

/* a servant as C sees it (typedef struct { char name[12]; int left; int hour; } Servant;) */
export interface Servant {
    name: string;
    left: number;
    hour: number;
}

/* a room that is designed but not built yet: no values (yet) */
export type PendingRoom = Record<string, never>;

export interface Floor5Data {
    room1: PendingRoom;
    room2: PendingRoom;
    room3: PendingRoom;
    room4: {
        hour: number /* H: the hour they all went out, 18-21; the hidden clue, and the room's result r4 */;
        tests: string[][] /* 2-3 lists of 4-6 servant names (unique in a list); tests[0] has DOORS names */;
    };
    room5: PendingRoom;
    room6: PendingRoom;
}

/* room 4: H first, then the lists (how many, then each list's size and names) */
function room4Data(seed: number): Floor5Data['room4'] {
    const r = roomRng(seed, 4);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length)];
    const hour = pick(HOURS);
    /* n different names, in a random order (a partial Fisher-Yates shuffle of the pool) */
    const names = (n: number): string[] => {
        const pool = SERVANTS.map((s) => s.name);
        for (let k = 0; k < n; k++) {
            const j = k + Math.floor(r() * (pool.length - k));
            [pool[k], pool[j]] = [pool[j], pool[k]];
        }
        return pool.slice(0, n);
    };
    const lists = int(2, 3);
    const tests = [names(DOORS)];
    while (tests.length < lists) tests.push(names(int(4, 6)));
    return { hour, tests };
}

export function roomData(seed: number): Floor5Data {
    return { room1: {}, room2: {}, room3: {}, room4: room4Data(seed), room5: {}, room6: {} };
}

/* the servants of one list as the game hands them to C: nobody has gone out yet */
export const register = (names: readonly string[]): Servant[] => names.map((name) => ({ name, left: 0, hour: 0 }));

/* the rooms' results r1 … r5 for the notebook and the 字码锁 meta (null: that room is not built yet).
   r4 = H, the hour on the 水牌. */
export function results(d: Floor5Data): (number | null)[] {
    return [null, null, null, d.room4.hour, null];
}
