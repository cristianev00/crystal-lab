import { test as base } from '@playwright/test';
import { type StaticServer, serveStatic } from '../../../scripts/golden/static-server';
import { FLOORS, type FloorNumber } from './floors';
import { Game } from './game';
import { type FloorPlan, planFor } from './golden';

/* One `test` for every spec. A spec picks its floor with `test.use({ floor: 3 })` and gets:
     server   a tiny static server on 127.0.0.1 (never "localhost") for that floor's build, on a free port, so two runs
              of the suite on one machine (two worktrees, say) never meet on a port
     baseURL  that server's address, so page.goto('/') is the floor
     plan     the rooms of the floor as the golden record describes them
     game     the page, wrapped (support/game.ts). It starts from an empty profile (Playwright gives every test a fresh
              browser context) and, when the test passed, checks at the end that nothing logged an error. */

interface Fixtures {
    floor: FloorNumber;
    server: StaticServer;
    plan: FloorPlan;
    game: Game;
}

export const test = base.extend<Fixtures>({
    floor: [1, { option: true }],

    server: async ({ floor }, use) => {
        const server = await serveStatic(FLOORS[floor].dir);
        await use(server);
        await server.close();
    },

    baseURL: async ({ server }, use) => {
        await use(server.origin);
    },

    plan: async ({ floor }, use) => {
        await use(planFor(floor));
    },

    game: async ({ page, floor, plan, server }, use, testInfo) => {
        const game = new Game(page, FLOORS[floor], plan, server.origin);
        await use(game);
        if (testInfo.status === testInfo.expectedStatus) game.expectNoProblems();
    },
});

export { expect } from '@playwright/test';
