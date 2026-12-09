import type { Page } from '@playwright/test';
import { expect, test } from './support/floor4';
import type { Game } from './support/game';

/* Felix's lost things in room 4 (kit/belongings.ts), clicked for real in Chrome: the photograph (the flashback plays
   inside it the first time), the suitcase's tag and the thermos each give their close-up and their line under it (whole,
   inside the 3D window, at the lab screen and the projector); looking at the suitcase sets the flag, and in the finale
   Felix carries his suitcase in his right hand and the ending says so. */

// biome-ignore lint/suspicious/noExplicitAny: three.js objects through the test hooks
type Any = any;
type Hooked = { __THREE_GAME_TEST_HOOKS__?: Any };

/* the middle of a named object of the room, in page pixels (null when it is off the view) */
async function screenPoint(page: Page, name: string): Promise<{ x: number; y: number } | null> {
    return page.evaluate((n) => {
        const stage = (window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__?.stage();
        const o = stage?.room?.group?.getObjectByName(n);
        if (!o) return null;
        o.updateWorldMatrix(true, false);
        const v = o.getWorldPosition(stage.camera.position.clone()).project(stage.camera);
        if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
        const r = stage.container.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    }, name);
}

/* the camera is at rest in the room (picking works then: no close-up, no walk), at its rest view */
async function atRest(page: Page): Promise<void> {
    await expect
        .poll(
            () =>
                page.evaluate(() => {
                    const s = (window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__?.stage();
                    if (!s || s.home || s.sway < 0.9 || s.walking) return false;
                    /* and back at the rest view (a release moves it there over a second) */
                    const c = s.room?.camera;
                    const l = s.room?.look;
                    return (
                        !!c &&
                        Math.hypot(s.rest.x - c.x, s.rest.y - c.y, s.rest.z - c.z) < 0.03 &&
                        Math.hypot(s.look.x - l.x, s.look.y - l.y, s.look.z - l.z) < 0.05
                    );
                }),
            { timeout: 30_000, message: 'the room at rest' },
        )
        .toBe(true);
}

/* click a thing of the room where it shows, and see its line under the close-up */
async function clickFor(game: Game, hit: string, zh: string): Promise<void> {
    const page = game.page;
    await atRest(page);
    const caption = page.locator('#scene .caption.on');
    await expect(async () => {
        await atRest(page);
        const p = await screenPoint(page, hit);
        expect(p, `${hit} is in view`).not.toBeNull();
        await page.mouse.click(p?.x ?? 0, p?.y ?? 0);
        await expect(caption).toContainText(zh, { timeout: 2_500 });
    }).toPass({ timeout: 20_000 });
    /* the close-up came */
    expect(await page.evaluate(() => !!(window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__?.stage().home)).toBe(
        true,
    );
    /* the line is whole: nothing cut, inside the 3D window */
    const fit = await caption.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const s = (document.getElementById('scene') as HTMLElement).getBoundingClientRect();
        return {
            inside: r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1,
            cut: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
        };
    });
    expect(fit).toEqual({ inside: true, cut: false });
}

async function belongings(page: Page) {
    return page.evaluate(
        () => (window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__?.stage()?.room?.qa?.belongings?.state() ?? null,
    );
}

for (const size of [
    { width: 1366, height: 768 },
    { width: 1280, height: 720 },
])
    test(`room 4 at ${size.width}×${size.height}: the photo (its film first), the suitcase's tag and the thermos give their close-ups and lines`, async ({
        game,
        page,
    }) => {
        await page.setViewportSize(size);
        await game.open();
        await page.evaluate(() => (window as unknown as { __F4_REEL__?: { skip(): void } }).__F4_REEL__?.skip());
        await game.jumpTo(3);
        expect(await page.evaluate(() => localStorage.getItem('escape4.suitcase'))).toBeNull();

        await clickFor(game, 'belongings_photo_hit', '1936 年冬天，郑州站。妈妈、爸爸和我。');
        /* the flashback, inside the photograph: its texture is the film while it plays */
        await expect
            .poll(
                () =>
                    page.evaluate(() => {
                        const g = (window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__?.stage()?.room?.group;
                        return !!g?.getObjectByName('art_photo-felix-clara')?.material.map?.isVideoTexture;
                    }),
                { message: 'the film plays in the photo' },
            )
            .toBe(true);
        await expect(page.locator('#scene .f4-photo-film video')).toHaveCount(1);
        /* a press ends it: the photograph again, and the camera comes back */
        await page.keyboard.press('Escape');
        await expect.poll(async () => (await belongings(page))?.film).toBe('skipped');
        expect(
            await page.evaluate(
                () =>
                    !!(window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__
                        ?.stage()
                        ?.room?.group?.getObjectByName('art_photo-felix-clara')?.material.map?.isVideoTexture,
            ),
        ).toBe(false);
        /* the second look: just the close-up */
        await clickFor(game, 'belongings_photo_hit', '妈妈、爸爸和我');
        await page.waitForTimeout(1500);
        await expect(page.locator('#scene .f4-photo-film')).toHaveCount(0);

        await clickFor(game, 'belongings_tag', '他的箱子。他一直在等人来拿。');
        await expect(page.locator('#scene .caption.on')).toContainText(
            'His suitcase. He has been waiting for someone to bring it.',
        );
        expect(await page.evaluate(() => localStorage.getItem('escape4.suitcase'))).toBe('true');

        await clickFor(game, 'belongings_thermos_hit', '妈妈的暖水瓶，还是温的。');
        await expect.poll(async () => (await belongings(page))?.steam, { message: 'steam from the cork' }).toBe(true);

        expect(await belongings(page)).toMatchObject({ photo: true, suitcase: true, thermos: true, flag: true });
        game.expectNoProblems();
    });

test('the suitcase brought to him: Felix carries it onto the last train, and the ending says so; kept across a reload', async ({
    game,
    page,
    plan,
}) => {
    await game.open();
    await page.evaluate(() => (window as unknown as { __F4_REEL__?: { skip(): void } }).__F4_REEL__?.skip());
    await game.jumpTo(3);
    await clickFor(game, 'belongings_tag', '他的箱子');
    /* kept on the PC */
    await game.reload();
    await page.evaluate(() => (window as unknown as { __F4_REEL__?: { skip(): void } }).__F4_REEL__?.skip());
    await game.jumpTo(5);
    await game.setCode(plan.rooms[5].answer);
    await page.locator('#run').click();
    /* while he is on the platform: the closed suitcase on his right-hand bone, shown */
    const carried = () =>
        page.evaluate(() => {
            const room = (window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__?.stage()?.room;
            const kase = room?.group?.getObjectByName('felix-suitcase');
            let shown = !!kase;
            for (let o = kase; o; o = o.parent) shown &&= o.visible;
            return { state: room?.qa?.state().suitcase, bone: kase?.parent?.name ?? null, shown };
        });
    await expect.poll(carried, { timeout: 30_000 }).toEqual({ state: true, bone: 'RightHand', shown: true });
    const ending = page.locator('#scene .f4-ending');
    await expect(ending).toBeVisible({ timeout: 40_000 });
    await expect(ending).toContainText('他拿回了自己的箱子。', { timeout: 30_000 });
    await expect(ending).toContainText('He has his suitcase back.');
    await expect(ending).toContainText('第四层通关！');
    game.expectNoProblems();
});

test('without the suitcase, the finale is as it was: no case in his hand, no extra line', async ({
    game,
    page,
    plan,
}) => {
    await game.open();
    await page.evaluate(() => (window as unknown as { __F4_REEL__?: { skip(): void } }).__F4_REEL__?.skip());
    await game.jumpTo(5);
    await game.setCode(plan.rooms[5].answer);
    await page.locator('#run').click();
    const ending = page.locator('#scene .f4-ending');
    await expect(ending).toBeVisible({ timeout: 40_000 });
    expect(
        await page.evaluate(() => {
            const room = (window as unknown as Hooked).__THREE_GAME_TEST_HOOKS__?.stage()?.room;
            return {
                state: room?.qa?.state().suitcase,
                shown: !!room?.group?.getObjectByName('felix-suitcase')?.visible,
            };
        }),
    ).toEqual({ state: false, shown: false });
    expect(await ending.locator('p').count()).toBe(6);
    await expect(ending).not.toContainText('箱子');
    game.expectNoProblems();
});
