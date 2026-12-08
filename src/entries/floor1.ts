/* floor1.ts  -  the entry of Floor 1's build (vite.config.ts picks it from VITE_FLOOR). */
import { startGame } from '../engine/game.ts';
import { floor1 } from '../floors/floor1/manifest.ts';

startGame(floor1);
