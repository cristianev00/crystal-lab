import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import { type StaticServer, serveStatic } from '../../scripts/golden/static-server';
import { type Floor5Data, roomData } from '../../src/floors/floor5/data.ts';
import { CREDIT } from '../../src/floors/floor5/kit/ending.ts';
import { resultText } from '../../src/floors/floor5/kit/notebook.ts';
import { room1 } from '../../src/floors/floor5/rooms/room1.logic.ts';
import { room2 } from '../../src/floors/floor5/rooms/room2.logic.ts';
import { room3 } from '../../src/floors/floor5/rooms/room3.logic.ts';
import { room4 } from '../../src/floors/floor5/rooms/room4.logic.ts';
import { room5, clueText as room5Clue } from '../../src/floors/floor5/rooms/room5.logic.ts';
import { LOCK_HINTS, room6 } from '../../src/floors/floor5/rooms/room6.logic.ts';
import type { FloorDef, FloorNumber } from './support/floors';
import { ROOT } from './support/floors';
import { Game } from './support/game';
import type { FloorPlan } from './support/golden';

/* Floor 5 room 5 (戏台院 the opera-stage courtyard) and the bonus (后堂 the back hall: the 字码锁, its jams, the
   finale and the ending card), played in a real Chrome against the single index.html that `pnpm run build:floor5`
   writes. The fixture is floor5.spec.ts's (kept in each file so the shared support stays as it is); the rooms are
   reached with the engine's test hook (Game.jumpTo). */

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

/* call one of the room's QA functions (qa.clue(), qa.fire(id)) */
const call = (page: Page, fn: string, arg?: string): Promise<void> =>
    page.evaluate(
        ([f, a]) => {
            const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as
                | { qa?: Record<string, (x?: string) => Promise<void>> | null }
                | undefined;
            return room?.qa?.[f as string]?.(a);
        },
        [fn, arg] as const,
    );

const R5 = DATA.room5;
const R6 = DATA.room6;
const bonusAnswer = room6.answer(DATA);
const keyLine = (k: readonly number[]) => `Lock key = {${k.join(', ')}};`;
const answerKey = keyLine(R6.positions);
/* a key with ring 1 off by one (rings 2-5 right) */
const wrongKey = bonusAnswer.replace(answerKey, keyLine([(R6.positions[0] % 8) + 1, ...R6.positions.slice(1)]));

/* ------------------------------------------------------------------ room 5 */

test('room 5: the starter counts but never totals (the 合计 stays blank)', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(4);
    await expect.poll(async () => (await qa(page))?.lanterns?.length, { message: 'the courtyard is built' }).toBe(8);
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('notYet');
    await expect(game.nextButton).toHaveCount(0);
    const s = await qa(page);
    expect(s.total, 'the 合计 column is blank').toBe('');
    expect(s.curtain).toBe(1);
    expect(s.clock).toBe(false);
    expect(s.lit.every((k: number) => k === 0)).toBe(true);
    /* the first test is side 1: its lines were ticked */
    const side1 = room5Rows().map((r) => (r.side === 1 ? 1 : 0));
    expect(s.ticks).toEqual(side1);
});

function room5Rows(): { side: number }[] {
    return R5.tests[0].map((g) => ({ side: g.side }));
}

test(`room 5: the answer (the bride's side, b = ${R5.bride}) opens the curtain on the clock and the door`, async ({
    game,
    page,
}) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(4);
    await game.setCode(room5.answer(DATA));
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('solved');
    await game.expectNextButton(4);
    const s = await qa(page);
    expect(s.curtain, 'the curtain drawn back').toBeCloseTo(0.15, 2);
    expect(s.clock, 'the clock on the stage').toBe(true);
    expect(Math.abs(s.door), 'the door to the back hall open').toBeGreaterThan(1);
    expect(s.total).not.toBe('');
    const bride = R5.tests[0].map((g) => (g.side === R5.bride ? 1 : 0));
    expect(s.lit, "the bride's lines lit").toEqual(bride);
    const r5 = resultText(5, DATA) as { zh: string; en: string };
    await expect(game.cluebook).toContainText(r5.zh);
});

test("room 5: another side's total is NOT YET (its lines light, then fade)", async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(4);
    await game.setCode(room5.answer(DATA).replace(`tally(g, 6, ${R5.bride})`, `tally(g, 6, ${R5.groom})`));
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('notYet');
    const s = await qa(page);
    expect(
        s.lit.every((k: number) => k === 0),
        'faded back',
    ).toBe(true);
    expect(s.curtain).toBe(1);
});

test('room 5: the slip in the cover goes into the notebook when read', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(4);
    await expect.poll(async () => (await qa(page))?.clue).toBe(false);
    await call(page, 'clue');
    await expect.poll(async () => (await qa(page))?.clue, { timeout: 20_000 }).toBe(true);
    const c = room5Clue(DATA);
    await expect(game.cluebook).toContainText(c.zh);
});

test('room 5: the lantern scare goes dark courtyard by courtyard and puts everything back', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(4);
    await expect.poll(async () => (await qa(page))?.lanterns?.length).toBe(8);
    void call(page, 'fire', 'lanterns');
    await expect
        .poll(async () => Math.max(...((await qa(page))?.figures ?? [0])), { timeout: 30_000 })
        .toBeGreaterThanOrEqual(3);
    /* never nearer than four rows */
    await expect.poll(async () => (await qa(page))?.fright, { timeout: 40_000 }).toBeNull();
    const s = await qa(page);
    expect(s.figures).toEqual([0, 0, 0, 0, 0, 0]);
    expect(s.lanterns).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(s.light).toBe(1);
});

/* ------------------------------------------------------------------ the bonus */

test('bonus: the starter latest() (best = NULL) stops with PROBLEM IN YOUR CODE and does not count against the lock', async ({
    game,
    page,
}) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(5);
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('problem');
    expect(verdict.text).toContain('NULL');
    const s = await qa(page);
    expect(s.lock).toEqual({ wrong: 0, locks: 0, until: 0 });
    expect(s.rings).toEqual([1, 1, 1, 1, 1]);
});

test('bonus: three wrong keys jam the lock for 15 s with hint 1 on the code book; a run while jammed does not count', async ({
    game,
    page,
}) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(5);
    await game.setCode(wrongKey);
    for (let k = 1; k <= 2; k++) {
        const v = await game.run();
        expect(v.kind, v.text).toBe('notYet');
        const s = await qa(page);
        expect(s.lock.wrong).toBe(k);
        /* the count is told, not which: all five spun back and none is lit */
        expect(v.text).toContain('五个环里对了 4 个');
        expect(v.text).not.toMatch(/第 [\d、]+ 个环/);
        expect(s.rings).toEqual([1, 1, 1, 1, 1]);
        expect(s.lit).toEqual([false, false, false, false, false]);
    }
    const third = await game.run();
    expect(third.kind, third.text).toBe('notYet');
    expect(third.text).toContain('字码锁卡住 15 秒');
    let s = await qa(page);
    expect(s.hints).toBe(1);
    expect(s.locked).toBeGreaterThan(0);
    expect(await game.stored('lock')).toMatchObject({ locks: 1, wrong: 0 });
    const blocked = await game.run();
    expect(blocked.kind, blocked.text).toBe('notYet');
    expect(blocked.text).toContain('这次不算');
    s = await qa(page);
    expect(s.lock.wrong, 'the jammed run did not count').toBe(0);
    void LOCK_HINTS;
});

test('bonus: the code book opens large enough to read on a lab screen, and a run closes it', async ({ game, page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await game.open(`${game.url}&calm`);
    await game.jumpTo(5);
    await page.evaluate(() => {
        const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as {
            pickables: { object: { name: string }; react(): unknown }[];
        };
        void room.pickables.find((p) => p.object.name === 'codebook_hit')?.react();
    });
    const card = page.locator('#scene .f5-book');
    await expect(card).toBeVisible();
    await expect(card.locator('.row')).toHaveCount(5);
    const red = await card.locator('.row .p').allTextContents();
    expect(red.map(Number)).toEqual(R6.codebook.flatMap((row) => row.cells.map((c) => c.pos)));
    /* every row fits without scrolling, the numbers at least 17 px, none wider than its cell */
    const fit = await card.evaluate((el) => ({
        over: el.scrollHeight - el.clientHeight,
        px: Math.min(
            ...[...el.querySelectorAll('.row .n')].map((n) => Number.parseFloat(getComputedStyle(n).fontSize)),
        ),
        wide: [...el.querySelectorAll('.row .n')].filter((n) => n.scrollWidth > n.clientWidth).length,
    }));
    expect(fit.over).toBeLessThanOrEqual(0);
    expect(fit.px).toBeGreaterThanOrEqual(17);
    expect(fit.wide).toBe(0);
    await game.setCode(wrongKey);
    await game.run();
    await expect(card).toHaveCount(0);
});

test('bonus: the back door opens by itself on the father, and he is gone when it shuts', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(5);
    await expect.poll(async () => (await qa(page))?.door, { message: 'the door starts shut' }).toBe(0);
    void call(page, 'fire', 'father');
    /* he stands behind the shut door: the leaves open on him */
    await expect.poll(async () => (await qa(page))?.father, { timeout: 30_000 }).toBe(1);
    await expect.poll(async () => Math.abs((await qa(page))?.door ?? 0), { timeout: 30_000 }).toBeGreaterThan(1);
    expect((await qa(page))?.backLamp, 'the lamp at the back is down').toBeLessThan(1);
    await expect.poll(async () => (await qa(page))?.fright, { timeout: 60_000 }).toBeNull();
    const s = await qa(page);
    expect(s.father, 'he is gone').toBe(0);
    expect(s.door, 'the door is shut again').toBe(0);
    expect(s.backLamp, 'the lamp is back').toBe(1);
    expect(s.felixDoor, 'Felix is not in the doorway').toBe(false);
});

test('bonus: the right key opens the lock and the finale runs to the ending card with the phrase and credits', async ({
    game,
    page,
}) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(5);
    await game.setCode(bonusAnswer);
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('solved');
    await game.expectNextButton(5);
    const s = await qa(page);
    expect(s.word).toBe(R6.phrase);
    expect(s.lit).toEqual([true, true, true, true, true]);
    expect(s.lid).toBe(1);
    expect(s.letter).toBeGreaterThan(40);
    expect(Math.abs(s.door)).toBeGreaterThan(1);
    expect(s.lanterns).toBe(24);
    expect(s.lanternsFar, 'every lantern inside the far plane').toBeLessThanOrEqual(55);
    expect(s.felixDoor).toBe(true);
    const card = page.locator('#scene .f5-ending');
    await expect(card).toBeVisible();
    await expect(card).toContainText(`「${R6.phrase}」`);
    await expect(card).toContainText(CREDIT);
    await expect(page.locator('#scene .f5-skip')).toHaveCount(0);
});

for (const how of ['Esc', 'the Skip button'] as const)
    test(`bonus: ${how} skips the finale to the ending card`, async ({ game, page }) => {
        await game.open(`${game.url}&calm`);
        await game.jumpTo(5);
        await game.setCode(bonusAnswer);
        await page.locator('#run').click();
        const skip = page.locator('#scene .f5-skip');
        await expect(skip).toBeVisible({ timeout: 30_000 });
        const t0 = Date.now();
        if (how === 'Esc') await page.keyboard.press('Escape');
        else await skip.click();
        await expect(page.locator('#scene .f5-ending')).toBeVisible({ timeout: 5_000 });
        await expect(page.locator('#log .verdict').last()).toContainText('通过', { timeout: 10_000 });
        expect(Date.now() - t0, 'the card comes at once').toBeLessThan(8_000);
        const s = await qa(page);
        expect(s.lid).toBe(1);
        expect(s.lanterns).toBe(24);
        await expect(page.locator('#scene .f5-ending')).toContainText(`「${R6.phrase}」`);
    });
