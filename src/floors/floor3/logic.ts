/* logic.ts  -  Floor 3's rooms in play order, pure logic only (no three.js, no DOM): what the tests import.
   The scenes that animate them are in rooms/roomN.scene.ts; rooms/index.ts puts the two together for the game. */
import type { RoomLogic } from '../../engine/contract.ts';
import type { Floor3Data } from './data.ts';
import { room1 } from './rooms/room1.logic.ts';
import { room2 } from './rooms/room2.logic.ts';
import { room3 } from './rooms/room3.logic.ts';
import { room4 } from './rooms/room4.logic.ts';
import { room5 } from './rooms/room5.logic.ts';
import { room6 } from './rooms/room6.logic.ts';

export const rooms: readonly RoomLogic<Floor3Data>[] = [room1, room2, room3, room4, room5, room6];
export { type Floor3Data, roomData } from './data.ts';
