import type { GoldenEvent, Json } from './types';

/* Where the recorder listens. harness.ts sets `globalThis.__goldenSink` while one student program runs; the mocked sound
   modules (setup.ts) call `report`, so audio cues (a room's win sting) land in the same ordered list as everything else. */
declare global {
    var __goldenSink: ((event: GoldenEvent) => void) | null | undefined;
}

/* a value as plain JSON: arrays are copied (a later change cannot rewrite history), undefined becomes null */
export function plain(value: unknown): Json {
    if (value === undefined || value === null) return null;
    if (typeof value === 'function') return '[function]';
    if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
    if (typeof value === 'string' || typeof value === 'boolean') return value;
    if (Array.isArray(value)) return value.map(plain);
    if (typeof value === 'object') {
        const out: { [key: string]: Json } = {};
        for (const [k, v] of Object.entries(value)) out[k] = plain(v);
        return out;
    }
    return String(value);
}

export function report(kind: string, args: unknown[]): void {
    globalThis.__goldenSink?.([kind, ...args.map(plain)]);
}
