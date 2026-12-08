import { vi } from 'vitest';
import { roomData } from '../../src/levels/floor3/data.js';
import { play } from './harness';
import { type FloorPlan, type InstanceDef, PLANS, type VariantDef } from './plans';
import { normalize } from './serialize';
import { plain } from './sink';
import { scanStorage } from './storage-scan';
import type { FloorRecord, InstanceRecord, Json, LegacyRoom, RoomRecord, Texts, Verdict } from './types';

/* Captures how a floor behaves today: the text of every room (teacher off and on), the starter and the answer, and the
   verdict of running the starter, the answer and the near-misses through each room's REAL run(). */

const TEXT_FIELDS = ['title', 'concept', 'story', 'note', 'task', 'call'];

/* Room modules read location.hash and localStorage when they are imported, and keep the result in module constants
   (the PC's seed, the teacher flag, Floor 2's cuckoo number). So each instance is its own import: a query string on
   the file name makes Vite evaluate the module again, while everything it imports stays shared. */
async function loadRoom(plan: FloorPlan, file: string, instance: InstanceDef, teacher: boolean): Promise<LegacyRoom> {
    localStorage.clear();
    for (const [key, value] of Object.entries(instance.storage)) localStorage.setItem(key, value);
    window.location.hash = instance.hash(teacher);
    /* a room on the room contract has no module to import: the engine's adapter makes it (see plans.ts) */
    const ported = plan.contract?.(file, instance, teacher);
    if (ported) return ported as unknown as LegacyRoom;
    const tag = `${plan.number}-${instance.key}-${teacher ? 'teacher' : 'student'}`;
    const mod = (await import(/* @vite-ignore */ `${plan.dir}${file}?golden=${tag}`)) as { default: LegacyRoom };
    return mod.default;
}

const textsOf = (room: LegacyRoom): Texts => {
    const pick = (side: Record<string, string>) =>
        Object.fromEntries(TEXT_FIELDS.map((f) => [f, side[f] ?? null])) as Record<string, string>;
    return { zh: pick(room.zh), en: pick(room.en) };
};

const lines = (code: string): string[] => String(code).split('\n');

function apply(answer: string, v: VariantDef, file: string): string {
    if (!answer.includes(v.find))
        throw new Error(`${file}: near-miss "${v.what}": the pattern ${JSON.stringify(v.find)} is not in the answer`);
    return v.all ? answer.split(v.find).join(v.replace) : answer.replace(v.find, () => v.replace);
}

/* what src/main.js does with a student's code before the room sees it, tried on a program with a syntax error and on a
   program that lacks the function the room needs (once per room: the room does not matter, the pipeline does) */
function pipelineVariants(room: LegacyRoom, answer: string): { key: string; what: string; source: string }[] {
    const name = ([] as string[]).concat(room.fn)[0] as string;
    const renamed = answer.replace(new RegExp(`\\b${name}\\b`, 'g'), `${name}_x`);
    const noSemicolon = answer.replace(/(return [^;\n]*);/, '$1');
    if (renamed === answer || noSemicolon === answer)
        throw new Error(`pipeline variants did not change the answer of ${name}`);
    return [
        { key: 'pipeline:renamed-function', what: `the required function ${name}() was renamed`, source: renamed },
        { key: 'pipeline:missing-semicolon', what: 'the first return lost its ;', source: noSemicolon },
    ];
}

async function captureInstance(
    plan: FloorPlan,
    file: string,
    instance: InstanceDef,
    first: boolean,
): Promise<{ room: LegacyRoom; record: InstanceRecord }> {
    const student = await loadRoom(plan, file, instance, false);
    const teacher = await loadRoom(plan, file, instance, true);
    const fixed = (r: LegacyRoom): Json =>
        plain({ calls: r.calls, fn: r.fn, hints: r.hints, starter: r.starter, answer: r.answer });
    const starter = student.starter;
    const answer = student.answer;

    const verdicts: Verdict[] = [];
    verdicts.push(
        await play(student, starter, { key: 'starter', origin: 'starter', what: 'the code the student starts with' }),
    );
    verdicts.push(await play(student, answer, { key: 'answer', origin: 'answer', what: "the teacher's answer" }));
    for (const v of plan.variants(file, instance)) {
        const source = apply(answer, v, file);
        verdicts.push(
            await play(student, source, { key: v.key, origin: v.origin, what: v.what }, { riddleOpen: v.riddleOpen }),
        );
    }
    if (first) {
        for (const p of pipelineVariants(student, answer))
            verdicts.push(await play(student, p.source, { key: p.key, origin: 'pipeline', what: p.what }));
    }

    const keys = verdicts.map((v) => v.key);
    if (new Set(keys).size !== keys.length) throw new Error(`${file}: two variants share a key: ${keys.join(', ')}`);

    return {
        room: student,
        record: {
            params: instance.params,
            text: { teacherOff: textsOf(student), teacherOn: textsOf(teacher) },
            teacherInvariant: JSON.stringify(fixed(student)) === JSON.stringify(fixed(teacher)),
            calls: student.calls,
            fn: student.fn,
            hints: student.hints,
            starter: lines(starter),
            answer: lines(answer),
            verdicts,
        },
    };
}

/* FLOOR and the order of the rooms come from src/levels/floors.js itself, built the way `VITE_FLOOR=n vite build` builds it */
async function floorMeta(plan: FloorPlan): Promise<FloorRecord['floor']> {
    vi.unstubAllEnvs();
    if (plan.number > 1) vi.stubEnv('VITE_FLOOR', String(plan.number));
    const mod = (await import(/* @vite-ignore */ `../../src/levels/floors.js?golden=floor${plan.number}`)) as {
        FLOOR: {
            number: number;
            store: string;
            title: { zh: string; en: string };
            done: { zh: string; en: string };
            prepare?: unknown;
        };
        LEVELS: { id?: number; logic?: { id: number } }[];
    };
    vi.unstubAllEnvs();
    const { FLOOR, LEVELS } = mod;
    return {
        number: FLOOR.number,
        store: FLOOR.store,
        title: FLOOR.title,
        done: FLOOR.done,
        hasPrepare: typeof FLOOR.prepare === 'function',
        order: LEVELS.map((l) => (l.id ?? l.logic?.id) as number),
    };
}

export async function captureFloor(number: 1 | 2 | 3): Promise<FloorRecord> {
    const plan = PLANS[number];
    const floor = await floorMeta(plan);
    const rooms: RoomRecord[] = [];
    for (const [index, file] of plan.files.entries()) {
        const instances: Record<string, InstanceRecord> = {};
        let head: LegacyRoom | null = null;
        for (const [n, instance] of plan.instances(file).entries()) {
            const { room, record } = await captureInstance(plan, file, instance, n === 0);
            instances[instance.key] = record;
            head ??= room;
        }
        if (!head) throw new Error(`${file}: no instances`);
        rooms.push({
            file,
            index,
            id: head.id,
            codeVersion: head.codeVersion ?? null,
            /* src/main.js: 'code.' + l.id + (l.codeVersion ? '.' + l.codeVersion : '') under the floor's slot prefix */
            saveKey: `${floor.store}code.${head.id}${head.codeVersion ? `.${head.codeVersion}` : ''}`,
            stars: head.stars,
            bonus: !!head.bonus,
            label: head.label ?? null,
            ambience: head.ambience ?? null,
            fn: head.fn,
            instances,
        });
    }
    const ids = rooms.map((r) => r.id);
    if (JSON.stringify(ids) !== JSON.stringify(floor.order)) {
        throw new Error(
            `Floor ${number}: the plan's play order ${ids} is not the order of src/levels/floors.js ${floor.order}`,
        );
    }
    window.location.hash = '';
    localStorage.clear();
    return normalize({
        format: 1,
        floor,
        storage: scanStorage(floor.store),
        pcs: plan.seeds ? Object.fromEntries(plan.seeds.map((s) => [String(s), plain(roomData(s))])) : null,
        rooms,
    }) as unknown as FloorRecord;
}
