import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from './support/fixtures';
import { FLOORS, type FloorNumber } from './support/floors';
import { Game } from './support/game';

/* The floors are meant to be opened by double-click, offline, from a USB stick: one index.html, no server. Each build is
   opened from file:// (the same folders the other specs serve over http) and has to start cleanly and keep progress. */

for (const floor of [1, 2, 3] as FloorNumber[]) {
    test.describe(`Floor ${floor}`, () => {
        test.use({ floor });

        test('opens from file:// with no console errors, asks for nothing but itself, and saves where you are', async ({
            page,
            plan,
        }) => {
            const def = FLOORS[floor];
            expect(fs.readdirSync(def.dir), `the files in ${path.basename(def.dir)}`).toEqual(['index.html']);

            const documentUrl = pathToFileURL(path.join(def.dir, 'index.html')).href;
            const game = new Game(page, def, plan, pathToFileURL(def.dir).href);
            await game.open(`${documentUrl}${def.hash}`);
            await game.expectLocks(0, 0);
            await game.expectRoomShown(0);

            /* localStorage works from a file: the game wrote where the student is, and it is still there after a reload */
            expect(await game.stored('level'), 'the saved room').toBe(plan.rooms[0].id);
            await game.reload();
            await game.expectLocks(0, 0);
            expect(await game.stored('level')).toBe(plan.rooms[0].id);

            /* the list must hold the page itself, or "nothing else was asked for" would be true of an empty list */
            expect(game.requests, 'the page itself was requested').toContain(documentUrl);
            const asked = game.requests.filter(
                (url) => !url.startsWith('data:') && !url.startsWith('blob:') && url !== documentUrl,
            );
            expect(asked, 'requests other than the file itself').toEqual([]);
            game.expectNoProblems();
        });
    });
}
