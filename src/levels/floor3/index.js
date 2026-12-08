/* index.js  -  floor 3 of the escape room, the singer's music room: five array rooms from easy to hard, and a bonus.
   Each level asks a little more: 1 fix one number (index 0) · 2 fix the loop bounds (0 to n-1) · 3 write one line
   (add up) · 4 write an if (the biggest) · 5 write an if (count matches) · bonus: write the whole loop (backwards). */
import room1 from './room1.js';
import room2 from './room2.js';
import room3 from './room3.js';
import room4 from './room4.js';
import room5 from './room5.js';
import room6 from './room6.js';

export const LEVELS = [room1, room2, room3, room4, room5, room6];
