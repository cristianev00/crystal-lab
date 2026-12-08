/* floor3.ts  -  the entry of Floor 3's build (vite.config.ts picks it from VITE_FLOOR). */
import { startGame } from '../engine/game.ts';
import { floor3 } from '../floors/floor3/manifest.ts';

startGame(floor3);
