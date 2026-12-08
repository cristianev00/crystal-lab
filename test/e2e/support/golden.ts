import fs from 'node:fs';
import path from 'node:path';
import { CUCKOO_EVERY, FLOOR3_SEED, type FloorNumber, ROOT } from './floors';

/* The answers, starters and titles the tests type and expect come from the golden record (test/golden/floorN.json), not
   from the game's source: the record is what every refactor must keep identical (`pnpm golden:check`), so it stays
   readable while the files under src/ move. Only the few fields the browser tests need are typed here. */

interface GoldenText {
    zh: { title: string };
    en: { title: string };
}

interface GoldenVerdict {
    origin: string;
    outcome: 'solved' | 'notYet' | 'problem' | 'error' | 'none';
    problem: { line: number } | null;
}

interface GoldenInstance {
    starter: string[];
    answer: string[];
    hints: { zh: string; en: string }[];
    text: { teacherOff: GoldenText };
    verdicts: GoldenVerdict[];
}

interface GoldenRoom {
    id: number;
    stars: number;
    bonus: boolean;
    label: { zh: string; en: string; short: string } | null;
    instances: Record<string, GoldenInstance>;
}

/** What `roomData(seed)` gave this PC (Floor 3 only), from the golden record's `pcs` section. */
export interface Floor3Data {
    room2: { start: number };
    room3: { stub: number };
    room4: { cracked: number };
    room5: { sour: number };
    room6: { programme: number[]; riddle: number };
}

interface GoldenFloor {
    floor: { done: { zh: string; en: string }; title: { zh: string; en: string } };
    pcs?: Record<string, Floor3Data>;
    rooms: GoldenRoom[];
}

export type Outcome = GoldenVerdict['outcome'];

/** One room as the test expects to find it, in play order. */
export interface RoomPlan {
    /** 0-based position on the floor (the lock button at this position) */
    index: number;
    /** the room's save id; `setState('level<id>')` jumps to it */
    id: number;
    title: { zh: string; en: string };
    stars: number;
    bonus: boolean;
    /** the text on the lock button: "0", "1" ... and a star for the bonus */
    short: string;
    /** what the editor shows on a fresh PC */
    starter: string;
    /** the teacher's answer for this PC */
    answer: string;
    /** what the untouched starter does when it is run, by the record */
    starterOutcome: Outcome;
    /** the line the game points at when the starter is a PROBLEM */
    starterProblemLine: number | null;
    /** the hint texts (zh, with the game's own markup) */
    hints: { zh: string; en: string }[];
    /** the tooltip of the room's lock button. Floor 3 adds the stars earned once the room is solved */
    lockTitle(earnedStars?: number): string;
}

export interface FloorPlan {
    number: FloorNumber;
    /** the floor's name, in the header and in the browser tab */
    title: { zh: string; en: string };
    rooms: RoomPlan[];
    /** the text of the last room's disabled button, once the floor is done */
    done: { zh: string; en: string };
    /** Floor 3 only */
    pc: Floor3Data | null;
}

/** Which recorded instance of a room matches the PC the tests play. */
function instanceKey(floor: FloorNumber, roomId: number): string {
    if (floor === 3) return String(FLOOR3_SEED);
    if (floor === 2 && roomId === 6) return `every=${CUCKOO_EVERY}`;
    return 'default';
}

const cache = new Map<FloorNumber, GoldenFloor>();

function readGolden(floor: FloorNumber): GoldenFloor {
    let golden = cache.get(floor);
    if (!golden) {
        const file = path.join(ROOT, 'test/golden', `floor${floor}.json`);
        golden = JSON.parse(fs.readFileSync(file, 'utf8')) as GoldenFloor;
        cache.set(floor, golden);
    }
    return golden;
}

export function planFor(floor: FloorNumber): FloorPlan {
    const golden = readGolden(floor);
    const rooms = golden.rooms.map((room, index): RoomPlan => {
        const key = instanceKey(floor, room.id);
        const instance = room.instances[key];
        if (!instance) throw new Error(`floor${floor}.json has no instance "${key}" for room ${room.id}`);
        const starter = instance.verdicts.find((v) => v.origin === 'starter');
        if (!starter) throw new Error(`floor${floor}.json has no starter verdict for room ${room.id}`);
        const title = instance.text.teacherOff;
        const name = room.label ? room.label.zh : `第 ${room.id} 关`;
        return {
            index,
            id: room.id,
            title: { zh: title.zh.title, en: title.en.title },
            stars: room.stars,
            bonus: room.bonus,
            short: room.label ? room.label.short : String(room.id),
            starter: instance.starter.join('\n'),
            answer: instance.answer.join('\n'),
            starterOutcome: starter.outcome,
            starterProblemLine: starter.problem?.line ?? null,
            hints: instance.hints,
            lockTitle: (earnedStars) =>
                `${name} ${title.zh.title} · ${title.en.title}${earnedStars === undefined ? '' : `  ${'★'.repeat(earnedStars)}`}`,
        };
    });
    const pc = floor === 3 ? (golden.pcs?.[String(FLOOR3_SEED)] ?? null) : null;
    if (floor === 3 && !pc) throw new Error(`floor3.json has no PC for seed ${FLOOR3_SEED}`);
    return { number: floor, title: golden.floor.title, rooms, done: golden.floor.done, pc };
}

/** The text of a hint as the page shows it: the game writes hints as HTML (<code>, &lt;), the page shows the text. */
export function htmlText(html: string): string {
    return html
        .replace(/<[^>]*>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&');
}
