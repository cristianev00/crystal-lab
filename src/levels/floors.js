/* floors.js  -  the old "which floor is this build" switch, kept only for the golden record
   (scripts/golden/capture.ts reads FLOOR and LEVELS from here with VITE_FLOOR set). The game no longer imports it:
   each floor's build starts at src/entries/floorN.ts with its own manifest (src/floors/floorN/manifest.ts), so a build
   carries only its own floor. FLOOR and LEVELS are derived from those manifests, so the record checks them. */
import { floor1 } from '../floors/floor1/manifest.ts';
import { floor2 } from '../floors/floor2/manifest.ts';
import { floor3 } from '../floors/floor3/manifest.ts';
import { loadFurniture } from '../three/furniture.js';

const two = import.meta.env.VITE_FLOOR === '2';
const three = import.meta.env.VITE_FLOOR === '3';
const manifest = three ? floor3 : two ? floor2 : floor1;

export const LEVELS = manifest.rooms;

/* the old shape: `store` is the slot, `prepare` the floor's own loader (the furniture was loaded by main.js for all) */
export const FLOOR = {
    number: manifest.number,
    store: manifest.slot,
    title: manifest.title,
    done: manifest.done,
    prepare: manifest.prepare.find((load) => load !== loadFurniture),
};
