/* Floor 2 (files room1..6; the play order is 1, 4, 2, 3, 5, 6, see src/levels/floor2/index.js): every starter must fail and every answer must pass, using the same checks as the rooms.
   Also: the near-miss fixes students are likely to try must fail, so a room cannot be passed by accident. */
import * as M from '../src/minic.js';
import fs from 'node:fs';

const lines = (t) => String(t).split('\n').map((l) => l.trim()).filter((l) => l !== '');
const out = (p, fn, args) => p.run(fn, args).output || '';
const range = (a, b, step = 1) => { const r = []; for (let i = a; step > 0 ? i <= b : i >= b; i += step) r.push(String(i)); return r; };
const same = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);

const checks = {
    1: (p) => [3, 5, 1].every((h) => { const l = lines(out(p, 'chime', [h])); return l.length === h && l.every((x) => x === 'DONG'); }),
    2: (p) => [3, 5].every((n) => same(lines(out(p, 'countdown', [n])), range(n, 1, -1))),
    3: (p) => [4, 7, 10].every((d) => p.run('coins', [d]).value === (d * (d + 1)) / 2),
    4: (p) => [6, 4].every((n) => same(lines(out(p, 'light', [n])), range(1, n))),
    5: (p) => [[10, 4], [16, 4], [100, 7], [1, 0]].every(([w, n]) => p.run('turns', [w]).value === n),
    6: (p, every = 3) => [10, 9, 2, 30].every((m) => p.run('cuckoos', [m]).value === Math.floor(m / every)),
};

/* wrong fixes a student might try: [room, description, find, replace] applied to the answer */
const nearMisses = [
    [2, 'counts down but stops at 2', 'i >= 1', 'i > 1'],
    [2, 'counts down to 0', 'i >= 1', 'i >= 0'],
    [3, 'starts the total at 1', 'total = 0', 'total = 1'],
    [3, 'adds days instead of i', 'total = total + i', 'total = total + days'],
    [4, 'still starts at 0', 'i = 1;', 'i = 0;'],
    [4, 'one lantern short', 'i <= n', 'i < n'],
    [5, 'uses <= (one turn too many on 16)', 'height < hook', 'height <= hook'],
    [6, 'counts minutes that are not multiples', 'm % 3 == 0', 'm % 3 != 0'],
    [6, 'divides instead of remainder', 'm % 3 == 0', 'm / 3 == 0'],
];

/* a room's starter or answer: written as `name: \`…\``, or (room 6's answer) as a template `const NAME = \`…\`;` */
const grab = (src, name) => {
    const inline = src.split(`${name}: \``)[1];
    const body = inline ? inline.split('`,')[0] : src.split(`const ${name.toUpperCase()} = \``)[1].split('`;')[0];
    return new Function(`return \`${body}\`;`)();
};
const source = (i) => fs.readFileSync(new URL(`../src/levels/floor2/room${i}.js`, import.meta.url), 'utf8');

let bad = 0;
const passes = (i, code) => {
    try { return checks[i](M.compile(code)); } catch (e) { return e instanceof M.CError ? false : (() => { throw e; })(); }
};

for (let i = 1; i <= 6; i++) {
    const src = source(i);
    const s = passes(i, grab(src, 'starter'));
    const a = passes(i, grab(src, 'answer'));
    const main = M.compile(grab(src, 'answer'));
    console.log(`room ${i}: starter ${s ? 'PASSES (bad)' : 'fails (good)'}, answer ${a ? 'passes (good)' : 'FAILS (bad)'}  · answer main prints ${JSON.stringify(main.run('main', []).output)}`);
    if (s || !a) bad++;
}

/* the starters of room 1 (the bell) and room 5 (the crank lift, its loop body still empty) never end on purpose:
   they must stop with the step-limit message, so level 5 echoes the lesson of level 1 */
for (const [i, fn, args] of [[1, 'chime', [3]], [5, 'turns', [10]]]) {
    try {
        M.compile(grab(source(i), 'starter')).run(fn, args);
        console.log(`room ${i} starter: did NOT hit the step limit (bad)`); bad++;
    } catch (e) {
        const ok = e instanceof M.CError && /never ends/.test(e.en);
        console.log(`room ${i} starter: ${ok ? 'stops with the never-ending-loop message (good)' : 'unexpected error (bad): ' + e.message}`);
        if (!ok) bad++;
    }
}

for (const [i, what, find, repl] of nearMisses) {
    const answer = grab(source(i), 'answer');
    if (!answer.includes(find)) { console.log(`near miss room ${i} "${what}": pattern not found (bad)`); bad++; continue; }
    const ok = !passes(i, answer.replace(find, repl));
    console.log(`near miss room ${i} "${what}": ${ok ? 'fails (good)' : 'PASSES (bad)'}`);
    if (!ok) bad++;
}

/* room 6: each PC's cuckoo sings every 3, 4 or 5 minutes (written in the notebook). The answer for each number must pass,
   and a student who keeps another PC's number must fail */
for (const every of [3, 4, 5]) {
    const code = grab(source(6), 'answer').replace('m % 3', `m % ${every}`);
    const ok = checks[6](M.compile(code), every);
    const wrong = [3, 4, 5].filter((j) => j !== every).every((j) => !checks[6](M.compile(code), j));
    console.log(`room 6 with a cuckoo every ${every} minutes: answer ${ok ? 'passes (good)' : 'FAILS (bad)'}, other numbers ${wrong ? 'fail (good)' : 'PASS (bad)'}`);
    if (!ok || !wrong) bad++;
}

console.log(bad ? `\n${bad} problem(s)` : '\nall good');
process.exit(bad);
