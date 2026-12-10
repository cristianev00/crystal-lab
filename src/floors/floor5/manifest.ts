/* manifest.ts  -  Floor 5, 巩县老宅 the old house in Gongxian: the 孟 manor on 冬至 night, 1936 (structs).
   Rooms are contract rooms (architecture §4): pure logic (rooms/roomN.logic.ts) + a three.js scene
   (rooms/roomN.scene.ts) built from the baked Blender rooms in models/ (engine/assets/bakedRoom.ts).
   Built so far: rooms 1 (门房 the gate house), 2 (账房 the counting house), 3 (祠堂 the ancestral hall) and 4 (下人院
   the servants' courtyard). Room 4's scene is wrapped in withResult (kit/notebook.ts), which writes the solved room's
   result r4 into the clue notebook; rooms 1-3 in withNote (kit/notes123.ts), the same for r1-r3 and room 3's
   世系图 clue. Every room is also wrapped in withRoomLife (below): the night watchman (kit/watchman.ts) keeps the room's
   watch while it is on stage, and the first room the page builds opens with the arrival film and the title card
   (kit/opening.ts). */
import { loadBakedRooms } from '../../engine/assets/bakedRoom.ts';
import type { BuiltRoom, ContractRoom, FloorManifest, RoomScene } from '../../engine/contract.ts';
import { fitTask } from '../floor4/kit/taskFit.ts';
import { type Floor5Data, roomData } from './data.ts';
import { loadArt } from './kit/art.ts';
import { loadBrush } from './kit/brush.ts';
import { fitEditor } from './kit/editorFit.ts';
import { withResult } from './kit/notebook.ts';
import { withNote } from './kit/notes123.ts';
import { openFloor } from './kit/opening.ts';
import { SCARES_KEY } from './kit/scares.ts';
import { startWatchman, watchOfRoom } from './kit/watchman.ts';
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

/* what runs while a room is on stage, around its own scene: the watchman keeps the room's watch from build() until the
   stage clears the room (its stop()); the first room of the page also gets the floor's opening. The scene's own
   play() and verdictMessage are passed through untouched. */
export function withRoomLife(room: number, scene: RoomScene<Floor5Data>): RoomScene<Floor5Data> {
    return {
        ...scene,
        build(ctx, d) {
            const built = scene.build(ctx, d) as BuiltRoom & { stop?(): void };
            const own = built.stop?.bind(built);
            const stopWatchman = startWatchman(watchOfRoom(room));
            const stopOpening = openFloor(ctx.stage as { lowQuality?: boolean } | null);
            built.stop = () => {
                stopOpening();
                stopWatchman();
                own?.();
            };
            return built;
        },
    };
}

const rooms: ContractRoom<Floor5Data>[] = [
    { kind: 'contract', logic: room1, scene: withRoomLife(1, withNote(1, room1Scene)), ambience: 'wind' },
    { kind: 'contract', logic: room2, scene: withRoomLife(2, withNote(2, room2Scene)), ambience: 'house' },
    { kind: 'contract', logic: room3, scene: withRoomLife(3, withNote(3, room3Scene)), ambience: 'house' },
    { kind: 'contract', logic: room4, scene: withRoomLife(4, withResult(4, room4Scene)), ambience: 'wind' },
    { kind: 'contract', logic: room5, scene: withRoomLife(5, withResult(5, room5Scene)), ambience: 'wind' },
    /* the bonus: no notebook wrapper (no result for the notebook; it keeps its verdictMessage for the lock's jams) */
    { kind: 'contract', logic: room6, scene: withRoomLife(6, room6Scene), ambience: 'hall' },
];

export const floor5: FloorManifest<Floor5Data> = {
    number: 5,
    slot: 'escape5.',
    title: { zh: '密室逃脱 · 钟表匠的房子 · 第五层', en: 'ESCAPE ROOM · FLOOR 5' },
    done: { zh: '第五层通关！', en: 'Floor 5 done' },
    look: true,
    hintCost: true,
    /* the 惊吓 switch (kit/scares.ts reads the same key) */
    scares: { key: SCARES_KEY },
    keepAcrossReset: ['sound', 'seed'],
    /* engine/game.ts calls this with pcSeed('escape5.'): #seed=N, else this PC's saved seed */
    data: (seed) => roomData(seed),
    prepare: [() => loadBakedRooms(models), loadArt, fitTask, fitEditor, loadBrush],
    rooms: rooms as unknown as ContractRoom[],
};
