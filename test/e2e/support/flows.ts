import { expect, test } from './fixtures';
import type { Game, Verdict } from './game';
import { htmlText, type RoomPlan } from './golden';

/* The journeys all three floors share. A floor's spec calls these with its own particulars (the wrong fix to try, what
   to do on the way through the rooms) and adds the things only that floor has. */

/** A new PC: only the first room is unlocked, the teacher's buttons are not there, and the page is one file. */
export async function expectFreshStart(game: Game): Promise<void> {
    const { page, plan } = game;
    await game.open();
    await game.expectLocks(0, 0);
    await game.expectRoomShown(0);
    await expect(page).toHaveTitle(plan.title.zh);
    await expect(page.locator('.brand .zh')).toHaveText(plan.title.zh);
    await expect(page.locator('.brand .en')).toHaveText(plan.title.en);
    for (const room of plan.rooms) {
        await expect(game.lock(room.index), `the lock button of room ${room.id}`).toHaveText(room.short);
        await expect(game.lock(room.index)).toHaveAttribute('title', room.lockTitle());
    }
    /* student mode: no teacher buttons; the scares switch exists on Floor 3 only */
    await expect(page.locator('#answer')).toBeHidden();
    await expect(page.locator('#clear')).toBeHidden();
    if (plan.number === 3) await expect(page.locator('#scares')).toBeVisible();
    else await expect(page.locator('#scares')).toBeHidden();
    await expect(page.locator('#log .idle')).toBeVisible();
    game.expectSelfContained();
    game.expectNoProblems();
}

/**
 * Room 1 with a wrong program is never a crash and never opens the next room: the untouched starter gives what the
 * golden record says it gives (NOT YET, or PROBLEM IN YOUR CODE for a starter that loops for ever), a wrong fix gives
 * NOT YET, and a program that does not compile gives PROBLEM IN YOUR CODE with the line marked in the editor.
 */
export async function expectWrongFixesAreNotYet(game: Game, wrongFix: (answer: string) => string): Promise<void> {
    const room = game.plan.rooms[0];
    await game.open();

    const starter = await game.run();
    const expected = { notYet: 'notYet', problem: 'problem' }[room.starterOutcome as 'notYet' | 'problem'];
    expect(expected, `the golden record says the starter of room ${room.id} is ${room.starterOutcome}`).toBeDefined();
    expect(starter.kind, `the untouched starter: ${starter.text}`).toBe(expected);
    if (room.starterProblemLine !== null) {
        expect(starter.text).toContain(`Line ${room.starterProblemLine}`);
        await expect(game.page.locator('#code .cm-problem-line')).toHaveCount(1);
    }
    await game.expectLocks(0, 0);
    await expect(game.nextButton).toHaveCount(0);

    const wrongCode = wrongFix(room.answer);
    expect(wrongCode, 'the wrong fix must differ from the answer').not.toBe(room.answer);
    await game.setCode(wrongCode);
    const wrong = await game.run();
    expect(wrong.kind, `a wrong fix: ${wrong.text}`).toBe('notYet');
    await game.expectLocks(0, 0);
    await expect(game.nextButton).toHaveCount(0);

    await game.setCode(room.answer.replace('return 0;', 'return 0'));
    const broken = await game.run();
    expect(broken.kind, `a missing semicolon: ${broken.text}`).toBe('problem');
    expect(broken.text).toMatch(/Line \d+/);
    await expect(game.page.locator('#code .cm-problem-line')).toHaveCount(1);
    await game.expectLocks(0, 0);
    game.expectNoProblems();
}

/** Reset asks first; "no" changes nothing, "yes" brings the starter back and clears the result. */
export async function expectResetAsksFirst(game: Game): Promise<void> {
    const { page } = game;
    const room = game.plan.rooms[0];
    await game.open();
    const edited = `${room.starter}// my change\n`;
    await game.setCode(edited);
    await game.run();

    const asked = await game.withDialog('dismiss', () => page.locator('#reset').click());
    expect(asked).toContain('Put back the starting code for this level?');
    await expect.poll(() => game.editorText()).toBe(edited);

    await game.withDialog('accept', () => page.locator('#reset').click());
    await game.expectRoomShown(0);
    await expect(page.locator('#log .idle')).toBeVisible();
    game.expectNoProblems();
}

/** Floors 1 and 2: both hints are free. (Floor 3's second hint costs a star and has its own test.) */
export async function expectFreeHints(game: Game): Promise<void> {
    const { page } = game;
    const room = game.plan.rooms[0];
    await game.open();
    await expect(game.hints).toHaveCount(0);
    for (const [i, hint] of room.hints.entries()) {
        await page.locator('#hint').click();
        await expect(game.hints).toHaveCount(i + 1);
        await expect(game.hints.nth(i)).toContainText(`HINT ${i + 1}`);
        await expect(game.hints.nth(i)).toContainText(htmlText(hint.zh));
        await expect(game.hints.nth(i)).not.toContainText('★');
    }
    await expect(page.locator('#hint'), 'there is no third hint').toBeDisabled();
    game.expectNoProblems(); /* includes: no confirm() dialog was opened */
}

/** A shared PC starts fresh after 6 hours without use; the sound setting is the one thing it keeps. */
export async function expectSixHourReset(game: Game): Promise<void> {
    const { page } = game;
    await game.open();
    await page.locator('#sound').click();
    await expect(page.locator('#sound')).toHaveText('声音 关');

    await game.setCode(game.plan.rooms[0].answer);
    expect((await game.run()).kind).toBe('solved');
    await game.expectLocks(1, 0);

    /* an hour later nothing changes ... */
    await game.setLastUsedHoursAgo(1);
    await game.reload();
    await game.expectLocks(1, 0);

    /* ... but after 6 hours the PC is wiped for the next class (the sound setting is not) */
    await game.setLastUsedHoursAgo(7);
    await game.reload();
    await game.expectLocks(0, 0);
    await game.expectRoomShown(0);
    expect(await game.stored('solved')).toBeNull();
    await expect(page.locator('#sound')).toHaveText('声音 关');
    game.expectNoProblems();
}

export interface PlayHooks {
    /** The student stands in the room and has not solved it yet (the editor shows the starter, or the draft). */
    beforeSolve?: (room: RoomPlan) => Promise<void>;
    /** The room is solved: its SOLVED verdict, before the student walks on. */
    afterSolved?: (room: RoomPlan, verdict: Verdict) => Promise<void>;
    /** Stars the room's SOLVED verdict and lock tooltip show on a floor that charges stars. Default: all of the room's. */
    earnedStars?: (room: RoomPlan) => number;
    /** Extra checks right after the page was reloaded in the middle of the floor. */
    afterReload?: () => Promise<void>;
}

/** The room after which the page is reloaded (0-based): the third room is solved and the student is in the fourth. */
const RELOAD_AFTER = 2;

/**
 * The whole floor: each room's lock state, answer, SOLVED verdict, next-room button, in order, with a reload half way
 * that must keep the solved rooms unlocked and the code the student typed. Ends on the last room's "floor done" button.
 */
export async function playFloor(game: Game, hooks: PlayHooks = {}): Promise<void> {
    const { plan } = game;
    const last = plan.rooms.length - 1;
    /* what the editor holds when the student walks into a room: its starter, unless a step below typed something */
    const editorAtEntry = new Map<number, string>();
    const earned = (room: RoomPlan) => (game.chargesStars ? (hooks.earnedStars?.(room) ?? room.stars) : undefined);
    await game.open();

    for (const room of plan.rooms) {
        await test.step(`room ${room.id}: ${room.title.en}`, async () => {
            /* rooms 0..index-1 are solved, this one is open and current, the rest are locked */
            await game.expectLocks(room.index, room.index);
            await game.expectRoomShown(room.index, editorAtEntry.get(room.index));
            await hooks.beforeSolve?.(room);

            await game.setCode(room.answer);
            const verdict = await game.run();
            expect(verdict.kind, `${room.title.en}: ${verdict.text}`).toBe('solved');
            const stars = earned(room);
            if (stars === undefined) expect(verdict.head, 'this floor charges no stars').not.toContain('★');
            else expect(verdict.head).toContain('★'.repeat(stars) + '☆'.repeat(room.stars - stars));

            await game.expectLocks(room.index + 1, room.index);
            await expect(game.lock(room.index)).toHaveAttribute('title', room.lockTitle(stars));
            await game.expectNextButton(room.index);
            await hooks.afterSolved?.(room, verdict);
            if (room.index < last) await game.nextButton.click();
        });

        if (room.index === RELOAD_AFTER) {
            await test.step(`reload in room ${plan.rooms[RELOAD_AFTER + 1].id}: solved rooms stay unlocked, the typed code stays`, async () => {
                const next = plan.rooms[RELOAD_AFTER + 1];
                await game.expectRoomShown(next.index);
                const draft = `${next.starter}// my draft\n`;
                await game.setCode(draft);
                await game.reload();
                await game.expectLocks(next.index, next.index);
                await game.expectRoomShown(next.index, draft);
                for (const done of plan.rooms.slice(0, next.index)) {
                    const stars = earned(done);
                    await expect(
                        game.lock(done.index),
                        `the tooltip of room ${done.id} after the reload`,
                    ).toHaveAttribute('title', done.lockTitle(stars));
                }
                /* a solved room can be visited again, and shows the code that solved it */
                await game.lock(0).click();
                await game.expectRoomShown(0, plan.rooms[0].answer);
                await game.lock(next.index).click();
                await game.expectRoomShown(next.index, draft);
                editorAtEntry.set(next.index, draft);
                await hooks.afterReload?.();
            });
        }
    }

    await game.expectLocks(plan.rooms.length, last);
    game.expectNoProblems();
}
