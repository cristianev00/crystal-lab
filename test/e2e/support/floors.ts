import path from 'node:path';

/* Where each floor is built and how a student opens it. Nothing here reads the game's source: the browser tests only
   know the npm scripts that build a floor, the folder that script writes, and the URL a student types. */

/** The repository root (this file is test/e2e/support/floors.ts). */
export const ROOT = path.resolve(import.meta.dirname, '../../..');

export type FloorNumber = 1 | 2 | 3;

export interface FloorDef {
    number: FloorNumber;
    /** the package.json script that builds the floor (all three already exist; this suite adds none) */
    script: string;
    /** the folder that script writes: one self-contained index.html */
    dir: string;
    /** what a student's URL ends with. Floor 3's numbers come from the seed, so the tests pin it to 1 */
    hash: string;
    /** the localStorage prefix of the floor's save slot (the golden record lists the same one) */
    store: string;
}

export const FLOORS: Record<FloorNumber, FloorDef> = {
    1: { number: 1, script: 'build', dir: path.join(ROOT, 'dist'), hash: '', store: 'escape.' },
    2: { number: 2, script: 'build:floor2', dir: path.join(ROOT, 'dist-floor2'), hash: '', store: 'escape2b.' },
    3: { number: 3, script: 'build:floor3', dir: path.join(ROOT, 'dist-floor3'), hash: '#seed=1', store: 'escape3.' },
};

/** Floor 2, room 6 picks the cuckoo number (3, 4 or 5) at random per PC. The tests pin it, like the golden shots do. */
export const CUCKOO_EVERY = 4;
/** Floor 3's seed in the URL: every number in the rooms, and so every answer, is then the one in test/golden/floor3.json. */
export const FLOOR3_SEED = 1;
