/* manifest.ts  -  Floor 2, the clock tower: five loop rooms from easy to hard, and a bonus.
   The rooms are today's src/levels/floor2/room*.js in play order 1, 4, 2, 3, 5, 6 (ids are the file numbers). */
import type { FloorManifest, LegacyRoom } from '../../engine/contract.ts';
import { loadAssets } from '../../levels/floor2/assets.js';
import { LEVELS } from '../../levels/floor2/index.js';
import { loadFurniture } from '../../three/furniture.js';

export const floor2: FloorManifest = {
    number: 2,
    /* a new slot: the rooms were put in a new order, old saved code would land in the wrong room */
    slot: 'escape2b.',
    title: { zh: '密室逃脱 · 钟表匠的房子 · 第二层', en: 'ESCAPE ROOM · FLOOR 2' },
    done: { zh: '第二层通关！', en: 'Floor 2 done' },
    look: true,
    hintCost: false,
    keepAcrossReset: ['sound', 'seed'],
    /* the Kenney furniture, then Floor 2's Poly Haven props and its Blender rooms (src/models2) */
    prepare: [loadFurniture, loadAssets],
    rooms: LEVELS as unknown as LegacyRoom[],
};
