import type { AnyRoom } from '../../src/engine/contract.ts';
import { playable } from '../../src/engine/rooms.ts';
import { contractRooms } from '../../src/floors/floor3/rooms/index.ts';
import { roomData } from '../../src/levels/floor3/data.js';
import type { Flavor, GoldenRoom } from './harness';

/* The adapter to the floors' code: where each floor's room modules are, in play order, and which wrong-but-plausible
   fixes to run through each room. After the architecture migration this is the one file that points at the new floors.
   A room that is ported to the room contract is not imported from a file: `contract(file, ...)` hands out its playable
   form, made by the engine's own adapter (src/engine/rooms.ts) for this PC's seed and the teacher flag, the way the game
   makes it at the start. The harness plays it through the engine's real path.

   The near-misses come from two places: `legacy-near-miss` ones are the lists in test/floor2.test.js and in Floor 3's
   old runner (test/floor3.test.js, removed when Floor 3 moved onto the room contract), `near-miss` ones were added here
   so that every "not yet" message of every room is reached at least once (Floor 1 had no near-miss list at all). */

export interface InstanceDef {
    key: string;
    params: Record<string, number>;
    /* localStorage keys to set before the room module is imported */
    storage: Record<string, string>;
    hash(teacher: boolean): string;
}

export interface VariantDef {
    key: string;
    origin: 'legacy-near-miss' | 'near-miss';
    what: string;
    find: string;
    replace: string;
    /* Floor 3's old runner replaced every occurrence, test/floor2.test.js only the first */
    all: boolean;
    /* Floor 3 bonus room: has the student solved the riddle on the programme card? */
    riddleOpen?: boolean;
}

export interface FloorPlan {
    number: 1 | 2 | 3;
    /* module directory, relative to this file */
    dir: string;
    /* room modules in PLAY order (Floor 2's files are not numbered in play order) */
    files: string[];
    seeds: number[] | null;
    instances(file: string): InstanceDef[];
    variants(file: string, instance: InstanceDef): VariantDef[];
    /* a room that is already on the room contract, or null when `file` is still an old room module */
    contract?(file: string, instance: InstanceDef, teacher: boolean): GoldenRoom | null;
}

/* a stable key from a description; operators are spelled out so "uses <" and "uses <=" stay different keys */
const slug = (text: string) =>
    text
        .toLowerCase()
        .replace(/==/g, ' eqeq ')
        .replace(/<=/g, ' le ')
        .replace(/>=/g, ' ge ')
        .replace(/=/g, ' eq ')
        .replace(/</g, ' lt ')
        .replace(/>/g, ' gt ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

const raw = String.raw;

type Row = [file: string, what: string, find: string, replace: string];

function variantsFrom(
    rows: Row[],
    file: string,
    origin: VariantDef['origin'],
    all: boolean,
    fill = (s: string) => s,
): VariantDef[] {
    return rows
        .filter((r) => r[0] === file)
        .map(([, what, find, replace]) => ({
            key: `nm:${slug(what)}`,
            origin,
            what,
            find: fill(find),
            replace: fill(replace),
            all,
        }));
}

const NO_STORAGE: Record<string, string> = {};
const plainHash = (teacher: boolean) => (teacher ? '#teacher' : '');

/* ------------------------------------------------------------------ Floor 1 (no near-miss list existed) */

const FLOOR1_ROWS: Row[] = [
    ['level0.js', 'prints help in small letters', raw`"HELP\n"`, raw`"help\n"`],
    ['level0.js', 'prints nothing', raw`printf("HELP\n");`, ''],
    ['level0.js', 'prints HELP without a newline', raw`"HELP\n"`, '"HELP"'],
    ['level0.js', 'prints HELP twice', raw`"HELP\n"`, raw`"HELP\nHELP\n"`],
    ['level1.js', 'adds before multiplying', 'clocks * 2 + 7', '(clocks + 7) * 2'],
    ['level1.js', 'writes the code 13 directly', 'return clocks * 2 + 7;', 'return 13;'],
    ['level1.js', 'multiplies by 3', 'clocks * 2 + 7', 'clocks * 3 + 7'],
    ['level2.js', 'hours uses the remainder', 'return total / 60;', 'return total % 60;'],
    ['level2.js', 'minutes divides', 'return total % 60;', 'return total / 60;'],
    ['level3.js', 'and instead of or', 'hour < 7 || hour >= 19', 'hour < 7 && hour >= 19'],
    ['level3.js', 'seven o clock counts as night', 'hour < 7', 'hour <= 7'],
    ['level4.js', 'too hot from 26', 'temp > 26', 'temp >= 26'],
    ['level4.js', 'cold up to and including 18', 'temp < 18', 'temp <= 18'],
    ['level4.js', 'hot returns 1', 'return -1;', 'return 1;'],
    ['level4.js', 'melts only above 0', 'temp < 18', 'temp < 18 && temp > 0'],
    [
        'level5.js',
        'forgets the 400 rule',
        '(year % 4 == 0 && year % 100 != 0) || year % 400 == 0',
        'year % 4 == 0 && year % 100 != 0',
    ],
    ['level5.js', 'tests multiples of 3', 'year % 4 == 0', 'year % 3 == 0'],
    ['level5.js', 'says every year is a leap year', '(year % 4 == 0 && year % 100 != 0) || year % 400 == 0', '1'],
    ['level6.js', 'lower case b', "return 'B';", "return 'b';"],
    ['level6.js', 'forgets button 2', "    case 2:\n        return '2';\n", ''],
    ['level6.js', 'no default', "    default:\n        return '?';\n", ''],
];

const floor1: FloorPlan = {
    number: 1,
    dir: '../../src/levels/',
    files: ['level0.js', 'level1.js', 'level2.js', 'level3.js', 'level4.js', 'level5.js', 'level6.js'],
    seeds: null,
    instances: () => [{ key: 'default', params: {}, storage: NO_STORAGE, hash: plainHash }],
    variants: (file) => variantsFrom(FLOOR1_ROWS, file, 'near-miss', true),
};

/* ------------------------------------------------------------------ Floor 2 */

/* test/floor2.test.js `nearMisses`: the first number there is the FILE number (room2.js is the pendulum, id 3) */
const FLOOR2_LEGACY: Row[] = [
    ['room2.js', 'counts down but stops at 2', 'i >= 1', 'i > 1'],
    ['room2.js', 'counts down to 0', 'i >= 1', 'i >= 0'],
    ['room3.js', 'starts the total at 1', 'total = 0', 'total = 1'],
    ['room3.js', 'adds days instead of i', 'total = total + i', 'total = total + days'],
    ['room4.js', 'still starts at 0', 'i = 1;', 'i = 0;'],
    ['room4.js', 'one lantern short', 'i <= n', 'i < n'],
    ['room5.js', 'uses <= (one turn too many on 16)', 'height < hook', 'height <= hook'],
];

const FLOOR2_EXTRA: Row[] = [
    ['room1.js', 'rings DING instead of DONG', raw`"DONG\n"`, raw`"DING\n"`],
    ['room1.js', 'one ring too few', 'i <= times', 'i < times'],
    ['room1.js', 'far too many rings', 'i <= times', 'i <= times + 20'],
    ['room2.js', 'prints nothing', raw`printf("%d\n", i);`, ''],
    ['room2.js', 'starts one too low', 'i = from;', 'i = from - 1;'],
    ['room2.js', 'counts down far too long', 'i >= 1', 'i >= -20'],
    ['room3.js', 'replaces the total instead of adding', 'total = total + i', 'total = i'],
    ['room4.js', 'one lantern too many', 'i <= n', 'i <= n + 1'],
    ['room4.js', 'counts backwards', 'for (i = 1; i <= n; i++)', 'for (i = n; i >= 1; i--)'],
    ['room4.js', 'lights far too many lamps', 'i <= n', 'i <= n + 20'],
    ['room4.js', 'prints nothing', raw`printf("%d\n", i);`, ''],
    ['room5.js', 'the crank never turns', 'while (height < hook)', 'while (height > hook)'],
    ['room5.js', 'one turn too few', 'height < hook', 'height < hook / 2'],
];

const EVERY = [3, 4, 5];

const floor2: FloorPlan = {
    number: 2,
    dir: '../../src/levels/floor2/',
    files: ['room1.js', 'room4.js', 'room2.js', 'room3.js', 'room5.js', 'room6.js'],
    seeds: null,
    instances: (file) =>
        file === 'room6.js'
            ? EVERY.map((every) => ({
                  key: `every=${every}`,
                  params: { every },
                  storage: { 'escape2b.cuckooEvery': String(every) },
                  hash: plainHash,
              }))
            : [{ key: 'default', params: {}, storage: NO_STORAGE, hash: plainHash }],
    variants: (file, instance) => {
        const out = [
            ...variantsFrom(FLOOR2_LEGACY, file, 'legacy-near-miss', false),
            ...variantsFrom(FLOOR2_EXTRA, file, 'near-miss', false),
        ];
        if (file === 'room6.js') {
            const every = instance.params.every as number;
            const origin = every === 3 ? 'legacy-near-miss' : 'near-miss';
            const at = `m % ${every} == 0`;
            const mk = (what: string, replace: string, o: VariantDef['origin'] = origin): VariantDef => ({
                key: `nm:${slug(what)}`,
                origin: o,
                what,
                find: at,
                replace,
                all: false,
            });
            out.push(
                mk('counts minutes that are not multiples', `m % ${every} != 0`),
                mk('divides instead of remainder', `m / ${every} == 0`),
                mk('counts every minute', 'm % 1 == 0', 'near-miss'),
                mk('counts every minute of a short day', `m % ${every} == 0 || minutes < 3`, 'near-miss'),
            );
            for (const other of EVERY.filter((j) => j !== every))
                out.push(mk(`uses ${other} minutes instead`, `m % ${other} == 0`, 'near-miss'));
        }
        return out;
    },
};

/* ------------------------------------------------------------------ Floor 3 */

export const FLOOR3_SEEDS = Array.from({ length: 80 }, (_, k) => 1 + k * 7919);

/* the `nearMisses` of Floor 3's old runner (test/floor3.test.js, removed with the port; the rooms' logic files carry
   them now); `$` stands for the PC's hidden number of that room */
const FLOOR3_LEGACY: Row[] = [
    ['room1.js', 'returns the last note', 'notes[0]', 'notes[n - 1]'],
    ['room2.js', 'starts at 0 (ignores the song card)', 'i = $;', 'i = 0;'],
    ['room2.js', 'goes one too far', 'i < n', 'i <= n'],
    ['room3.js', 'forgets the fallen stub', 'total = $;', 'total = 0;'],
    ['room3.js', 'replaces instead of adds', 'total = total + tickets[i]', 'total = tickets[i]'],
    ['room3.js', 'adds i instead of tickets[i]', 'total = total + tickets[i]', 'total = total + i'],
    ['room4.js', 'does not skip the cracked pipe', 'i != $ && ', ''],
    ['room4.js', 'uses <', 'pipes[i] > tallest', 'pipes[i] < tallest'],
    ['room4.js', 'returns the height', 'return pos;', 'return tallest;'],
    ['room4.js', 'forgets pos = i', 'pos = i;', ''],
    ['room5.js', 'counts the in-tune bells', 'bells[i] == $', 'bells[i] != $'],
    ['room5.js', 'uses = instead of ==', 'bells[i] == $', 'bells[i] = $'],
    ['room6.js', 'reads forwards', 'for (i = n - 1; i >= 0; i--)', 'for (i = 0; i < n; i++)'],
    ['room6.js', 'stops before song[0]', 'i >= 0', 'i > 0'],
    ['room6.js', 'starts at song[n]', 'i = n - 1', 'i = n'],
    ['room6.js', 'leaves the programme as zeros', '{$}', '{0, 0, 0, 0, 0}'],
];

const FLOOR3_EXTRA: Row[] = [
    ['room2.js', 'prints the index, not the pin', raw`printf("%d\n", pins[i]);`, raw`printf("%d\n", i);`],
    ['room2.js', 'prints nothing', raw`printf("%d\n", pins[i]);`, ''],
    ['room3.js', 'starts at the stub but adds nothing', 'total = total + tickets[i];', ''],
    ['room4.js', 'replaces on every pipe', 'i != $ && pipes[i] > tallest', 'i != $'],
    ['room5.js', 'counts one too many', 'int i, count = 0;', 'int i, count = 1;'],
];

/* Added only to reach parts of run() that no other near-miss reaches (found with `pnpm golden:coverage`). One seed in five
   is enough, so they do not make floor3.json much bigger. */
const FLOOR3_COVERAGE: Row[] = [
    ['room2.js', 'starts one pin early', 'i = $;', 'i = $ - 1;'],
    ['room5.js', 'counts every sour bell twice', 'count++;', 'count += 2;'],
    ['room6.js', 'main sings nothing', 'sing(programme, 5);', ''],
    ['room6.js', 'main sings only four acts', 'sing(programme, 5);', 'sing(programme, 4);'],
];
const sampled = (seed: number): boolean => ((seed - 1) / 7919) % 5 === 0;

const hiddenOf = (file: string, seed: number): string | null => {
    const D = roomData(seed);
    switch (file) {
        case 'room2.js':
            return String(D.room2.start);
        case 'room3.js':
            return String(D.room3.stub);
        case 'room4.js':
            return String(D.room4.cracked);
        case 'room5.js':
            return String(D.room5.sour);
        case 'room6.js':
            return D.room6.programme.join(', ');
        default:
            return null;
    }
};

/* The rooms that are on the room contract (all six), by the name their file had (the record keeps those names), and how
   they were recorded when they were room modules: rooms 1, 3, 4, 5 call the function with api.call and show its value;
   rooms 2 and 6 capture what it prints (see "rooms on the room contract" in harness.ts). */
const FLOOR3_PORTED: Record<string, { room: AnyRoom; flavor: Flavor }> = {
    'room1.js': { room: contractRooms[0] as AnyRoom, flavor: 'call' },
    'room2.js': { room: contractRooms[1] as AnyRoom, flavor: 'capture' },
    'room3.js': { room: contractRooms[2] as AnyRoom, flavor: 'call' },
    'room4.js': { room: contractRooms[3] as AnyRoom, flavor: 'call' },
    'room5.js': { room: contractRooms[4] as AnyRoom, flavor: 'call' },
    'room6.js': { room: contractRooms[5] as AnyRoom, flavor: 'capture' },
};

const floor3: FloorPlan = {
    number: 3,
    /* no module directory: every room of this floor is on the room contract, and `files` are only the names the record keeps */
    dir: '',
    files: ['room1.js', 'room2.js', 'room3.js', 'room4.js', 'room5.js', 'room6.js'],
    seeds: FLOOR3_SEEDS,
    contract: (file, instance, teacher) => {
        const ported = FLOOR3_PORTED[file];
        if (!ported) throw new Error(`Floor 3 has no room called ${file}`);
        const room = playable(ported.room, roomData(instance.params.seed as number), teacher);
        return Object.assign(room, { golden: { flavor: ported.flavor } });
    },
    instances: () =>
        FLOOR3_SEEDS.map((seed) => ({
            key: String(seed),
            params: { seed },
            storage: NO_STORAGE,
            hash: (teacher: boolean) => (teacher ? `#teacher&seed=${seed}` : `#seed=${seed}`),
        })),
    variants: (file, instance) => {
        const seed = instance.params.seed as number;
        const hidden = hiddenOf(file, seed);
        /* the substitution Floor 3's old runner did: the first `$` of `find`, every `$` of `replace` */
        const fill = (s: string) => (hidden === null ? s : s.replace('$', hidden));
        const fillAll = (s: string) => (hidden === null ? s : s.replace(/\$/g, hidden));
        const make = (rows: Row[], origin: VariantDef['origin']): VariantDef[] =>
            rows
                .filter((r) => r[0] === file)
                .map(([, what, find, replace]) => ({
                    key: `nm:${slug(what)}`,
                    origin,
                    what,
                    find: fill(find),
                    replace: fillAll(replace),
                    all: true,
                }));
        const out = [
            ...make(FLOOR3_LEGACY, 'legacy-near-miss'),
            ...make(FLOOR3_EXTRA, 'near-miss'),
            ...(sampled(seed) ? make(FLOOR3_COVERAGE, 'near-miss') : []),
        ];
        if (file === 'room6.js') {
            const programme = roomData(seed).room6.programme;
            const braces = (items: number[]): string => `{${items.join(', ')}}`;
            const at = `{${hidden}}`;
            const extra = (what: string, replace: string, riddleOpen = false): VariantDef => ({
                key: `nm:${slug(what)}`,
                origin: 'near-miss',
                what,
                find: at,
                replace,
                all: true,
                riddleOpen,
            });
            out.push(
                extra('leaves the programme as zeros after solving the riddle', '{0, 0, 0, 0, 0}', true),
                extra('copies the programme in the wrong order', braces([...programme].reverse())),
                extra('copies a wrong number', braces([programme[0] + 1, ...programme.slice(1)])),
            );
        }
        return out;
    },
};

export const PLANS: Record<1 | 2 | 3, FloorPlan> = { 1: floor1, 2: floor2, 3: floor3 };
