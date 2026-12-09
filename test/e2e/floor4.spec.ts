import { PASSWORDS } from '../../src/floors/floor4/data.ts';
import { clueText, resultsLine } from '../../src/floors/floor4/kit/notebook.ts';
import { charList } from '../../src/floors/floor4/strings.ts';
import { DATA, expect, LOGIC, test } from './support/floor4';
import { playFloor } from './support/flows';
import type { Game } from './support/game';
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
       does not test 3D picking. Only room 5 (the pillar notice) and the bonus room (the codebook) still hide a value. */
    const notice = clueText(5, DATA) as { zh: string; en: string };
    const codebook = resultsLine(DATA, []);
    expect(notice.zh).toContain(`前 ${DATA.room5.k} 个字符`);

    await game.open();
    await game.jumpTo(4);
    await expect(game.cluebook).toHaveText('');
    await game.clueFound(notice);
    await expect(game.cluebook).toHaveClass(/\bon\b/);
    await expect(game.cluebook).toContainText(notice.zh);
    await expect(game.cluebook).toContainText(notice.en);

    await game.jumpTo(5);
    await expect(game.cluebook).toHaveText('');
    await game.clueFound(codebook);
    await expect(game.cluebook).toContainText(codebook.zh);

    await game.reload();
    await game.jumpTo(4);
    await expect(game.cluebook).toContainText(notice.en);
    await game.jumpTo(5);
    await expect(game.cluebook).toContainText(codebook.en);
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
            await expect(ending).toContainText('钟走到了 00:00。1936 年的那班末班车，终于进站了。');
            await expect(ending).toContainText('克拉拉的儿子菲利克斯挥了挥车票，上了回巩县的车。');
            await expect(ending).toContainText(`他留下的词是「${word}」`);
            await expect(ending).toContainText(DATA.room6.meaning.en);
            await expect(ending).toContainText('第四层通关！');
            expect(await game.stored('gate')).toMatchObject({ wrong: 0 });
        },
    });
});

test('the finale reaches the ending card in about 22 s (well under 30 s) and gives the Run button back', async ({
    game,
    page,
    plan,
}) => {
    const room = plan.rooms[5];
    await game.open();
    await game.jumpTo(5);
    await game.setCode(room.answer);
    const ending = page.locator('#scene .f4-ending');
    const started = Date.now();
    await page.locator('#run').click();
    /* the teacher's way out is there while it plays */
    await expect(page.locator('#scene .f4-skip'), 'the skip button').toBeVisible({ timeout: 15_000 });
    await expect(ending, 'the ending card').toBeVisible({ timeout: 40_000 });
    const seconds = (Date.now() - started) / 1000;
    /* about 22 s on this machine; the bound leaves room for a loaded test run (the beats are timed in real seconds) */
    expect(seconds, `from Run to the ending card: ${seconds.toFixed(1)} s`).toBeLessThan(30);
    await expect(page.locator('#scene .f4-skip'), 'the skip button goes with the card').toHaveCount(0);
    await expect(page.locator('#run'), 'the Run button comes back').toBeEnabled({ timeout: 15_000 });
    await expect(page.locator('#log .verdict').last()).toContainText(DATA.room6.word);
});

test('Esc skips the finale straight to the ending card, with FELIX on the gate', async ({ game, page, plan }) => {
    const room = plan.rooms[5];
    await game.open();
    await game.jumpTo(5);
    await game.setCode(room.answer);
    await page.locator('#run').click();
    const skip = page.locator('#scene .f4-skip');
    await expect(skip, 'the skip button').toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(4000); /* into the finale: the clock, the gate */
    const asked = Date.now();
    await page.keyboard.press('Escape');
    const ending = page.locator('#scene .f4-ending');
    await expect(ending, 'the ending card, at once').toBeVisible({ timeout: 3_000 });
    expect(Date.now() - asked, 'the card comes within a second or two').toBeLessThan(3000);
    await expect(skip).toHaveCount(0);
    await expect(ending).toContainText('第四层通关！');
    await expect(page.locator('#run'), 'the Run button comes back').toBeEnabled({ timeout: 10_000 });
    /* the room's QA state (room6.scene.ts qa.state): the gate's screen and the swing gates */
    const gate = () =>
        page.evaluate(() => {
            const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as
                | { qa?: { state(): { pw: string; gateOpen: number } } }
                | undefined;
            return room?.qa?.state() ?? null;
        });
    await expect.poll(async () => (await gate())?.pw, { message: 'FELIX on the gate' }).toBe('FELIX');
    expect((await gate())?.gateOpen, 'the gate is open').toBe(1);
});

test('rooms 2-4 are solvable from the task box alone: no clue opened, the notebook stays empty', async ({
    game,
    plan,
}) => {
    await game.open();
    for (const index of [1, 2, 3]) {
        const room = plan.rooms[index];
        await game.jumpTo(index);
        /* the value this PC needs is in the task box itself (rooms 2-4 hide nothing) */
        const value = [String(DATA.room2.price), `'${DATA.room3.code}'`, `'${DATA.room4.fix}'`][index - 1] as string;
        await expect(game.page.locator('#task'), `room ${room.id}'s task box names the value`).toContainText(value);
        await game.setCode(room.answer);
        const verdict = await game.run();
        expect(verdict.kind, `${room.title.en}: ${verdict.text}`).toBe('solved');
    }
    expect(await game.stored('found'), 'no clue was found on the way').toBeNull();
    game.expectNoProblems();
});

/* The 惊吓 switch. The scares' director (kit/dread.ts) is driven fast (its QA warp) and the pointer rests on the scene,
   so with the switch on frights come within seconds; with it off, none may come and Felix never shows. */
async function scareRun(game: Game, seconds: number, off: boolean) {
    const page = game.page;
    const seen: { room: number; log: { id: string }[]; felix: number; model: boolean }[] = [];
    await game.open();
    if (off) {
        /* the header's switch, as a teacher turns it off */
        await page.locator('#scares').click();
        await expect(page.locator('#scares')).toContainText('关');
        expect(await page.evaluate(() => localStorage.getItem('escape4.scares'))).toBe('off');
    }
    for (const index of [0, 1, 2, 3, 4, 5]) {
        await game.jumpTo(index);
        await page.evaluate(() => {
            const q = (window as unknown as { __F4_DREAD__?: { warp: number } }).__F4_DREAD__;
            if (q) q.warp = 60;
        });
        const box = await page.locator('#scene').boundingBox();
        if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        let felix = 0;
        for (let k = 0; k < seconds * 4; k++) {
            await page.mouse.move((box?.x ?? 0) + 40 + (k % 7) * 20, (box?.y ?? 0) + 60);
            await page.waitForTimeout(250);
            felix = Math.max(
                felix,
                await page.evaluate(() => {
                    const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as
                        | { station?: { felix: { shown: number } } }
                        | undefined;
                    return room?.station?.felix.shown ?? 0;
                }),
            );
        }
        const log = await page.evaluate(
            () => (window as unknown as { __F4_DREAD__?: { log: { id: string }[] } }).__F4_DREAD__?.log.slice() ?? [],
        );
        /* the station's Felix is the rigged model (kit/felixModel.ts), not the old figure */
        const model = await page.evaluate(() => {
            const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as unknown as
                | { station?: { felix: { group: { userData: { felixModel?: boolean } } } } }
                | undefined;
            return room?.station?.felix.group.userData.felixModel === true;
        });
        seen.push({ room: index + 1, log, felix, model });
    }
    return seen;
}

test('with the 惊吓 switch off, no scare ever fires and Felix never shows', async ({ game }) => {
    const seen = await scareRun(game, 4, true);
    for (const r of seen) {
        expect(r.log, `room ${r.room}: frights with the switch off`).toEqual([]);
        expect(r.felix, `room ${r.room}: Felix with the switch off`).toBe(0);
        expect(r.model, `room ${r.room}: the Felix kept away is the rigged model`).toBe(true);
    }
    game.expectNoProblems();
});

/* The art of src/floors/floor4/art (kit/art.ts): Felix is the rigged model and moves (his joints turn from one frame to
   the next while he stands there), room 5's jump scare has his hollow face, the platform clocks are the cast-iron one. */
test('Felix is the rigged model and moves; the hollow face and the platform clock are there', async ({ game }) => {
    const page = game.page;
    await game.open();
    const art = await page.evaluate(
        () =>
            (
                window as unknown as { __F4_ART__?: () => { models: string[]; pictures: string[]; errors: string[] } }
            ).__F4_ART__?.() ?? null,
    );
    expect(art?.errors, 'nothing failed to load').toEqual([]);
    expect(art?.models).toEqual(
        expect.arrayContaining([
            'felix',
            'felix-hollow',
            'platform-clock',
            'train-car',
            'erqi-tower',
            'suitcase-open',
            'thermos',
        ]),
    );
    expect(art?.pictures.length, 'the eleven pictures').toBe(11);
    await game.jumpTo(2);
    /* show him (the room's QA hook, past the director) and read his joints twice, half a second apart */
    const joints = () =>
        page.evaluate(() => {
            // biome-ignore lint/suspicious/noExplicitAny: three.js objects
            const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as any;
            const g = room?.station?.felix.group;
            // biome-ignore lint/suspicious/noExplicitAny: three.js objects
            let mesh: any = null;
            // biome-ignore lint/suspicious/noExplicitAny: three.js objects
            g?.traverse((o: any) => {
                if (o.isSkinnedMesh && !mesh) mesh = o;
            });
            return {
                model: g?.userData.felixModel === true,
                visible: !!g?.visible,
                bones: mesh?.skeleton.bones.length ?? 0,
                // biome-ignore lint/suspicious/noExplicitAny: three.js objects
                q: (mesh?.skeleton.bones ?? []).flatMap((b: any) => b.quaternion.toArray()) as number[],
            };
        });
    await page.evaluate(() => {
        // biome-ignore lint/suspicious/noExplicitAny: three.js objects
        const room = window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as any;
        /* standing in the aisle, a little aside of the view's middle (he is gone when looked at straight on) */
        void room.qa.felix(8);
    });
    await page.waitForTimeout(800);
    const a = await joints();
    await page.waitForTimeout(1000);
    const b = await joints();
    expect(a.model, 'the station Felix is the model').toBe(true);
    expect(a.bones, 'his 52 joints').toBe(52);
    expect(a.visible, 'shown').toBe(true);
    const moved = a.q.reduce((m, v, i) => Math.max(m, Math.abs(v - (b.q[i] ?? v))), 0);
    expect(moved, 'his joints turn while he stands (breath, sway, the head)').toBeGreaterThan(0.001);
    await game.jumpTo(4);
    const room5 = await page.evaluate(() => {
        // biome-ignore lint/suspicious/noExplicitAny: three.js objects
        const g = (window.__THREE_GAME_TEST_HOOKS__?.stage()?.room as any)?.group;
        return {
            hollow: !!g?.getObjectByName('felix-hollow'),
            clock: !!g?.getObjectByName('platform_clock_platform'),
            city: !!g?.getObjectByName('art_zhengzhou-night'),
        };
    });
    expect(room5).toEqual({ hollow: true, clock: true, city: true });
    game.expectNoProblems();
});

test('with the 惊吓 switch on, the same visit does bring frights (the check above is not empty)', async ({ game }) => {
    const seen = await scareRun(game, 4, false);
    const all = seen.flatMap((r) => r.log);
    expect(all.length, JSON.stringify(seen)).toBeGreaterThan(2);
    game.expectNoProblems();
});

/* The film (kit/cinema.ts): the floor opens on the title shot, every new room on its own arrival move that ends exactly
   on the room's rest view, a solved room's door shot leads into the next room's travel shot, and none of it ever holds
   the student up: typing during a move cuts it to the rest view and the key still reaches the editor. Read through the
   film's QA object (window.__F4_CINEMA__) and the stage. */
interface CinemaLog {
    room: number;
    kind: string;
    ended: string | null;
    reason?: string;
}

async function cinema(game: Game): Promise<{ active: string | null; log: CinemaLog[] }> {
    return game.page.evaluate(() => {
        const c = (window as unknown as { __F4_CINEMA__?: { active(): string | null; log: CinemaLog[] } })
            .__F4_CINEMA__;
        return { active: c?.active() ?? null, log: (c?.log ?? []).map((e) => ({ ...e })) };
    });
}

/* how far the camera is from the room's rest view (its position, what it looks at, its lens) */
async function offRest(game: Game): Promise<number> {
    return game.page.evaluate(() => {
        // biome-ignore lint/suspicious/noExplicitAny: three.js objects
        const s = window.__THREE_GAME_TEST_HOOKS__?.stage() as any;
        const room = s.room;
        const look = room.look;
        return Math.max(
            Math.abs(s.rest.x - room.camera.x),
            Math.abs(s.rest.y - room.camera.y),
            Math.abs(s.rest.z - room.camera.z),
            Math.abs(s.look.x - look.x),
            Math.abs(s.look.y - look.y),
            Math.abs(s.look.z - look.z),
            Math.abs(s.camera.fov - (room.fov ?? s.camera.fov)) / 10,
        );
    });
}

test('the film: the title shot, each room its own arrival ending on the rest view, typing cuts it short, the door shot leads into the next room', async ({
    game,
    page,
    plan,
}) => {
    await game.open();
    /* the opening: the film (kit/reel.ts, test/e2e/floor4-films.spec.ts), then the push with the station's name */
    await expect.poll(async () => (await cinema(game)).active, { message: 'the title shot plays' }).toBe('title');
    await expect(page.locator('#scene .f4-title .zh')).toHaveText('郑州站 · 末班车', { timeout: 15_000 });
    await expect(page.locator('#scene .f4-title .years')).toHaveText('1936 → 1996');
    await expect.poll(async () => (await cinema(game)).active, { timeout: 15_000 }).toBeNull();
    expect((await cinema(game)).log[0]).toMatchObject({ room: 1, kind: 'title', ended: 'done' });
    expect(await offRest(game), 'the opening ends on the rest view').toBeLessThan(1e-4);

    /* a level jump: the room's own move, away from the rest view while it plays, settling on it */
    await game.jumpTo(1);
    await expect.poll(async () => (await cinema(game)).active).toBe('jump');
    expect(await offRest(game), 'the camera is moving, not at rest').toBeGreaterThan(0.05);
    await expect.poll(async () => (await cinema(game)).active, { timeout: 10_000 }).toBeNull();
    expect((await cinema(game)).log.at(-1)).toMatchObject({ room: 2, kind: 'jump', ended: 'done' });
    expect(await offRest(game), 'the move ends on the rest view').toBeLessThan(1e-4);

    /* typing during a move: the move cuts to the rest view at once, and the editor gets every key */
    await game.jumpTo(2);
    await expect.poll(async () => (await cinema(game)).active).toBe('jump');
    await page.locator('#code .cm-content').click();
    expect((await cinema(game)).active, 'a click in the editor does not stop the move').toBe('jump');
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.type('// typed while the camera moved');
    expect((await cinema(game)).log.at(-1)).toMatchObject({ room: 3, kind: 'jump', ended: 'skipped', reason: 'key' });
    expect(await offRest(game), 'cut to the rest view').toBeLessThan(1e-4);
    expect(await game.editorText()).toContain('// typed while the camera moved');

    /* a solved room's door shot hands over to the next room's travel shot */
    await game.jumpTo(0);
    await game.setCode(plan.rooms[0].answer);
    const solved = await game.run();
    expect(solved.kind, solved.text).toBe('solved');
    await game.nextButton.click();
    await expect.poll(async () => (await cinema(game)).log.at(-1)?.kind).toBe('travel');
    expect((await cinema(game)).log.at(-1)?.room).toBe(2);
    await expect.poll(async () => (await cinema(game)).active, { timeout: 10_000 }).toBeNull();
    expect(await offRest(game), 'the travel shot ends on the rest view').toBeLessThan(1e-4);
    game.expectNoProblems();
});
