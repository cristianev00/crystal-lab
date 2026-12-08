/* index.ts  -  Floor 3's ported rooms: each room's logic (rooms/roomN.logic.ts) and scene (rooms/roomN.scene.ts) in one
   ContractRoom, in play order. Every room of the floor plays in the music hall ('hall' ambience). */
import type { ContractRoom, RoomLogic, RoomScene } from '../../../engine/contract.ts';
import type { Floor3Data } from '../data.ts';
import { room1 } from './room1.logic.ts';
import { room1Scene } from './room1.scene.ts';
import { room2 } from './room2.logic.ts';
import { room2Scene } from './room2.scene.ts';
import { room3 } from './room3.logic.ts';
import { room3Scene } from './room3.scene.ts';
import { room4 } from './room4.logic.ts';
import { room4Scene } from './room4.scene.ts';
import { room5 } from './room5.logic.ts';
import { room5Scene } from './room5.scene.ts';
import { room6 } from './room6.logic.ts';
import { room6Scene } from './room6.scene.ts';

/* the engine's rooms are typed for any floor's data (`unknown`); this floor's data is Floor3Data */
const hall = (logic: RoomLogic<Floor3Data>, scene: RoomScene<Floor3Data>): ContractRoom =>
    ({ kind: 'contract', logic, scene, ambience: 'hall' }) as unknown as ContractRoom;

export const contractRooms: ContractRoom[] = [
    hall(room1, room1Scene),
    hall(room2, room2Scene),
    hall(room3, room3Scene),
    hall(room4, room4Scene),
    hall(room5, room5Scene),
    hall(room6, room6Scene),
];
