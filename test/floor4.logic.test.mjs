/* Floor 4 (strings): the rooms' own logic (src/floors/floor4/rooms/*.logic.ts) over 80 simulated PCs, using the real
   interpreter (src/minic.js, whose run() returns the arrays after the call in `args`). For every seed:
   every starter fails, every answer passes (and its main runs), every declared near-miss fails, an answer written with
   another PC's hidden value fails, the hidden values vary across seeds, and the password is a word from the list that
   the codebook really spells from the five room results. Rooms 2-4 state their value in the task box (no "find it");
   room 5 still hides K on the pillar.
   Run: node test/floor4.logic.test.mjs   (Node 23.6+ strips the .ts types itself) */
import * as M from '../src/minic.js';
import { rooms } from '../src/floors/floor4/logic.ts';
import { roomData, decode, PASSWORDS, TICKET_PAIRS } from '../src/floors/floor4/data.ts';

const SEEDS = Array.from({ length: 80 }, (_, k) => 1 + k * 7919);
let bad = 0;
const fail = (msg) => { bad++; if (bad <= 30) console.log('  ✗ ' + msg); };
const resultsSeen = Array.from({ length: 5 }, () => new Set());
const tally = { starters: 0, answers: 0, nearMisses: 0, cross: 0, mains: 0 };

const verdict = (room, src, D) => {
    let p;
    try { p = M.compile(src); } catch (e) { if (e instanceof M.CError) return { ok: false, why: 'compile: ' + e.en }; throw e; }
    return room.check(p, D);
};

/* which data field holds each room's hidden value (for "another PC's value") */
const hiddenField = { 2: ['room2', 'price'], 3: ['room3', 'code'], 4: ['room4', 'fix'], 5: ['room5', 'k'] };
const withHidden = (i, B, A) => {
    const C = structuredClone(B);
    const [r, f] = hiddenField[i];
    C[r][f] = A[r][f];
    return C;
};

for (const seed of SEEDS) {
    const D = roomData(seed);
    if (JSON.stringify(roomData(seed)) !== JSON.stringify(D)) fail(`seed ${seed}: roomData is not deterministic`);
    for (const room of rooms) {
        const i = room.id;
        const s = verdict(room, room.starter(D), D);
        if (s.ok) fail(`seed ${seed} room ${i}: starter PASSES`); else tally.starters++;
        const a = verdict(room, room.answer(D), D);
        if (!a.ok) fail(`seed ${seed} room ${i}: answer FAILS: ${a.why || a.message.en}`); else tally.answers++;
        /* the answer's own main runs cleanly (what the student sees on Run) */
        try { M.compile(room.answer(D)).run('main', []); tally.mains++; } catch (e) { fail(`seed ${seed} room ${i}: answer main stops: ${e.en || e.message}`); }
        for (const nm of room.nearMisses || []) {
            const ans = room.answer(D);
            const f = nm.find(D);
            if (!ans.includes(f)) { fail(`seed ${seed} room ${i} near-miss (${nm.what}): pattern not found`); continue; }
            const v = verdict(room, ans.split(f).join(nm.replace(D)), D);
            if (v.ok) fail(`seed ${seed} room ${i} near-miss (${nm.what}): PASSES`); else tally.nearMisses++;
        }
    }
    /* the password: a listed word, spelled by the codebook from the five results; decoys never give the right letter */
    const r6 = D.room6;
    if (!PASSWORDS.some((p) => p.word === r6.word)) fail(`seed ${seed}: password ${r6.word} not in the list`);
    if (decode(D, r6.results) !== r6.word) fail(`seed ${seed}: codebook spells ${decode(D, r6.results)}, not ${r6.word}`);
    r6.codebook.forEach((row, k) => {
        const ns = row.cells.map((c) => c.n);
        if (new Set(ns).size !== ns.length || ns.length !== 6) fail(`seed ${seed}: codebook row ${k + 1} numbers not 6 distinct`);
        if (row.cells.some((c) => c.n !== r6.results[k] && c.letter === r6.word[k])) fail(`seed ${seed}: codebook row ${k + 1} has a decoy with the right letter`);
    });
    /* the five results are what the five answers really produce on the first test */
    const p = (i) => M.compile(rooms[i - 1].answer(D));
    const got = [
        D.room1.tests[0].word.length,
        p(2).run('fee', [M.cstr(D.room2.tests[0])]).value,
        p(3).run('count_code', [M.cstr(D.room3.tests[0])]).value,
        p(4).run('repair', [M.cstr(D.room4.tests[0].smudged)]).value,
        M.jsstr(p(5).run('copy_from', [M.cstr('#'.repeat(11), 12), M.cstr(D.room5.tests[0].src)]).args[0]).length,
    ];
    if (got.join() !== r6.results.join()) fail(`seed ${seed}: results ${r6.results} but the answers give ${got}`);
    /* rooms 3 and 4 give 2–4 (not a dull 1); room 3's last name has none of the letter */
    if (!(r6.results[2] >= 2 && r6.results[2] <= 4)) fail(`seed ${seed}: room 3 result ${r6.results[2]} not in 2..4`);
    if (!(r6.results[3] >= 2 && r6.results[3] <= 4)) fail(`seed ${seed}: room 4 result ${r6.results[3]} not in 2..4`);
    if (D.room3.tests[2].includes(D.room3.code)) fail(`seed ${seed}: room 3 last name contains the letter`);
    /* room 5: every ticket reads as a real place with K = 2 and with K = 3, so K must come from the pillar notice */
    for (const t of D.room5.tests) {
        if (!TICKET_PAIRS.some(([l, s]) => t.src.slice(2) === l && t.src.slice(3) === s)) fail(`seed ${seed}: room 5 ticket ${t.src} does not read both ways`);
        if (t.want !== t.src.slice(D.room5.k)) fail(`seed ${seed}: room 5 ticket ${t.src} want ${t.want}`);
    }
    /* rooms 2-4 say this PC's value in the task box (student mode); room 5 still hides K in the room */
    const said = { 2: String(D.room2.price), 3: `'${D.room3.code}'`, 4: `'${D.room4.fix}'` };
    for (const i of [2, 3, 4]) {
        const t = rooms[i - 1].text(D, false);
        if (!t.zh.note.includes(said[i]) || !t.en.note.includes(said[i])) fail(`seed ${seed} room ${i}: the task box does not say ${said[i]}`);
        if (/找/.test(t.zh.task + t.zh.note) || /\bfind\b/i.test(t.en.task + t.en.note)) fail(`seed ${seed} room ${i}: still asks to find the value`);
        for (const h of rooms[i - 1].hints(D)) if (/找到|你找/.test(h.zh) || /\bfound\b|\bfind\b/i.test(h.en)) fail(`seed ${seed} room ${i}: a hint still talks about finding`);
    }
    if (rooms[4].text(D, false).zh.note.includes(String(D.room5.k))) fail(`seed ${seed} room 5: the student's note gives K away`);
    for (let k = 0; k < 5; k++) resultsSeen[k].add(r6.results[k]);
}
resultsSeen.forEach((set, k) => { if (set.size < 3) fail(`room ${k + 1} result hardly varies: ${[...set]}`); });

/* another PC's hidden value: written into my answer, it must fail on my PC */
for (const a of SEEDS.slice(0, 30)) for (const b of SEEDS.slice(30, 60)) {
    const A = roomData(a), B = roomData(b);
    for (const room of rooms.slice(1)) {
        const i = room.id;
        if (room.hidden(A) === room.hidden(B)) continue;
        const src = i === 6 ? room.answer(A) : room.answer(withHidden(i, B, A));
        if (verdict(room, src, B).ok) fail(`room ${i}: seed ${a}'s value ${room.hidden(A)} passes on seed ${b}`); else tally.cross++;
    }
}

/* the password never shows to a student before the codebook: not in any room's student text, calls line, hints or
   starter, and not in what running the untouched starter prints (each step's call, got, want and note) */
let leakChecks = 0;
for (const s of SEEDS) {
    const D = roomData(s);
    const W = D.room6.word;
    for (const room of rooms) {
        const shown = [JSON.stringify(room.text(D, false)), JSON.stringify(room.hints(D)), room.starter(D)];
        const v = verdict(room, room.starter(D), D);
        shown.push(JSON.stringify(v.steps ?? []));
        if (shown.some((t) => t.includes(W))) fail(`seed ${s}: room ${room.id} shows the password ${W} to a student`);
        leakChecks++;
    }
}
console.log(`password never shown before the codebook: ${leakChecks} room texts and starter runs checked`);

/* variety across the 80 PCs */
const seen = { price: new Set(), code: new Set(), fix: new Set(), k: new Set(), word: new Set() };
for (const s of SEEDS) {
    const D = roomData(s);
    seen.price.add(D.room2.price); seen.code.add(D.room3.code); seen.fix.add(D.room4.fix); seen.k.add(D.room5.k); seen.word.add(D.room6.word);
}
const sizes = Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, v.size]));
if (sizes.price < 4 || sizes.code < 6 || sizes.fix < 7 || sizes.k < 2 || sizes.word < 10) fail(`not enough variety: ${JSON.stringify(sizes)}`);

console.log(`${SEEDS.length} PCs · starters fail ${tally.starters} · answers pass ${tally.answers} (mains run ${tally.mains}) · near-misses fail ${tally.nearMisses} · other PCs' values fail ${tally.cross}`);
console.log(`results seen: ${resultsSeen.map((st, k) => `r${k + 1} {${[...st].sort((a, b) => a - b)}}`).join(' · ')}`);
console.log(`variety: ${JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v].sort()])))}`);
console.log(bad ? `\n${bad} problem(s)` : '\nall good');
process.exit(bad ? 1 : 0);
