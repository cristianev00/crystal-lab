/* floor4.ts  -  the entry of Floor 4's build (vite.config.js picks it from VITE_FLOOR). */
import { startGame } from '../engine/game.ts';
import { floor4 } from '../floors/floor4/manifest.ts';

startGame(floor4);
