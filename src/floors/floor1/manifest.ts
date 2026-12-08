/* manifest.ts  -  Floor 1 of the clockmaker's house: a warm-up and five rooms from easy to hard (S01-S02), a bonus.
   The rooms are today's src/levels/level0..6.js, taken as they are (they move here in the room port). */
import type { FloorManifest, LegacyRoom } from '../../engine/contract.ts';
import { LEVELS } from '../../levels/index.js';
import { loadFurniture } from '../../three/furniture.js';

export const floor1: FloorManifest = {
    number: 1,
    slot: 'escape.',
    title: { zh: '密室逃脱 · 钟表匠的房子', en: 'ESCAPE ROOM · FLOOR 1' },
    done: { zh: '第一层通关，下节课继续', en: 'Floor 1 done' },
    look: false,
    hintCost: false,
    keepAcrossReset: ['sound', 'seed'],
    /* the Kenney furniture (src/models), placed by the rooms */
    prepare: [loadFurniture],
    rooms: LEVELS as unknown as LegacyRoom[],
};
