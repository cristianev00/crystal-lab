import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import { type StaticServer, serveStatic } from '../../scripts/golden/static-server';
import { type Floor5Data, pageTotal, roomData } from '../../src/floors/floor5/data.ts';
import { note123 } from '../../src/floors/floor5/kit/notes123.ts';
import { sumText } from '../../src/floors/floor5/kit/pages123.ts';
import { room1 } from '../../src/floors/floor5/rooms/room1.logic.ts';
import { room2 } from '../../src/floors/floor5/rooms/room2.logic.ts';
import { clueText, room3 } from '../../src/floors/floor5/rooms/room3.logic.ts';
import { room4 } from '../../src/floors/floor5/rooms/room4.logic.ts';
import type { FloorDef, FloorNumber } from './support/floors';
import { ROOT } from './support/floors';
import { Game } from './support/game';
import type { FloorPlan } from './support/golden';

/* Floor 5 (巩县老宅, structs), rooms 1 (门房), 2 (账房) and 3 (祠堂), played in a real Chrome against the single
   index.html that `pnpm run build:floor5` writes, served on 127.0.0.1, for the PC the URL pins (#seed=1). The fixture
   is floor5.spec.ts's (same build lock, so the two files can run side by side). Each room: the starter fails with the
   room's wrong reaction, the answer passes with the works reaction and opens the next door, the result (and room 3's
   clue) goes into the notebook; every clickable takes a click at its middle and no door takes one; the editor hides
   none of the rooms' key objects at 1366x768 and 1280x720; the frights put the room back; no console errors. */

const SEED = 1;
const DATA: Floor5Data = roomData(SEED);
const LOGIC = [room1, room2, room3, room4] as const;

const FLOOR5: FloorDef = {
    number: 5 as FloorNumber,
    script: 'build:floor5',
    dir: path.join(ROOT, 'dist-floor5'),
    hash: `#seed=${SEED}`,
    store: 'escape5.',
};

function plan(): FloorPlan {
    return {
        number: 5 as FloorNumber,
        title: { zh: '密室逃脱 · 钟表匠的房子 · 第五层', en: 'ESCAPE ROOM · FLOOR 5' },
        rooms: LOGIC.map((room, index) => {
            const text = room.text(DATA, false);
            const label = room.label as { zh: string; short: string };
            return {
                index,
                id: room.id,
                title: { zh: text.zh.title, en: text.en.title },
                stars: room.stars,
                bonus: false,
                short: label.short,
                starter: room.starter(DATA),
                answer: room.answer(DATA),
                starterOutcome: 'notYet' as const,
                starterProblemLine: null,
                hints: room.hints(DATA),
                lockTitle: (earned?: number) =>
                    `${label.zh} ${text.zh.title} · ${text.en.title}${earned === undefined ? '' : `  ${'★'.repeat(earned)}`}`,
            };
        }),
        done: { zh: '第五层通关！', en: 'Floor 5 done' },
        pc: null,
    } as unknown as FloorPlan;
}

/* ------------------------------------------------------------------ the build (as floor5.spec.ts) */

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

/* ------------------------------------------------------------------ the room's QA state */

// biome-ignore lint/suspicious/noExplicitAny: each room's own qa.state()
type Qa = Record<string, any>;
const qa = (page: Page): Promise<Qa | null> =>
    page.evaluate(() => {
        const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as
            | { qa?: { state(): Qa } | null }
            | undefined;
        return room?.qa?.state() ?? null;
    });

/* open the floor in room `index` (0: room 1, as a student does; else jump there) */
async function enter(game: Game, page: Page, index: number, calm = false): Promise<void> {
    await game.open(calm ? `${game.url}&calm` : game.url);
    if (index > 0) await game.jumpTo(index);
    await expect.poll(async () => (await qa(page)) !== null, { message: 'the room is built' }).toBe(true);
}

/* ------------------------------------------------------------------ the rooms, starter and answer */

test('room 1 is the first room: the gate house, nine unlit lanterns, Felix by the gate', async ({ game, page }) => {
    await game.open();
    await game.expectRoomShown(0);
    const s = await qa(page);
    expect(s?.lanterns).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(s?.felix, 'Felix is the rigged model').toBe(true);
    expect(s?.door).toBe(0);
    game.expectSelfContained();
});

const e1 = DATA.room1.tests[0];
test(`room 1: the starter multiplies by the day (wrong), the answer costs the lanterns (r1 = ${e1.qty * e1.price})`, async ({
    game,
    page,
}) => {
    await enter(game, page, 0);
    let v = await game.run();
    expect(v.kind, v.text).toBe('notYet');
    expect(v.text).toContain('乘的是日子');
    let s = await qa(page);
    expect(
        s?.lanterns.every((k: number) => k === 0),
        'the lanterns flickered out',
    ).toBe(true);
    expect(s?.sums[0], 'what the day gives, brushed and struck through').toBe(sumText(e1.qty * 9));
    await expect(game.nextButton).toHaveCount(0);

    await game.setCode(room1.answer(DATA));
    v = await game.run();
    expect(v.kind, v.text).toBe('solved');
    await game.expectNextButton(0);
    s = await qa(page);
    expect(s?.circle, 'the red circle round the lantern entry').toBe(1);
    expect(s?.lanterns.filter((k: number) => k === 1).length, 'qty lanterns lit').toBe(e1.qty);
    expect(Math.abs(s?.door ?? 0), 'the door into the house opened').toBeGreaterThan(1);
    const note = note123(1, DATA, { clue: false, solved: true }) as { zh: string; en: string };
    await expect(game.cluebook).toContainText(note.zh);
    expect(await game.stored('solved')).toEqual([1]);
});

test(`room 2: the starter runs off the page (the bead flies), the answer totals it (r2 = ${pageTotal(DATA.room2.pages[0])})`, async ({
    game,
    page,
}) => {
    await enter(game, page, 1);
    let v = await game.run();
    expect(['notYet', 'problem'], v.text).toContain(v.kind);
    expect(v.text).toMatch(/book\[\d+\]|outside|数组|账本外面/);
    let s = await qa(page);
    expect(s?.total).toBe('');

    await game.setCode(room2.answer(DATA));
    v = await game.run();
    expect(v.kind, v.text).toBe('solved');
    await game.expectNextButton(1);
    s = await qa(page);
    const total = pageTotal(DATA.room2.pages[0]);
    expect(s?.value, 'the beads show the total').toBe(total);
    expect(s?.total.length, 'the total brushed at the foot').toBe(String(total).length);
    expect(s?.stamp).toBe(1);
    expect(Math.abs(s?.door ?? 0)).toBeGreaterThan(1);
    const note = note123(2, DATA, { clue: false, solved: true }) as { zh: string; en: string };
    await expect(game.cluebook).toContainText(note.zh);
});

test('room 2: only the quantities added (i < n fixed): the beads run to that sum, jam and slide back', async ({
    game,
    page,
}) => {
    await enter(game, page, 1);
    await game.setCode(room2.answer(DATA).replace('sum += book[i].qty * book[i].price;', 'sum += book[i].qty;'));
    const v = await game.run();
    expect(v.kind, v.text).toBe('notYet');
    expect(v.text).toContain('卡住了');
    expect((await qa(page))?.value, 'back to nought').toBe(0);
});

test(`room 3: the starter's early NULL (thread falls slack), the clue, then the answer (r3 = ${DATA.room3.born})`, async ({
    game,
    page,
}) => {
    await enter(game, page, 2);
    let v = await game.run();
    expect(v.kind, v.text).toBe('notYet');
    expect(v.text).toContain('软软地垂了下来');
    let s = await qa(page);
    expect(s?.thread.slack).toBe(1);
    expect(s?.incense).toEqual([1, 0, 1]);

    /* else removed but main still looks for 0: find works, main prints nothing */
    await game.setCode(
        room3
            .answer(DATA)
            .replace(
                `find(zupu, ${DATA.room3.page.length}, ${DATA.room3.father})`,
                `find(zupu, ${DATA.room3.page.length}, 0)`,
            ),
    );
    v = await game.run();
    expect(v.kind, v.text).toBe('notYet');
    expect(v.text).toContain('main 什么也没打印');

    await game.setCode(room3.answer(DATA));
    v = await game.run();
    expect(v.kind, v.text).toBe('solved');
    await game.expectNextButton(2);
    s = await qa(page);
    expect(s?.thread.to).toBe('MENG HUAIYUAN');
    expect(s?.thread.glow).toBe(1);
    expect(s?.tick).toBe(1);
    expect(s?.incense, 'the cold stick lit').toEqual([1, 1, 1]);
    expect(Math.abs(s?.door ?? 0)).toBeGreaterThan(1);
    const note = note123(3, DATA, { clue: false, solved: true }) as { zh: string; en: string };
    await expect(game.cluebook).toContainText(note.zh);
});

test("room 3: another man's number in main sends the thread to his name, where it burns", async ({ game, page }) => {
    await enter(game, page, 2);
    const other = DATA.room3.page.find((m) => m.name !== 'MENG HUAIYUAN' && m.name !== 'MENG LEAN');
    expect(other).toBeTruthy();
    await game.setCode(room3.answer(DATA).replace(`, ${DATA.room3.father});`, `, ${other?.id});`));
    const v = await game.run();
    expect(v.kind, v.text).toBe('notYet');
    const s = await qa(page);
    expect(s?.thread.to).toBe(other?.name);
    expect(s?.thread.burn).toBe(1);
});

test('room 3: the 世系图 on the side wall, turned to and clicked, gives the note and writes the clue', async ({
    game,
    page,
}) => {
    await enter(game, page, 2, true);
    await page.waitForTimeout(2500);
    const clue = clueText(DATA);
    await expect(game.cluebook).toHaveText('');
    /* turn to the wall, as a student drags the view */
    await page.evaluate(() => {
        // biome-ignore lint/suspicious/noExplicitAny: the page's stage
        const st = window.__THREE_GAME_TEST_HOOKS__?.stage() as any;
        st.look.set(-4.37, 1.75, -1.5);
    });
    await page.waitForTimeout(800);
    const c = await centreOf(page, 'clue_scroll_hit');
    expect(c, 'the scroll is in view once turned to').not.toBeNull();
    await page.mouse.click(c?.x ?? 0, c?.y ?? 0);
    await expect.poll(async () => (await qa(page))?.clue).toBe(true);
    await expect(game.cluebook).toContainText(clue.zh);
    expect(await game.stored('found')).toEqual([3]);
});

/* ------------------------------------------------------------------ picks */

const PICKS: Record<number, string[]> = {
    0: ['book_hit'],
    1: ['ledger_hit', 'abacus_hit', 'strip_hit'],
    2: ['zupu_hit', 'tablets_hit'],
};
const DOOR: Record<number, string> = { 0: 'door2_hingeL', 1: 'door3_hingeL', 2: 'door4_hingeL' };

async function centreOf(page: Page, name: string): Promise<{ x: number; y: number } | null> {
    return page.evaluate((n) => {
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const stage = window.__THREE_GAME_TEST_HOOKS__?.stage() as any;
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const p = stage?.pickables?.find((q: any) => q.object?.name === n);
        if (!p) return null;
        const o = p.object;
        o.geometry.computeBoundingBox();
        const v = o.geometry.boundingBox.getCenter(o.geometry.boundingBox.min.clone());
        v.applyMatrix4(o.matrixWorld).project(stage.camera);
        if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
        const r = stage.container.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    }, name);
}

/* the projected middle of any named node of the room (a door leaf, a lantern) */
async function nodeCentre(page: Page, name: string): Promise<{ x: number; y: number } | null> {
    return page.evaluate((n) => {
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const stage = window.__THREE_GAME_TEST_HOOKS__?.stage() as any;
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        let node: any = null;
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        stage.room.group.traverse((o: any) => {
            if (!node && (o.userData?.name === n || o.name === n)) node = o;
        });
        if (!node) return null;
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        const pts: any[] = [];
        // biome-ignore lint/suspicious/noExplicitAny: the page's three.js objects
        node.traverse((o: any) => {
            if (!o.geometry) return;
            o.geometry.computeBoundingBox();
            const c = o.geometry.boundingBox.getCenter(o.geometry.boundingBox.min.clone());
            pts.push(c.applyMatrix4(o.matrixWorld));
        });
        if (!pts.length) return null;
        const c = pts[0].clone();
        for (const p of pts.slice(1)) c.add(p);
        c.multiplyScalar(1 / pts.length).project(stage.camera);
        if (c.z > 1 || Math.abs(c.x) > 1 || Math.abs(c.y) > 1) return null;
        const r = stage.container.getBoundingClientRect();
        return { x: r.left + ((c.x + 1) / 2) * r.width, y: r.top + ((1 - c.y) / 2) * r.height };
    }, name);
}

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
            { message: 'the view is back at rest', timeout: 20_000 },
        )
        .toBe(true);

for (const index of [0, 1, 2]) {
    test(`room ${index + 1}: every clickable takes a click at its middle, and the door takes none`, async ({
        game,
        page,
    }) => {
        await enter(game, page, index, true);
        await page.waitForTimeout(3000);
        const wrong: string[] = [];
        for (const name of PICKS[index] as string[]) {
            await atRest(page);
            await page.waitForTimeout(1500); /* the camera eases back after the last close-up */
            const guess = await centreOf(page, name);
            expect(guess, `${name} is in the rest view`).not.toBeNull();
            await page.mouse.move(guess?.x ?? 0, guess?.y ?? 0);
            await page.waitForTimeout(1200);
            const c = (await centreOf(page, name)) as { x: number; y: number };
            const before = await usedAll(page);
            await page.mouse.click(c.x, c.y);
            await page.waitForTimeout(300);
            const after = await usedAll(page);
            const got = Object.keys(after).filter((k) => after[k] !== before[k]);
            if (got.length !== 1 || got[0] !== name) wrong.push(`${name} -> ${got.join('+') || 'nothing'}`);
        }
        expect(wrong, 'clicks that went elsewhere').toEqual([]);
        /* the door to the next room: no pickable answers a click on it */
        await atRest(page);
        await page.waitForTimeout(1500);
        const d = await nodeCentre(page, DOOR[index] as string);
        if (d) {
            const before = await usedAll(page);
            await page.mouse.click(d.x, d.y);
            await page.waitForTimeout(300);
            const after = await usedAll(page);
            const got = Object.keys(after).filter((k) => after[k] !== before[k] && !k.startsWith('door'));
            expect(got, 'a click on the door').toEqual([]);
        }
    });
}

/* ------------------------------------------------------------------ the editor and the 3D window */

const KEY: Record<number, string[]> = {
    0: ['display_book', 'lantern_p1', 'lantern_p5', 'lantern_p9', 'door2_hingeL', 'rgate_hingeB'],
    1: ['display_ledger', 'door3_hingeL'],
    2: ['display_zupu', 'tablet_blank', 'incense_stick2', 'door4_hingeL'],
};

for (const [w, h] of [
    [1366, 768],
    [1280, 720],
] as const) {
    test(`at ${w}x${h} the editor hides none of the rooms' key objects`, async ({ game, page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hidden: string[] = [];
        for (const index of [0, 1, 2]) {
            await enter(game, page, index, true);
            await page.waitForTimeout(2500);
            for (const name of KEY[index] as string[]) {
                const c = await nodeCentre(page, name);
                if (!c) {
                    hidden.push(`room ${index + 1} ${name}: out of the view`);
                    continue;
                }
                const on = await page.evaluate(({ x, y }) => {
                    const el = document.elementFromPoint(x, y);
                    return !!el && !!document.getElementById('scene')?.contains(el);
                }, c);
                if (!on) hidden.push(`room ${index + 1} ${name}: covered at ${c.x.toFixed(0)},${c.y.toFixed(0)}`);
            }
        }
        expect(hidden).toEqual([]);
    });
}

/* ------------------------------------------------------------------ frights and the low tier */

const FRIGHTS: Record<number, string[]> = { 0: ['prints', 'gate'], 1: ['beads', 'master'], 2: ['incense', 'candles'] };

for (const index of [0, 1, 2]) {
    test(`room ${index + 1}: each fright plays and puts the room back`, async ({ game, page }) => {
        await enter(game, page, index, true);
        const before = await qa(page);
        for (const id of FRIGHTS[index] as string[]) {
            await page.evaluate(async (f) => {
                const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as {
                    qa: { fire(id: string): Promise<void> };
                };
                const q = (window as unknown as { __F5_DREAD__?: { warp: number } }).__F5_DREAD__;
                if (q) q.warp = 8;
                await room.qa.fire(f);
            }, id);
            await page.waitForTimeout(600);
            const after = await qa(page);
            expect(after?.fright ?? null, `${id} has ended`).toBeNull();
            for (const k of Object.keys(before ?? {})) {
                if (k === 'fright') continue;
                expect(after?.[k], `${id}: ${k} back as it was`).toEqual(before?.[k]);
            }
        }
    });
}

test('the low tier: the three rooms build and run with no errors', async ({ game, page }) => {
    await game.open(`${game.url}&calm`);
    // biome-ignore lint/suspicious/noExplicitAny: the page's QA hooks (the typed copy leaves lowQuality out)
    await page.evaluate(() => (window as any).__THREE_GAME_TEST_HOOKS__.lowQuality());
    for (const index of [0, 1, 2]) {
        if (index > 0) await game.jumpTo(index);
        await expect.poll(async () => (await qa(page)) !== null).toBe(true);
        await page.waitForTimeout(1500);
    }
    // biome-ignore lint/suspicious/noExplicitAny: the page's stage
    expect(await page.evaluate(() => !!(window as any).__THREE_GAME_TEST_HOOKS__.stage().lowQuality)).toBe(true);
});
