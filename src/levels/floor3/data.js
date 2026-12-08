/* data.js  -  Floor 3's numbers, different on every PC (pure: no DOM, so the tests use it too).
   One seed per PC (saved in localStorage) makes every room's arrays and every hidden clue, so students cannot copy a
   neighbour's answer and must understand their own loop. The five room results also make Clara's concert programme,
   the array the bonus room needs.

   room 1  notes rows                          first_note(notes, n)  -> notes[0]
   room 2  pin rows + START (song card, 2|3)   play(pins, n)          prints pins[START] .. pins[n-1]
   room 3  ticket rows + STUB (under the sofa) total_tickets(...)     STUB + the sum
   room 4  pipe rows + CRACKED (organ label)   tallest_at(pipes, n)   position of the tallest pipe, skipping CRACKED
   room 5  bell rows + SOUR (mirror, 2|3|4)    out_of_tune(...)       how many bells == SOUR
   bonus   the programme: one result per room  sing(song, n)          prints it backwards; then a character riddle */

export function rng(seed) {
    let s = (Math.abs(Math.floor(seed)) * 2654435761) % 2147483647 || 1;     /* spread nearby seeds apart */
    const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 8; k++) next();                                    /* warm up */
    return next;
}

/* this PC's seed (kept, so a student sees the same numbers next time). A room's #seed=… in the URL overrides it (tests) */
export function floorSeed() {
    try {
        const m = /seed=(\d+)/.exec(location.hash);
        if (m) return Number(m[1]);
        const key = 'escape3.seed';
        let v = Number(localStorage.getItem(key));
        if (!v) { v = 1 + Math.floor(Math.random() * 2e9); localStorage.setItem(key, String(v)); }
        return v;
    } catch { return 20261203; }
}

const sum = (a) => a.reduce((s, v) => s + v, 0);

export function roomData(seed) {
    const r = rng(seed);
    const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    const pick = (a) => a[Math.floor(r() * a.length)];
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* room 1: rows of notes 1..8; the first is never equal to the second or the last (so wrong answers show) */
    const notes = (n) => { let a; do { a = Array.from({ length: n }, () => int(1, 8)); } while (a[0] === a[1] || a[0] === a[n - 1]); return a; };
    const room1 = { tests: [notes(5), notes(3), notes(4)] };

    /* room 2: the song card says which pin the tune starts at */
    const START = pick([2, 3]);
    const room2 = { start: START, tests: [notes(6), notes(5), notes(5)] };

    /* room 3: tickets per night, and one night's stub fallen under the sofa */
    const nights = (n) => Array.from({ length: n }, () => int(5, 30));
    const room3 = { stub: int(7, 19), tests: [nights(7), nights(3), nights(1)] };

    /* room 4: distinct pipe heights; the cracked pipe is the tallest of all, so it must be skipped; the answer is
       never position 0 and never the last position (so "never update" and "always update" both fail) */
    const CRACKED = pick([1, 2]);
    const pipes = (n) => {
        for (;;) {
            const a = shuffle(Array.from({ length: 10 }, (_, k) => k + 1)).slice(0, n);
            const max = Math.max(...a); const at = a.indexOf(max);
            [a[at], a[CRACKED]] = [a[CRACKED], a[at]];                     /* the cracked one is the tallest */
            const pos = posOf(a, CRACKED);
            if (pos !== 0 && pos !== n - 1) return a;
        }
    };
    const room4 = { cracked: CRACKED, tests: [pipes(7), pipes(4), pipes(5)] };

    /* room 5: the sour note (from the mirror); the other notes are never 2, 3 or 4 */
    const SOUR = pick([2, 3, 4]);
    const others = [1, 5, 6, 7, 8];
    const bells = (n, k) => { const a = Array.from({ length: n }, () => pick(others)); shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, k).forEach((i) => { a[i] = SOUR; }); return a; };
    const room5 = { sour: SOUR, tests: [bells(7, 3), bells(3, 0), bells(4, 3)] };

    /* the bonus: the concert programme, one result from each room */
    const programme = [
        room1.tests[0][0],
        room2.tests[0][START],
        sum(room3.tests[0]) + room3.stub,
        posOf(room4.tests[0], CRACKED),
        room5.tests[0].filter((v) => v === SOUR).length,
    ];
    /* the last lock: a character riddle (拆字谜), one of four, and the order of the eight characters on the backdrop */
    const riddle = int(0, 3);
    const order = shuffle(Array.from({ length: 8 }, (_, k) => k));
    const room6 = { programme, tests: [programme, [3, 2, 1], [5, 4]], riddle, order };
    return { room1, room2, room3, room4, room5, room6 };
}

/* the position of the tallest pipe, skipping the cracked one (the rule room 4 asks for) */
export function posOf(a, cracked) {
    let pos = cracked === 0 ? 1 : 0;
    for (let i = 0; i < a.length; i++) if (i !== cracked && a[i] > a[pos]) pos = i;
    return pos;
}
export const total = (a, stub) => sum(a) + stub;
