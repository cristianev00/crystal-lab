import { expect, test } from './support/floor4';
import type { Game } from './support/game';

/* Floor 4's films (kit/reel.ts, art/*.mp4), played in the real Chrome (H.264): the opening before the title arrival,
   the window scare in room 5, the flashback and the home in the ending. None ever holds the student up: a key skips a
   film and still lands in the editor; the 惊吓 switch and #calm keep the scare film away; the low tier makes no film at
   all and shows the stills. Each film's sound bed (film-*) plays with it and stops with it; none in #calm. Read through
   window.__F4_REEL__ (log: name, how it ended, its bed), window.__FLOOR4_AUDIO__ and the DOM. */

interface ReelLog {
    name: string;
    ended: string | null;
    reason?: string;
    shown: number;
    /* its sound bed (kit/reel.ts), once it started */
    sound?: { name: string; from: number };
}

/* the recorded one-shots playing now (kit/samples.ts) */
async function live(game: Game): Promise<string[]> {
    return game.page.evaluate(() => {
        const a = (window as unknown as { __FLOOR4_AUDIO__?: () => { live: { name: string }[] } }).__FLOOR4_AUDIO__;
        return (a?.().live ?? []).map((l) => l.name);
    });
}

async function reels(game: Game): Promise<{ active: string | null; log: ReelLog[] }> {
    return game.page.evaluate(() => {
        const r = (window as unknown as { __F4_REEL__?: { active(): string | null; log: ReelLog[] } }).__F4_REEL__;
        return { active: r?.active() ?? null, log: (r?.log ?? []).map((e) => ({ ...e })) };
    });
}

/* the film element playing in #scene: its source is the inlined film, and its time moves on */
async function videoTime(game: Game): Promise<number> {
    return game.page.evaluate(() => {
        const v = document.querySelector<HTMLVideoElement>('#scene video.f4-reel');
        return v ? v.currentTime : -1;
    });
}

async function fire(game: Game, id: string): Promise<void> {
    await game.page.evaluate((fid) => {
        const q = (window as unknown as { __F4_DREAD__?: { warp: number; fire(id: string): Promise<void> } })
            .__F4_DREAD__;
        if (!q) throw new Error('no dread QA');
        q.warp = 8;
        void q.fire(fid);
    }, id);
}

test('the opening film plays full frame before the title arrival, and a key skips it into the editor', async ({
    game,
    page,
}) => {
    await game.open();
    await expect
        .poll(async () => (await reels(game)).active, { message: 'the opening film plays' })
        .toBe('opening-station');
    await expect.poll(() => videoTime(game), { message: 'it is really playing' }).toBeGreaterThan(0.3);
    expect(await page.locator('#scene video.f4-reel').evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
    /* typing skips it; the key reaches the editor; the arrival is cut to the rest view with it */
    await page.locator('#code .cm-content').click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.type('// typed over the film');
    await expect.poll(async () => (await reels(game)).log[0]?.ended).toBe('skipped');
    expect(await game.editorText()).toContain('// typed over the film');
    await expect(page.locator('#scene video.f4-reel')).toHaveCount(0, { timeout: 2_000 });
    const cinema = await page.evaluate(
        () =>
            (window as unknown as { __F4_CINEMA__: { log: { kind: string; ended: string | null }[] } }).__F4_CINEMA__
                .log[0],
    );
    expect(cinema).toMatchObject({ kind: 'title', ended: 'skipped' });
    game.expectNoProblems();
});

test('the opening film played through hands over to the title arrival', async ({ game, page }) => {
    await game.open();
    await expect
        .poll(async () => (await reels(game)).log[0]?.sound?.name, { message: 'its sound bed plays with it' })
        .toBe('film-opening');
    expect(await live(game)).toContain('film-opening');
    await expect.poll(async () => (await reels(game)).log[0]?.ended, { timeout: 20_000 }).toBe('done');
    await expect(page.locator('#scene .f4-title .zh')).toHaveText('郑州站 · 末班车');
    await expect.poll(() => live(game), { message: 'the bed ends with the film' }).not.toContain('film-opening');
    await expect
        .poll(
            () =>
                page.evaluate(
                    () =>
                        (window as unknown as { __F4_CINEMA__: { log: { ended: string | null }[] } }).__F4_CINEMA__
                            .log[0]?.ended ?? null,
                ),
            { timeout: 15_000 },
        )
        .toBe('done');
    game.expectNoProblems();
});

test('room 5: found against the window, the scare film flashes up; never with #calm or the switch off', async ({
    game,
    page,
}) => {
    await game.open();
    await page.evaluate(() => (window as unknown as { __F4_REEL__?: { skip(): void } }).__F4_REEL__?.skip());
    await game.jumpTo(4);
    await fire(game, 'window');
    await expect
        .poll(async () => (await reels(game)).log.some((e) => e.name === 'scare-window'), { timeout: 15_000 })
        .toBe(true);
    await expect.poll(() => videoTime(game)).toBeGreaterThan(0.2);
    await expect
        .poll(async () => (await reels(game)).log.find((e) => e.name === 'scare-window')?.sound?.name)
        .toBe('film-scare');
    /* a key ends it at once, its sound with it */
    await page.keyboard.press('ArrowLeft');
    await expect
        .poll(async () => (await reels(game)).log.find((e) => e.name === 'scare-window')?.ended)
        .toBe('skipped');
    await expect.poll(() => live(game), { timeout: 3_000 }).not.toContain('film-scare');

    /* the switch off: the fright may be forced (the screenshots), the film never comes */
    await page.locator('#scares').click();
    await expect(page.locator('#scares')).toContainText('关');
    await game.jumpTo(3);
    await game.jumpTo(4);
    await fire(game, 'window');
    await page.waitForTimeout(4000);
    expect((await reels(game)).log.filter((e) => e.name === 'scare-window').length, 'no second scare film').toBe(1);
    game.expectNoProblems();
});

test('#calm: the opening film still plays, the scare film never', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await expect.poll(async () => (await reels(game)).active).toBe('opening-station');
    await page.evaluate(() => (window as unknown as { __F4_REEL__?: { skip(): void } }).__F4_REEL__?.skip());
    await game.jumpTo(4);
    await fire(game, 'window');
    await page.waitForTimeout(4000);
    expect((await reels(game)).log.map((e) => e.name)).toEqual(['opening-station']);
    expect((await reels(game)).log[0]?.sound, '#calm: no film sound').toBeUndefined();
    game.expectNoProblems();
});

test('the ending plays the 1936 flashback over the photograph, then the home film as its last shot', async ({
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
    await expect
        .poll(async () => (await reels(game)).log.some((e) => e.name === 'flashback-1936'), { timeout: 12_000 })
        .toBe(true);
    await expect(ending.locator('.pic video.f4-reel')).toHaveCount(1);
    await expect
        .poll(async () => (await reels(game)).log.find((e) => e.name === 'ending-home')?.ended, { timeout: 40_000 })
        .toBe('done');
    /* the last shot stays on its last frame */
    await expect(ending.locator('.pic video.f4-reel')).toHaveCount(1);
    expect((await reels(game)).log.find((e) => e.name === 'flashback-1936')?.ended).toBe('done');
    /* each with its own sound bed */
    const log = (await reels(game)).log;
    expect(log.find((e) => e.name === 'flashback-1936')?.sound?.name).toBe('film-flashback');
    expect(log.find((e) => e.name === 'ending-home')?.sound?.name).toBe('film-home');
    await expect(ending).toContainText('第四层通关！');
    game.expectNoProblems();
});

test('the low tier makes no film: the stills of the ending, no scare film', async ({ game, page, plan }) => {
    await game.open();
    await page.evaluate(() => {
        (window as unknown as { __F4_REEL__?: { skip(): void } }).__F4_REEL__?.skip();
        (
            window as unknown as { __THREE_GAME_TEST_HOOKS__?: { lowQuality(): void } }
        ).__THREE_GAME_TEST_HOOKS__?.lowQuality();
    });
    const before = (await reels(game)).log.length;
    await game.jumpTo(4);
    await fire(game, 'window');
    await page.waitForTimeout(4000);
    await game.jumpTo(5);
    await game.setCode(plan.rooms[5].answer);
    await page.locator('#run').click();
    const ending = page.locator('#scene .f4-ending');
    await expect(ending).toBeVisible({ timeout: 40_000 });
    /* the photograph in place of the flashback, a moment after its beat */
    await page.waitForTimeout(8000);
    await expect(ending.locator('.pic.on')).toHaveCount(2);
    const still = await ending
        .locator('.pic.on')
        .nth(1)
        .evaluate((el) => (el as HTMLElement).style.backgroundImage);
    expect(still).toContain('data:image/webp');
    await expect(page.locator('#scene video')).toHaveCount(0);
    expect((await reels(game)).log.length, 'no film made on the low tier').toBe(before);
    expect(await live(game), 'no film sound on the low tier').not.toEqual(
        expect.arrayContaining([expect.stringMatching(/^film-/)]),
    );
    game.expectNoProblems();
});
