/* Shared types of the golden record: the shapes of today's room objects, and of the JSON the recorder writes. */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export interface Bilingual {
    zh: string;
    en: string;
}

/* what src/main.js hands to a room's run(api, room); the recorder implements it with a recording fake */
export interface LegacyApi {
    callMain(): string;
    call(name: string, args: unknown[]): unknown;
    capture(name: string, args: unknown[]): string;
    printed(text: string): void;
    line(call: string, value: unknown, good: unknown, note?: Bilingual | null): void;
    sound(name: string, options?: unknown): void;
    solved(message: Bilingual): void;
    notYet(message: Bilingual): void;
}

/* the fields of a room object that src/main.js reads (src/levels/**) */
export interface LegacyRoom {
    id: number;
    codeVersion?: number;
    stars: number;
    bonus?: boolean;
    label?: { zh: string; en: string; short: string };
    ambience?: string;
    zh: Record<string, string>;
    en: Record<string, string>;
    calls: string[];
    fn: string | string[];
    starter: string;
    answer: string;
    hints: Bilingual[];
    run(api: LegacyApi, room: unknown): Promise<unknown>;
}

/* one recorded call: [kind, ...payload]; kinds start with "api." (the fake api), "room." (the stub room) or
   "audio." (the mocked sound modules) */
export type GoldenEvent = [string, ...Json[]];

export type Outcome = 'solved' | 'notYet' | 'problem' | 'error' | 'none';

export interface ProblemInfo {
    at: 'compile' | 'function' | 'main' | 'room';
    line: number;
    zh: string;
    en: string;
    kind: string;
    gcc: string;
}

export interface Verdict {
    key: string;
    origin: 'starter' | 'answer' | 'legacy-near-miss' | 'near-miss' | 'pipeline';
    what: string;
    outcome: Outcome;
    problem: ProblemInfo | null;
    error: string | null;
    warnings: { line: number; zh: string; en: string }[];
    mainPrinted: string | null;
    events: GoldenEvent[];
}

export type Texts = { zh: Record<string, string>; en: Record<string, string> };

export interface InstanceRecord {
    params: Record<string, number>;
    text: { teacherOff: Texts; teacherOn: Texts };
    teacherInvariant: boolean;
    calls: string[];
    fn: string | string[];
    hints: Bilingual[];
    starter: string[];
    answer: string[];
    verdicts: Verdict[];
}

export interface RoomRecord {
    file: string;
    index: number;
    id: number;
    codeVersion: number | null;
    saveKey: string;
    stars: number;
    bonus: boolean;
    label: { zh: string; en: string; short: string } | null;
    ambience: string | null;
    fn: string | string[];
    instances: Record<string, InstanceRecord>;
}

export interface StorageRecord {
    prefix: string;
    /* every key the floor's code reads or writes, with the slot prefix in front; <id> and <codeVersion> stand for the room */
    keys: string[];
    /* the slot keys src/main.js keeps when a PC starts fresh after six hours */
    keptOnReset: string[];
}

export interface FloorRecord {
    format: 1;
    floor: {
        number: number;
        store: string;
        title: Bilingual;
        done: Bilingual;
        hasPrepare: boolean;
        order: number[];
    };
    storage: StorageRecord;
    /* Floor 3 only: the per-PC numbers roomData(seed) gives, for every seed that was recorded */
    pcs: Record<string, Json> | null;
    rooms: RoomRecord[];
}
