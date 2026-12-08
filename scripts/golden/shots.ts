import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type Browser, chromium } from '@playwright/test';
import { comparePng } from './png-compare';
import { serveStatic } from './static-server';
import type { FloorRecord } from './types';

/* The screenshots of the golden record: every room of Floors 1-3 at its rest camera, 1366x768, teacher mode.

     pnpm golden:shots                 build the three floors and save test/golden/shots/floorN-roomM.png (M = room id)
     pnpm golden:shots:check           take the shots again and compare them with the saved ones (exit 1 if they differ)

   Options: --floor=1,3 (only these floors)  --no-build (use dist, dist-floor2, dist-floor3 as they are)
            --threshold=0.003 (check: the largest share of different pixels that still counts as a match)
            --tolerance=24 (check: how far a colour channel may move, out of 255, before a pixel counts as different)
            --shift-limit=0.25 (check: how far the average colour channel of the whole picture may move, out of 255)

   It uses the Chrome that is installed on this machine (no browser is downloaded) and serves each build from a tiny
   static server on 127.0.0.1. The room ids come from the golden JSON (test/golden/floorN.json), so record that first. */

const ROOT = path.resolve(import.meta.dirname, '../..');
const GOLDEN = path.join(ROOT, 'test/golden');
const SHOTS = path.join(GOLDEN, 'shots');

const VIEWPORT = { width: 1366, height: 768 };
/** After setState, wait this long so the room has built, the models have settled and the first flicker has happened. */
const SETTLE_MS = 2500;
/** A check passes when at most this share of the pixels moved by more than the channel tolerance. */
const DEFAULT_THRESHOLD = 0.003;
/** Out of 255. Antialiasing and film grain move a pixel a little; a changed light or a moved prop moves it a lot. */
const DEFAULT_TOLERANCE = 24;
/** Out of 255, for the whole picture. A room that is a little lighter or darker everywhere changes no single pixel by much. */
const DEFAULT_SHIFT_LIMIT = 0.25;
/** Floor 2, room 6: the cuckoo number is random per PC; the shots pin it (the golden JSON covers 3, 4 and 5). */
const CUCKOO_EVERY = '4';

interface FloorShots {
    number: 1 | 2 | 3;
    /** the package.json script that builds it */
    script: string;
    dir: string;
    /** teacher mode; Floor 3's numbers come from the seed, so it is pinned too */
    hash: string;
    storage: { name: string; value: string }[];
}

const FLOORS: FloorShots[] = [
    { number: 1, script: 'build', dir: 'dist', hash: '#teacher', storage: [] },
    {
        number: 2,
        script: 'build:floor2',
        dir: 'dist-floor2',
        hash: '#teacher',
        storage: [{ name: 'escape2b.cuckooEvery', value: CUCKOO_EVERY }],
    },
    { number: 3, script: 'build:floor3', dir: 'dist-floor3', hash: '#teacher&seed=1', storage: [] },
];

/* Dust, sparks and candle flames call Math.random while the room runs. A fixed generator makes the first moments of
   every run start from the same place. (This is a string because Playwright runs it inside the page.) */
const PIN_RANDOM = `(() => {
    let a = 0x1badf00d;
    Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
})();`;

interface Options {
    check: boolean;
    build: boolean;
    floors: number[];
    threshold: number;
    tolerance: number;
    shiftLimit: number;
}

function parseArgs(args: string[]): Options {
    const options: Options = {
        check: false,
        build: true,
        floors: [1, 2, 3],
        threshold: DEFAULT_THRESHOLD,
        tolerance: DEFAULT_TOLERANCE,
        shiftLimit: DEFAULT_SHIFT_LIMIT,
    };
    for (const arg of args) {
        if (arg === '--check') options.check = true;
        else if (arg === '--no-build') options.build = false;
        else if (arg.startsWith('--floor=')) options.floors = arg.slice(8).split(',').map(Number);
        else if (arg.startsWith('--threshold=')) options.threshold = Number(arg.slice(12));
        else if (arg.startsWith('--tolerance=')) options.tolerance = Number(arg.slice(12));
        else if (arg.startsWith('--shift-limit=')) options.shiftLimit = Number(arg.slice(14));
        else throw new Error(`Unknown option ${arg}. See the comment at the top of scripts/golden/shots.ts.`);
    }
    if (options.floors.some((n) => !FLOORS.some((f) => f.number === n))) throw new Error('--floor takes 1, 2 and 3.');
    if (!(options.threshold >= 0 && options.threshold <= 1)) throw new Error('--threshold takes a number from 0 to 1.');
    if (!(options.tolerance >= 0 && options.tolerance <= 255))
        throw new Error('--tolerance takes a number from 0 to 255.');
    return options;
}

function build(floor: FloorShots): void {
    const started = Date.now();
    /* VITE_FLOOR picks the floor in the build; the script sets it, so one left over in this shell must not leak in */
    const result = spawnSync('pnpm', ['run', floor.script], {
        cwd: ROOT,
        encoding: 'utf8',
        env: { ...process.env, VITE_FLOOR: undefined },
    });
    if (result.status !== 0) {
        throw new Error(
            `pnpm run ${floor.script} failed (${result.status ?? result.error?.message}):\n${result.stdout}${result.stderr}`,
        );
    }
    const kb = fs.statSync(path.join(ROOT, floor.dir, 'index.html')).size / 1024;
    console.log(
        `built ${floor.dir} with pnpm run ${floor.script} in ${((Date.now() - started) / 1000).toFixed(1)} s (${(kb / 1024).toFixed(1)} MB)`,
    );
}

function roomIds(floor: FloorShots): number[] {
    const file = path.join(GOLDEN, `floor${floor.number}.json`);
    if (!fs.existsSync(file)) throw new Error(`${file} is missing. Run pnpm golden:record first.`);
    return (JSON.parse(fs.readFileSync(file, 'utf8')) as FloorRecord).rooms.map((r) => r.id);
}

interface ShotResult {
    name: string;
    status: 'saved' | 'match' | 'different' | 'missing';
    detail: string;
}

async function shootFloor(
    browser: Browser,
    floor: FloorShots,
    options: Options,
    scratch: string,
): Promise<ShotResult[]> {
    const ids = roomIds(floor);
    const server = await serveStatic(path.join(ROOT, floor.dir));
    const results: ShotResult[] = [];
    try {
        const context = await browser.newContext({
            viewport: VIEWPORT,
            deviceScaleFactor: 1,
            storageState: {
                cookies: [],
                origins: floor.storage.length > 0 ? [{ origin: server.origin, localStorage: floor.storage }] : [],
            },
        });
        await context.addInitScript({ content: PIN_RANDOM });
        const page = await context.newPage();
        const problems: string[] = [];
        page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
        page.on('response', (response) => {
            if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
        });
        page.on('console', (message) => {
            if (message.type() !== 'error') return;
            const url = message.location().url;
            /* the page has no <link rel="icon">, so Chrome asks for /favicon.ico by itself; that 404 says nothing about a room */
            if (url.endsWith('/favicon.ico')) return;
            problems.push(`console.error: ${message.text()}${url ? ` (${url})` : ''}`);
        });

        console.log(
            `\nfloor ${floor.number}: ${server.origin}/${floor.hash}  (${ids.length} rooms: ${ids.join(', ')})`,
        );
        await page.goto(`${server.origin}/${floor.hash}`);
        /* the hooks exist early; the first room is in once its title is on the page (a setState before that would race it) */
        await page.waitForFunction(
            '!!window.__THREE_GAME_TEST_HOOKS__ && !!document.querySelector("#task h1")',
            undefined,
            {
                timeout: 60_000,
            },
        );
        await page.evaluate('document.fonts.ready.then(() => true)');
        /* Two things on the page follow the clock instead of the room. The power flickers (the first dip comes after 6 s
           of stage time and darkens the whole room for a moment) and the "drag to look around" hint (gone after 6 s).
           Both would land on some rooms and miss others, so the flicker is switched off through the stage hook and the
           hint is waited out. Neither is part of how a room looks at rest. */
        await page.evaluate(
            'const s = window.__THREE_GAME_TEST_HOOKS__.stage && window.__THREE_GAME_TEST_HOOKS__.stage(); if (s) s.nextFlicker = Infinity;',
        );
        await page.waitForFunction(
            '(() => { const h = document.querySelector(".look-hint"); return !h || h.classList.contains("gone"); })()',
            undefined,
            { timeout: 30_000 },
        );

        for (const id of ids) {
            const name = `floor${floor.number}-room${id}.png`;
            const seen = problems.length;
            await page.evaluate(`window.__THREE_GAME_TEST_HOOKS__.setState('level${id}')`);
            await page.waitForTimeout(SETTLE_MS);
            const shown = (await page.evaluate(
                'document.getElementById("scene-title").textContent + " | " + document.querySelector("#task h1").textContent',
            )) as string;
            const png = await page.screenshot({ type: 'png', animations: 'disabled', caret: 'hide', scale: 'css' });
            const file = path.join(SHOTS, name);
            let result: ShotResult;
            if (!options.check) {
                fs.mkdirSync(SHOTS, { recursive: true });
                fs.writeFileSync(file, png);
                result = { name, status: 'saved', detail: `${(png.length / 1024).toFixed(0)} KB` };
            } else if (!fs.existsSync(file)) {
                result = { name, status: 'missing', detail: 'no saved shot (run pnpm golden:shots)' };
            } else {
                const d = comparePng(fs.readFileSync(file), png, options.tolerance);
                const measured = `${(d.ratio * 100).toFixed(2)}% of pixels differ (largest change ${d.maxChannelChange}/255), average shift ${d.meanShift.toFixed(2)}/255`;
                const over = [
                    d.ratio > options.threshold ? `over the ${(options.threshold * 100).toFixed(2)}% pixel limit` : '',
                    Math.abs(d.meanShift) > options.shiftLimit
                        ? `over the ${options.shiftLimit}/255 average shift limit`
                        : '',
                ].filter(Boolean);
                if (!d.sameSize) {
                    result = {
                        name,
                        status: 'different',
                        detail: `size is ${d.width}x${d.height}, not ${VIEWPORT.width}x${VIEWPORT.height}`,
                    };
                } else if (over.length === 0) {
                    result = { name, status: 'match', detail: measured };
                } else {
                    fs.writeFileSync(path.join(scratch, name), png);
                    if (d.diffImage)
                        fs.writeFileSync(path.join(scratch, name.replace('.png', '.diff.png')), d.diffImage);
                    result = { name, status: 'different', detail: `${measured}, ${over.join(' and ')}` };
                }
            }
            results.push(result);
            console.log(`  ${name.padEnd(20)} ${result.status.padEnd(9)} ${result.detail}  [${shown}]`);
            for (const p of problems.slice(seen)) console.log(`      ${p.slice(0, 300)}`);
        }
        await context.close();
    } finally {
        await server.close();
    }
    return results;
}

async function main(): Promise<number> {
    const options = parseArgs(process.argv.slice(2));
    const floors = FLOORS.filter((f) => options.floors.includes(f.number));
    /* check mode keeps the new shots and the diff images of a failing check here */
    const scratch = options.check ? fs.mkdtempSync(path.join(os.tmpdir(), 'golden-shots-')) : '';

    for (const floor of floors) {
        if (options.build) build(floor);
        else if (!fs.existsSync(path.join(ROOT, floor.dir, 'index.html'))) {
            throw new Error(`${floor.dir}/index.html does not exist. Run without --no-build.`);
        }
    }

    let browser: Browser;
    try {
        browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch (error) {
        console.error(
            `Playwright could not start the installed Chrome:\n${error instanceof Error ? error.message : String(error)}`,
        );
        return 2;
    }

    const results: ShotResult[] = [];
    try {
        for (const floor of floors) results.push(...(await shootFloor(browser, floor, options, scratch)));
    } finally {
        await browser.close();
    }

    const bad = results.filter((r) => r.status === 'different' || r.status === 'missing');
    console.log('');
    if (!options.check) {
        console.log(`${results.length} screenshots saved in ${path.relative(ROOT, SHOTS)}`);
        return 0;
    }
    console.log(
        `${results.length - bad.length} of ${results.length} screenshots match the saved ones (limits: ${(options.threshold * 100).toFixed(2)}% of pixels, ${options.shiftLimit}/255 average shift).`,
    );
    if (bad.length > 0) {
        console.log(`Different: ${bad.map((r) => r.name).join(', ')}`);
        console.log(`The new shots and red-on-dark diff images are in ${scratch}`);
        return 1;
    }
    fs.rmSync(scratch, { recursive: true, force: true });
    return 0;
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    },
);
