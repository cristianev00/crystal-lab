import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import { type StaticServer, serveStatic } from '../../scripts/golden/static-server';
import { type Floor5Data, roomData } from '../../src/floors/floor5/data.ts';
import { resultText } from '../../src/floors/floor5/kit/notebook.ts';
import { room1 } from '../../src/floors/floor5/rooms/room1.logic.ts';
import { room2 } from '../../src/floors/floor5/rooms/room2.logic.ts';
import { room3 } from '../../src/floors/floor5/rooms/room3.logic.ts';
import { clueText, room4 } from '../../src/floors/floor5/rooms/room4.logic.ts';
import { room5 } from '../../src/floors/floor5/rooms/room5.logic.ts';
import { room6 } from '../../src/floors/floor5/rooms/room6.logic.ts';
import type { FloorDef, FloorNumber } from './support/floors';
import { ROOT } from './support/floors';
import { Game } from './support/game';
import type { FloorPlan } from './support/golden';
import { htmlText } from './support/golden';

/* Floor 5 (巩县老宅, structs): room 4 (下人院 the servants' courtyard; rooms 5 and the bonus in floor5-finale.spec.ts), played in a real Chrome against
   the single index.html that `pnpm run build:floor5` writes, served on 127.0.0.1. Like Floor 4's support/floor4.ts,
   the plan comes from the room's own logic for the PC the URL pins (#seed=1) and the floor is built here when the
   source is newer than dist-floor5 (globalSetup builds Floors 1-3 only). The fixture lives in this file so the shared
   support stays as it is. Game and its end-of-test checks are the shared ones. */

const SEED = 1;
const DATA: Floor5Data = roomData(SEED);
const H = DATA.room4.hour;

const FLOOR5: FloorDef = {
    number: 5 as FloorNumber,
    script: 'build:floor5',
    dir: path.join(ROOT, 'dist-floor5'),
    hash: `#seed=${SEED}`,
    store: 'escape5.',
};

/* the floor's rooms in order (rooms 1-5, then the bonus); the tests jump to the room they check */
const ROOMS = [room1, room2, room3, room4, room5, room6] as const;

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

/* ------------------------------------------------------------------ the room's QA state (room4.scene.ts qa) */

interface QaState {
    lines: string[];
    ticks: number[];
    lanterns: number[];
    clue: boolean;
    door: number;
    felix: boolean;
}
const qa = (page: Page): Promise<QaState | null> =>
    page.evaluate(() => {
        const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as
            | { qa?: { state(): QaState } | null }
            | undefined;
        return room?.qa?.state() ?? null;
    });

/* ------------------------------------------------------------------ the tests */

test('student mode: room 4 loads from one self-contained file, with the courtyard built', async ({ game, page }) => {
    await game.open();
    await game.jumpTo(3); /* room 4 */
    await game.expectRoomShown(3);
    await expect(page).toHaveTitle('密室逃脱 · 钟表匠的房子 · 第五层');
    await expect(page.locator('#answer')).toBeHidden();
    await expect(page.locator('#scares')).toBeVisible();
    /* the task box does not give the hour (it is on the 水牌) */
    await expect(page.locator('#task')).not.toContainText(`H = ${H}`);
    await expect
        .poll(async () => (await qa(page))?.lanterns, { message: 'five lit lanterns' })
        .toEqual([1, 1, 1, 1, 1]);
    expect((await qa(page))?.felix, 'Felix is the rigged model').toBe(true);
    game.expectSelfContained();
});

test("the untouched starter fails with the room's own message (the ink fades: a copy)", async ({ game, page }) => {
    await game.open();
    await game.jumpTo(3); /* room 4 */
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('notYet');
    expect(verdict.text).toContain('墨迹马上又淡了');
    await expect(game.nextButton).toHaveCount(0);
    const s = await qa(page);
    expect(s?.lanterns, 'every lantern still lit').toEqual([1, 1, 1, 1, 1]);
    expect(s?.ticks).toEqual([0, 0, 0, 0, 0]);
    expect(await game.stored('solved')).toBeNull();
});

test(`the answer with this PC's hour (H = ${H}) solves the room and writes r4 = H into the notebook`, async ({
    game,
    page,
}) => {
    await game.open();
    await game.jumpTo(3); /* room 4 */
    await game.setCode(room4.answer(DATA));
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('solved');
    await game.expectNextButton(3);
    const r4 = resultText(4, DATA) as { zh: string; en: string };
    expect(r4.zh).toContain(`r4 = ${H}`);
    await expect(game.cluebook).toContainText(r4.zh);
    await expect(game.cluebook).toContainText(r4.en);
    expect(await game.stored('solved')).toEqual([4]);
    /* the scene played it: every line written with its tick, every lantern out, the side door open */
    const s = await qa(page);
    expect(s?.ticks).toEqual([1, 1, 1, 1, 1]);
    expect(s?.lanterns).toEqual([0, 0, 0, 0, 0]);
    expect(Math.abs(s?.door ?? 0)).toBeGreaterThan(1);
});

test("a neighbour's hour is NOT YET (written, then crossed out)", async ({ game }) => {
    await game.open();
    await game.jumpTo(3); /* room 4 */
    const other = H === 21 ? 20 : H + 1;
    await game.setCode(room4.answer(DATA).replace(`mark_left(&list[i], ${H});`, `mark_left(&list[i], ${other});`));
    const verdict = await game.run();
    expect(verdict.kind, verdict.text).toBe('notYet');
    expect(verdict.text).toContain(`${other} 点，又被划掉了`);
});

/* The pickables: a click 25 px off each one's projected middle (four ways) at 1366x768 still lands on it. The click
   is a real mouse click; that it landed is read from the glint's count of uses (kit/glint.ts wraps each react). */
const PICKS = ['register_hit', 'bells_hit', 'clue_board_hit'] as const;

async function centreOf(page: Page, name: string): Promise<{ x: number; y: number } | null> {
    return page.evaluate((n) => {
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const stage = window.__THREE_GAME_TEST_HOOKS__?.stage() as any;
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const p = stage?.pickables?.find((q: any) => q.object?.name === n);
        if (!p) return null;
        const o = p.object;
        o.geometry.computeBoundingBox();
        const c = o.geometry.boundingBox.getCenter(o.geometry.boundingBox.min.clone());
        c.applyMatrix4(o.matrixWorld).project(stage.camera);
        const r = stage.container.getBoundingClientRect();
        return { x: r.left + ((c.x + 1) / 2) * r.width, y: r.top + ((1 - c.y) / 2) * r.height };
    }, name);
}

/* its unpadded box on the screen (the 8 corners of its bounding box, projected) */
async function rectOf(page: Page, name: string): Promise<{ x0: number; y0: number; x1: number; y1: number } | null> {
    return page.evaluate((n) => {
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const stage = window.__THREE_GAME_TEST_HOOKS__?.stage() as any;
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const p = stage?.pickables?.find((q: any) => q.object?.name === n);
        if (!p) return null;
        const o = p.object;
        o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox;
        const r = stage.container.getBoundingClientRect();
        const out = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
        for (let k = 0; k < 8; k++) {
            const v = b.min.clone();
            v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z);
            v.applyMatrix4(o.matrixWorld).project(stage.camera);
            const x = r.left + ((v.x + 1) / 2) * r.width;
            const y = r.top + ((1 - v.y) / 2) * r.height;
            out.x0 = Math.min(out.x0, x);
            out.y0 = Math.min(out.y0, y);
            out.x1 = Math.max(out.x1, x);
            out.y1 = Math.max(out.y1, y);
        }
        return out;
    }, name);
}

const used = (page: Page, name: string): Promise<number> =>
    page.evaluate(
        (n) =>
            (window as unknown as { __F4_GLINT__: { list(): { name: string; used: number }[] } }).__F4_GLINT__
                .list()
                .find((g) => g.name === n)?.used ?? -1,
        name,
    );

const usedAll = (page: Page): Promise<Record<string, number>> =>
    page.evaluate(() =>
        Object.fromEntries(
            (window as unknown as { __F4_GLINT__: { list(): { name: string; used: number }[] } }).__F4_GLINT__
                .list()
                .map((g) => [g.name, g.used]),
        ),
    );

const atRest = (page: Page) =>
    expect
        .poll(
            () => page.evaluate(() => !(window.__THREE_GAME_TEST_HOOKS__?.stage() as { home?: unknown } | null)?.home),
            {
                message: 'the view is back at rest',
                timeout: 15_000,
            },
        )
        .toBe(true);

test('every pickable takes a click 25 px off its middle, four ways, at 1366x768', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    await game.jumpTo(3); /* room 4 */
    await page.waitForTimeout(3500); /* the walk in */
    const misses: string[] = [];
    const nearer: string[] = [];
    for (const name of PICKS) {
        for (const [dx, dy] of [
            [25, 0],
            [-25, 0],
            [0, 25],
            [0, -25],
        ] as const) {
            await atRest(page);
            /* the pointer on the thing first: hovering turns the view a little, so the middle is measured after */
            const guess = await centreOf(page, name);
            expect(guess, name).not.toBeNull();
            await page.mouse.move((guess?.x ?? 0) + dx, (guess?.y ?? 0) + dy);
            await page.waitForTimeout(1500);
            const c = (await centreOf(page, name)) as { x: number; y: number };
            const all0 = await usedAll(page);
            /* every box as it is when the click lands (a click that lands moves the camera) */
            const rects: Record<string, { x0: number; y0: number; x1: number; y1: number } | null> = {};
            for (const n of PICKS) {
                rects[n] = await rectOf(page, n);
            }
            const before = await used(page, name);
            await page.mouse.click(c.x + dx, c.y + dy);
            await page.waitForTimeout(300);
            const after = await used(page, name);
            if (after !== before + 1) {
                const all1 = await usedAll(page);
                const got = Object.keys(all1).filter((k) => all1[k] !== all0[k]);
                /* a click that went to a neighbour nearer the click is told apart from a plain miss (the register's
                   and the bells' boxes sit side by side at rest; they are grown away from each other, so none
                   should: checked below) */
                const px = c.x + dx;
                const py = c.y + dy;
                /* reach.ts gives a click to the thing whose own (unpadded) box is nearest: the same rule here */
                type R = { x0: number; y0: number; x1: number; y1: number };
                const gapTo = (b: R | null) =>
                    b ? Math.hypot(Math.max(b.x0 - px, 0, px - b.x1), Math.max(b.y0 - py, 0, py - b.y1)) : Infinity;
                const toOther = got.length === 1 && got[0] !== name ? gapTo(rects[got[0] as string] ?? null) : Infinity;
                const toOwn = gapTo(rects[name] ?? null);
                if (toOther <= toOwn) {
                    nearer.push(
                        `${name} ${dx},${dy} -> ${got[0]} (${toOther.toFixed(0)} px from its box, ${toOwn.toFixed(0)} from ${name}'s)`,
                    );
                    continue;
                }
                misses.push(
                    `${name} ${dx},${dy} (at ${c.x.toFixed(0)},${c.y.toFixed(0)}) took ${got.join('+') || 'nothing'}`,
                );
            }
        }
    }
    console.log(
        `clicks: ${PICKS.length * 4 - misses.length - nearer.length} on target, ${nearer.length} on a nearer neighbour${nearer.length ? ` (${nearer.join('; ')})` : ''}, ${misses.length} missed`,
    );
    expect(misses, 'clicks that missed').toEqual([]);
    expect(nearer, 'clicks that went to the neighbour').toEqual([]);
});

test('clicking the 水牌 by the gate gives the close-up and writes the clue into the notebook', async ({
    game,
    page,
}) => {
    const clue = clueText(DATA);
    expect(clue.zh).toContain(`H = ${H}`);
    await game.open(`${game.url}&calm`);
    await game.jumpTo(3); /* room 4 */
    await page.waitForTimeout(3500);
    await expect(game.cluebook).toHaveText('');
    const c = await centreOf(page, 'clue_board_hit');
    await page.mouse.move((c?.x ?? 0) - 5, c?.y ?? 0);
    await page.waitForTimeout(1500);
    const at = (await centreOf(page, 'clue_board_hit')) as { x: number; y: number };
    await page.mouse.click(at.x, at.y);
    await expect
        .poll(() =>
            page.evaluate(() => !!(window.__THREE_GAME_TEST_HOOKS__?.stage() as { home?: unknown } | null)?.home),
        )
        .toBe(true);
    await expect(game.cluebook).toContainText(clue.zh);
    await expect(game.cluebook).toContainText(clue.en);
    expect(await game.stored('found')).toEqual([4]);
    expect((await qa(page))?.clue).toBe(true);
    /* kept across a reload */
    await game.reload();
    await game.jumpTo(3); /* unsolved, so the reload starts at room 1 again */
    await expect(game.cluebook).toContainText(clue.zh);
});

test('the second hint asks first and costs a star', async ({ game, page }) => {
    const room = plan().rooms[3];
    await game.open();
    await game.jumpTo(3); /* room 4 */
    await page.locator('#hint').click();
    await expect(game.hints).toHaveCount(1);
    await expect(game.hints.nth(0)).toContainText(htmlText(room.hints[0].zh));
    const asked = await game.withDialog('dismiss', () => page.locator('#hint').click());
    expect(asked).toContain('第二个提示要花掉 1 颗星');
    await expect(game.hints).toHaveCount(1);
    await game.withDialog('accept', () => page.locator('#hint').click());
    await expect(game.hints).toHaveCount(2);
    await expect(game.hints.nth(1)).toContainText(/−1\s*★/);
    await expect(game.hints.nth(1)).toContainText(htmlText(room.hints[1].zh));
    expect(await game.stored('paidHints')).toEqual([4]);
});

test('#teacher shows the hour in the task box and the answer button fills in the answer', async ({ game, page }) => {
    await game.open(`${game.origin}/#teacher&seed=${SEED}`);
    await game.jumpTo(3); /* room 4 */
    await expect(page.locator('#task')).toContainText(`H = ${H}`);
    await expect(page.locator('#answer')).toBeVisible();
    await page.locator('#answer').click();
    await expect.poll(() => game.editorText()).toBe(room4.answer(DATA));
    expect(await game.editorText()).toContain(`mark_left(&list[i], ${H});`);
});

test('the 惊吓 switch off: no fright starts, even with time running fast', async ({ game, page }) => {
    await game.open();
    await game.jumpTo(3); /* room 4 */
    await page.locator('#scares').click();
    expect(await page.evaluate(() => localStorage.getItem('escape5.scares'))).toBe('off');
    await page.evaluate(() => {
        const q = (window as unknown as { __F5_DREAD__?: { warp: number } }).__F5_DREAD__;
        if (q) q.warp = 60;
    });
    const box = await page.locator('#scene').boundingBox();
    for (let k = 0; k < 24; k++) {
        await page.mouse.move((box?.x ?? 0) + 60 + (k % 5) * 30, (box?.y ?? 0) + 80);
        await page.waitForTimeout(250);
    }
    const log = await page.evaluate(
        () => (window as unknown as { __F5_DREAD__: { log: unknown[] } }).__F5_DREAD__.log.length,
    );
    expect(log, 'frights started with the switch off').toBe(0);
});

test('with the 惊吓 switch on, the frights come and put the room back', async ({ game, page }) => {
    await game.open();
    await game.jumpTo(3); /* room 4 */
    await page.evaluate(() => {
        const q = (window as unknown as { __F5_DREAD__?: { warp: number } }).__F5_DREAD__;
        if (q) q.warp = 60;
    });
    const box = await page.locator('#scene').boundingBox();
    let ids: string[] = [];
    for (let k = 0; k < 60 && ids.length < 2; k++) {
        await page.mouse.move((box?.x ?? 0) + 60 + (k % 5) * 30, (box?.y ?? 0) + 80);
        await page.waitForTimeout(250);
        ids = await page.evaluate(() =>
            (window as unknown as { __F5_DREAD__: { log: { id: string }[] } }).__F5_DREAD__.log.map((l) => l.id),
        );
    }
    expect(new Set(ids), 'both frights came').toEqual(new Set(['bells', 'steam']));
});
