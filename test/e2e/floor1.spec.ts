import { expect, test } from './support/fixtures';
import {
    expectFreeHints,
    expectFreshStart,
    expectResetAsksFirst,
    expectSixHourReset,
    expectWrongFixesAreNotYet,
    playFloor,
} from './support/flows';

/* Floor 1 in student mode (no #teacher): the warm-up, five rooms and the bonus lift, played in a real Chrome against
   the single index.html that `pnpm run build` writes. Each test starts from an empty profile. */

test.use({ floor: 1 });

test('starts from an empty profile with only the warm-up room unlocked', async ({ game }) => {
    await expectFreshStart(game);
});

test('an untouched starter and a wrong fix give NOT YET, never a crash, and unlock nothing', async ({ game }) => {
    /* the starter prints "hello"; the wrong fix is the right word in small letters */
    await expectWrongFixesAreNotYet(game, (answer) => answer.replace('HELP', 'help'));
});

test('Reset asks first and then puts the starter back', async ({ game }) => {
    await expectResetAsksFirst(game);
});

test('both hints are free on Floor 1: no dialog opens and no star is charged', async ({ game }) => {
    await expectFreeHints(game);
});

test("typing in the editor and Ctrl+Enter work like a student's hands", async ({ game, page }) => {
    await game.open();
    /* double-click the word hello in printf("hello\n"), type HELP over it, run with the keyboard */
    const point = await page.locator('#code .cm-line', { hasText: 'hello' }).evaluate((line) => {
        const words = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
        for (let node = words.nextNode(); node; node = words.nextNode()) {
            const at = (node.textContent ?? '').indexOf('hello');
            if (at < 0) continue;
            const range = document.createRange();
            range.setStart(node, at + 2);
            range.setEnd(node, at + 3);
            const box = range.getBoundingClientRect();
            return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        }
        throw new Error('the word hello is not on the line');
    });
    await page.mouse.dblclick(point.x, point.y);
    await page.keyboard.type('HELP');
    await expect.poll(() => game.editorText()).toContain('printf("HELP\\n");');

    const verdict = await game.run({ keys: true });
    expect(verdict.kind, verdict.text).toBe('solved');
    await game.expectLocks(1, 0);
    game.expectNoProblems();
});

test('plays all seven rooms in order, survives a reload half way, and ends with "Floor 1 done"', async ({ game }) => {
    await playFloor(game);
});

test('starts fresh after 6 hours of not being used, and keeps the sound setting', async ({ game }) => {
    await expectSixHourReset(game);
});
