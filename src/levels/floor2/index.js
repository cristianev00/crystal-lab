/* index.js  -  floor 2 of the escape room, the clock tower: five loop rooms from easy to hard, and a bonus.
   Each level asks a little more: 1 fix one line · 2 fix two things · 3 change all three parts of a for ·
   4 write one line in an empty loop · 5 write two lines · bonus: write an if.
   (The files keep their first numbers, which match blender/rooms/roomN.py; this list sets the order.) */
import room1 from './room1.js';
import room2 from './room2.js';
import room3 from './room3.js';
import room4 from './room4.js';
import room5 from './room5.js';
import room6 from './room6.js';

export const LEVELS = [room1, room4, room2, room3, room5, room6];
