import { PASSWORDS } from '../../src/floors/floor4/data.ts';
import { clueText } from '../../src/floors/floor4/kit/notebook.ts';
import { charList } from '../../src/floors/floor4/strings.ts';
import { DATA, expect, LOGIC, test } from './support/floor4';
import { playFloor } from './support/flows';
import { htmlText } from './support/golden';

/* Floor 4 (末班车 The last train, strings) in student mode (no #teacher), played in a real Chrome against the single
   index.html that `pnpm run build:floor4` writes. The URL carries #seed=1, so every number and word is roomData(1)'s;
   the plan (titles, starters, answers, hints) comes from the rooms' own logic for that PC (support/floor4.ts). Each test
   starts from an empty profile. */

/** Room 2 has two stars or more, so it is the first room where paying for the second hint shows. */
const PAID_ROOM = 1;

test('starts from an empty profile with only room 1 unlocked', async ({ game, page, plan }) => {
    await game.open();
    await game.expectLocks(0, 0);
    await game.expectRoomShown(0);
    await expect(page).toHaveTitle(plan.title.zh);
    for (const room of plan.rooms) {
        await expect(game.lock(room.index), `the lock button of room ${room.id}`).toHaveText(room.short);
        await expect(game.lock(room.index)).toHaveAttribute('title', room.lockTitle());
    }
    /* student mode: no teacher buttons; Floor 4 has the scares switch */
    await expect(page.locator('#answer')).toBeHidden();
    await expect(page.locator('#clear')).toBeHidden();
    await expect(page.locator('#scares')).toBeVisible();
    game.expectSelfContained();
    game.expectNoProblems();
});

test('an untouched starter and a wrong fix give NOT YET, never a crash, and unlock nothing', async ({ game, plan }) => {
    const room = plan.rooms[0];
    const logic = LOGIC[0];
    await game.open();

    const starter = await game.run();
    expect(starter.kind, `the untouched starter: ${starter.text}`).toBe(room.starterOutcome);
    await game.expectLocks(0, 0);
    await expect(game.nextButton).toHaveCount(0);

    /* each of the room's own near misses (the mistakes a student makes) is NOT YET */
    const misses = (logic.nearMisses ?? []).map((m) => room.answer.replace(m.find(DATA), m.replace(DATA)));
    const wrong = misses.find((src) => src !== room.answer);
    expect(wrong, 'room 1 has a near miss').toBeDefined();
    await game.setCode(wrong as string);
    const verdict = await game.run();
    expect(verdict.kind, `a wrong fix: ${verdict.text}`).toBe('notYet');
    await game.expectLocks(0, 0);
    await expect(game.nextButton).toHaveCount(0);
    game.expectNoProblems();
});

test('the second hint costs a star: "no" keeps it free, "yes" spends it', async ({ game, page, plan }) => {
    const room = plan.rooms[PAID_ROOM];
    await game.open();
    await game.jumpTo(PAID_ROOM);
    await expect(game.hints).toHaveCount(0);
    await page.locator('#hint').click();
    await expect(game.hints).toHaveCount(1);
    await expect(game.hints.nth(0)).toContainText(htmlText(room.hints[0].zh));
    await expect(game.hints.nth(0)).not.toContainText('★');

    const asked = await game.withDialog('dismiss', () => page.locator('#hint').click());
    expect(asked).toContain('第二个提示要花掉 1 颗星');
    await expect(game.hints).toHaveCount(1);
    expect(await game.stored('paidHints'), 'nothing was paid').toBeNull();

    await game.withDialog('accept', () => page.locator('#hint').click());
    await expect(game.hints).toHaveCount(2);
    await expect(game.hints.nth(1)).toContainText(/−1\s*★/);
    await expect(game.hints.nth(1)).toContainText(htmlText(room.hints[1].zh));
    await expect(page.locator('#hint'), 'there is no third hint').toBeDisabled();
    expect(await game.stored('paidHints')).toEqual([room.id]);
    game.expectNoProblems();
});

test('a clue found in a room is written into the notebook, room by room, and kept', async ({ game }) => {
    /* the lines the rooms' own clue spots send (kit/notebook.ts), with this PC's numbers; sent as the same event, so this
       does not test 3D picking */
    const rateCard = clueText(2, DATA) as { zh: string; en: string };
    const scratch = clueText(3, DATA) as { zh: string; en: string };
    expect(rateCard.zh).toContain(`¥${DATA.room2.price}`);

    await game.open();
    await game.jumpTo(1);
    await expect(game.cluebook).toHaveText('');
    await game.clueFound(rateCard);
    await expect(game.cluebook).toHaveClass(/\bon\b/);
    await expect(game.cluebook).toContainText(rateCard.zh);
    await expect(game.cluebook).toContainText(rateCard.en);

    await game.jumpTo(2);
    await expect(game.cluebook).toHaveText('');
    await game.clueFound(scratch);
    await expect(game.cluebook).toContainText(scratch.zh);

    await game.reload();
    await game.jumpTo(1);
    await expect(game.cluebook).toContainText(rateCard.en);
    await game.jumpTo(2);
    await expect(game.cluebook).toContainText(scratch.en);
    game.expectNoProblems();
});

test('the whole floor: rooms unlock in order, each answer solves its room, results reach the notebook, the bonus gate and the ending', async ({
    game,
    page,
}) => {
    const word = DATA.room6.word;
    const other = PASSWORDS.find((p) => p.word !== word && p.word[0] !== word[0])?.word as string;
    await playFloor(game, {
        beforeSolve: async (room) => {
            if (!room.bonus) return;
            /* every room's result is in its notebook line by now (the codebook needs them) */
            for (const r of [1, 2, 3, 4, 5]) {
                await game.jumpTo(r - 1);
                await expect(game.cluebook, `room ${r}'s result`).toContainText(`r${r} = ${DATA.room6.results[r - 1]}`);
            }
            await game.jumpTo(room.index);
            /* one wrong password with a working same(): NOT YET, the flaps that spun back are named */
            await game.setCode(room.answer.replace(charList(word), charList(other)));
            const wrong = await game.run();
            expect(wrong.kind, wrong.text).toBe('notYet');
            expect(wrong.text).toContain('闸门不认这个词');
            expect(wrong.text).toMatch(/Flap 1\b/);
            expect(await game.stored('gate')).toMatchObject({ wrong: 1, locks: 0 });
        },
        afterSolved: async (room, verdict) => {
            if (!room.bonus) return;
            expect(verdict.text).toContain(word);
            const ending = page.locator('#scene .f4-ending');
            await expect(ending, 'the ending text').toBeVisible();
            await expect(ending).toContainText('钟走到了 00:00。末班车进站了。');
            await expect(ending).toContainText(`他留下的词是「${word}」`);
            await expect(ending).toContainText(DATA.room6.meaning.en);
            await expect(ending).toContainText('第四层通关！');
            expect(await game.stored('gate')).toMatchObject({ wrong: 0 });
        },
    });
});
