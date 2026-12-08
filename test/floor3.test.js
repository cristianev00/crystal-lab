/* Floor 3 (arrays): every room's numbers come from a per-PC seed (src/levels/floor3/data.js). For many seeds:
   every starter must fail and every answer must pass, using the same checks as the rooms; an answer written with
   another PC's hidden number (start pin, fallen stub, cracked pipe, sour note, programme) must fail; and the near-miss
   fixes a student might try must fail too. Room 2's starter must stop with the out-of-bounds message. */
import * as M from '../src/minic.js';
import fs from 'node:fs';
import { roomData, posOf } from '../src/levels/floor3/data.js';

const lines = (t) => String(t).split('\n').map((l) => l.trim()).filter((l) => l !== '');
const out = (p, fn, args) => p.run(fn, args).output || '';
const same = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);
const sum = (a) => a.reduce((s, v) => s + v, 0);

/* the rooms' own checks, for one PC's data D */
const checks = {
    1: (p, D) => D.room1.tests.every((a) => p.run('first_note', [a, a.length]).value === a[0]),
    2: (p, D) => D.room2.tests.every((a) => same(lines(out(p, 'play', [a, a.length])), a.slice(D.room2.start).map(String))),
    3: (p, D) => D.room3.tests.every((a) => p.run('total_tickets', [a, a.length]).value === sum(a) + D.room3.stub),
    4: (p, D) => D.room4.tests.every((a) => p.run('tallest_at', [a, a.length]).value === posOf(a, D.room4.cracked)),
    5: (p, D) => D.room5.tests.every((a) => p.run('out_of_tune', [a, a.length]).value === a.filter((v) => v === D.room5.sour).length),
    6: (p, D) => D.room6.tests.every((a) => same(lines(out(p, 'sing', [a, a.length])), a.slice().reverse().map(String)))
        && same(lines(p.run('main', []).output || ''), D.room6.programme.slice().reverse().map(String)),
};

const source = (i) => fs.readFileSync(new URL(`../src/levels/floor3/room${i}.js`, import.meta.url), 'utf8');
const template = (src, name) => new Function(`return \`${src.split(`const ${name} = \``)[1].split('`;')[0]}\`;`)();
const T = {};
for (let i = 1; i <= 6; i++) { const s = source(i); T[i] = { starter: template(s, 'STARTER'), answer: template(s, 'ANSWER') }; }

/* fill a template the way each room's `get starter` / `get answer` does */
const fill = (i, t, D) => {
    const r = D[`room${i}`];
    if (i === 5) return t.replace('{5, 3, 7, 1, 3, 6, 3}', `{${r.tests[0].join(', ')}}`).replace('bells[i] == 3', `bells[i] == ${r.sour}`);
    if (i === 6) return t.replace('__ARRAY__', r.programme.join(', '));
    return t.replace(/__START__/g, r.start).replace(/__STUB__/g, r.stub).replace(/__CRACKED__/g, r.cracked)
        .replace(/__N__/g, r.tests[0].length).replace('__ARRAY__', r.tests[0].join(', '));
};
const code = (i, which, D) => fill(i, T[i][which], D);

const passes = (i, src, D) => {
    try { return checks[i](M.compile(src), D); } catch (e) { if (e instanceof M.CError) return false; throw e; }
};

/* [room, what, find, replace] applied to a filled answer; `$` stands for that PC's hidden number */
const nearMisses = [
    [1, 'returns the last note', 'notes[0]', 'notes[n - 1]'],
    [2, 'starts at 0 (ignores the song card)', 'i = $;', 'i = 0;'],
    [2, 'goes one too far', 'i < n', 'i <= n'],
    [3, 'forgets the fallen stub', 'total = $;', 'total = 0;'],
    [3, 'replaces instead of adds', 'total = total + tickets[i]', 'total = tickets[i]'],
    [3, 'adds i instead of tickets[i]', 'total = total + tickets[i]', 'total = total + i'],
    [4, 'does not skip the cracked pipe', 'i != $ && ', ''],
    [4, 'uses <', 'pipes[i] > tallest', 'pipes[i] < tallest'],
    [4, 'returns the height', 'return pos;', 'return tallest;'],
    [4, 'forgets pos = i', 'pos = i;', ''],
    [5, 'counts the in-tune bells', 'bells[i] == $', 'bells[i] != $'],
    [5, 'uses = instead of ==', 'bells[i] == $', 'bells[i] = $'],
    [6, 'reads forwards', 'for (i = n - 1; i >= 0; i--)', 'for (i = 0; i < n; i++)'],
    [6, 'stops before song[0]', 'i >= 0', 'i > 0'],
    [6, 'starts at song[n]', 'i = n - 1', 'i = n'],
    [6, 'leaves the programme as zeros', '{$}', '{0, 0, 0, 0, 0}'],
];
const hidden = (i, D) => ({ 2: D.room2.start, 3: D.room3.stub, 4: D.room4.cracked, 5: D.room5.sour, 6: D.room6.programme.join(', ') })[i];
const key = hidden;

let bad = 0;
const fail = (msg) => { bad++; if (bad <= 25) console.log('  ✗ ' + msg); };
const SEEDS = Array.from({ length: 80 }, (_, k) => 1 + k * 7919);
const tally = { starters: 0, answers: 0, cross: 0, nearMisses: 0 };

for (const seed of SEEDS) {
    const D = roomData(seed);
    for (let i = 1; i <= 6; i++) {
        if (passes(i, code(i, 'starter', D), D)) fail(`seed ${seed} room ${i}: starter PASSES`); else tally.starters++;
        if (!passes(i, code(i, 'answer', D), D)) fail(`seed ${seed} room ${i}: answer FAILS`); else tally.answers++;
    }
    /* room 2's starter goes past the end of the array: the interpreter must stop it with a clear message */
    try {
        const a = D.room2.tests[0];
        M.compile(code(2, 'starter', D)).run('play', [a, a.length]);
        fail(`seed ${seed} room 2 starter: did not go out of bounds`);
    } catch (e) {
        if (!(e instanceof M.CError && new RegExp(`pins\\[${D.room2.tests[0].length}\\]`).test(e.message))) fail(`seed ${seed} room 2 starter: wrong error ${e.message}`);
    }
    for (const [i, what, find, repl] of nearMisses) {
        const ans = code(i, 'answer', D);
        const f = find.replace('$', hidden(i, D)), r = repl.replace(/\$/g, hidden(i, D));
        if (!ans.includes(f)) { fail(`seed ${seed} near-miss room ${i} (${what}): pattern not found`); continue; }
        if (passes(i, ans.split(f).join(r), D)) fail(`seed ${seed} near-miss room ${i} (${what}): PASSES`); else tally.nearMisses++;
    }
}

/* another PC's answer: if the hidden number differs, it must fail on this PC */
for (const a of SEEDS.slice(0, 30)) for (const b of SEEDS.slice(30, 60)) {
    const A = roomData(a), B = roomData(b);
    for (let i = 2; i <= 6; i++) {
        if (String(key(i, A)) === String(key(i, B))) continue;
        const theirs = code(i, 'answer', A);
        const mine = code(i, 'answer', B);
        /* copy their hidden number into my own arrays: replace my hidden number with theirs */
        const copied = i === 6 ? theirs : mine.replace(i === 5 ? `bells[i] == ${key(i, B)}` : i === 4 ? `i != ${key(i, B)}` : i === 3 ? `total = ${key(i, B)};` : `i = ${key(i, B)};`,
            i === 5 ? `bells[i] == ${key(i, A)}` : i === 4 ? `i != ${key(i, A)}` : i === 3 ? `total = ${key(i, A)};` : `i = ${key(i, A)};`);
        if (passes(i, copied, B)) fail(`room ${i}: seed ${a}'s number passes on seed ${b}`); else tally.cross++;
    }
}

/* variety: every hidden number shows up across the seeds */
const seen = { start: new Set(), cracked: new Set(), sour: new Set(), stub: new Set() };
for (const s of SEEDS) { const D = roomData(s); seen.start.add(D.room2.start); seen.cracked.add(D.room4.cracked); seen.sour.add(D.room5.sour); seen.stub.add(D.room3.stub); }
if (seen.start.size < 2 || seen.cracked.size < 2 || seen.sour.size < 3 || seen.stub.size < 8) fail(`not enough variety: ${JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v]])))}`);

console.log(`${SEEDS.length} PCs · starters fail ${tally.starters} · answers pass ${tally.answers} · near-misses fail ${tally.nearMisses} · other PCs' numbers fail ${tally.cross}`);
const D = roomData(SEEDS[0]);
console.log(`example PC ${SEEDS[0]}: start ${D.room2.start}, stub ${D.room3.stub}, cracked ${D.room4.cracked}, sour ${D.room5.sour}, programme {${D.room6.programme}}`);
console.log(bad ? `\n${bad} problem(s)` : '\nall good');
process.exit(bad ? 1 : 0);
