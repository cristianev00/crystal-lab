/* Floor 5 (structs): every room's own logic (src/floors/floor5/rooms/*.logic.ts) over 100 simulated PCs, using Floor 5's
   own interpreter (src/floors/floor5/minic.js, the one the Floor 5 build swaps in for src/minic.js; its run() takes and
   gives back structs as plain objects). For every seed and every room: the starter fails, the answer passes (and its
   main prints the room's result), every declared near-miss fails, an answer written with another PC's hidden value
   fails (rooms 3, 4, 5 and the bonus), the starter fits the editor (≤ 20 lines, ≤ 80 columns; room 4's is measured and
   reported, see below), the student's task box never gives the hidden value away and the teacher's shows it, and the
   data has the spec's shape. The meta: the phrase decodes from the five right results on every seed, every trap number
   maps to a wrong position, no ring repeats its right character as a decoy, and a wrong result always gives a wrong
   ring. Three pinned seeds per room catch any change in data.ts that moves a room's values.
   Run: node test/floor5.logic.test.mjs   (Node 23.6+ strips the .ts types itself) */
import * as M from '../src/floors/floor5/minic.js';
import { rooms } from '../src/floors/floor5/logic.ts';
import * as DATA from '../src/floors/floor5/data.ts';
const { roomData, results, SERVANTS, SERVANT_ZH, HOURS, DOORS } = DATA;
import { boardText, clueText } from '../src/floors/floor5/rooms/room4.logic.ts';
import { shichen, zhNumber } from '../src/floors/floor5/structs.ts';

const SEEDS = Array.from({ length: 100 }, (_, k) => 1 + k * 7919);
let bad = 0;
const fail = (msg) => { bad++; if (bad <= 30) console.log('  ✗ ' + msg); };
const tally = { starters: 0, answers: 0, mains: 0, nearMisses: 0, cross: 0, errors: 0, data: 0, board: 0 };
const room4 = rooms.find((r) => r.id === 4);

const verdict = (room, src, D) => {
    let p;
    try { p = M.compile(src); } catch (e) { if (e instanceof M.CError) return { ok: false, why: 'compile: ' + e.en }; throw e; }
    return room.check(p, D);
};

/* the spec's two hints, word for word */
const HINTS = [
    { zh: '传值等于复印：函数改的是复印件。要改原来那一条，就传它的地址 &list[i]。', en: 'Passing by value makes a copy; the function changes the copy. To change the real record, pass its address &list[i].' },
    { zh: '指针用 ->，不用点号：s->left = 1; s->hour = hour; 几点出门？院门边的水牌上写着。', en: 'A pointer uses ->, not a dot: s->left = 1; s->hour = hour; The hour is on the board by the courtyard gate.' },
];
/* the near-misses whose code the interpreter itself stops (the check must hand its error on as `error`) */
const STOPS = ['s.left on a pointer', 'a call without &', 'passes &list[i] but keeps Servant s'];

/* the room's contract fields */
if (!room4) fail('room 4 missing from logic.ts');
if (room4.stars !== 3) fail(`room 4 stars ${room4.stars}`);
if (JSON.stringify(room4.fn) !== JSON.stringify(['mark_left', 'mark_all'])) fail(`room 4 fn ${JSON.stringify(room4.fn)}`);
for (const what of ['pointer and -> but the hour still 0', 'only list[0] marked', 'left set but hour not', ...STOPS])
    if (!room4.nearMisses.some((n) => n.what === what)) fail(`room 4 near-miss "${what}" missing`);

const hoursSeen = new Set();
const listCounts = new Set();
const sizesSeen = new Set();
const POOL = new Set(SERVANTS.map((s) => s.name));
for (const s of SERVANTS) if (s.name.length > 11 || !s.zh) fail(`servant ${s.name}: too long or no Chinese name`);

for (const seed of SEEDS) {
    const D = roomData(seed);
    if (JSON.stringify(roomData(seed)) !== JSON.stringify(D)) fail(`seed ${seed}: roomData is not deterministic`);
    const R = D.room4;
    /* the data's shape */
    hoursSeen.add(R.hour);
    listCounts.add(R.tests.length);
    if (!HOURS.includes(R.hour)) fail(`seed ${seed}: H ${R.hour} not in 18-21`);
    if (R.tests.length < 2 || R.tests.length > 3) fail(`seed ${seed}: ${R.tests.length} lists`);
    if (R.tests[0].length !== DOORS || DOORS !== 5) fail(`seed ${seed}: test 1 has ${R.tests[0].length} servants, not 5`);
    R.tests.forEach((names, k) => {
        sizesSeen.add(names.length);
        if (names.length < 4 || names.length > 6) fail(`seed ${seed}: list ${k + 1} has ${names.length} servants`);
        if (new Set(names).size !== names.length) fail(`seed ${seed}: list ${k + 1} repeats a name: ${names}`);
        for (const n of names) {
            if (n.length > 11) fail(`seed ${seed}: name ${n} longer than 11`);
            if (!POOL.has(n) || !SERVANT_ZH[n]) fail(`seed ${seed}: name ${n} not in the pool`);
        }
        tally.data++;
    });
    if (results(D)[3] !== R.hour) fail(`seed ${seed}: r4 ${results(D)[3]} is not H ${R.hour}`);
    if (room4.hidden(D) !== String(R.hour)) fail(`seed ${seed}: hidden ${room4.hidden(D)}`);
    if (!boardText(D).includes(`${zhNumber(R.hour)}点`)) fail(`seed ${seed}: the board does not say ${zhNumber(R.hour)}点`);
    /* the board names the 时辰 H falls in: 18 酉时, 19 and 20 戌时, 21 亥时 */
    const SHICHEN = { 18: '酉时', 19: '戌时', 20: '戌时', 21: '亥时' };
    if (shichen(R.hour) !== SHICHEN[R.hour] || !boardText(D).startsWith(`冬至　${SHICHEN[R.hour]}　${zhNumber(R.hour)}点`)) fail(`seed ${seed}: board "${boardText(D)}" does not name ${SHICHEN[R.hour]} for H ${R.hour}`);
    else tally.board++;
    if (!clueText(D).en.includes(String(R.hour))) fail(`seed ${seed}: the notebook clue does not say ${R.hour}`);

    /* starter, answer, its main */
    const s = verdict(room4, room4.starter(D), D);
    if (s.ok) fail(`seed ${seed}: starter PASSES`); else tally.starters++;
    if (s.error !== undefined) fail(`seed ${seed}: the starter stops with an error (it should just change nothing)`);
    const a = verdict(room4, room4.answer(D), D);
    if (!a.ok) fail(`seed ${seed}: answer FAILS: ${a.why || a.message.en}`); else tally.answers++;
    const servants = R.tests.reduce((t, l) => t + l.length, 0);
    if (a.ok && a.steps.length !== servants) fail(`seed ${seed}: ${a.steps.length} steps for ${servants} servants`);
    try {
        /* main prints list[0] only (the shorter main of artifacts/floor5-rooms-spec.md "Room 4 changes") */
        const out = M.compile(room4.answer(D)).run('main', []).output.trim();
        if (out !== `${R.tests[0][0]} 1 ${R.hour}`) fail(`seed ${seed}: answer main prints ${out}`); else tally.mains++;
        const st = M.compile(room4.starter(D)).run('main', []).output.trim();
        if (st !== `${R.tests[0][0]} 0 0`) fail(`seed ${seed}: starter main prints ${st}`);
    } catch (e) { fail(`seed ${seed}: main stops: ${e.en || e.message}`); }

    /* near-misses */
    for (const nm of room4.nearMisses) {
        const ans = room4.answer(D);
        const f = nm.find(D);
        if (!ans.includes(f)) { fail(`seed ${seed} near-miss (${nm.what}): pattern not found`); continue; }
        const v = verdict(room4, ans.split(f).join(nm.replace(D)), D);
        if (v.ok) fail(`seed ${seed} near-miss (${nm.what}): PASSES`); else tally.nearMisses++;
        if (STOPS.includes(nm.what)) {
            if (v.error === undefined || typeof v.error.en !== 'string') fail(`seed ${seed} near-miss (${nm.what}): no interpreter error`);
            else tally.errors++;
        }
    }

    /* text: the student's task box never gives H; the teacher's does; hints are the spec's */
    const t = room4.text(D, false);
    const student = [t.zh.note, t.zh.task, t.zh.story, t.zh.call, t.en.note, t.en.task, t.en.story, t.en.call, ...t.calls].join(' ');
    if (student.includes(String(R.hour)) || student.includes(zhNumber(R.hour))) fail(`seed ${seed}: the student's task box gives H away`);
    const tt = room4.text(D, true);
    if (!tt.zh.note.includes(String(R.hour)) || !tt.en.note.includes(String(R.hour))) fail(`seed ${seed}: teacher note does not show H`);
    if (JSON.stringify(room4.hints(D)) !== JSON.stringify(HINTS)) fail(`seed ${seed}: hints are not the spec's two`);
    if (/\b1[89]\b|\b2[01]\b/.test(room4.starter(D))) fail(`seed ${seed}: the starter holds an hour`);
}
if (hoursSeen.size !== 4) fail(`not every H 18-21 appears: ${[...hoursSeen]}`);
if (listCounts.size !== 2) fail(`lists per PC do not vary between 2 and 3: ${[...listCounts]}`);

/* another PC's hour: my answer written with it must fail on my PC */
for (const a of SEEDS.slice(0, 30)) for (const b of SEEDS.slice(30, 60)) {
    const A = roomData(a), B = roomData(b);
    if (A.room4.hour === B.room4.hour) continue;
    const C = structuredClone(B);
    C.room4.hour = A.room4.hour;
    if (verdict(room4, room4.answer(C), B).ok) fail(`seed ${a}'s H ${A.room4.hour} passes on seed ${b}`); else tally.cross++;
}
if (tally.cross === 0) fail('no pair of seeds with different H was tried');

/* pinned values: if data.ts changes its draw order, these move, and the story doc's teacher table is stale */
const PINNED = {
    1: { hour: 20, test1: ['QIU SHENG', 'WANG SAO', 'CUI ER', 'SHUN ZI', 'A FU'] },
    42: { hour: 19, test1: ['XIAO TAO', 'ZHANG MA', 'QIU SHENG', 'CHEN BO', 'WANG SAO'] },
    12345: { hour: 20, test1: ['CHEN BO', 'LI SHU', 'GUI ZHI', 'DA NIU', 'ER GOU'] },
};
for (const [seed, p] of Object.entries(PINNED)) {
    const R = roomData(Number(seed)).room4;
    if (R.hour !== p.hour || R.tests[0].join() !== p.test1.join())
        fail(`seed ${seed}: pinned H ${p.hour} [${p.test1}] but data gives H ${R.hour} [${R.tests[0]}]`);
}

console.log(`${SEEDS.length} PCs · starters fail ${tally.starters} · answers pass ${tally.answers} (mains print ${tally.mains}) · near-misses fail ${tally.nearMisses} (interpreter errors ${tally.errors}) · other PCs' hours fail ${tally.cross}`);
console.log(`data: ${tally.data} lists checked · H seen {${[...hoursSeen].sort()}} · lists per PC {${[...listCounts].sort()}} · list sizes {${[...sizesSeen].sort()}} · pinned seeds ${Object.keys(PINNED).length} · boards name the right 时辰 ${tally.board}`);

/* ------------------------------------------------------------------ rooms 1, 2, 3, 5 and the bonus */

const { pageTotal, tallyOf, decode, ringFeedback, lookup, traps, suzhou, SUZHOU_DIGITS, LOCKOUT, RING_SLOTS,
    ITEM_ZH, PERSON_ZH, GIVER_ZH, LETTER_FROM_ZH, FATHER, FELIX, PHRASES, GIFTS_MAIN, TONIGHT, FATHER_LETTER } = DATA;
const byId = (id) => rooms.find((r) => r.id === id);
const t2 = { starters: 0, answers: 0, mains: 0, nearMisses: 0, alts: 0, cross: 0, meta: 0, rings: 0, wrongRows: 0, trapCells: 0 };
const maxLines = {}, maxCols = {};
/* editor columns: a CJK character takes two */
const cols = (line) => [...line].reduce((w, c) => w + (/[⺀-￿]/.test(c) ? 2 : 1), 0);
const ROOM_HINTS = 2;

if (JSON.stringify(rooms.map((r) => r.id)) !== '[1,2,3,4,5,6]') fail(`rooms out of order: ${rooms.map((r) => r.id)}`);
const want = { 1: [1, 'cost'], 2: [2, 'total'], 3: [3, 'find'], 5: [3, 'tally'], 6: [4, 'latest'] };
for (const [id, [stars, fn]] of Object.entries(want)) {
    const r = byId(Number(id));
    if (!r) { fail(`room ${id} missing`); continue; }
    if (r.stars !== stars || r.fn !== fn) fail(`room ${id}: stars ${r.stars} fn ${r.fn}`);
}
if (!byId(6).bonus) fail('room 6 is not the bonus');
if (LOCKOUT.wrongInARow !== 3 || LOCKOUT.seconds !== 15) fail(`LOCKOUT ${JSON.stringify(LOCKOUT)}`);
for (const map of [ITEM_ZH, PERSON_ZH, GIVER_ZH, LETTER_FROM_ZH])
    for (const [k, v] of Object.entries(map)) if (!v || k.length > (map === PERSON_ZH ? 15 : 11)) fail(`name ${k} too long or no Chinese`);
for (const p of PHRASES) if ([...p.text].length !== 5) fail(`phrase ${p.text} is not 5 characters`);
if (suzhou(1899) !== '〡〨〩〩' || suzhou(20) !== '〢〇' || suzhou(0) !== '〇') fail('suzhou() renders wrongly');

/* the hidden value of each room as it appears in the answer, and how to write it with another PC's */
const swap = {
    3: (A, B) => byId(3).answer(A).replace(`find(zupu, 4, ${A.room3.father})`, `find(zupu, 4, ${B.room3.father})`),
    5: (A, B) => byId(5).answer(A).replace(`tally(g, ${GIFTS_MAIN}, ${A.room5.bride})`, `tally(g, ${GIFTS_MAIN}, ${B.room5.bride})`),
    6: (A, B) => byId(6).answer(A).replace(`{${A.room6.positions.join(', ')}}`, `{${B.room6.positions.join(', ')}}`),
};
const same = { 3: (A, B) => A.room3.father === B.room3.father, 5: (A, B) => A.room5.bride === B.room5.bride, 6: (A, B) => A.room6.positions.join() === B.room6.positions.join() };
/* answers written another right way: they must pass */
const ALTS = {
    3: [['no NULL check in main', (D) => byId(3).answer(D).replace('if (f != NULL) ', '')]],
    6: [['a NULL guard instead of &box[0]', (D) => byId(6).answer(D).replace('= &box[0];', '= NULL;').replace('int i = 1;', 'int i = 0;').replace('if (box[i].date', 'if (best == NULL || box[i].date')]],
};
/* what each room's answer main prints: its result */
const MAIN = { 1: (D) => String(results(D)[0]), 2: (D) => String(results(D)[1]), 3: (D) => `${FATHER} ${D.room3.born}`, 5: (D) => {
    const t = tallyOf(D.room5.tests[0], D.room5.bride); return `${t.count} ${t.total}`; }, 6: (D) => D.room6.positions.join(' ') };

const seen = { x: new Set(), born: new Set(), codes: new Set(), phrase: new Set(), where: new Set(), b5: new Set() };
for (const seed of SEEDS) {
    const D = roomData(seed);
    for (const id of [1, 2, 3, 4, 5, 6]) {
        const room = byId(id);
        const st = room.starter(D);
        const lines = st.replace(/\n$/, '').split('\n');
        maxLines[id] = Math.max(maxLines[id] ?? 0, lines.length);
        maxCols[id] = Math.max(maxCols[id] ?? 0, ...lines.map(cols));
        if (lines.length > 20) fail(`seed ${seed} room ${id}: starter has ${lines.length} lines`);
        if (lines.some((l) => cols(l) > 80)) fail(`seed ${seed} room ${id}: a starter line is wider than 80 columns`);
        if (id === 4) continue; /* room 4's verdicts are checked above */
        if (st.includes('\n\ntypedef') || /#include <stdio.h>\n\n/.test(st)) fail(`seed ${seed} room ${id}: blank line after #include`);
        const s = verdict(room, st, D);
        if (s.ok) fail(`seed ${seed} room ${id}: starter PASSES`); else t2.starters++;
        const a = verdict(room, room.answer(D), D);
        if (!a.ok) fail(`seed ${seed} room ${id}: answer FAILS: ${a.why || a.message.en}`); else t2.answers++;
        try {
            const out = M.compile(room.answer(D)).run('main', []).output.trim();
            if (out !== MAIN[id](D)) fail(`seed ${seed} room ${id}: answer main prints "${out}", not "${MAIN[id](D)}"`); else t2.mains++;
        } catch (e) { fail(`seed ${seed} room ${id}: answer main stops: ${e.en || e.message}`); }
        for (const nm of room.nearMisses) {
            const ans = room.answer(D);
            const f = nm.find(D);
            if (!ans.includes(f)) { fail(`seed ${seed} room ${id} near-miss (${nm.what}): pattern not found`); continue; }
            const v = verdict(room, ans.split(f).join(nm.replace(D)), D);
            if (v.ok) fail(`seed ${seed} room ${id} near-miss (${nm.what}): PASSES`); else t2.nearMisses++;
        }
        for (const [what, src] of ALTS[id] ?? []) {
            const v = verdict(room, src(D), D);
            if (!v.ok) fail(`seed ${seed} room ${id}: the right alternative (${what}) FAILS: ${v.why || v.message.en}`); else t2.alts++;
        }
        const hints = room.hints(D);
        if (hints.length !== ROOM_HINTS || hints.some((h) => !h.zh || !h.en)) fail(`seed ${seed} room ${id}: hints`);
        const t = room.text(D, false), tt = room.text(D, true);
        const student = [t.zh.note, t.zh.task, t.zh.story, t.zh.call, t.en.note, t.en.task, t.en.story, t.en.call, ...t.calls].join(' ');
        if (room.hidden) {
            const h = room.hidden(D);
            if (!tt.zh.note.includes(h.split(' ').join(', ')) && !tt.zh.note.includes(h)) fail(`seed ${seed} room ${id}: teacher note does not show ${h}`);
            if (id === 3 && new RegExp(`\\b${h}\\b`).test(student)) fail(`seed ${seed} room 3: the task box gives X away`);
            if (id === 5 && (/记作 ?[一二三123]/.test(student) || /side is \d/.test(student))) fail(`seed ${seed} room 5: the task box gives b away`);
            if (id === 6 && (student.includes(D.room6.phrase) || student.includes(D.room6.positions.join(', ')))) fail(`seed ${seed} room 6: the task box gives the key away`);
        }
        /* room 3's main shows the 族谱 page (ids with pinyin names, as the spec's starter does); the call must not give X */
        if (id === 3 && !st.includes('find(zupu, 4, 0);')) fail(`seed ${seed} room 3: the starter's call is not find(zupu, 4, 0)`);
        if (id === 5 && !st.includes(`tally(g, ${GIFTS_MAIN}, 0);`)) fail(`seed ${seed} room 5: the starter's call is not side 0`);
        if (id === 6 && (st.includes(D.room6.phrase) || !st.includes('{0, 0, 0, 0, 0}'))) fail(`seed ${seed} room 6: the starter holds the key`);
    }

    /* the data's shape */
    const R1 = D.room1.tests, e = R1[0];
    if (R1.length !== 3 || e.item !== 'LANTERN' || e.qty < 5 || e.qty > 9 || e.price < 2 || e.price > 6 || R1.some((x) => x.day !== TONIGHT || x.qty === x.price || x.qty * x.price === x.qty * x.day))
        fail(`seed ${seed}: room 1 data ${JSON.stringify(R1)}`);
    const P = D.room2.pages;
    if (P.length < 2 || P.length > 3 || P.some((p) => p.length < 4 || p.length > 6 || new Set(p.map((x) => x.item)).size !== p.length))
        fail(`seed ${seed}: room 2 pages ${P.map((p) => p.length)}`);
    const lan = P[0].find((x) => x.item === 'LANTERN');
    if (!lan || lan.qty !== e.qty || lan.price !== e.price || !P[0].some((x) => x.item === 'CART')) fail(`seed ${seed}: room 2 page 1 lacks CART or room 1's lantern`);
    const R3 = D.room3;
    seen.x.add(R3.father); seen.born.add(R3.born);
    const ids = R3.list.map((p) => p.id);
    if (R3.father < 11 || R3.father > 39 || R3.born < 1896 || R3.born > 1903 || R3.list.length < 6 || R3.list.length > 8
        || new Set(ids).size !== ids.length || R3.list[0].name === FATHER || ids.includes(R3.missing)
        || R3.list.filter((p) => p.id === R3.father).map((p) => p.name).join() !== FATHER || !R3.list.some((p) => p.name === FELIX && p.born === 1925)
        || R3.page.length !== 4 || !R3.page.some((p) => p.name === FATHER) || R3.list.some((p) => p.name.length > 15 || !PERSON_ZH[p.name]))
        fail(`seed ${seed}: room 3 data ${JSON.stringify(R3)}`);
    const R5 = D.room5, l1 = R5.tests[0];
    seen.codes.add(`${R5.groom}${R5.bride}${R5.shop}`); seen.b5.add(R5.bride);
    const brides = l1.filter((g) => g.side === R5.bride);
    if ([R5.groom, R5.bride, R5.shop].sort().join() !== '1,2,3' || l1.length !== GIFTS_MAIN || brides.length < 2 || brides.length > 3
        || !brides.some((g) => g.from === 'CLOCKMAKER' && g.value === 50) || R5.tests.length < 2 || R5.tests.length > 3
        || R5.tests.slice(1).some((l) => l.length < 6 || l.length > 9 || l.some((g) => g.from === 'CLOCKMAKER'))
        || R5.tests.some((l) => l.some((g) => !GIVER_ZH[g.from] || g.from.length > 11 || (g.from !== 'CLOCKMAKER' && (g.value < 4 || g.value > 60)))))
        fail(`seed ${seed}: room 5 data ${JSON.stringify(R5)}`);
    const R6 = D.room6;
    seen.phrase.add(R6.phrase);
    if (R6.tests.length !== 3 || R6.tests.some((b) => b.length < 4 || b.length > 7 || new Set(b.map((l) => l.date)).size !== b.length || b.some((l) => !LETTER_FROM_ZH[l.date ? l.from : ''])))
        fail(`seed ${seed}: room 6 bundles ${JSON.stringify(R6.tests)}`);
    const at = R6.tests.map((b) => b.reduce((m, l, i) => (l.date > b[m].date ? i : m), 0));
    const kinds = at.map((i, k) => (i === 0 ? 'first' : i === R6.tests[k].length - 1 ? 'last' : 'middle')).sort().join();
    if (kinds !== 'first,last,middle') fail(`seed ${seed}: the latest letters sit ${kinds}`);
    const top = R6.tests[0][at[0]];
    if (top.date !== FATHER_LETTER.date || top.from !== FATHER_LETTER.from) fail(`seed ${seed}: the strongbox's latest is not the father's 冬至 letter`);
    seen.where.add(at.join());

    /* the meta */
    const res = results(D);
    if (res.some((r) => typeof r !== 'number') || JSON.stringify(res) !== JSON.stringify(R6.results)) fail(`seed ${seed}: results ${res} vs ${R6.results}`);
    if (res[0] !== e.qty * e.price || res[1] !== pageTotal(P[0]) || res[2] !== R3.born || res[3] !== D.room4.hour || res[4] !== tallyOf(l1, R5.bride).total)
        fail(`seed ${seed}: results ${res} are not the rooms' answers`);
    if (lookup(D, res).join() !== R6.positions.join() || decode(D, R6.positions) !== R6.phrase || !ringFeedback(D, R6.positions).every(Boolean))
        fail(`seed ${seed}: the five results do not decode to ${R6.phrase}`); else t2.meta++;
    const T = traps(D);
    R6.rings.forEach((ring, k) => {
        if (ring.length !== RING_SLOTS || new Set(ring).size !== RING_SLOTS) fail(`seed ${seed} ring ${k + 1}: ${ring.join('')}`);
        if (ring[R6.positions[k] - 1] !== R6.phrase[k] || ring.filter((c) => c === R6.phrase[k]).length !== 1) fail(`seed ${seed} ring ${k + 1} repeats or misses ${R6.phrase[k]}`);
        else t2.rings++;
        const row = R6.codebook[k];
        const ns = row.cells.map((c) => c.n);
        if (row.room !== k + 1 || ns.length !== 6 || new Set(ns).size !== 6 || ns.join() !== [...ns].sort((a, b) => a - b).join() || ns.some((n) => n < 0))
            fail(`seed ${seed} row ${k + 1}: ${ns}`);
        if (row.cells.filter((c) => c.n === res[k]).map((c) => c.pos).join() !== String(R6.positions[k])) fail(`seed ${seed} row ${k + 1}: r${k + 1} not paired with p${k + 1}`);
        for (const c of row.cells) {
            if (c.n === res[k]) continue;
            const key = [...R6.positions]; key[k] = c.pos;
            if (c.pos === R6.positions[k] || ringFeedback(D, key)[k] || decode(D, key)[k] === R6.phrase[k]) fail(`seed ${seed} row ${k + 1}: wrong number ${c.n} gives the right ring`);
            else t2.wrongRows++;
            if (T[k].includes(c.n)) t2.trapCells++;
        }
        if (k === 2 && ns.some((n) => n < 1850 || n > 1930)) fail(`seed ${seed} row 3: ${ns} are not plausible birth years`);
        const inRow = T[k].filter((n) => n !== res[k] && ns.includes(n));
        if (!inRow.length) fail(`seed ${seed} row ${k + 1}: no trap number in the row (${T[k]})`);
        if ([...suzhou(ns[0])].some((c) => !SUZHOU_DIGITS.includes(c))) fail('suzhou digits');
    });
}
for (const [what, set, min] of [['X', seen.x, 20], ['born', seen.born, 8], ['side codes', seen.codes, 6], ['phrases', seen.phrase, 6], ['bride codes', seen.b5, 3]])
    if (set.size < min) fail(`${what} vary too little: ${set.size}`);

/* another PC's hidden value, written into my answer, fails on my PC */
for (const id of [3, 5, 6]) for (const a of SEEDS.slice(0, 30)) for (const b of SEEDS.slice(30, 60)) {
    const A = roomData(a), B = roomData(b);
    if (same[id](A, B)) continue;
    if (verdict(byId(id), swap[id](A, B), A).ok) fail(`room ${id}: seed ${b}'s value passes on seed ${a}`); else t2.cross++;
}

/* pinned values: if data.ts changes a room's draws, these move, and the story doc's teacher table is stale */
const sig = (d) => ({
    1: d.room1.tests.map((e) => `${e.item}:${e.qty}x${e.price}`).join(' '),
    2: d.room2.pages.map((p) => `${p.length}/${pageTotal(p)}`).join(' '),
    3: `X${d.room3.father} b${d.room3.born} ids ${d.room3.list.map((p) => p.id).join(',')}`,
    5: `g${d.room5.groom} b${d.room5.bride} s${d.room5.shop} ${d.room5.tests.map((l) => l.length).join('+')} r5=${results(d)[4]}`,
    6: `${d.room6.phrase} ${d.room6.positions.join('')} ${d.room6.tests.map((b) => b.length).join('+')}`,
});
const PINS = {
    1: { 1: 'LANTERN:9x2 CANDLE:3x4 INCENSE:6x3', 2: '6/155 6/93 6/113', 3: 'X31 b1899 ids 3,10,18,26,28,31,47,60', 5: 'g3 b1 s2 6+8 r5=95', 6: '门一直开着 87336 6+4+6' },
    42: { 1: 'LANTERN:6x5 PAPER:6x3 OIL:9x3', 2: '5/99 6/99 5/136', 3: 'X26 b1902 ids 2,9,10,14,26,35', 5: 'g1 b3 s2 6+7 r5=86', 6: '灯一直亮着 41762 6+6+5' },
    12345: { 1: 'LANTERN:8x3 CANDLE:7x2 OIL:3x6', 2: '6/92 5/169 5/215', 3: 'X31 b1900 ids 7,13,14,30,31,59', 5: 'g1 b3 s2 6+9+8 r5=100', 6: '门一直开着 22728 5+7+5' },
};
let pins = 0;
for (const [seed, p] of Object.entries(PINS)) {
    const g = sig(roomData(Number(seed)));
    for (const id of Object.keys(p)) if (g[id] !== p[id]) fail(`seed ${seed} room ${id}: pinned "${p[id]}" but data gives "${g[id]}"`); else pins++;
}

console.log(`rooms 1 2 3 5 6 · ${SEEDS.length} PCs · starters fail ${t2.starters} · answers pass ${t2.answers} (mains print the result ${t2.mains}) · near-misses fail ${t2.nearMisses} · right alternatives pass ${t2.alts} · other PCs' hidden values fail ${t2.cross}`);
console.log(`meta: phrases decode ${t2.meta} · rings checked ${t2.rings} · wrong code-book numbers give a wrong ring ${t2.wrongRows} (of them traps ${t2.trapCells}) · phrases seen ${seen.phrase.size} · pinned values ${pins}`);
console.log(`starters, max over ${SEEDS.length} PCs: ${[1, 2, 3, 4, 5, 6].map((id) => `room ${id} ${maxLines[id]} lines/${maxCols[id]} cols`).join(' · ')}`);
console.log(bad ? `\n${bad} problem(s)` : '\nall good');
process.exit(bad ? 1 : 0);
