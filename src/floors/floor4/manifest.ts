/* manifest.ts  -  Floor 4, 末班车 The last train: an empty 1990s station hall at 23:59. Strings.
   Rooms are contract rooms (architecture §4): pure logic (rooms/roomN.logic.ts) + a three.js scene
   (rooms/roomN.scene.ts) built from the baked Blender rooms in models/ (engine/assets/bakedRoom.ts).
   All six rooms are playable; every scene is wrapped in withResult (kit/notebook.ts), which writes a solved room's
   result into the clue notebook for the bonus room's codebook. */
import { loadBakedRooms } from '../../engine/assets/bakedRoom.ts';
import type { ContractRoom, FloorManifest } from '../../engine/contract.ts';
import { type Floor4Data, roomData } from './data.ts';
import { loadArt } from './kit/art.ts';
import { withResult } from './kit/notebook.ts';
import { SCARES_KEY } from './kit/scares.ts';
import { fitTask } from './kit/taskFit.ts';
import { room1 } from './rooms/room1.logic.ts';
import { room1Scene } from './rooms/room1.scene.ts';
import { room2 } from './rooms/room2.logic.ts';
import { room2Scene } from './rooms/room2.scene.ts';
import { room3 } from './rooms/room3.logic.ts';
import { room3Scene } from './rooms/room3.scene.ts';
import { room4 } from './rooms/room4.logic.ts';
import { room4Scene } from './rooms/room4.scene.ts';
import { room5 } from './rooms/room5.logic.ts';
import { room5Scene } from './rooms/room5.scene.ts';
import { room6 } from './rooms/room6.logic.ts';
import { room6Scene } from './rooms/room6.scene.ts';

/* every room GLB of the floor, inlined into the single HTML file by the build */
const models = import.meta.glob<string>('./models/*.glb', { eager: true, query: '?url', import: 'default' });

const rooms: ContractRoom<Floor4Data>[] = [
    { kind: 'contract', logic: room1, scene: withResult(1, room1Scene), ambience: 'station' },
    { kind: 'contract', logic: room2, scene: withResult(2, room2Scene), ambience: 'station' },
    { kind: 'contract', logic: room3, scene: withResult(3, room3Scene), ambience: 'station' },
    { kind: 'contract', logic: room4, scene: withResult(4, room4Scene), ambience: 'station' },
    { kind: 'contract', logic: room5, scene: withResult(5, room5Scene), ambience: 'station' },
    { kind: 'contract', logic: room6, scene: withResult(6, room6Scene), ambience: 'station' },
];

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
    prepare: [() => loadBakedRooms(models), loadArt, fitTask],
    rooms: rooms as unknown as ContractRoom[],
};
