/* dress.ts  -  the pictures of art/ hung in Floor 4's baked rooms, before the room's dynamic light is set up (so the
   creeping dark and the power cuts take them with the walls: kit/props.ts, kit/field.ts).

   - the railway posters of Henan (Shaolin, Longmen, the Yellow River bridge) on the side walls of the halls, between
     what the rooms already hang there (signs, notice boards, the extinguisher), each on the wall's own baked light
     and a little crooked, the way posters are after years on a station wall
   - room 4, the lost-property counter: the 1936 photograph of Felix with Clara and his father, lying by the clerk's
     note; his red thermos in its wicker basket at the counter's other end; and, on the floor in front of the counter,
     unclaimed, the open 1930s suitcase with a boy's coat and cap in it and three blank tags (kit/models.ts)
   - room 5, the covered platform: the city at night (the Erqi tower lit, snow on the roofs) far out beyond the low
     retaining wall across the track, where the room had only black; seen as you look right, over the track in front
     of the carriage
   - room 6, the platform beyond the ticket gate: the track running on into the fog with its red signal, past the
     platform's open right end (the dark the train comes out of), where the finale looks along the platform

   Places are in each room's own coordinates (blender/floor4/roomN.py: the walls at X0/X1, the things on them). */
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';
import type { PictureName } from './art.ts';
import { prop, tower } from './models.ts';
import { backdrop, onWall } from './props.ts';
import { yardDress } from './yard.ts';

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
    if (name === 'room4') {
        /* the counter top is at y 1.0 from x -6 to 2.3, z -3.2 … -2.6 (room4.py: the ledger at x -0.7, the shoe at
           -3.1): the thermos in the free stretch between them, turned to the rest view, its peony towards you */
        prop(room, 'thermos', { at: [-1.6, 1.0, -2.93], yaw: 0.55, light: 0.62 });
        /* on the floor in front of the counter, left of the middle of the rest view (the boxes are at x -3.85) */
        prop(room, 'suitcase-open', { at: [-1.55, 0.0, -1.75], yaw: 0.72, light: 0.6 });
    }
    /* room 5's city and tower are pulled in towards the rest camera (-1.3, 1.6, 0.9) and shrunk by the same ratio:
       from there they look exactly as placed below, but stay well inside the camera's far plane (60 m). Placed at
       x = 56 they were cut off by it as soon as you looked right, leaving a black block with a straight edge. */
    /* room 5 with its baked station yard (blender/floor4/yard.py): the yard, the city on its arc, the tower, the haze
       (kit/yard.ts). The picture and tower below are the room as it was before the yard, for an older room5.glb. */
    const yard = name === 'room5' ? yardDress(room) : null;
    const NEAR = 0.6;
    const near = (p: [number, number, number]): [number, number, number] => [
        -1.3 + (p[0] + 1.3) * NEAR,
        1.6 + (p[1] - 1.6) * NEAR,
        0.9 + (p[2] - 0.9) * NEAR,
    ];
    if (name === 'room5' && !yard)
        /* the low wall is at x = 7, its top 0.35 m up; the canopy's edge at x = 4.6, 4.2 m up. The panorama stands at
           x = 56 (it was at 60, on the camera's far plane, which cut most of it away): the same picture, as much
           smaller, so from the rest view it covers what it did, about -8 … +28 m up at x = 60. The panorama's roofs
           start just over the wall's top. */
        backdrop(room, 'zhengzhou-night', {
            at: near([56, 8.5, -3.67]),
            facing: -Math.PI / 2,
            width: 130.7 * NEAR,
            dark: 0.7,
            fade: [0.12, 0.12, 0.2, 0.12],
        });
    if (name === 'room5' && !yard)
        /* the Erqi tower: in front of the panorama's own painted tower (u 0.51; its base 2.9 m and its top 17.9 m up
           as the picture stood at x = 60), a little nearer (x = 54) and as much smaller, so from the rest view it
           stands where the painted one does and covers it */
        tower(room, { at: near([54, 2.77, -2.26]), height: 13.9 * NEAR, yaw: -Math.PI / 2 });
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
