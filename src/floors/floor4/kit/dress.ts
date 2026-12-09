/* dress.ts  -  the pictures of art/ hung in Floor 4's baked rooms, before the room's dynamic light is set up (so the
   creeping dark and the power cuts take them with the walls: kit/props.ts, kit/field.ts).

   - the railway posters of Henan (Shaolin, Longmen, the Yellow River bridge) on the side walls of the halls, between
     what the rooms already hang there (signs, notice boards, the extinguisher), each on the wall's own baked light
     and a little crooked, the way posters are after years on a station wall
   - room 4, the lost-property counter: the old photograph of Felix and Clara, lying by the clerk's note
   - room 5, the covered platform: the city at night (the Erqi tower lit, snow on the roofs) far out beyond the low
     retaining wall across the track, where the room had only black; seen as you look right, over the track in front
     of the carriage
   - room 6, the platform beyond the ticket gate: the track running on into the fog with its red signal, past the
     platform's open right end (the dark the train comes out of), where the finale looks along the platform

   Places are in each room's own coordinates (blender/floor4/roomN.py: the walls at X0/X1, the things on them). */
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import type { PictureName } from './art.ts';
import { backdrop, onWall } from './props.ts';

const L = Math.PI / 2; /* a left wall (x = X0) faces +x */
const R = -Math.PI / 2; /* a right wall (x = X1) faces -x */

interface Hung {
    name: PictureName;
    at: [number, number, number];
    facing: number;
    width: number;
    roll: number;
}

const POSTERS: Record<string, Hung[]> = {
    /* X0, X1 = -6, 6: the left wall's bench is at z -3.3 under the waiting-hall sign; the right wall's hot-water sign
       at z -0.7 and the pillar at z -4.3 */
    room1: [
        { name: 'poster-henan-1', at: [-6.0, 1.95, -0.9], facing: L, width: 0.7, roll: 0.012 },
        { name: 'poster-henan-2', at: [6.0, 1.95, -2.55], facing: R, width: 0.7, roll: -0.018 },
    ],
    /* X0, X1 = -5, 5: the notice board on the left wall spans z -2.35 … -0.85; on the right, the no-smoking sign at
       z -2.5 and the notes board at -4.1 */
    room2: [
        { name: 'poster-henan-3', at: [5.0, 1.9, -1.05], facing: R, width: 0.66, roll: 0.02 },
        { name: 'poster-henan-2', at: [-5.0, 1.95, -3.75], facing: L, width: 0.66, roll: -0.01 },
    ],
    /* X0, X1 = -6, 6: the boiler and its sign at z -4.7 on the left; the extinguisher at z -1.0 (low), the notes
       board at -4.9 on the right */
    room3: [
        { name: 'poster-henan-3', at: [-6.0, 1.95, -1.6], facing: L, width: 0.7, roll: -0.015 },
        { name: 'poster-henan-1', at: [6.0, 1.95, -2.9], facing: R, width: 0.7, roll: 0.022 },
    ],
};

export function dress(room: BakedRoom, name: string): void {
    if (name === 'room4')
        /* the old photograph of Felix and Clara on the platform, left on the lost-property counter beside the clerk's
           note, at the edge of the desk lamp's warm pool (blender/floor4/room4.py: the counter top at y 1.0, the
           lamp at x 0.85, z -2.92) */
        onWall(room, 'photo-felix-clara', {
            at: [0.43, 1.0, -2.8],
            facing: 0.32,
            tilt: -Math.PI / 2,
            width: 0.135,
            lift: 0.0025,
            grime: 0.92,
        });
    if (name === 'room5')
        /* the low wall is at x = 7, its top 0.35 m up; the canopy's edge at x = 4.6, 4.2 m up: from the rest camera the
           gap reaches about -8 … +28 m up at x = 60. The panorama's roofs start just over the wall's top. */
        backdrop(room, 'zhengzhou-night', {
            at: [60, 9, -4],
            facing: -Math.PI / 2,
            width: 140,
            dark: 0.7,
            fade: [0.12, 0.12, 0.2, 0.12],
        });
    if (name === 'room6')
        /* the track (z -14.4, rails 1.02 m below the platform) runs out of the room at x = 12: the picture's rails go on
           into the fog from there, its horizon at the eye (1.55 m), turned so its platform is on the room's side */
        backdrop(room, 'platform-tunnel', {
            at: [40, 1.55 - 0.05 * 36, -14.4 + 0.05 * 64],
            facing: -Math.PI / 2,
            width: 64,
            dark: 0.5,
            mirror: true,
            fade: [0.3, 0.3, 0.25, 0.3],
        });
    for (const p of POSTERS[name] ?? []) {
        /* a hair off the wall's face: the wall plane is at the room's X0 / X1 exactly */
        onWall(room, p.name, { at: p.at, facing: p.facing, width: p.width, roll: p.roll });
    }
}
