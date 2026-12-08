/* floor2.ts  -  the entry of Floor 2's build (vite.config.ts picks it from VITE_FLOOR). */
import { startGame } from '../engine/game.ts';
import { floor2 } from '../floors/floor2/manifest.ts';

startGame(floor2);
