/* floors.js  -  which floor of the house this build plays.
   `vite build` makes Floor 1; `VITE_FLOOR=2 vite build` makes Floor 2 (loops); `VITE_FLOOR=3 vite build` makes Floor 3 (arrays).
   Each floor keeps its own saved progress, so both files can be used on the same PC. */
import { LEVELS as FLOOR1 } from './index.js';
import { LEVELS as FLOOR2 } from './floor2/index.js';
import { loadAssets } from './floor2/assets.js';
import { LEVELS as FLOOR3 } from './floor3/index.js';
import { loadAssets as loadAssets3 } from './floor3/assets.js';

const two = import.meta.env.VITE_FLOOR === '2';
const three = import.meta.env.VITE_FLOOR === '3';

export const LEVELS = three ? FLOOR3 : two ? FLOOR2 : FLOOR1;

export const FLOOR = three
    ? {
        number: 3,
        store: 'escape3.',
        title: { zh: '密室逃脱 · 钟表匠的房子 · 第三层', en: 'ESCAPE ROOM · FLOOR 3' },
        done: { zh: '第三层通关！', en: 'Floor 3 done' },
        prepare: loadAssets3,
    }
    : two
    ? {
        number: 2,
        store: 'escape2b.',          /* new slot: the rooms were put in a new order, old saved code would land in the wrong room */
        title: { zh: '密室逃脱 · 钟表匠的房子 · 第二层', en: 'ESCAPE ROOM · FLOOR 2' },
        done: { zh: '第二层通关！', en: 'Floor 2 done' },
        prepare: loadAssets,
    }
    : {
        number: 1,
        store: 'escape.',
        title: { zh: '密室逃脱 · 钟表匠的房子', en: 'ESCAPE ROOM · FLOOR 1' },
        done: { zh: '第一层通关，下节课继续', en: 'Floor 1 done' },
    };
