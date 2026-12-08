import { test } from './support/fixtures';
import { CUCKOO_EVERY } from './support/floors';
import {
    expectFreeHints,
    expectFreshStart,
    expectResetAsksFirst,
    expectSixHourReset,
    expectWrongFixesAreNotYet,
    playFloor,
} from './support/flows';

/* Floor 2 (the clock tower, loops) in student mode (no #teacher): five rooms and the cuckoo-clock bonus, played in a real
   Chrome against the single index.html that `pnpm run build:floor2` writes. Each test starts from an empty profile. */

test.use({ floor: 2 });

test('starts from an empty profile with only room 1 unlocked', async ({ game }) => {
    await expectFreshStart(game);
});

test('an untouched starter and a wrong fix give NOT YET or PROBLEM, never a crash, and unlock nothing', async ({
    game,
}) => {
    /* room 1's starter never changes i, so the interpreter stops it after two million steps and points at line 8 (PROBLEM
       IN YOUR CODE, as the golden record says); the wrong fix rings once too few */
    await expectWrongFixesAreNotYet(game, (answer) => answer.replace('i <= times', 'i < times'));
});

test('Reset asks first and then puts the starter back', async ({ game }) => {
    await expectResetAsksFirst(game);
});

test('both hints are free on Floor 2: no dialog opens and no star is charged', async ({ game }) => {
    await expectFreeHints(game);
});

test('plays all six rooms in order, survives a reload half way, and ends with "Floor 2 done"', async ({
    game,
    page,
}) => {
    /* The bonus room's cuckoo number (sing every 3, 4 or 5 minutes) is drawn at random on a new PC. Pin it to the one the
       golden record's "every=4" answer uses, the way the screenshot script does. */
    await page.addInitScript((every) => {
        try {
            if (localStorage.getItem('escape2b.cuckooEvery') === null)
                localStorage.setItem('escape2b.cuckooEvery', String(every));
        } catch {
            /* private window */
        }
    }, CUCKOO_EVERY);
    await playFloor(game);
});

test('starts fresh after 6 hours of not being used, and keeps the sound setting', async ({ game }) => {
    await expectSixHourReset(game);
});
