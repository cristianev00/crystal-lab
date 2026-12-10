/* logic.ts  -  Floor 5's rooms that exist so far, in play order (pure logic only; the scenes and the manifest come
   later). Only room 4, the pilot, is built; rooms 1-3, 5 and the bonus are designed (artifacts/floor5-concepts.md). */
import { room4 } from './rooms/room4.logic.ts';

export const rooms = [room4];
export { results, roomData } from './data.ts';
