/* arrivals.ts  -  the establishing shot each Floor 4 room opens with (kit/cinema.ts plays them). Pure data: no three.js,
   no DOM, so a unit test can check them.

   A shot is a few camera keys the camera glides through (a smooth curve through their points, one easing over the
   whole move); the room's rest view (its camera.rest marker, as the stage shows it) is always added as the last key, so
   every move settles exactly where the student then works. The keys were framed against the baked rooms (the markers in
   blender/floor4/markers.json and the GLBs' own positions): every point stays inside the room, in front of the wall
   behind the rest view (rooms 2-6 have about half a metre there), and clear of the pillars, benches and counters on the
   way. The hall (room 1) is the one room with a real entrance behind the rest view: its shots start out in the
   vestibule and push in through the doorway. Nothing here depends on Felix (where he stands or how he looks).

   walk: how much of the move is walking (footsteps, the head's small bob), from the start; 0 for a crane or a glide. */

export interface ShotKey {
    camera: readonly [number, number, number];
    look: readonly [number, number, number];
    fov: number;
}

export interface ArrivalShot {
    /* what the shot shows, for the report and the QA log */
    note: string;
    keys: readonly ShotKey[];
    /* seconds, at full length (a room-to-room walk) */
    seconds: number;
    walk: number;
}

const k = (camera: ShotKey['camera'], look: ShotKey['look'], fov: number): ShotKey => ({ camera, look, fov });

export const ARRIVALS: Readonly<Record<number, ArrivalShot>> = {
    /* the hall: in from the entrance vestibule, through the doorway, under the tubes, the departure board ahead */
    1: {
        note: 'the hall: a push in from the entrance vestibule through the doorway, the departure board ahead',
        keys: [k([0.3, 1.74, 4.35], [-0.25, 2.35, -7], 47), k([0.12, 1.68, 2.7], [-0.45, 2.3, -7], 51)],
        seconds: 4.4,
        walk: 0.75,
    },
    /* the ticket hall: craned high over the queue rails on the right, down past the shuttered windows to the open one */
    2: {
        note: 'the ticket hall: a crane down from high on the right, over the queue rails, past the shuttered windows to the open one',
        keys: [k([3.0, 3.15, 1.45], [-0.6, 1.15, -5.5], 58), k([1.95, 2.25, 1.4], [-0.3, 1.45, -5.5], 56)],
        seconds: 4.6,
        walk: 0,
    },
    /* the waiting room: low along the benches from the right, rising as it turns to the timetable */
    3: {
        note: 'the waiting room: a low dolly along the bench rows from the right, rising and turning to the timetable',
        keys: [k([3.55, 0.98, 1.45], [0.2, 0.75, -3.2], 50), k([1.7, 1.3, 1.5], [-0.45, 1.55, -5.4], 53)],
        seconds: 4.6,
        walk: 0.55,
    },
    /* lost property: at the bucket of dripping umbrellas, then across the counter and its desk lamp to the shelves */
    4: {
        note: 'lost property: from the dripping umbrellas by the wall, a pan across the counter and its desk lamp to the shelves',
        keys: [k([3.45, 1.35, 1.35], [3.55, 0.65, -3.2], 50), k([2.25, 1.55, 1.25], [0.85, 1.1, -3.0], 53)],
        seconds: 4.4,
        walk: 0.5,
    },
    /* the platform: high and wide down the platform to the waiting carriage in the mist, the yard opening out beyond
       the canopy's edge, then down and back to the end wall, the clock pillar on the left (the rest view looks a quarter
       right, at the carriage's end and the yard) */
    5: {
        note: 'the platform: high and wide down the length of the platform to the carriage in the mist and the yard beyond it, craning down to the end wall by the clock pillar',
        keys: [k([0.45, 3.4, 1.4], [2.6, 1.0, -20], 47), k([-0.95, 2.35, 1.3], [3.6, 1.35, -14], 53)],
        seconds: 5,
        walk: 0,
    },
    /* the ticket gate: in from the left (the side door from the platform), past the glazed office and the codebook,
       turning to the shuttered gate */
    6: {
        note: 'the ticket gate: in from the left past the glazed office and its codebook, turning to the shuttered gate',
        keys: [k([-3.3, 1.7, 1.4], [-3.4, 1.6, -9.5], 50), k([-1.45, 1.72, 1.5], [0.6, 2.1, -6], 53)],
        seconds: 4.6,
        walk: 0.6,
    },
};

/* the floor's opening: the same push into the hall, slower, under the title card */
export const OPENING: ArrivalShot = {
    note: 'the opening: a slow push from the vestibule into the hall under the title card 郑州站 · 末班车 (1936 → 1996)',
    keys: [k([0.35, 1.76, 4.45], [-0.2, 2.4, -7], 45), k([0.2, 1.7, 3.3], [-0.35, 2.33, -7], 48)],
    seconds: 7.2,
    walk: 0.6,
};

/* the title card of the opening: the station and the train large; under it, quietly, the sixty years Felix has
   waited (his train was due one night in 1936; the station is as it looked in 1996) */
export const TITLE = {
    zh: '郑州站 · 末班车',
    years: '1936 → 1996',
    en: 'ZHENGZHOU STATION · THE LAST TRAIN',
} as const;

export type ArrivalKind = 'title' | 'travel' | 'jump' | 'none';

/* what the page remembers between rooms: the room shown last, the room whose door shot ended last (0: none since),
   whether a room was shown yet */
export interface FloorSeen {
    last: number;
    exited: number;
    shown: boolean;
}

/* the arrival a room gets, from what the page did before (and remember this room):
     none    the same room built again (Run after solving, Reset)
     title   the first room of the page, if it is the hall
     travel  the room before ended with its door shot
     jump    anything else (a level button, teacher mode, the floor opened at a later room) */
export function decideArrival(room: number, seen: FloorSeen): ArrivalKind {
    let kind: ArrivalKind;
    if (room === seen.last) kind = 'none';
    else if (!seen.shown && room === 1) kind = 'title';
    else if (seen.exited > 0 && seen.exited === room - 1) kind = 'travel';
    else kind = 'jump';
    seen.last = room;
    seen.shown = true;
    seen.exited = 0;
    return kind;
}

/* how long a move lasts: a level jump (teacher mode, revisiting a room, opening the floor at a later room) is shorter
   than the walk from the room before, and the low tier shortens it a little more */
export function arrivalSeconds(shot: ArrivalShot, kind: 'travel' | 'jump' | 'title', low: boolean): number {
    const base = kind === 'jump' ? shot.seconds * 0.72 : shot.seconds;
    return low ? base * 0.85 : base;
}
