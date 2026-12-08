/* Every level's starter must fail and its answer must pass, using the same checks as the game. */
import * as M from '../src/minic.js';
const checks = {
    door_code: (p) => p.run('door_code', [3]).value === 13 && p.run('door_code', [2]).value === 11,
    clock: (p) => [145, 59, 600].every((m) => p.run('clock_hours', [m]).value === Math.floor(m / 60) && p.run('clock_minutes', [m]).value === m % 60),
    lights_on: (p) => [12, 19, 3, 7, 20].every((h) => (p.run('lights_on', [h]).value !== 0) === (h < 7 || h >= 19)),
    heater: (p) => [10, 18, 26, 27, -5].every((t) => p.run('heater', [t]).value === (t < 18 ? 1 : t > 26 ? -1 : 0)),
    main: (p) => p.run('main', []).output.replace(/\s+$/, '') === 'HELP',
    floor_name: (p) => [[0, 'G'], [1, '1'], [2, '2'], [-1, 'B'], [5, '?']].every(([b, c]) => String.fromCharCode(p.run('floor_name', [b]).value) === c),
    is_leap: (p) => [2024, 2023, 1900, 2000].every((y) => (p.run('is_leap', [y]).value !== 0) === ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)),
};
const fs = await import('node:fs');
let bad = 0;
for (const [i, key] of [[0, 'main'], [1, 'door_code'], [2, 'clock'], [3, 'lights_on'], [4, 'heater'], [5, 'is_leap'], [6, 'floor_name']]) {
    const src = fs.readFileSync(new URL(`../src/levels/level${i}.js`, import.meta.url), 'utf8');
    const grab = (name) => new Function(`return \`${src.split(`${name}: \``)[1].split('`,')[0]}\`;`)();
    const starter = M.compile(grab('starter'));
    const mainOut = (p) => p.has('main') ? p.run('main', []).output : '(no main)';
    const answer = M.compile(grab('answer'));
    const s = checks[key](starter);
    const a = checks[key](answer);
    console.log(`  main prints: starter ${JSON.stringify(mainOut(starter))}, answer ${JSON.stringify(mainOut(answer))}`);
    console.log(`level ${i}: starter ${s ? 'PASSES (bad)' : 'fails (good)'}, answer ${a ? 'passes (good)' : 'FAILS (bad)'}`);
    if (s || !a) bad++;
}
process.exit(bad);
