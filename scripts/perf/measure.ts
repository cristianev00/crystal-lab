import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { type Browser, chromium, type Page } from '@playwright/test';
import { serveStatic } from '../golden/static-server';

/* Frame time of every room, on a normal GPU and on our weak-PC stand-in (architecture.md §8).

     pnpm perf                              every floor whose dist folder exists, both runs
     pnpm perf --floor=4 --run=nogpu        only Floor 4, only the software-rendered run
     pnpm perf --seconds=5 --settle=4       how long to measure each room at rest, and how long to wait before

   It builds nothing: it serves dist, dist-floor2, dist-floor3, dist-floor4 and dist-floor5 as they are (build them first with
   pnpm build, build:floor2, build:floor3, build:floor4, build:floor5). Chrome is the one installed on this machine (channel
   'chrome', headless), on a static server on 127.0.0.1, at 1366x768, teacher mode, #calm (no frights), pinned seed.

   Two runs:
     gpu     Chrome as it starts on this machine
     nogpu   --disable-gpu: WebGL is drawn on the CPU (SwiftShader), our stand-in for a weak integrated GPU.
             Budget: p95 frame time <= 33 ms on this run (30 fps).

   One page per floor, like a student moving through the rooms: the low tier decides once, in the first seconds of
   the page, and then stays (it may only step the resolution further down). Each room is opened with
   window.__THREE_GAME_TEST_HOOKS__.setState('levelN'), left to settle until its shaders are compiled (a second with
   no frame gap over 100 ms), then its frames are timed with requestAnimationFrame for --seconds. The table gives the average and the
   95th percentile frame time, the draw calls and triangles of one frame (every pass, from
   window.__THREE_GAME_DIAGNOSTICS__), the pixel ratio and MSAA samples, and whether the low tier is on. The machine load (uptime) is
   printed before and after, because other work on the machine slows the frames too. */

const ROOT = path.resolve(import.meta.dirname, '../..');
const VIEWPORT = { width: 1366, height: 768 };
/* §8: p95 <= 33 ms, that is 30 fps. requestAnimationFrame only comes on a 60 Hz refresh, so the gaps are 16.7, 33.3,
   50 ms ...: a frame that makes 30 fps measures 33.3-33.4 ms. The check allows that refresh jitter (half a ms). */
const BUDGET_P95_MS = 1000 / 30 + 0.5;

interface Floor {
    number: number;
    dir: string;
    hash: string;
}

const FLOORS: Floor[] = [
    { number: 1, dir: 'dist', hash: '#teacher&calm' },
    { number: 2, dir: 'dist-floor2', hash: '#teacher&calm' },
    { number: 3, dir: 'dist-floor3', hash: '#teacher&calm&seed=1' },
    { number: 4, dir: 'dist-floor4', hash: '#teacher&calm&seed=1' },
    { number: 5, dir: 'dist-floor5', hash: '#teacher&calm&seed=1' },
];

type RunName = 'gpu' | 'nogpu';
const RUNS: Record<RunName, string[]> = {
    gpu: [],
    /* newer Chrome only falls back to SwiftShader for WebGL when asked to */
    nogpu: ['--disable-gpu', '--enable-unsafe-swiftshader'],
};

/* the same fixed Math.random as the golden screenshots, so dust and sparks start alike on every run */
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
    floors: number[];
    runs: RunName[];
    seconds: number;
    settle: number;
    out: string | null;
}

function parseArgs(args: string[]): Options {
    const o: Options = { floors: [1, 2, 3, 4, 5], runs: ['gpu', 'nogpu'], seconds: 5, settle: 4, out: null };
    for (const arg of args) {
        if (arg === '--') continue;
        else if (arg.startsWith('--floor=')) o.floors = arg.slice(8).split(',').map(Number);
        else if (arg.startsWith('--run=')) o.runs = arg.slice(6).split(',') as RunName[];
        else if (arg.startsWith('--seconds=')) o.seconds = Number(arg.slice(10));
        else if (arg.startsWith('--settle=')) o.settle = Number(arg.slice(9));
        else if (arg.startsWith('--out=')) o.out = arg.slice(6);
        else throw new Error(`Unknown option ${arg}. See the comment at the top of scripts/perf/measure.ts.`);
    }
    if (o.runs.some((r) => !(r in RUNS))) throw new Error('--run takes gpu and nogpu.');
    return o;
}

interface RoomRow {
    floor: number;
    room: number;
    avg: number;
    p95: number;
    frames: number;
    calls: number;
    triangles: number;
    low: boolean;
    pixelRatio: number;
    msaa: number | string;
}

const uptime = (): string => {
    try {
        return execSync('uptime', { encoding: 'utf8' }).trim();
    } catch {
        return '(uptime not available)';
    }
};

/* time requestAnimationFrame for `seconds` inside the page; returns the frame gaps in ms */
const TIME_FRAMES = (seconds: number) => `new Promise((done) => {
    const gaps = [];
    let last = 0;
    const end = performance.now() + ${seconds * 1000};
    const tick = (now) => {
        if (last) gaps.push(now - last);
        last = now;
        if (now < end) requestAnimationFrame(tick);
        else done(gaps);
    };
    requestAnimationFrame(tick);
})`;

async function rendererName(page: Page): Promise<string> {
    return (await page.evaluate(`(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return 'no WebGL2';
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    })()`)) as string;
}

async function measureFloor(browser: Browser, floor: Floor, o: Options): Promise<RoomRow[]> {
    const server = await serveStatic(path.join(ROOT, floor.dir));
    const rows: RoomRow[] = [];
    try {
        const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
        await context.addInitScript({ content: PIN_RANDOM });
        const page = await context.newPage();
        page.on('pageerror', (e) => console.log(`    page error: ${e.message}`));
        await page.goto(`${server.origin}/${floor.hash}`);
        await page.waitForFunction(
            '!!window.__THREE_GAME_TEST_HOOKS__ && !!document.querySelector("#task h1")',
            undefined,
            { timeout: 120_000 },
        );
        /* the power flicker is a few exposure tweens: switched off so every room is timed alike */
        await page.evaluate(
            'const s = window.__THREE_GAME_TEST_HOOKS__.stage(); if (s) s.nextFlicker = Infinity; true',
        );
        /* let the low tier make up its mind: it counts 3 s of frames after the first 1.5 s, but skips the long gaps
           of loading, so on the CPU renderer it can take a while; the switch then recompiles every shader */
        await page.waitForFunction('window.__THREE_GAME_TEST_HOOKS__.stage().clock.elapsedTime > 12', undefined, {
            timeout: 120_000,
        });
        console.log(`  floor ${floor.number}: WebGL renderer ${await rendererName(page)}`);
        for (let id = 0; id <= 12; id++) {
            const ok = (await page.evaluate(
                `window.__THREE_GAME_TEST_HOOKS__.setState('level${id}').then(() => true, () => false)`,
            )) as boolean;
            if (!ok) continue;
            await page.waitForTimeout(o.settle * 1000);
            /* "at rest": a new room compiles its shaders (seconds on the CPU renderer); wait until a whole second
               passes without a frame gap over 100 ms (at most 10 s), so the table shows the room, not its loading */
            for (let k = 0; k < 10; k++) {
                const quiet = (await page.evaluate(TIME_FRAMES(1))) as number[];
                if (Math.max(...quiet) < 100) break;
            }
            const gaps = ((await page.evaluate(TIME_FRAMES(o.seconds))) as number[]).sort((a, b) => a - b);
            const diag = (await page.evaluate('window.__THREE_GAME_DIAGNOSTICS__')) as {
                renderer: { calls: number; triangles: number };
                lowQuality: boolean;
                pixelRatio: number;
                msaa?: number;
            } | null;
            const avg = gaps.reduce((s, g) => s + g, 0) / Math.max(1, gaps.length);
            const p95 = gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 0.95))] ?? 0;
            const row: RoomRow = {
                floor: floor.number,
                room: id,
                avg,
                p95,
                frames: gaps.length,
                calls: diag?.renderer.calls ?? 0,
                triangles: diag?.renderer.triangles ?? 0,
                low: !!diag?.lowQuality,
                pixelRatio: diag?.pixelRatio ?? 0,
                msaa: diag?.msaa ?? '?',
            };
            rows.push(row);
            console.log(
                `    room ${id}: avg ${avg.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms, low ${row.low}, pixel ratio ${row.pixelRatio}`,
            );
        }
        await context.close();
    } finally {
        await server.close();
    }
    return rows;
}

function table(run: RunName, rows: RoomRow[]): string {
    const lines = [
        `| floor · room | avg ms | p95 ms | frames | draw calls | triangles | pixel ratio | MSAA | low tier |${run === 'nogpu' ? ' p95 ≤ 33 (30 fps) |' : ''}`,
        `|---|---|---|---|---|---|---|---|---|${run === 'nogpu' ? '---|' : ''}`,
    ];
    for (const r of rows) {
        lines.push(
            `| F${r.floor} · ${r.room} | ${r.avg.toFixed(1)} | ${r.p95.toFixed(1)} | ${r.frames} | ${r.calls} | ${r.triangles} | ${r.pixelRatio} | ${r.msaa} | ${r.low ? 'on' : 'off'} |${run === 'nogpu' ? ` ${r.p95 <= BUDGET_P95_MS ? 'yes' : 'NO'} |` : ''}`,
        );
    }
    return lines.join('\n');
}

async function main(): Promise<number> {
    const o = parseArgs(process.argv.slice(2));
    const floors = FLOORS.filter((f) => o.floors.includes(f.number));
    const missing = floors.filter((f) => !fs.existsSync(path.join(ROOT, f.dir, 'index.html')));
    for (const f of missing) console.log(`skipping floor ${f.number}: ${f.dir}/index.html does not exist (build it)`);
    const present = floors.filter((f) => !missing.includes(f));

    const report: string[] = [];
    const before = uptime();
    report.push(`machine load before: ${before}`);
    console.log(`machine load before: ${before}`);
    for (const run of o.runs) {
        console.log(`\nrun ${run} (${RUNS[run].join(' ') || 'no extra flags'})`);
        let browser: Browser;
        try {
            browser = await chromium.launch({ channel: 'chrome', headless: true, args: RUNS[run] });
        } catch (error) {
            console.error(`Playwright could not start the installed Chrome: ${String(error)}`);
            return 2;
        }
        const rows: RoomRow[] = [];
        try {
            for (const floor of present) rows.push(...(await measureFloor(browser, floor, o)));
        } finally {
            await browser.close();
        }
        report.push(
            `\n### ${run}: ${RUNS[run].join(' ') || 'Chrome as it starts'} · 1366x768 · ${o.seconds} s at rest per room\n`,
        );
        report.push(table(run, rows));
        if (run === 'nogpu') {
            const over = rows.filter((r) => r.p95 > BUDGET_P95_MS);
            report.push(
                `\n${rows.length - over.length} of ${rows.length} rooms within p95 ≤ 33 ms (30 fps)${over.length ? ` (over: ${over.map((r) => `F${r.floor}·${r.room}`).join(', ')})` : ''}`,
            );
        }
    }
    report.push(`\nmachine load after: ${uptime()}`);
    const text = report.join('\n');
    console.log(`\n${text}`);
    if (o.out) {
        fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
        fs.writeFileSync(path.resolve(o.out), `${text}\n`);
        console.log(`\nsaved ${o.out}`);
    }
    return 0;
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    },
);
