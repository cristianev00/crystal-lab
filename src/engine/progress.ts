/* progress.ts  -  which rooms are solved and open, and where each room's code is saved.
   A room is open in teacher mode, if it is the first, if it is solved, or if the room before it is solved. */
import type { Store } from './store.ts';

export interface RoomRef {
    id: number;
    codeVersion?: number;
}

/* where a room's code is saved; a room whose task changed gets a new slot (codeVersion) so old code is not reloaded.
   (Written with + on one line: the golden record's storage scan, scripts/golden/storage-scan.ts, reads this shape.) */
// biome-ignore lint/style/useTemplate: the golden storage scan matches this exact text
export const codeKey = (l: RoomRef): string => 'code.' + l.id + (l.codeVersion ? '.' + l.codeVersion : '');

export interface Progress {
    readonly solved: number[];
    isSolved(id: number): boolean;
    unlocked(id: number): boolean;
    markSolved(id: number): void;
    /* the room to open at start: the saved one if it is still open, else the first */
    startRoom<R extends RoomRef>(): R;
    saveCurrent(id: number): void;
}

export function createProgress(store: Store, rooms: readonly RoomRef[], teacher: () => boolean): Progress {
    const solved: number[] = store.get('solved', []);
    const first = rooms[0];
    if (!first) throw new Error('a floor needs at least one room');
    const unlocked = (id: number): boolean => {
        const i = rooms.findIndex((l) => l.id === id);
        return teacher() || i === 0 || solved.includes(id) || solved.includes((rooms[i - 1] as RoomRef).id);
    };
    return {
        solved,
        isSolved: (id) => solved.includes(id),
        unlocked,
        markSolved(id) {
            if (!solved.includes(id)) {
                solved.push(id);
                store.set('solved', solved);
            }
        },
        startRoom<R extends RoomRef>(): R {
            const startId = store.get('level', first.id);
            return (rooms.find((l) => l.id === startId && unlocked(l.id)) || first) as R;
        },
        saveCurrent(id) {
            store.set('level', id);
        },
    };
}
