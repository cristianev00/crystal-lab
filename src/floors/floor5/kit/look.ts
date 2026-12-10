/* look.ts  -  Floor 5's lift for the projector. The rooms were tuned on a monitor; on the classroom projector the dark
   half of every rest view (the eaves, the walls, the register under its lamp) went to black. So every Floor 5 room
   is lifted the same way, here and nowhere else (the engine and the other floors are untouched):
   - the baked light of the walls, floors and props is raised (room.dim(BAKED): the lightmaps' own intensity), which
     lifts the shadows without blowing out the lanterns, the flames and the sky, which are not baked;
   - the tone mapping's exposure is raised a little on top (exposure()), for the whole picture.
   A room calls lift(room) once after bakedRoom() and passes exposure(its own value) to the stage. A room that dims its
   baked light later (a power cut, the scare) dims from the lifted level: lifted(k). */
import type { BakedRoom } from '../../../engine/assets/bakedRoom.ts';

export const LIFT = { baked: 1.4, exposure: 1.18 };

/* the room's own exposure, lifted */
export const exposure = (base: number): number => +(base * LIFT.exposure).toFixed(3);

/* the baked light at k of the room's (lifted) level: 1 = as the room is shown at rest */
export const lifted = (k: number): number => k * LIFT.baked;

/* raise the room's baked light (once, after bakedRoom()) */
export function lift(room: BakedRoom): void {
    room.dim(LIFT.baked);
}
