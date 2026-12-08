/* manifest.ts  -  Floor 4, 末班车 The last train: an empty 1990s station hall at 23:59. Strings.
   Rooms are contract rooms (architecture §4): pure logic (rooms/roomN.logic.ts) + a three.js scene
   (rooms/roomN.scene.ts) built from the baked Blender rooms in models/ (engine/assets/bakedRoom.ts).
   Only room 1 is playable so far; the other five follow once room 1 is reviewed. */
import { loadBakedRooms } from '../../engine/assets/bakedRoom.ts';
import type { ContractRoom, FloorManifest } from '../../engine/contract.ts';
import { type Floor4Data, roomData } from './data.ts';
import { SCARES_KEY } from './kit/scares.ts';
import { room1 } from './rooms/room1.logic.ts';
import { room1Scene } from './rooms/room1.scene.ts';

/* every room GLB of the floor, inlined into the single HTML file by the build */
const models = import.meta.glob<string>('./models/*.glb', { eager: true, query: '?url', import: 'default' });

const rooms: ContractRoom<Floor4Data>[] = [{ kind: 'contract', logic: room1, scene: room1Scene, ambience: 'station' }];

export const floor4: FloorManifest<Floor4Data> = {
    number: 4,
    slot: 'escape4.',
    title: { zh: '密室逃脱 · 钟表匠的房子 · 第四层', en: 'ESCAPE ROOM · FLOOR 4' },
    done: { zh: '第四层通关！', en: 'Floor 4 done' },
    look: true,
    hintCost: true,
    /* the 惊吓 switch (kit/scares.ts reads the same key); like Floor 3 it is not kept across the 6-hour fresh start */
    scares: { key: SCARES_KEY },
    keepAcrossReset: ['sound', 'seed'],
    /* engine/game.ts calls this with pcSeed('escape4.'): #seed=N, else this PC's saved seed */
    data: (seed) => roomData(seed),
    prepare: [() => loadBakedRooms(models)],
    rooms: rooms as unknown as ContractRoom[],
};
