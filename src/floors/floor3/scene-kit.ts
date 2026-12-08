/* scene-kit.ts  -  what Floor 3's six scenes share: the loose type for three.js objects, a typed doorway to the floor's
   plain-JavaScript helper modules (src/levels/floor3/*.js, src/levels/floor2/light.js), and how a scene ends a play()
   when the student's program stopped with a C error. */
import type { CheckResult } from '../../engine/contract.ts';
import { beam as beamJs, glow as glowJs } from '../../levels/floor2/light.js';
import { bakedRoom as bakedRoomJs } from '../../levels/floor3/assets.js';
import { clara3d as clara3dJs, passer3d as passer3dJs } from '../../levels/floor3/ghost.js';
import {
    candles as candlesJs,
    clue as clueJs,
    jot as jotJs,
    lightbox as lightboxJs,
    looseSheet as looseSheetJs,
    numberRow as numberRowJs,
    paper as paperJs,
    plate as plateJs,
    presence as presenceJs,
} from '../../levels/floor3/hall.js';
import {
    blackout as blackoutJs,
    roomMaterials as roomMaterialsJs,
    startle as startleJs,
} from '../../levels/floor3/scare.js';
import { wait } from '../../three/kit.js';
import type { Floor3Result } from './steps.ts';

/* three.js ships no type declarations here (src/engine/env.d.ts), so its objects are `any` */
// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
export type Any = any;

/* The helper modules are plain JavaScript that TypeScript only guesses the shapes of (and a baked room that is not
   loaded would be null: loadAssets() has run before the first room is built). Their calls are the same as ever. */
type Helper = (...args: Any[]) => Any;
export const bakedRoom = bakedRoomJs as Helper;
export const clara3d = clara3dJs as Helper;
export const passer3d = passer3dJs as Helper;
export const candles = candlesJs as Helper;
export const clue = clueJs as Helper;
export const jot = jotJs as Helper;
export const lightbox = lightboxJs as Helper;
export const looseSheet = looseSheetJs as Helper;
export const numberRow = numberRowJs as Helper;
export const paper = paperJs as Helper;
export const plate = plateJs as Helper;
export const presence = presenceJs as Helper;
export const startle = startleJs as Helper;
export const blackout = blackoutJs as Helper;
export const roomMaterials = roomMaterialsJs as Helper;
export const beam = beamJs as Helper;
export const glow = glowJs as Helper;

/* The program stopped with a C runtime error on one row (see Floor3Result.stopped). The room played the rows before it;
   now it shows this row, waits as it always did before running the program, and throws the error: the page shows
   PROBLEM IN YOUR CODE and marks the line. Does nothing when the program ran to the end. An error from main (no row)
   is thrown at once. */
export async function stopIfErred(result: CheckResult, show: (arr: number[]) => void, pause: number): Promise<void> {
    const stopped = (result as Floor3Result).stopped;
    if (!stopped) return;
    if (stopped.arr) {
        show(stopped.arr);
        await wait(pause);
    }
    throw stopped.error;
}
