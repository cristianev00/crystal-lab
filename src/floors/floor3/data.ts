/* data.ts  -  Floor 3's per-PC numbers, typed. The numbers come from src/levels/floor3/data.js (same rng, same draw order,
   so every seed gives the numbers it has always given); this file only says what they are, for the room logic files.

   room 1  notes rows                          first_note(notes, n)  -> notes[0]
   room 2  pin rows + start (song card, 2|3)   play(pins, n)          prints pins[start] .. pins[n-1]
   room 3  ticket rows + stub (under the sofa) total_tickets(...)     stub + the sum
   room 4  pipe rows + cracked (organ note)    tallest_at(pipes, n)   position of the tallest pipe, skipping cracked
   room 5  bell rows + sour (mirror, 2|3|4)    out_of_tune(...)       how many bells == sour
   bonus   the programme: one result per room  sing(song, n)          prints it backwards; then a character riddle */
import { posOf as legacyPosOf, roomData as legacyRoomData, total as legacyTotal } from '../../levels/floor3/data.js';

export interface Floor3Data {
    room1: { tests: number[][] };
    room2: { start: number; tests: number[][] };
    room3: { stub: number; tests: number[][] };
    room4: { cracked: number; tests: number[][] };
    room5: { sour: number; tests: number[][] };
    room6: { programme: number[]; tests: number[][]; riddle: number; order: number[] };
}

/* this PC's numbers for a seed (pure: the same seed gives the same numbers, forever) */
export const roomData = (seed: number): Floor3Data => legacyRoomData(seed) as Floor3Data;

/* the position of the tallest pipe, skipping the cracked one (the rule room 4 asks for) */
export const posOf = (a: number[], cracked: number): number => legacyPosOf(a, cracked) as number;
export const total = (a: number[], stub: number): number => legacyTotal(a, stub) as number;

/* the save key this PC's seed lives under (the engine's pcSeed('escape3.') reads and writes it) */
export const SEED_KEY = 'escape3.seed';
