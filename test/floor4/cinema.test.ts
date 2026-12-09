/* Floor 4's film (kit/arrivals.ts, played by kit/cinema.ts): which arrival a room gets, and that every room has its
   own shot that stays inside its baked room and ends on its rest view. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    ARRIVALS,
    arrivalSeconds,
    decideArrival,
    type FloorSeen,
    OPENING,
} from '../../src/floors/floor4/kit/arrivals.ts';

const fresh = (): FloorSeen => ({ last: 0, exited: 0, shown: false });

describe('which arrival a room gets', () => {
    it('the hall first opens on the title; a door shot leads into a travel; anything else is a jump', () => {
        const seen = fresh();
        expect(decideArrival(1, seen)).toBe('title');
        expect(decideArrival(1, seen), 'the same room built again (Run after solving, Reset)').toBe('none');
        seen.exited = 1;
        expect(decideArrival(2, seen)).toBe('travel');
        expect(decideArrival(4, seen), 'a level button').toBe('jump');
        seen.exited = 4;
        expect(decideArrival(6, seen), 'not the room after the one that was left').toBe('jump');
        expect(decideArrival(1, seen), 'back to the hall: its arrival, not the title').toBe('jump');
    });

    it("a floor opened at a later room plays that room's arrival, never the title", () => {
        const seen = fresh();
        expect(decideArrival(3, seen)).toBe('jump');
        expect(decideArrival(1, seen)).toBe('jump');
    });

    it('a door shot followed by a rebuild of the same room is forgotten', () => {
        const seen = fresh();
        decideArrival(2, seen);
        seen.exited = 2;
        expect(decideArrival(2, seen)).toBe('none');
        expect(decideArrival(3, seen)).toBe('jump');
    });
});

/* the room's extent (its static shell) from the room GLB */
function roomOf(n: number): { min: number[]; max: number[] } {
    const b = fs.readFileSync(path.join(import.meta.dirname, `../../src/floors/floor4/models/room${n}.glb`));
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    // biome-ignore lint/suspicious/noExplicitAny: glTF JSON
    const node = (name: string) => json.nodes.find((x: any) => x.name === name);
    const shell = node('room_static');
    // biome-ignore lint/suspicious/noExplicitAny: glTF JSON
    const acc = json.accessors[json.meshes[shell.mesh].primitives[0].attributes.POSITION] as any;
    return { min: acc.min, max: acc.max };
}

describe('the shots', () => {
    it("every room has its own shot, and the opening is longer than a room's", () => {
        const notes = new Set<string>();
        for (const n of [1, 2, 3, 4, 5, 6]) {
            const shot = ARRIVALS[n];
            expect(shot, `room ${n}`).toBeDefined();
            notes.add(shot.note);
            expect(shot.keys.length).toBeGreaterThanOrEqual(1);
            const s = arrivalSeconds(shot, 'travel', false);
            expect(s).toBeGreaterThanOrEqual(3);
            expect(s).toBeLessThanOrEqual(5);
            expect(arrivalSeconds(shot, 'jump', false)).toBeLessThan(s);
            expect(arrivalSeconds(shot, 'travel', true)).toBeLessThan(s);
        }
        expect(notes.size).toBe(6);
        expect(arrivalSeconds(OPENING, 'title', false)).toBeLessThan(8);
    });

    it('every key stays inside its room, clear of the wall behind the rest view (the hall: inside its vestibule)', () => {
        for (const n of [1, 2, 3, 4, 5, 6]) {
            const room = roomOf(n);
            const keys = [...ARRIVALS[n].keys, ...(n === 1 ? OPENING.keys : [])];
            for (const key of keys) {
                const [x, y, z] = key.camera;
                expect(x, `room ${n} x`).toBeGreaterThan(room.min[0] + 0.5);
                expect(x, `room ${n} x`).toBeLessThan(room.max[0] - 0.5);
                expect(y, `room ${n} y`).toBeGreaterThan(0.5);
                expect(y, `room ${n} y`).toBeLessThan(3.7);
                /* the wall behind the rest view: its inner face 0.2 m inside the shell's extent (the hall: the
                   vestibule's back wall); a key keeps 0.35 m from it in rooms 2-6 */
                const wall = (room.max[2] as number) - 0.2;
                expect(z, `room ${n} z`).toBeLessThan(n === 1 ? wall : wall - 0.35);
            }
        }
    });
});
