/* manifest.ts  -  Floor 3, the singer's music room: five array rooms from easy to hard, and a bonus.
   All six rooms are on the room contract (src/floors/floor3/rooms: each room's logic and its scene), with this PC's numbers
   from `data` (floor3/data.js, one seed per PC). The helper modules the scenes use (hall, music, ghost, scare, assets) are
   still src/levels/floor3/*.js. */
import type { AnyRoom, FloorManifest, LegacyRoom } from '../../engine/contract.ts';
import { loadAssets } from '../../levels/floor3/assets.js';
import { loadFurniture } from '../../three/furniture.js';
import { type Floor3Data, roomData } from './data.ts';
import { contractRooms } from './rooms/index.ts';

export const floor3: FloorManifest<Floor3Data> = {
    number: 3,
    slot: 'escape3.',
    title: { zh: '密室逃脱 · 钟表匠的房子 · 第三层', en: 'ESCAPE ROOM · FLOOR 3' },
    done: { zh: '第三层通关！', en: 'Floor 3 done' },
    look: true,
    hintCost: true,
    /* the 惊吓 switch; src/levels/floor3/scare.js reads the same key. It is NOT kept across the 6-hour fresh start
       (it never was: it lives under the slot), so a new class starts with scares on. */
    scares: { key: 'escape3.scares' },
    keepAcrossReset: ['sound', 'seed'],
    /* the Kenney furniture, then Floor 3's baked Blender rooms and props (src/models3) */
    prepare: [loadFurniture, loadAssets],
    /* this PC's numbers: the engine asks pcSeed('escape3.') once at the start (#seed=N, else the saved seed, else a new one) */
    data: (seed) => roomData(seed),
    rooms: [...contractRooms] as unknown as (AnyRoom | LegacyRoom)[],
};
