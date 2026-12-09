import { expect, test } from './support/floor4';
import type { Game } from './support/game';

/* Floor 4's glint (kit/glint.ts): what you can click catches the light now and then. Student mode (no #teacher), read
   through window.__F4_GLINT__ (every glint of the room: name, whether it may glint, its brightness now). The rate card
   in room 2 glints from the start; room 5's notice is a hunt: nothing before HUNT seconds in the room, until a hint is
   opened. */

interface GlintInfo {
    name: string;
    eligible: boolean;
    level: number;
    sprite: boolean;
}

async function glint(game: Game, name: string): Promise<GlintInfo | undefined> {
    return game.page.evaluate((n) => {
        const q = (window as unknown as { __F4_GLINT__?: { list(): GlintInfo[] } }).__F4_GLINT__;
        return q?.list().find((g) => g.name === n);
    }, name);
}

/* the room's arrival cut short: the glints wait for it */
const skipArrival = (game: Game) =>
    game.page.evaluate(() => (window as unknown as { __F4_CINEMA__?: { skip(): void } }).__F4_CINEMA__?.skip());

test('a glint shows on the rate card; the hidden notice has none until a hint is open', async ({ game, page }) => {
    await game.open();
    await game.jumpTo(1);
    await skipArrival(game);
    /* every 6-9 s, the first within 9.6 s: a bloom is seen within 15 s */
    await expect
        .poll(async () => (await glint(game, 'clue_ratecard_hit'))?.level ?? 0, { timeout: 15_000, intervals: [50] })
        .toBeGreaterThan(0.5);

    await game.jumpTo(4);
    await skipArrival(game);
    const before = await glint(game, 'clue_notice_hit');
    expect(before, 'room 5 has its notice').toBeDefined();
    /* a few seconds in, far short of HUNT: nothing at all */
    for (let k = 0; k < 20; k++) {
        const g = await glint(game, 'clue_notice_hit');
        expect(g?.eligible, 'not yet a glint').toBe(false);
        expect(g?.sprite).toBe(false);
        await page.waitForTimeout(100);
    }
    await page.locator('#hint').click();
    await expect(game.hints).toHaveCount(1);
    await expect.poll(async () => (await glint(game, 'clue_notice_hit'))?.eligible).toBe(true);
    await expect
        .poll(async () => (await glint(game, 'clue_notice_hit'))?.level ?? 0, { timeout: 15_000, intervals: [50] })
        .toBeGreaterThan(0.5);
    game.expectNoProblems();
});
