/* data.ts  -  Floor 4's strings, different on every PC (pure: no DOM, no interpreter, so the tests use it too).
   One seed per PC makes every room's station names and every hidden clue, so a neighbour's answer does not work here.
   Strings are short uppercase ASCII station names (pinyin, 3–8 letters, mostly Henan: the floor is 郑州站); the game passes them to C as zero-terminated
   char-code arrays (see strings.ts cstr).

   room 1  tape rows (new name over an old, longer one)  end_tape(s, n)     puts '\0' at s[n]
   room 2  names + PRICE (rate card, 3–6 yuan a letter)  fee(s)             letters × PRICE
   room 3  names + CODE (the boy's counting game)        count_code(s)      how many CODE letters
   room 4  smudged labels + FIX (note under the lamp)    repair(s)          every '#' -> FIX, returns how many
   room 5  tickets + K (train number is K chars, 2|3; the ticket reads both ways)    copy_from(dst,src) dst = src from src[K], ended by '\0'
   bonus   the codebook: five results -> five letters    same(a, b)         1 only if equal up to '\0'

   THE PASSWORD SCHEME. The word is picked first (one of PASSWORDS), then the codebook is built around it:
   the codebook on the station master's wall has five rows, one per room. Row k lists six numbers, each with a letter.
   Room k's result (its first test's answer, shown in the notebook when the room is solved) is one of those numbers,
   and its letter is the k-th letter of the word. The other five numbers in the row are decoys: the results a
   plausible mistake gives (the starter's result, one off, another PC's price…) plus random ones, and their letters are
   never the right letter. So every seed's password is a real word, a wrong room result always gives a wrong letter,
   and repeated letters (CLARA, STARS) need no special case because each row is separate. */

export function rng(seed: number): () => number {
    let s = (Math.abs(Math.floor(seed)) * 2654435761) % 2147483647 || 1; /* spread nearby seeds apart */
    const next = () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
    for (let k = 0; k < 8; k++) next(); /* warm up */
    return next;
}

/* Felix's last train, one winter night in 1936: from 郑州站 (Zhengzhou station, where the floor is) home to 巩县
   (Gongxian, Gongyi's old name), his father's hometown. Only the finale shows it (the train's destination board, his
   old ticket with its year): drawn on canvas, not on the baked flap rows, so the 9-letter ZHENGZHOU needs no flap cell. */
export interface Trip {
    from: { zh: string; pinyin: string };
    to: { zh: string; pinyin: string };
    /* the year printed on the ticket (the destination board leaves it off) */
    year?: string;
}
export const HOME: Trip = {
    from: { zh: '郑州', pinyin: 'ZHENGZHOU' },
    to: { zh: '巩县', pinyin: 'GONGXIAN' },
    year: '1936',
};

/* station names (pinyin, real stations), 3–8 letters, no spaces: mostly Henan (郑州 is the floor's station) and the
   Longhai and Jingguang lines that cross there. 8 is the limit because every baked row has 8 cells (room 1's flaps,
   room 2's ticket, room 3's timetable, room 4's labels), so the 9-letter ZHENGZHOU and SANMENXIA stay out.
   Several carry a G, O, U, H, N or I two or more times, for rooms 3 and 4. kit/stations.ts has their Chinese names. */
export const STATIONS = [
    /* Henan */
    'GONGYI',
    'XINGYANG',
    'YANSHI',
    'LUOYANG',
    'MIANCHI',
    'LINGBAO',
    'KAIFENG',
    'LANKAO',
    'MINQUAN',
    'SHANGQIU',
    'XINXIANG',
    'WEIHUI',
    'HEBI',
    'TANGYIN',
    'ANYANG',
    'PUYANG',
    'JIAOZUO',
    'CHANGGE',
    'XUCHANG',
    'LUOHE',
    'QUESHAN',
    'MINGGANG',
    'XINYANG',
    'NANYANG',
    'ZHOUKOU',
    /* along the Longhai line */
    'XUZHOU',
    'WEINAN',
    'XIAN',
    'BAOJI',
    'TIANSHUI',
    'LANZHOU',
    /* along the Jingguang line */
    'BEIJING',
    'HANDAN',
    'WUHAN',
    'XIANNING',
    'CHANGSHA',
    'ZHUZHOU',
    'HENGYANG',
    'NANNING' /* (on past Hengyang; its four N let rooms 3 and 4 give 4) */,
    /* farther off (their names are recorded for room 1's voice) */
    'JINAN',
    'HEFEI',
    'YANAN',
    'DATONG',
];

/* room 1's new names, the one name the floor says aloud: only the ones with a recorded voice (kit/stations.ts
   RECORDED, src/floors/floor4/media/station-*.mp3). 6 letters at most, so an old name 2 longer still fits 8 flaps. */
export const SAID = [
    'XIAN',
    'WUHAN',
    'JINAN',
    'HEFEI',
    'YANAN',
    'DATONG',
    'GONGYI',
    'ANYANG',
    'LUOHE',
    'HEBI',
    'PUYANG',
    'YANSHI',
    'LANKAO',
    'WEIHUI',
    'XUZHOU',
    'BAOJI',
    'WEINAN',
    'HANDAN',
];

/* room 5's tickets: pairs of real places where the short name is the long one without its first letter
   (南阳 NANYANG / 安阳 ANYANG, both in Henan, so they come up most). Every ticket is 2 random letters + a long name,
   so it reads as either [2-letter number][NANYANG] or [3-letter number][ANYANG]: only the pillar notice (K) tells
   which. A wrong K still gives a real place, so the ticket alone never gives K away. */
export const TICKET_PAIRS: [string, string][] = [
    ['NANYANG', 'ANYANG'] /* 南阳 / 安阳, both Henan: four entries, so most tickets are these */,
    ['NANYANG', 'ANYANG'],
    ['NANYANG', 'ANYANG'],
    ['NANYANG', 'ANYANG'],
    ['DANYANG', 'ANYANG'] /* 丹阳 / 安阳 */,
    ['NANNING', 'ANNING'] /* 南宁 / 安宁 */,
    ['WANNING', 'ANNING'] /* 万宁 / 安宁 */,
    ['LANSHAN', 'ANSHAN'] /* 蓝山 / 鞍山 */,
    ['YANJI', 'ANJI'] /* 延吉 / 安吉 */,
];

/* the bonus passwords: one per PC, each a word Felix left behind; `zh`/`en` are the ending line */
export const PASSWORDS: { word: string; zh: string; en: string }[] = [
    { word: 'TRAIN', zh: '火车：他一直在等的那一班。', en: 'train: the one he kept waiting for.' },
    { word: 'NIGHT', zh: '夜：他最怕一个人过的那一夜。', en: 'night: the one he was afraid to spend alone.' },
    { word: 'CLARA', zh: '克拉拉：他的妈妈，会唱歌给他听。', en: 'Clara: his mother, who sang to him.' },
    { word: 'LIGHT', zh: '光：家里窗口留着的那盏灯。', en: 'light: the lamp left on in the window at home.' },
    { word: 'CLOCK', zh: '钟：舅舅做的钟，停在 23:59。', en: "clock: his uncle's clock, stopped at 23:59." },
    {
        word: 'FELIX',
        zh: '菲利克斯：他自己的名字，终于拼完整了。',
        en: 'Felix: his own name, spelled in full at last.',
    },
    { word: 'MUSIC', zh: '音乐：妈妈的歌，他一直记得。', en: "music: his mother's song, which he never forgot." },
    { word: 'HEART', zh: '心：他一直没有放弃。', en: 'heart: he never gave up.' },
    { word: 'DREAM', zh: '梦：他梦见火车终于进站了。', en: 'dream: he dreamed the train finally came in.' },
    { word: 'RIVER', zh: '河：火车要过的那座桥下面的河。', en: 'river: the one under the bridge the train crosses.' },
    {
        word: 'STARS',
        zh: '星星：等车的时候，他一颗一颗地数。',
        en: 'stars: he counted them one by one while he waited.',
    },
    {
        word: 'TRACK',
        zh: '铁轨：从郑州一直铺到巩县，铺到家门口。',
        en: 'track: the rails from Zhengzhou all the way home to Gongxian.',
    },
];

export const PRICES = [3, 4, 5, 6];
export const CODES = ['A', 'N', 'I', 'U', 'G', 'H'];
export const FIXES = ['A', 'N', 'I', 'U', 'G', 'H', 'O'];
/* letters a student might guess in room 3 instead of the clue's (another PC's code, or a common letter) */
const GUESSES = ['A', 'N', 'I', 'U', 'G', 'H', 'O', 'E'];
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const countOf = (text: string, ch: string): number => [...text].filter((c) => c === ch).length;

export interface TapeTest {
    word: string;
    old: string;
    tape: string;
} /* tape = word written over old (no '\0' yet) */
export interface RepairTest {
    word: string;
    smudged: string;
}
export interface CopyTest {
    src: string;
    want: string;
}
export interface SameTest {
    a: string;
    b: string;
    want: 0 | 1;
}
export interface CodebookRow {
    room: number;
    cells: { n: number; letter: string }[];
}

export interface Floor4Data {
    room1: { tests: TapeTest[] };
    room2: { price: number; tests: string[] };
    room3: { code: string; tests: string[] };
    room4: { fix: string; tests: RepairTest[] };
    room5: { k: number; tests: CopyTest[] };
    room6: {
        word: string;
        meaning: { zh: string; en: string };
        results: number[] /* rooms 1–5, one number each */;
        codebook: CodebookRow[];
        tests: SameTest[];
    };
}

export function roomData(seed: number): Floor4Data {
    const r = rng(seed);
    const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
    const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length)];

    /* room 1: the board writes a new name over an old, longer one; its old flaps still show after the new name.
       The old name is at least 2 longer, so s[n] and s[n+1] are both old letters (both off-by-one fixes show). */
    const tape = (): TapeTest => {
        for (;;) {
            const word = pick(SAID);
            /* (not one that starts with the new name, XIANNING for XIAN: the board would not change) */
            const longer = STATIONS.filter((o) => o.length >= word.length + 2 && !o.startsWith(word));
            if (!longer.length)
                continue; /* (pick the old name from the longer ones, so short names are not favoured) */
            const old = pick(longer);
            return { word, old, tape: word + old.slice(word.length) };
        }
    };
    const room1 = { tests: [tape(), tape(), tape()] };

    /* room 2: three names of different lengths */
    const PRICE = pick(PRICES);
    const distinct = (n: number): string[] => {
        for (;;) {
            const a = Array.from({ length: n }, () => pick(STATIONS));
            if (new Set(a.map((w) => w.length)).size === n) return a;
        }
    };
    const room2 = { price: PRICE, tests: distinct(3) };

    /* room 3: the code letter appears 2–4 times in the first name (never in every place) and not at all in the last;
       every other letter a student might count gives a different row of counts, so another PC's letter fails */
    const CODE = pick(CODES);
    const room3Tests = (): string[] => {
        for (;;) {
            const a = [pick(STATIONS), pick(STATIONS), pick(STATIONS)];
            const c = countOf(a[0], CODE);
            if (c < 2 || c > 4 || c === a[0].length) continue; /* the first name (the room's result): 2–4 */
            if (countOf(a[2], CODE) !== 0) continue; /* the last name has none ("count starts at 1" shows) */
            const mine = a.map((w) => countOf(w, CODE)).join();
            if (GUESSES.some((g) => g !== CODE && a.map((w) => countOf(w, g)).join() === mine)) continue;
            /* "count = i" or "count = i + 1" inside the if (the last place, not how many) must not happen to match */
            const last = a.map((w) => w.lastIndexOf(CODE));
            if (last.map((v) => Math.max(0, v)).join() === mine || last.map((v) => v + 1).join() === mine) continue;
            return a;
        }
    };
    const room3 = { code: CODE, tests: room3Tests() };

    /* room 4: names that hold the fix letter (never only that letter); each one smudged to '#'.
       The first label (the room's result) has 2–4 smudges, the others 1–3. */
    const FIX = pick(FIXES);
    const smudge = (lo: number, hi: number): RepairTest => {
        /* the number of smudges first (of those some name has), then a name with that many: a 4 is rare in pinyin
           (NANNING), so picking the name first would hardly ever give one */
        const fits = (w: string, c: number) => countOf(w, FIX) === c && c < w.length;
        const counts = Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).filter((c) =>
            STATIONS.some((w) => fits(w, c)),
        );
        const c = pick(counts);
        const word = pick(STATIONS.filter((w) => fits(w, c)));
        return { word, smudged: word.split(FIX).join('#') };
    };
    const room4 = { fix: FIX, tests: [smudge(2, 4), smudge(1, 3), smudge(1, 3)] };

    /* room 5: a ticket = 2 random letters + a long name from TICKET_PAIRS. With K = 2 the station is the long name,
       with K = 3 the short one; both are real places, so the ticket alone does not give K away. */
    const K = pick([2, 3]);
    const ticket = (): CopyTest => {
        const [long, short] = pick(TICKET_PAIRS);
        const prefix = pick(['G', 'D', 'K', 'T', 'Z']) + pick([...'BCFJMPQRVWXY']);
        return { src: prefix + long, want: K === 2 ? long : short };
    };
    const room5 = { k: K, tests: [ticket(), ticket(), ticket()] };

    /* the bonus: the password, the five results and the codebook built around them */
    const pw = pick(PASSWORDS);
    const WORD = pw.word;
    const t1 = room1.tests[0],
        t2 = room2.tests[0],
        t3 = room3.tests[0],
        t4 = room4.tests[0],
        t5 = room5.tests[0];
    const results = [t1.word.length, t2.length * PRICE, countOf(t3, CODE), countOf(t4.word, FIX), t5.want.length];
    /* the numbers a plausible mistake gives, per room: these go into the row as decoys first */
    const traps = [
        [t1.word.length - 1, t1.word.length + 1, t1.old.length],
        [t2.length, ...PRICES.filter((p) => p !== PRICE).map((p) => t2.length * p), (t2.length + 1) * PRICE],
        [t3.length, countOf(t3, CODE) + 1, countOf(t3, CODE) - 1],
        [0, t4.word.length, countOf(t4.word, FIX) + 1],
        [t5.src.length, t5.want.length + 1, t5.want.length - 1],
    ];
    const codebook: CodebookRow[] = results.map((res, k) => {
        const nums = [res];
        for (const t of traps[k]) if (t >= 0 && !nums.includes(t) && nums.length < 4) nums.push(t);
        while (nums.length < 6) {
            const v = int(Math.max(0, res - 6), res + 8);
            if (!nums.includes(v)) nums.push(v);
        }
        nums.sort((a, b) => a - b);
        const right = WORD[k];
        return {
            room: k + 1,
            cells: nums.map((n) => ({ n, letter: n === res ? right : pick([...ALPHA].filter((c) => c !== right)) })),
        };
    });

    /* same(a, b): equal, last letter differs, one is longer (both ways), first letter differs, another equal pair.
       Built from station names, never from the password: the tests print in OUTPUT and the first is the task box's
       example, so a test made of WORD would hand every student the answer without the codebook. */
    const other = (c: string) => (c === 'X' ? 'Z' : 'X');
    const st = pick(STATIONS);
    let st2 = pick(STATIONS);
    while (st2 === st) st2 = pick(STATIONS);
    const tests: SameTest[] = [
        { a: st, b: st, want: 1 },
        { a: st, b: st.slice(0, -1) + other(st[st.length - 1]), want: 0 },
        { a: st, b: `${st}S`, want: 0 },
        { a: `${st}S`, b: st, want: 0 },
        { a: other(st[0]) + st.slice(1), b: st, want: 0 },
        { a: st2, b: st2, want: 1 },
    ];
    const room6 = { word: WORD, meaning: { zh: pw.zh, en: pw.en }, results, codebook, tests };
    return { room1, room2, room3, room4, room5, room6 };
}

/* what the codebook turns these five numbers into ('?' where a number is not in that row) */
export function decode(d: Floor4Data, nums: number[]): string {
    return nums.map((n, k) => d.room6.codebook[k].cells.find((c) => c.n === n)?.letter ?? '?').join('');
}

/* the door's feedback for a typed password: which flaps are right (the right ones stay, the wrong ones spin back) */
export function passwordFlaps(d: Floor4Data, typed: string): boolean[] {
    return [...d.room6.word].map((c, k) => typed[k] === c);
}

/* the bonus lock: wrong passwords (with a working same()) in a row before the gate shutter comes down for 15 s.
   After the first lock-out hint 1 shows on the codebook, after the second the stronger hint 2. */
export const LOCKOUT = { wrongInARow: 3, seconds: 15 };
