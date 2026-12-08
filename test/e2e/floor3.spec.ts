import { expect, test } from './support/fixtures';
import {
    expectFreshStart,
    expectResetAsksFirst,
    expectSixHourReset,
    expectWrongFixesAreNotYet,
    playFloor,
} from './support/flows';
import type { Game } from './support/game';
import { htmlText, type RoomPlan } from './support/golden';

/* Floor 3 (the singer's music room, arrays) in student mode (no #teacher), played in a real Chrome against the single
   index.html that `pnpm run build:floor3` writes. The URL carries #seed=1, so every number in every room is the one in
   test/golden/floor3.json (the golden record's PC "1"). Each test starts from an empty profile. */

test.use({ floor: 3 });

/** The second room has two stars, so it is the first one where paying for a hint shows. */
const PAID_ROOM = 1;

/** Take the first hint (free), say "no" to the second (nothing changes), then say "yes" (a star is spent). */
async function takeTheSecondHintAndPay(game: Game, room: RoomPlan): Promise<void> {
    const { page } = game;
    await expect(game.hints).toHaveCount(0);

    /* the first hint is free: no dialog */
    await page.locator('#hint').click();
    await expect(game.hints).toHaveCount(1);
    await expect(game.hints.nth(0)).toContainText('HINT 1');
    await expect(game.hints.nth(0)).toContainText(htmlText(room.hints[0].zh));
    await expect(game.hints.nth(0)).not.toContainText('★');

    /* the second one asks first; "no" shows nothing and spends nothing */
    const asked = await game.withDialog('dismiss', () => page.locator('#hint').click());
    expect(asked).toContain('第二个提示要花掉 1 颗星');
    expect(asked).toContain('The second hint costs 1 star');
    await expect(game.hints).toHaveCount(1);
    await expect(page.locator('#hint')).toBeEnabled();
    expect(await game.stored('paidHints'), 'nothing was paid').toBeNull();

    /* "yes" shows it, marks it with its cost, and the room is remembered as paid */
    await game.withDialog('accept', () => page.locator('#hint').click());
    await expect(game.hints).toHaveCount(2);
    await expect(game.hints.nth(1)).toContainText('HINT 2');
    await expect(game.hints.nth(1)).toContainText(/−1\s*★/);
    await expect(game.hints.nth(1)).toContainText(htmlText(room.hints[1].zh));
    await expect(page.locator('#hint'), 'there is no third hint').toBeDisabled();
    expect(await game.stored('paidHints')).toEqual([room.id]);
}

test('starts from an empty profile with only room 1 unlocked', async ({ game }) => {
    await expectFreshStart(game);
});

test('the scares switch turns the frights off and the choice is kept', async ({ game, page }) => {
    await game.open();
    const scares = page.locator('#scares');
    await expect(scares).toHaveText('惊吓 开');
    await scares.click();
    await expect(scares).toHaveText('惊吓 关');
    expect(await page.evaluate(() => localStorage.getItem('escape3.scares'))).toBe('off');
    await game.reload();
    await expect(scares).toHaveText('惊吓 关');
    await scares.click();
    await expect(scares).toHaveText('惊吓 开');
    expect(await page.evaluate(() => localStorage.getItem('escape3.scares'))).toBe('on');
    game.expectNoProblems();
});

test('an untouched starter and a wrong fix give NOT YET, never a crash, and unlock nothing', async ({ game }) => {
    /* the starter returns notes[1]; the wrong fix returns the last note */
    await expectWrongFixesAreNotYet(game, (answer) => answer.replace('return notes[0];', 'return notes[n - 1];'));
});

test('Reset asks first and then puts the starter back', async ({ game }) => {
    await expectResetAsksFirst(game);
});

test('the second hint costs a star: "no" keeps it free, "yes" spends it', async ({ game, plan }) => {
    await game.open();
    await game.jumpTo(PAID_ROOM);
    await takeTheSecondHintAndPay(game, plan.rooms[PAID_ROOM]);
    game.expectNoProblems();
});

test('a clue found in a room is written into the notebook, room by room, and kept', async ({ game, plan }) => {
    /* The two clues are what the game's own clue spots send in room 2 (the song card) and room 3 (the fallen stub), with
       this PC's numbers. They are sent as events: this does not test 3D picking (clicking the card in the room). */
    const { start } = plan.pc?.room2 ?? { start: NaN };
    const { stub } = plan.pc?.room3 ?? { stub: NaN };
    const songCard = { zh: `曲谱卡：从 pins[${start}] 开始`, en: `song card: start at pins[${start}]` };
    const fallenStub = { zh: `掉下的票根：${stub} 张`, en: `the fallen stub: ${stub} tickets` };

    await game.open();
    await game.jumpTo(1);
    await expect(game.cluebook).toHaveText('');
    await expect(game.cluebook).not.toHaveClass(/\bon\b/);

    await game.clueFound(songCard);
    await expect(game.cluebook).toHaveClass(/\bon\b/);
    await expect(game.cluebook).toContainText('clue found');
    await expect(game.cluebook).toContainText(songCard.zh);
    await expect(game.cluebook).toContainText(songCard.en);

    /* another room has found nothing yet; its own clue goes to its own notebook */
    await game.jumpTo(2);
    await expect(game.cluebook).toHaveText('');
    await game.clueFound(fallenStub);
    await expect(game.cluebook).toContainText(fallenStub.zh);
    await game.jumpTo(1);
    await expect(game.cluebook).toContainText(songCard.zh);
    await expect(game.cluebook).not.toContainText(fallenStub.zh);

    /* the notebook is saved with the progress: after a reload both rooms still have their clue */
    await game.reload();
    await game.jumpTo(1);
    await expect(game.cluebook).toContainText(songCard.en);
    await game.jumpTo(2);
    await expect(game.cluebook).toContainText(fallenStub.en);
    game.expectNoProblems();
});

test('the bonus programme is locked behind a riddle, and says so until the riddle is solved', async ({
    game,
    plan,
}) => {
    const room = plan.rooms[5];
    /* sing() is right; programme in main is still the starter's zeros */
    const singOnly = room.answer.replace(/(int programme\[5\] = )\{[^}]*\}/, '$1{0, 0, 0, 0, 0}');
    expect(singOnly, 'the zeros are in').not.toBe(room.answer);

    await game.open();
    await game.jumpTo(5);
    expect(await game.riddleIsOpen(), 'a new PC has not solved the riddle').toBe(false);
    await game.setCode(singOnly);
    const hidden = await game.run();
    expect(hidden.kind, hidden.text).toBe('notYet');
    expect(hidden.text, 'the message points at the riddle').toMatch(/riddle/i);
    expect(hidden.text).not.toMatch(/copy/i);

    /* Run took the characters off the curtain (the number rows replace them); walking into the room again puts them back */
    await game.jumpTo(5);
    await game.solveRiddle();
    expect(await game.riddleIsOpen()).toBe(true);
    expect(await game.stored('riddle'), 'the solved riddle is saved').toBe(plan.pc?.room6.riddle);
    /* the programme card is readable now, but only the numbers of solved rooms show, and no room is solved here */
    await expect(game.cluebook).toContainText('{?, ?, ?, ?, ?}');

    const open = await game.run();
    expect(open.kind, open.text).toBe('notYet');
    expect(open.text, 'the message now asks to copy the numbers').toMatch(/copy/i);
    expect(open.text).not.toMatch(/riddle/i);

    /* it stays solved */
    await game.reload();
    await game.jumpTo(5);
    expect(await game.riddleIsOpen()).toBe(true);
    game.expectNoProblems();
});

test('plays all six rooms in order, pays for a hint, solves the riddle, and ends with "Floor 3 done"', async ({
    game,
    plan,
}) => {
    const lastRoom = plan.rooms.length - 1;
    const programme = (plan.pc?.room6.programme ?? []).join(', ');
    await playFloor(game, {
        /* the room where a hint was paid for earns one star less */
        earnedStars: (room) => (room.index === PAID_ROOM ? Math.max(1, room.stars - 1) : room.stars),
        beforeSolve: async (room) => {
            if (room.index === PAID_ROOM) await takeTheSecondHintAndPay(game, room);
            if (room.index === lastRoom) {
                /* all five rooms are solved, so the programme shows every number once the riddle is solved */
                expect(await game.riddleIsOpen(), 'the riddle starts closed').toBe(false);
                await game.solveRiddle();
                expect(await game.riddleIsOpen()).toBe(true);
                await expect(game.cluebook).toContainText(`节目单：{${programme}}`);
                await expect(game.cluebook).toContainText(`the programme: {${programme}}`);
            }
        },
        afterSolved: async (room, verdict) => {
            if (room.index !== lastRoom) return;
            const character = await game.riddleAnswer();
            expect(verdict.text, 'the ending names the character that was the answer').toContain(`「${character}」`);
            expect(verdict.text).toContain('第三层通关！');
            expect(verdict.text).toMatch(/Floor 3 is done/);
        },
    });
});

test('starts fresh after 6 hours of not being used, and keeps the sound setting', async ({ game }) => {
    await expectSixHourReset(game);
});
