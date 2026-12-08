/* logic.ts  -  Floor 4's six rooms in play order (pure logic only; the scenes come later). */
import { room1 } from './rooms/room1.logic.ts';
import { room2 } from './rooms/room2.logic.ts';
import { room3 } from './rooms/room3.logic.ts';
import { room4 } from './rooms/room4.logic.ts';
import { room5 } from './rooms/room5.logic.ts';
import { room6 } from './rooms/room6.logic.ts';

export const rooms = [room1, room2, room3, room4, room5, room6];
export { roomData } from './data.ts';
