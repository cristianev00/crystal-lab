/* data.ts  -  Floor 5's records, different on every PC (pure: no DOM, no interpreter, so the tests use it too).
   One seed per PC makes every room's records and every hidden clue, so a neighbour's answer does not work here.
   The floor is the 孟 manor in 巩县, 冬至 night 1936 (artifacts/floor5-concepts.md, artifacts/floor5-rooms-spec.md).
   Names are short uppercase pinyin; the game passes records to C as plain objects (the Floor 5 interpreter's run():
   see artifacts/minic-notes.md "Structs for Floor 5"), and the scene shows the Chinese form next to them.

   room 1  门房 gate house          tonight's gate-book entries (LANTERN first)          cost(e) = e.qty * e.price
   room 2  账房 counting house      2-3 ledger pages (page 1 has CART and room 1's LANTERN)   total(book, n)
   room 3  祠堂 ancestral hall      father's id X (the 世系图 scroll) + the 族谱          find(list, n, id) -> &list[i] / NULL
   room 4  下人院 servants' rooms   hour H (the 水牌 by the gate) + servant lists   mark_all(list, n) via mark_left(&list[i], H)
   room 5  戏台院 opera stage       side codes (the 礼单 cover slip) + gift lists         tally(g, n, side) -> {count, total}
   bonus   后堂 back hall           letter bundles + the 字码锁 meta (phrase, rings, code book)   latest(box, n)

   THE DRAW ORDER. Every room draws from its own random stream, rng(seed * 7 + room number), so changing what one room
   draws never moves another room's values. test/floor5.logic.test.mjs pins every room's values for three seeds to catch
   it if it ever does. (Room 2 copies room 1's lantern entry and the bonus reads every room's result: those are links,
   not shared draws.)

   THE LOCK SCHEME (the bonus, like Floor 4's codebook). The phrase is picked first, then the lock and the code book are
   built around it. Ring k of the brass 字码锁 holds eight characters; the phrase's k-th character sits at position
   p_k (1-8), the seven others are decoys and never that character. The 账房's code book has five rows, one per room.
   Row k lists six numbers in 苏州码子, each with a ring position: room k's result r_k with p_k; the results of the room's
   common mistakes (traps) and random numbers with other positions. So a wrong room result always gives a wrong ring,
   and main's Lock key = {p1, p2, p3, p4, p5} opens the box. */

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

/* ------------------------------------------------------------------ names (pinyin as C sees it -> Chinese) */

/* the goods in the gate book and the ledger (rooms 1 and 2) */
export const ITEM_ZH: Record<string, string> = {
    LANTERN: '灯笼',
    OIL: '灯油',
    FLOUR: '面粉',
    CANDLE: '蜡烛',
    PAPER: '黄纸',
    INCENSE: '香',
    CART: '大车' /* the cart hired to 巩县站 */,
    MEAT: '肉',
    COAL: '煤',
};

/* the men of the 孟 族谱 (room 3); char name[16], because MENG HUAIYUAN is 13 letters */
export const PERSON_ZH: Record<string, string> = {
    'MENG SHOUREN': '孟守仁',
    'MENG JINGTANG': '孟敬堂',
    'MENG SHUSHENG': '孟树声',
    'MENG ZHAOLIN': '孟兆麟',
    'MENG YANQING': '孟延庆',
    'MENG HUAIDE': '孟怀德',
    'MENG HUAIREN': '孟怀仁',
    'MENG HUAIYUAN': '孟怀远',
    'MENG LEAN': '孟乐安',
};
export const FATHER = 'MENG HUAIYUAN';
export const FELIX = 'MENG LEAN';
/* the grandfather's generation (born 1858-1880) and the father's brothers (怀 generation, born 1890-1906) */
const ELDERS = ['MENG SHOUREN', 'MENG JINGTANG', 'MENG SHUSHENG', 'MENG ZHAOLIN', 'MENG YANQING'];
const BROTHERS = ['MENG HUAIDE', 'MENG HUAIREN'];

/* the givers on the 礼单 (room 5), at most 11 letters */
export const GIVER_ZH: Record<string, string> = {
    ZHANG: '张府',
    'LIU HAO': '刘浩',
    'CHEN FU': '陈福',
    ZHAO: '赵府',
    'SUN DE': '孙德',
    'LI MU': '李牧',
    ZHOU: '周府',
    'WANG JI': '王记',
    'QIAN ZHUANG': '钱庄',
    'BU HANG': '布行',
    CLOCKMAKER: '舅舅',
};
const PEOPLE = ['ZHANG', 'LIU HAO', 'CHEN FU', 'ZHAO', 'SUN DE', 'LI MU', 'ZHOU'];
const SHOPS = ['WANG JI', 'QIAN ZHUANG', 'BU HANG'];
export const CLOCKMAKER = 'CLOCKMAKER';
/* the three sides of the wedding, as the 礼单 cover slip names them */
export const SIDE_ZH = { groom: '男方亲友', bride: '女方亲友', shop: '商号宾客' } as const;

/* who wrote the letters in the strongbox (the bonus) */
export const LETTER_FROM_ZH: Record<string, string> = {
    HUAIYUAN: '怀远',
    CLARA: '克拉拉',
    JIUJIU: '舅舅',
    GUANJIA: '管家',
    'ZHANG MA': '张妈',
    'LAO ZHOU': '老周',
    'CHEN BO': '陈伯',
};
export const FATHER_LETTER = { date: 19361222, from: 'HUAIYUAN' } as const; /* 冬至 1936, his last letter */

/* the bonus phrases: one per PC, the words the household left; `en` for the teacher and the ending card */
export const PHRASES: { text: string; en: string }[] = [
    { text: '爸爸在等你', en: 'Father is waiting for you' },
    { text: '回家吃饺子', en: 'Come home for dumplings' },
    { text: '灯一直亮着', en: 'The lamp is still lit' },
    { text: '门一直开着', en: 'The door is still open' },
    { text: '冬至盼团圆', en: 'On 冬至 we long to be together' },
    { text: '雪夜盼儿归', en: 'A snowy night, waiting for our son' },
];
/* the characters the rings are cast with: every phrase character and some more from the house */
export const RING_CHARS = [
    ...new Set([...PHRASES.map((p) => p.text).join(''), ...'钟停车站来去年月日心火春秋山河风人']),
];
export const RING_SLOTS = 8;
export const SUZHOU_DIGITS = '〇〡〢〣〤〥〦〧〨〩';

/* 苏州码子, positional (as the brass strip on the abacus in room 2 shows them): 1899 -> 〡〨〩〩, 20 -> 〢〇 */
export const suzhou = (n: number): string =>
    [...String(Math.abs(Math.trunc(n)))].map((c) => SUZHOU_DIGITS[+c]).join('');

/* ------------------------------------------------------------------ records as C sees them */

/* typedef struct { int day; char item[12]; int qty; int price; } Entry;  (rooms 1 and 2) */
export interface Entry {
    day: number;
    item: string;
    qty: number;
    price: number;
}
/* typedef struct { int id; char name[16]; int born; } Person;  (room 3) */
export interface Person {
    id: number;
    name: string;
    born: number;
}
/* typedef struct { char from[12]; int side; int value; } Gift;  (room 5) */
export interface Gift {
    from: string;
    side: number;
    value: number;
}
/* typedef struct { int date; char from[12]; } Letter;  (the bonus) */
export interface Letter {
    date: number;
    from: string;
}
export interface CodeRow {
    room: number;
    cells: { n: number; pos: number }[] /* sorted by n; the scene writes n in 苏州码子 (suzhou) */;
}

/* tonight in the 冬月 (冬至 1936 is 冬月初九): every gate-book entry and ledger page 1 is dated 9 */
export const TONIGHT = 9;
/* room 5's first list (main's list, the open 礼单 page): always 6 gifts, so main fits the editor */
export const GIFTS_MAIN = 6;

export interface Floor5Data {
    room1: { tests: Entry[] /* 3 entries; tests[0] is tonight's LANTERN entry (main's) */ };
    room2: {
        pages: Entry[][] /* 2-3 ledger pages of 4-6 entries; pages[0] is main's, with CART and room 1's LANTERN */;
    };
    room3: {
        father: number /* X: the father's id, 11-39; the hidden clue (the 世系图 note) */;
        born: number /* the father's birth year, 1896-1903; the room's result r3 */;
        list: Person[] /* the 族谱: 6-8 men in generation order, ids rising; the father never first */;
        missing: number /* an id nobody in the list has */;
        page: Person[] /* the 4 men main's zupu[] holds (the father and Felix among them), in list order */;
    };
    room4: {
        hour: number /* H: the hour they all went out, 18-21; the hidden clue, and the room's result r4 */;
        tests: string[][] /* 2-3 lists of 4-6 servant names (unique in a list); tests[0] has DOORS names */;
    };
    room5: {
        groom: number;
        bride: number /* b: the hidden clue (the 礼单 cover slip); groom, bride, shop are 1, 2, 3 in some order */;
        shop: number;
        tests: Gift[][] /* 2-3 lists; tests[0] (main's) has GIFTS_MAIN gifts, 2-3 of them the bride's with CLOCKMAKER */;
    };
    room6: {
        phrase: string;
        meaning: string /* the phrase in English */;
        results: number[] /* r1 … r5 */;
        positions: number[] /* p1 … p5, 1-8: main's Lock key */;
        rings: string[][] /* 5 rings × 8 characters; rings[k][positions[k] - 1] === phrase[k] */;
        codebook: CodeRow[];
        tests: Letter[][] /* 3 bundles of 4-7 letters; tests[0] is the strongbox's, its latest the father's last letter */;
    };
}

/* small helpers over one stream */
function draw(r: () => number) {
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
    const shuffle = <T>(a: readonly T[]): T[] => {
        const b = [...a];
        for (let k = b.length - 1; k > 0; k--) {
            const j = Math.floor(r() * (k + 1));
            [b[k], b[j]] = [b[j], b[k]];
        }
        return b;
    };
    return { int, pick, shuffle };
}

/* ------------------------------------------------------------------ room 1: the gate book */

/* the lantern entry first (qty 5-9, price 2-6, never qty = price, so e.qty * e.qty is wrong too), then two other goods */
function room1Data(seed: number): Floor5Data['room1'] {
    const { int, shuffle } = draw(roomRng(seed, 1));
    const entry = (item: string, q: [number, number], p: [number, number]): Entry => {
        for (;;) {
            const qty = int(q[0], q[1]);
            const price = int(p[0], p[1]);
            if (qty !== price) return { day: TONIGHT, item, qty, price };
        }
    };
    const others = shuffle(['OIL', 'FLOUR', 'CANDLE', 'PAPER', 'INCENSE']);
    return {
        tests: [entry('LANTERN', [5, 9], [2, 6]), entry(others[0], [2, 9], [2, 8]), entry(others[1], [2, 9], [2, 8])],
    };
}

/* ------------------------------------------------------------------ room 2: the ledger */

export const amount = (e: Entry): number => e.qty * e.price;
export const pageTotal = (page: readonly Entry[]): number => page.reduce((t, e) => t + amount(e), 0);

function room2Data(seed: number, lantern: Entry): Floor5Data['room2'] {
    const { int, shuffle } = draw(roomRng(seed, 2));
    const GOODS = ['FLOUR', 'OIL', 'CANDLE', 'INCENSE', 'PAPER', 'MEAT', 'COAL'];
    const good = (item: string, day: number): Entry =>
        item === 'CART' ? { day, item, qty: 1, price: int(8, 15) } : { day, item, qty: int(1, 9), price: int(1, 9) };
    /* a page is wrong for this room if a common mistake gives its total too (only the qty, only the price) */
    const fair = (page: Entry[]) => {
        const t = pageTotal(page);
        return (
            t !== page.reduce((s, e) => s + e.qty, 0) &&
            t !== page.reduce((s, e) => s + e.price, 0) &&
            t !== pageTotal(page.slice(1))
        );
    };
    for (;;) {
        const n1 = int(4, 6);
        const p1 = shuffle([
            { ...lantern },
            good('CART', TONIGHT),
            ...shuffle(GOODS)
                .slice(0, n1 - 2)
                .map((g) => good(g, TONIGHT)),
        ]);
        const pages = [p1];
        const count = int(2, 3);
        while (pages.length < count) {
            const day = TONIGHT - pages.length; /* the pages before tonight's */
            pages.push(
                shuffle([...GOODS, 'LANTERN', 'CART'])
                    .slice(0, int(4, 6))
                    .map((g) => good(g, day)),
            );
        }
        if (pages.every(fair)) return { pages };
    }
}

/* ------------------------------------------------------------------ room 3: the 族谱 */

function room3Data(seed: number): Floor5Data['room3'] {
    const { int, shuffle } = draw(roomRng(seed, 3));
    for (;;) {
        const father = int(11, 39);
        const born = int(1896, 1903);
        const others = shuffle([...ELDERS, ...BROTHERS]).slice(0, int(5, 7) - 1);
        const men = [
            { name: FATHER, born },
            { name: FELIX, born: 1925 },
            ...others.map((name) => {
                if (ELDERS.includes(name)) return { name, born: int(1858, 1880) };
                let b = int(1890, 1906);
                while (b === born) b = int(1890, 1906);
                return { name, born: b };
            }),
        ].sort((a, b) => a.born - b.born || a.name.localeCompare(b.name));
        const at = men.findIndex((m) => m.name === FATHER);
        if (at === 0) continue; /* the father is never first, so `else return NULL;` always shows */
        /* ids rise down the list; the father's is X */
        const ids = (n: number, lo: number, hi: number) =>
            shuffle(Array.from({ length: hi - lo + 1 }, (_, k) => lo + k))
                .slice(0, n)
                .sort((a, b) => a - b);
        const below = ids(at, 1, father - 1);
        const above = ids(men.length - at - 1, father + 1, 60);
        const all = [...below, father, ...above];
        const list = men.map((m, k) => ({ id: all[k], name: m.name, born: m.born }));
        let missing = int(1, 60);
        while (all.includes(missing)) missing = int(1, 60);
        /* main's page: the father, Felix and two more, in list order. The father's brothers (怀 generation) come first,
           so the page's ids cannot be told apart by generation alone: the scroll's note is needed */
        const rest = shuffle(list.filter((p) => p.name !== FATHER && p.name !== FELIX));
        const extra = [
            ...rest.filter((p) => BROTHERS.includes(p.name)),
            ...rest.filter((p) => !BROTHERS.includes(p.name)),
        ].slice(0, 2);
        const keep = new Set([FATHER, FELIX, ...extra.map((p) => p.name)]);
        const page = list.filter((p) => keep.has(p.name));
        return { father, born, list, missing, page };
    }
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

/* ------------------------------------------------------------------ room 5: the 礼单 */

export interface Tally {
    count: number;
    total: number;
}
export const tallyOf = (gifts: readonly Gift[], side: number): Tally => {
    const mine = gifts.filter((g) => g.side === side);
    return { count: mine.length, total: mine.reduce((t, g) => t + g.value, 0) };
};

function room5Data(seed: number): Floor5Data['room5'] {
    const { int, shuffle } = draw(roomRng(seed, 5));
    const [groom, bride, shop] = shuffle([1, 2, 3]);
    for (;;) {
        /* list 1: the clockmaker's clock and 1-2 more gifts on the bride's side (Clara's family was far away), 1-2 shops,
           the rest the groom's */
        const people = shuffle(PEOPLE);
        const brides = int(1, 2);
        const shops = int(1, 2);
        const grooms = GIFTS_MAIN - 1 - brides - shops;
        const value = () => int(4, 60);
        const list1 = shuffle([
            { from: CLOCKMAKER, side: bride, value: 50 },
            ...people.slice(0, brides).map((from) => ({ from, side: bride, value: value() })),
            ...people.slice(brides, brides + grooms).map((from) => ({ from, side: groom, value: value() })),
            ...shuffle(SHOPS)
                .slice(0, shops)
                .map((from) => ({ from, side: shop, value: value() })),
        ]);
        /* every side's tally differs, so the groom's code, the shops' code or another PC's b all print a wrong line */
        const lines = [groom, bride, shop].map((s) => JSON.stringify(tallyOf(list1, s)));
        if (new Set(lines).size !== 3) continue;
        const tests = [list1];
        const count = int(2, 3);
        while (tests.length < count) {
            const givers = shuffle([...PEOPLE, ...SHOPS]).slice(0, int(6, 9));
            tests.push(
                givers.map((from) => ({
                    from,
                    side: SHOPS.includes(from) ? shop : int(0, 1) ? groom : bride,
                    value: value(),
                })),
            );
        }
        return { groom, bride, shop, tests };
    }
}

/* ------------------------------------------------------------------ the bonus: the letters and the lock */

/* the numbers a room's common mistakes give, for the code book's decoys (up to three per row) */
export function traps(d: Omit<Floor5Data, 'room6'>): number[][] {
    const e = d.room1.tests[0];
    const p = d.room2.pages[0];
    const R3 = d.room3;
    const H = d.room4.hour;
    const R5 = d.room5;
    const l1 = R5.tests[0];
    const uncle = R3.list.find((m) => m.name !== FATHER && m.name !== FELIX && m.born >= 1885) ?? R3.list[0];
    const others = HOURS.filter((h) => h !== H).sort((a, b) => Math.abs(a - H) - Math.abs(b - H));
    return [
        [e.qty * e.day /* the starter */, e.qty + e.price, e.qty * e.qty],
        [
            p.reduce((s, x) => s + x.qty, 0) /* only the loop fixed */,
            pageTotal(p.slice(1)) /* from i = 1 */,
            p.reduce((s, x) => s + x.price, 0),
        ],
        [uncle.born /* another man's year */, R3.born - 1, R3.born + 1],
        [0 /* the starter's hour */, others[0], others[1]],
        [
            tallyOf(l1, R5.groom).total /* the groom's code */,
            l1.reduce((t, g) => t + g.value, 0) /* no side filter */,
            tallyOf(l1, R5.bride).count,
        ],
    ];
}

function resultsOf(d: Omit<Floor5Data, 'room6'>): number[] {
    return [
        amount(d.room1.tests[0]),
        pageTotal(d.room2.pages[0]),
        d.room3.born,
        d.room4.hour,
        tallyOf(d.room5.tests[0], d.room5.bride).total,
    ];
}

function room6Data(seed: number, rest: Omit<Floor5Data, 'room6'>): Floor5Data['room6'] {
    const { int, pick, shuffle } = draw(roomRng(seed, 6));
    const ph = pick(PHRASES);
    const chars = [...ph.text];
    const results = resultsOf(rest);
    const trap = traps(rest);
    const positions = chars.map(() => int(1, RING_SLOTS));
    /* each ring: the right character at its position, seven decoys (never the right one) around it */
    const rings = chars.map((right, k) => {
        const decoys = shuffle(RING_CHARS.filter((c) => c !== right)).slice(0, RING_SLOTS - 1);
        decoys.splice(positions[k] - 1, 0, right);
        return decoys;
    });
    const codebook: CodeRow[] = results.map((res, k) => {
        const nums = [res];
        for (const t of trap[k]) if (t >= 0 && !nums.includes(t) && nums.length < 4) nums.push(t);
        const span = res >= 1000 ? 8 : Math.max(6, Math.round(res * 0.2)); /* years stay near the year */
        while (nums.length < 6) {
            const v = int(Math.max(0, res - span), res + span + 2);
            if (!nums.includes(v)) nums.push(v);
        }
        /* the other five numbers get five different wrong positions */
        const wrong = shuffle(Array.from({ length: RING_SLOTS }, (_, j) => j + 1).filter((p) => p !== positions[k]));
        const cells = nums.map((n, j) => ({ n, pos: j === 0 ? positions[k] : wrong[j - 1] }));
        cells.sort((a, b) => a.n - b.n);
        return { room: k + 1, cells };
    });
    /* letters: 3 bundles of 4-7, dates in the second half of 1936, unique in a bundle; the latest is first in one
       bundle, in the middle of another and last in the third (in this PC's order). Bundle 1 is the strongbox's: its
       latest is the father's last letter, dated 冬至. */
    const where = shuffle(['first', 'middle', 'last'] as const);
    const FROM = Object.keys(LETTER_FROM_ZH);
    const date = () => 19360000 + int(6, 12) * 100 + int(1, 28);
    const tests = where.map((w, b) => {
        const n = int(4, 7);
        const top = b === 0 ? FATHER_LETTER.date : 19361200 + int(10, 28);
        const dates = new Set<number>();
        while (dates.size < n - 1) {
            const v = date();
            if (v < top) dates.add(v);
        }
        const rest = shuffle([...dates]).map((dt) => ({ date: dt, from: pick(FROM) }));
        const latest = b === 0 ? { ...FATHER_LETTER } : { date: top, from: pick(FROM) };
        const at = w === 'first' ? 0 : w === 'last' ? n - 1 : int(1, n - 2);
        rest.splice(at, 0, latest);
        return rest;
    });
    return { phrase: ph.text, meaning: ph.en, results, positions, rings, codebook, tests };
}

export function roomData(seed: number): Floor5Data {
    const room1 = room1Data(seed);
    const rest = {
        room1,
        room2: room2Data(seed, room1.tests[0]),
        room3: room3Data(seed),
        room4: room4Data(seed),
        room5: room5Data(seed),
    };
    return { ...rest, room6: room6Data(seed, rest) };
}

/* the servants of one list as the game hands them to C: nobody has gone out yet */
export const register = (names: readonly string[]): Servant[] => names.map((name) => ({ name, left: 0, hour: 0 }));

/* the rooms' results r1 … r5 for the notebook and the 字码锁 meta:
   r1 = tonight's lantern cost, r2 = ledger page 1's total, r3 = the father's birth year, r4 = H (the 水牌's hour),
   r5 = the bride's side's total on the 礼单. (number | null so kit/notebook.ts keeps its type.) */
export function results(d: Floor5Data): (number | null)[] {
    return resultsOf(d);
}

/* what the code book turns five numbers (room results) into: the ring positions ('0' where a number is not in that row) */
export function lookup(d: Floor5Data, nums: readonly number[]): number[] {
    return d.room6.codebook.map((row, k) => row.cells.find((c) => c.n === nums[k])?.pos ?? 0);
}

/* the characters five ring positions show ('?' for a position that is not 1-8) */
export function decode(d: Floor5Data, positions: readonly number[]): string {
    return d.room6.rings.map((ring, k) => ring[(positions[k] ?? 0) - 1] ?? '?').join('');
}

/* the lock's feedback for main's key: which rings are right (their characters stay lit, the wrong ones spin back) */
export function ringFeedback(d: Floor5Data, positions: readonly number[]): boolean[] {
    return d.room6.positions.map((p, k) => positions[k] === p);
}

/* the bonus lock: wrong keys (with a working latest()) in a row before the lock jams for 15 s. After the first
   lock-out hint 1 shows on the code book, after the second hint 2. */
export const LOCKOUT = { wrongInARow: 3, seconds: 15 };
