import fs from 'node:fs';
import path from 'node:path';
import { type Browser, chromium } from '@playwright/test';
import { serveStatic } from '../golden/static-server';

/* Does every room fit on one screen? Screenshots of every room of every floor at the lab screen (1366x768) and the
   projector (1280x720), plus a measured list of what is cut.

     pnpm tsx scripts/perf/layout.ts                       all floors whose dist folder exists, both sizes
     pnpm tsx scripts/perf/layout.ts --floor=4 --size=1280x720 --out=artifacts/layout

   Builds nothing (serves dist, dist-floor2, dist-floor3, dist-floor4, dist-floor5 as they are). Teacher mode, #calm, pinned seed,
   room opened with window.__THREE_GAME_TEST_HOOKS__.setState. Saves floorF-roomR-WxH.png in --out (default
   artifacts/layout) and prints, per room, whatever does not fit:
     page      the page scrolls (document taller or wider than the window)
     task      the TASK box has more text than it shows (it would need scrolling)
     editor    a code line is wider than the editor (it is cut at the right edge)
     code      the code is taller than the editor (it would need scrolling)
   A room with nothing listed fits. */

const ROOT = path.resolve(import.meta.dirname, '../..');

const FLOORS = [
    { number: 1, dir: 'dist', hash: '#teacher&calm' },
    { number: 2, dir: 'dist-floor2', hash: '#teacher&calm' },
    { number: 3, dir: 'dist-floor3', hash: '#teacher&calm&seed=1' },
    { number: 4, dir: 'dist-floor4', hash: '#teacher&calm&seed=1' },
    { number: 5, dir: 'dist-floor5', hash: '#teacher&calm&seed=1' },
];

const PIN_RANDOM = `(() => {
    let a = 0x1badf00d;
    Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
})();`;

/* measured inside the page: what overflows, in CSS pixels */
const MEASURE = `(() => {
    const d = document.documentElement;
    const out = [];
    if (d.scrollHeight > innerHeight + 1 || d.scrollWidth > innerWidth + 1)
        out.push('page ' + d.scrollWidth + 'x' + d.scrollHeight);
    const task = document.getElementById('task');
    if (task && task.scrollHeight > task.clientHeight + 1)
        out.push('task +' + (task.scrollHeight - task.clientHeight) + 'px');
    const sc = document.querySelector('#code .cm-scroller');
    if (sc && sc.scrollWidth > sc.clientWidth + 1) out.push('editor +' + (sc.scrollWidth - sc.clientWidth) + 'px');
    if (sc && sc.scrollHeight > sc.clientHeight + 1) out.push('code +' + (sc.scrollHeight - sc.clientHeight) + 'px');
    return out;
})()`;

function parseArgs(args: string[]) {
    const o = {
        floors: [1, 2, 3, 4, 5],
        sizes: [
            { width: 1366, height: 768 },
            { width: 1280, height: 720 },
        ],
        out: 'artifacts/layout',
        hints: false,
    };
    for (const arg of args) {
        if (arg === '--') continue;
        else if (arg.startsWith('--floor=')) o.floors = arg.slice(8).split(',').map(Number);
        else if (arg.startsWith('--size='))
            o.sizes = arg
                .slice(7)
                .split(',')
                .map((s) => {
                    const [width, height] = s.split('x').map(Number);
                    return { width: width as number, height: height as number };
                });
        else if (arg.startsWith('--out=')) o.out = arg.slice(6);
        else if (arg === '--hints') o.hints = true;
        else throw new Error(`Unknown option ${arg}. See the comment at the top of scripts/perf/layout.ts.`);
    }
    return o;
}

async function main(): Promise<number> {
    const o = parseArgs(process.argv.slice(2));
    const outDir = path.resolve(ROOT, o.out);
    fs.mkdirSync(outDir, { recursive: true });
    const browser: Browser = await chromium.launch({ channel: 'chrome', headless: true });
    const problems: string[] = [];
    let shots = 0;
    try {
        for (const floor of FLOORS.filter((f) => o.floors.includes(f.number))) {
            if (!fs.existsSync(path.join(ROOT, floor.dir, 'index.html'))) {
                console.log(`skipping floor ${floor.number}: ${floor.dir}/index.html does not exist`);
                continue;
            }
            const server = await serveStatic(path.join(ROOT, floor.dir));
            try {
                for (const size of o.sizes) {
                    const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
                    await context.addInitScript({ content: PIN_RANDOM });
                    const page = await context.newPage();
                    page.on('dialog', (d) => d.accept()); /* the paid hint's confirm */
                    await page.goto(`${server.origin}/${floor.hash}`);
                    await page.waitForFunction(
                        '!!window.__THREE_GAME_TEST_HOOKS__ && !!document.querySelector("#task h1")',
                        undefined,
                        { timeout: 120_000 },
                    );
                    await page.evaluate('document.fonts.ready.then(() => true)');
                    for (let id = 0; id <= 12; id++) {
                        const ok = (await page.evaluate(
                            `window.__THREE_GAME_TEST_HOOKS__.setState('level${id}').then(() => true, () => false)`,
                        )) as boolean;
                        if (!ok) continue;
                        await page.waitForTimeout(1200);
                        if (o.hints) {
                            /* both hints open: the task box at its fullest (the paid one is accepted) */
                            for (let k = 0; k < 2; k++) {
                                const hint = page.locator('#hint');
                                if (await hint.isEnabled()) await hint.click();
                            }
                            await page.waitForTimeout(400);
                        }
                        const cut = (await page.evaluate(MEASURE)) as string[];
                        const name = `floor${floor.number}-room${id}-${size.width}x${size.height}${o.hints ? '-hints' : ''}.png`;
                        await page.screenshot({ path: path.join(outDir, name), animations: 'disabled', caret: 'hide' });
                        shots++;
                        const line = `${name.padEnd(34)} ${cut.length ? cut.join(', ') : 'fits'}`;
                        console.log(line);
                        if (cut.length) problems.push(line);
                    }
                    await context.close();
                }
            } finally {
                await server.close();
            }
        }
    } finally {
        await browser.close();
    }
    console.log(`\n${shots} screenshots in ${path.relative(ROOT, outDir)}; ${problems.length} with something cut`);
    for (const p of problems) console.log(`  ${p}`);
    return 0;
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    },
);
