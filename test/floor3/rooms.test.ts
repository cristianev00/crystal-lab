import { roomData, rooms } from '../../src/floors/floor3/logic.ts';
import { seedSuite } from '../harness/seedSuite';

/* Floor 3's rooms, each through its own check(), over 80 PCs: the generic suite of test/harness/seedSuite.ts. */
seedSuite({ name: 'Floor 3', rooms, data: roomData });
