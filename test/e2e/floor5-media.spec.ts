import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import { type StaticServer, serveStatic } from '../../scripts/golden/static-server';
import { type Floor5Data, roomData } from '../../src/floors/floor5/data.ts';
import { CREDIT } from '../../src/floors/floor5/kit/ending.ts';
import { room1 } from '../../src/floors/floor5/rooms/room1.logic.ts';
import { room2 } from '../../src/floors/floor5/rooms/room2.logic.ts';
import { room3 } from '../../src/floors/floor5/rooms/room3.logic.ts';
import { room4 } from '../../src/floors/floor5/rooms/room4.logic.ts';
import { room5 } from '../../src/floors/floor5/rooms/room5.logic.ts';
import { room6 } from '../../src/floors/floor5/rooms/room6.logic.ts';
import type { FloorDef, FloorNumber } from './support/floors';
import { ROOT } from './support/floors';
import { Game } from './support/game';
import type { FloorPlan } from './support/golden';

/* Floor 5's pictures, films and the night watchman, in a real Chrome against the single index.html that
   `pnpm run build:floor5` writes: the arrival film before the title card (over its picture) and how it is skipped, the
   low tier (no films, the stills), the ending film in the finale before the ending card (over its picture), Esc / Skip
   through it, the finale's length, and the watchman kept per room and silenced by the 惊吓 switch. The fixture is
   floor5.spec.ts's (kept in each file so the shared support stays as it is). Screenshots of the title card, the
   finale's letter and the ending card at 1366x768 and 1280x720 go to artifacts/floor5-wire/. */

const SEED = 1;
const DATA: Floor5Data = roomData(SEED);

const FLOOR5: FloorDef = {
    number: 5 as FloorNumber,
    script: 'build:floor5',
    dir: path.join(ROOT, 'dist-floor5'),
    hash: `#seed=${SEED}`,
    store: 'escape5.',
};

/* the floor's rooms in order (rooms 1-5, then the bonus); the tests jump to the room they check */
const ROOMS = [room1, room2, room3, room4, room5, room6] as const;
/* the Game's room index: 3 room 4, 4 room 5, 5 the bonus */

function plan(): FloorPlan {
    return {
        number: 5 as FloorNumber,
        title: { zh: '密室逃脱 · 钟表匠的房子 · 第五层', en: 'ESCAPE ROOM · FLOOR 5' },
        rooms: ROOMS.map((room, index) => {
            // biome-ignore lint/suspicious/noExplicitAny: the three rooms' logic share one shape
            const r = room as any;
            const text = r.text(DATA, false);
            const label = r.label as { zh: string; short: string };
            return {
                index,
                id: r.id,
                title: { zh: text.zh.title, en: text.en.title },
                stars: r.stars,
                bonus: !!r.bonus,
                short: label.short,
                starter: r.starter(DATA),
                answer: r.answer(DATA),
                starterOutcome: 'notYet' as const,
                starterProblemLine: null,
                hints: r.hints(DATA),
                lockTitle: (earned?: number) =>
                    `${label.zh} ${text.zh.title} · ${text.en.title}${earned === undefined ? '' : `  ${'★'.repeat(earned)}`}`,
            };
        }),
        done: { zh: '第五层通关！', en: 'Floor 5 done' },
        pc: null,
    };
}

/* ------------------------------------------------------------------ the build (as support/floor4.ts) */

const newest = (dir: string): number => {
    let t = 0;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        t = Math.max(t, e.isDirectory() ? newest(p) : fs.statSync(p).mtimeMs);
    }
    return t;
};

function runBuild(): Promise<void> {
    return new Promise((resolve, reject) => {
        const env = { ...process.env };
        delete env.VITE_FLOOR;
        const child = spawn('pnpm', ['run', FLOOR5.script], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
        let output = '';
        child.stdout.on('data', (c: Buffer) => {
            output += c;
        });
        child.stderr.on('data', (c: Buffer) => {
            output += c;
        });
        child.on('error', reject);
        child.on('close', (code) =>
            code === 0 ? resolve() : reject(new Error(`pnpm run ${FLOOR5.script} failed (exit ${code}):\n${output}`)),
        );
    });
}

async function ensureBuilt(): Promise<void> {
    const file = path.join(FLOOR5.dir, 'index.html');
    const lock = path.join(ROOT, 'dist-floor5.lock');
    const stale = () => !fs.existsSync(file) || fs.statSync(file).mtimeMs < newest(path.join(ROOT, 'src'));
    for (let tries = 0; tries < 600; tries++) {
        if (!stale() && !fs.existsSync(lock)) return;
        try {
            fs.mkdirSync(lock);
        } catch {
            await new Promise((r) => setTimeout(r, 500));
            continue;
        }
        try {
            if (stale()) await runBuild();
        } finally {
            fs.rmSync(lock, { recursive: true, force: true });
        }
        return;
    }
    throw new Error('timed out waiting for another worker to build dist-floor5');
}

const test = base.extend<{ server: StaticServer; game: Game }, { built: true }>({
    built: [
        // biome-ignore lint/correctness/noEmptyPattern: Playwright reads a fixture's dependencies from this pattern
        async ({}, use) => {
            await ensureBuilt();
            await use(true);
        },
        { scope: 'worker' },
    ],
    server: async ({ built }, use) => {
        void built;
        const server = await serveStatic(FLOOR5.dir);
        await use(server);
        await server.close();
    },
    baseURL: async ({ server }, use) => {
        await use(server.origin);
    },
    game: async ({ page, server }, use, testInfo) => {
        const game = new Game(page, FLOOR5, plan(), server.origin);
        await use(game);
        if (testInfo.status === testInfo.expectedStatus) game.expectNoProblems();
    },
});

/* ------------------------------------------------------------------ the rooms' QA state */

// biome-ignore lint/suspicious/noExplicitAny: each room's own qa.state() shape
const qa = (page: Page): Promise<any> =>
    page.evaluate(() => {
        const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as
            | { qa?: { state(): unknown } | null }
            | undefined;
        return room?.qa?.state() ?? null;
    });

const R6 = DATA.room6;
/* kit/opening.ts TITLE (not imported: it pulls in the art loader) */
const TITLE = { zh: '巩县老宅', sub: '冬至 · 1936' };
const bonusAnswer = room6.answer(DATA);
const SHOTS = path.join(ROOT, 'artifacts', 'floor5-wire');
const SIZES = [
    [1366, 768],
    [1280, 720],
] as const;

const film = (page: Page, name: string) => page.locator(`#scene video.f5-reel[data-film="${name}"]`);
const openingActive = (page: Page) =>
    page.evaluate(
        () => (window as unknown as { __F5_OPENING__: { active(): string | null } }).__F5_OPENING__.active() ?? null,
    );
const openingLog = (page: Page) =>
    page.evaluate(
        () =>
            (window as unknown as { __F5_OPENING__: { log: { what: string; ended: string | null }[] } }).__F5_OPENING__
                .log,
    );
/* the film to its last moment (as if it had played through) */
const toEnd = (page: Page, name: string) =>
    page.evaluate((n) => {
        const v = document.querySelector<HTMLVideoElement>(`#scene video.f5-reel[data-film="${n}"]`);
        if (v && Number.isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.15);
    }, name);
const shot = (page: Page, name: string, w: number, h: number) => {
    fs.mkdirSync(SHOTS, { recursive: true });
    return page.screenshot({ path: path.join(SHOTS, `${name}-${w}x${h}.png`) });
};

/* ------------------------------------------------------------------ the opening */

test('the floor opens with the arrival film; it plays through into the title card over its picture', async ({
    game,
    page,
}) => {
    await game.open();
    await expect(film(page, 'arrival')).toHaveCount(1);
    await expect.poll(() => openingActive(page)).toBe('film');
    /* it really plays (an H.264 the browser decodes) */
    await expect
        .poll(() =>
            page.evaluate(() => document.querySelector<HTMLVideoElement>('#scene video.f5-reel')?.currentTime ?? 0),
        )
        .toBeGreaterThan(0.3);
    await toEnd(page, 'arrival');
    const card = page.locator('#scene .f5-title');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText(TITLE.zh);
    await expect(card).toContainText(TITLE.sub);
    expect(await card.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(/^url\(/);
    await expect(film(page, 'arrival')).toHaveCount(0);
    /* it fades out onto the room by itself */
    await expect(card).toHaveCount(0, { timeout: 10_000 });
    expect((await openingLog(page)).map((e) => [e.what, e.ended])).toEqual([
        ['film', 'done'],
        ['title', 'done'],
    ]);
});

for (const how of ['Esc', 'a click in the 3D window', 'a key typed in the editor'] as const)
    test(`the arrival film is skipped by ${how}, straight to the room`, async ({ game, page }) => {
        await game.open();
        await expect.poll(() => openingActive(page)).toBe('film');
        if (how === 'Esc') await page.keyboard.press('Escape');
        else if (how === 'a click in the 3D window') {
            const box = await page.locator('#scene').boundingBox();
            await page.mouse.click((box?.x ?? 0) + 40, (box?.y ?? 0) + 40);
        } else {
            await page.locator('#code .cm-content').click();
            await page.keyboard.type('x');
        }
        await expect(film(page, 'arrival')).toHaveCount(0, { timeout: 3_000 });
        expect(await openingActive(page)).toBeNull();
        await expect(page.locator('#scene .f5-title')).toHaveCount(0);
        expect((await openingLog(page))[0]).toMatchObject({ what: 'film', ended: 'skipped' });
    });

test('the low tier: no film, the title card over its still at once', async ({ game, page }) => {
    await page.addInitScript(() => {
        /* the stage on its low tier before the first room is built */
        const t = setInterval(() => {
            // biome-ignore lint/suspicious/noExplicitAny: the page's QA hooks
            const h = (window as any).__THREE_GAME_TEST_HOOKS__;
            if (h?.lowQuality) {
                h.lowQuality();
                clearInterval(t);
            }
        }, 5);
    });
    await game.open();
    // biome-ignore lint/suspicious/noExplicitAny: the page's stage
    expect(await page.evaluate(() => !!(window as any).__THREE_GAME_TEST_HOOKS__.stage().lowQuality)).toBe(true);
    await expect(page.locator('#scene .f5-title')).toBeVisible();
    await expect(film(page, 'arrival')).toHaveCount(0);
    expect((await openingLog(page)).map((e) => e.what)).toEqual(['title']);
    /* and in the finale: no ending film, the card */
    await game.jumpTo(5);
    await game.setCode(bonusAnswer);
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('solved');
    await expect(page.locator('#scene .f5-ending')).toBeVisible();
    await expect(film(page, 'ending-lanterns')).toHaveCount(0);
});

for (const [w, h] of SIZES)
    test(`screenshot at ${w}x${h}: the title card`, async ({ game, page }) => {
        await page.setViewportSize({ width: w, height: h });
        await game.open();
        await expect.poll(() => openingActive(page)).toBe('film');
        await toEnd(page, 'arrival');
        await expect(page.locator('#scene .f5-title.on')).toBeVisible({ timeout: 5_000 });
        await page.waitForTimeout(1600);
        await shot(page, 'title-card', w, h);
    });

/* ------------------------------------------------------------------ the finale */

test('the finale: Run to the ending film in about 25 s; the film plays, then the ending card over its picture', async ({
    game,
    page,
}) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(5);
    await game.setCode(bonusAnswer);
    const t0 = Date.now();
    await page.locator('#run').click();
    await expect(film(page, 'ending-lanterns')).toHaveCount(1, { timeout: 40_000 });
    const toFilm = (Date.now() - t0) / 1000;
    console.log(`Run -> the ending film: ${toFilm.toFixed(1)} s (the card follows the 10 s film)`);
    expect(toFilm, 'Run to the ending film (the card without the film)').toBeLessThan(26.5);
    expect(toFilm).toBeGreaterThan(20);
    await expect
        .poll(() =>
            page.evaluate(
                () =>
                    document.querySelector<HTMLVideoElement>('#scene video[data-film="ending-lanterns"]')
                        ?.currentTime ?? 0,
            ),
        )
        .toBeGreaterThan(0.3);
    await expect(page.locator('#scene .f5-ending')).toHaveCount(0);
    await toEnd(page, 'ending-lanterns');
    const card = page.locator('#scene .f5-ending');
    await expect(card).toBeVisible({ timeout: 5_000 });
    expect(await card.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(/^url\(/);
    await expect(card).toContainText(`「${R6.phrase}」`);
    await expect(card).toContainText('Music: Google Magenta RealTime 2 (CC-BY 4.0)');
    await expect(card).toContainText(CREDIT);
    await expect(page.locator('#log .verdict').last()).toContainText('通过', { timeout: 10_000 });
    /* the film is gone once the card is up */
    await expect(film(page, 'ending-lanterns')).toHaveCount(0, { timeout: 5_000 });
});

test('the father reads his two lines one after the other, never together', async ({ game, page }) => {
    await game.open();
    await game.jumpTo(5);
    await game.setCode(bonusAnswer);
    /* the click on the editor woke the audio: both recordings are decoded before he speaks */
    await expect
        .poll(
            () =>
                page.evaluate(() => {
                    const a = (
                        window as unknown as { __FLOOR5_AUDIO__: () => { decoded: string[] } }
                    ).__FLOOR5_AUDIO__();
                    return a.decoded.filter((n) => n.startsWith('voice-father')).length;
                }),
            { message: "the father's two lines are decoded", timeout: 15_000 },
        )
        .toBe(2);
    await page.locator('#run').click();
    await expect(film(page, 'ending-lanterns')).toHaveCount(1, { timeout: 40_000 });
    /* what the page played, and how long each recording is: the second line must start after the first has ended */
    const lines = await page.evaluate(() => {
        const a = (
            window as unknown as {
                __FLOOR5_AUDIO__: () => { played: { name: string; at: number }[]; durations: Record<string, number> };
            }
        ).__FLOOR5_AUDIO__();
        return a.played
            .filter((p) => p.name.startsWith('voice-father'))
            .map((p) => ({ name: p.name, from: p.at, to: p.at + (a.durations[p.name] ?? 0) }));
    });
    const [first, second] = lines;
    expect(first?.name).toBe('voice-father-1');
    expect(second?.name).toBe('voice-father-2');
    expect((second?.from ?? 0) - (first?.to ?? 0), 'the second line starts after the first ends').toBeGreaterThan(0.2);
});

for (const how of ['Esc', 'the Skip button'] as const)
    test(`the ending film is skipped by ${how} with the rest of the finale`, async ({ game, page }) => {
        await game.open(`${game.url}&calm`);
        await game.jumpTo(5);
        await game.setCode(bonusAnswer);
        await page.locator('#run').click();
        await expect(film(page, 'ending-lanterns')).toHaveCount(1, { timeout: 40_000 });
        if (how === 'Esc') await page.keyboard.press('Escape');
        else await page.locator('#scene .f5-skip').click();
        await expect(page.locator('#scene .f5-ending')).toBeVisible({ timeout: 3_000 });
        await expect(film(page, 'ending-lanterns')).toHaveCount(0, { timeout: 3_000 });
        await expect(page.locator('#scene .f5-ending')).toContainText(`「${R6.phrase}」`);
    });

for (const [w, h] of SIZES)
    test(`screenshots at ${w}x${h}: the finale's letter above the subtitles, and the ending card`, async ({
        game,
        page,
    }) => {
        await page.setViewportSize({ width: w, height: h });
        await game.open(`${game.url}&calm`);
        await game.jumpTo(5);
        await game.setCode(bonusAnswer);
        await page.locator('#run').click();
        /* the letter's second half is being brushed in, its subtitle up */
        await expect.poll(async () => (await qa(page))?.letter ?? 0, { timeout: 40_000 }).toBeGreaterThan(40);
        await shot(page, 'finale-letter', w, h);
        /* the letter lies wholly above the subtitle bar */
        const letter = await page.evaluate(() => {
            // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
            const stage = window.__THREE_GAME_TEST_HOOKS__?.stage() as any;
            const node = stage.scene.getObjectByName('display_letter');
            if (!node) return null;
            const r = stage.container.getBoundingClientRect();
            let y0 = Infinity;
            let y1 = -Infinity;
            // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
            node.traverse((o: any) => {
                if (!o.geometry || !o.visible) return;
                o.geometry.computeBoundingBox();
                const b = o.geometry.boundingBox;
                for (let k = 0; k < 8; k++) {
                    const v = b.min.clone();
                    v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z);
                    v.applyMatrix4(o.matrixWorld).project(stage.camera);
                    const y = r.top + ((1 - v.y) / 2) * r.height;
                    y0 = Math.min(y0, y);
                    y1 = Math.max(y1, y);
                }
            });
            if (!Number.isFinite(y0)) return null;
            const cap = document.querySelector('#scene .caption.on')?.getBoundingClientRect();
            return { y0, y1, top: r.top, capTop: cap?.top ?? null };
        });
        console.log(`letter at ${w}x${h}: ${JSON.stringify(letter)}`);
        expect(letter, 'the letter is found').not.toBeNull();
        if (letter) {
            expect(letter.y0, 'the letter inside the window').toBeGreaterThanOrEqual(letter.top - 1);
            if (letter.capTop !== null)
                expect(letter.y1, 'the letter above the subtitles').toBeLessThanOrEqual(letter.capTop + 1);
        }
        await expect(film(page, 'ending-lanterns')).toHaveCount(1, { timeout: 40_000 });
        await toEnd(page, 'ending-lanterns');
        await expect(page.locator('#scene .f5-ending .credit.on')).toBeVisible({ timeout: 20_000 });
        await page.waitForTimeout(1000);
        /* the phrase and the credit line stay readable (in view, not rolled away) */
        await expect(page.locator('#scene .f5-ending p.keep')).toBeVisible();
        await expect(page.locator('#scene .f5-ending p.keep')).toContainText(R6.phrase);
        await expect(page.locator('#scene .f5-ending .credit')).toBeInViewport();
        await shot(page, 'ending-card', w, h);
    });

/* ------------------------------------------------------------------ the watchman */

interface WatchmanQa {
    watch(): number | null;
    hushed(): boolean | null;
    dueIn(): number | null;
}
const watchman = (page: Page) =>
    page.evaluate(() => {
        const q = (window as unknown as { __F5_WATCHMAN__: WatchmanQa }).__F5_WATCHMAN__;
        return { watch: q.watch(), hushed: q.hushed(), dueIn: q.dueIn() };
    });

test('the watchman keeps each room’s watch, and the 惊吓 switch off silences him', async ({ game, page }) => {
    await game.open();
    await page.keyboard.press('Escape'); /* past the opening */
    for (const [index, watch] of [
        [0, 1],
        [3, 2],
        [4, 3],
        [5, 3],
    ] as const) {
        if (index > 0) await game.jumpTo(index);
        await expect.poll(async () => (await watchman(page)).watch, { message: `room ${index + 1}` }).toBe(watch);
        expect((await watchman(page)).dueIn).toBeGreaterThan(0);
    }
    /* nothing going on (no typing for a few seconds, no run): he may come */
    await expect.poll(async () => (await watchman(page)).hushed, { timeout: 10_000 }).toBe(false);
    await page.locator('#scares').click();
    expect(await page.evaluate(() => localStorage.getItem('escape5.scares'))).toBe('off');
    expect((await watchman(page)).hushed, 'the switch off: he keeps quiet').toBe(true);
    /* in another room too */
    await game.jumpTo(3);
    await expect.poll(async () => (await watchman(page)).watch).toBe(2);
    expect((await watchman(page)).hushed).toBe(true);
    await page.locator('#scares').click();
    await expect.poll(async () => (await watchman(page)).hushed, { timeout: 10_000 }).toBe(false);
});

test('#calm: the watchman keeps quiet', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await expect.poll(async () => (await watchman(page)).watch).toBe(1);
    expect((await watchman(page)).hushed).toBe(true);
});
