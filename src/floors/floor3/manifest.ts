/* manifest.ts  -  Floor 3, the singer's music room: five array rooms from easy to hard, and a bonus.
   The rooms are today's src/levels/floor3/room1..6.js; they read this PC's seed themselves (floor3/data.js). */
import type { FloorManifest, LegacyRoom } from '../../engine/contract.ts';
import { loadAssets } from '../../levels/floor3/assets.js';
import { LEVELS } from '../../levels/floor3/index.js';
import { loadFurniture } from '../../three/furniture.js';

export const floor3: FloorManifest = {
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
    rooms: LEVELS as unknown as LegacyRoom[],
};
