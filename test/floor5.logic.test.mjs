/* Floor 5 (structs): the rooms' own logic (src/floors/floor5/rooms/*.logic.ts; only room 4, the pilot, so far) over
   100 simulated PCs, using Floor 5's own interpreter (src/floors/floor5/minic.js, the one the Floor 5 build swaps in
   for src/minic.js; its run() takes and gives back structs as plain objects). For every seed:
   the starter fails, the answer passes (and its main prints the register as marked), every declared near-miss fails,
   an answer written with another PC's hour fails, and the data has the shape the spec asks for (test 1 always has 5
   servants for the room's 5 doors, names unique per list and at most 11 characters, every H in 18-21 appears).
   Three pinned seeds catch any change in data.ts that moves room 4's values.
   Run: node test/floor5.logic.test.mjs   (Node 23.6+ strips the .ts types itself) */
import * as M from '../src/floors/floor5/minic.js';
import { rooms } from '../src/floors/floor5/logic.ts';
import { roomData, results, SERVANTS, SERVANT_ZH, HOURS, DOORS } from '../src/floors/floor5/data.ts';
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
        const out = M.compile(room4.answer(D)).run('main', []).output.trim().split('\n');
        const want = R.tests[0].map((n) => `${n} 1 ${R.hour}`);
        if (out.join('|') !== want.join('|')) fail(`seed ${seed}: answer main prints ${out.join('|')}`); else tally.mains++;
        const st = M.compile(room4.starter(D)).run('main', []).output.trim().split('\n');
        if (st.join('|') !== R.tests[0].map((n) => `${n} 0 0`).join('|')) fail(`seed ${seed}: starter main prints ${st.join('|')}`);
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
console.log(bad ? `\n${bad} problem(s)` : '\nall good');
process.exit(bad ? 1 : 0);
