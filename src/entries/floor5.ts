/* floor5.ts  -  the entry of Floor 5's build (vite.config.js picks it from VITE_FLOOR). */
import { startGame } from '../engine/game.ts';
import { floor5 } from '../floors/floor5/manifest.ts';

startGame(floor5);
