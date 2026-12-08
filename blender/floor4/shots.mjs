// shots.mjs  -  in-game screenshots of the Floor 4 rooms, for judging the Blender work as the student sees it.
//
//   node blender/floor4/shots.mjs --url http://127.0.0.1:5274 --out artifacts/floor4-beauty --name after
//   node blender/floor4/shots.mjs --dir dist-floor4 --out /tmp/x --name now --rooms 3,4
//   node blender/floor4/shots.mjs --url ... --views blender/floor4/views.json --name closeup --scale 2 --canvas
//
// Serves nothing itself: --url is a running `VITE_FLOOR=4 vite` dev server, or --dir is a built dist-floor4 folder
// (served on a throwaway static server). Chrome (the installed one) at 1366x768, teacher mode, #calm, seed 1, Math.random
// pinned and the power flicker off, so two runs of the same GLB give the same picture.
//   no --views     the full page of every room's rest view: <out>/room<N>-<name>.png
//   --views f.json { "3": [{ "name": "bench", "rest": [x, y, z], "look": [x, y, z], "fov": 55 }] }: the 3D window only
//                  (with --canvas, else the full page), from that camera: <out>/room<N>-<view name>-<name>.png
//   --scale 2      device pixel ratio 2 (the window is cropped to the 3D view); --size 1920x1080 changes the window
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '@playwright/test';

const argv = process.argv.slice(2);
const opt = (k, d) => {
    const i = argv.indexOf(`--${k}`);
    return i >= 0 ? argv[i + 1] : d;
};
const has = (k) => argv.includes(`--${k}`);
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const out = path.resolve(ROOT, opt('out', 'artifacts/floor4-beauty'));
const name = opt('name', 'after');
const rooms = opt('rooms', '1,2,3,4,5,6').split(',').map(Number);
const [W, H] = opt('size', '1366x768').split('x').map(Number);
const scale = Number(opt('scale', '1'));
const views = opt('views') ? JSON.parse(fs.readFileSync(path.resolve(ROOT, opt('views')), 'utf8')) : null;
const wait = Number(opt('wait', '1600'));
fs.mkdirSync(out, { recursive: true });

const PIN_RANDOM = `(() => {
    let a = 0x1badf00d;
    Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
})();`;

function serveDir(dir) {
    const base = path.resolve(ROOT, dir);
    const server = http.createServer((req, res) => {
        const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        const file = path.join(base, p.endsWith('/') ? `${p}index.html` : p);
        if (!file.startsWith(base) || !fs.existsSync(file)) return res.writeHead(404).end();
        res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

const served = has('dir') ? await serveDir(opt('dir')) : null;
const origin = served ? served.origin : opt('url', 'http://127.0.0.1:5274');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: has('nogpu') ? ['--disable-gpu', '--enable-unsafe-swiftshader'] : [] });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: scale });
await context.addInitScript({ content: PIN_RANDOM });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('page error:', e.message));
page.on('dialog', (d) => d.accept());
await page.goto(`${origin}/#teacher&calm&seed=1`);
await page.waitForFunction('!!window.__THREE_GAME_TEST_HOOKS__ && !!document.querySelector("#task h1")', undefined, { timeout: 180000 });
await page.evaluate('document.fonts.ready.then(() => true)');
await page.evaluate('const s = window.__THREE_GAME_TEST_HOOKS__.stage(); if (s) s.nextFlicker = Infinity; true');

for (const id of rooms) {
    await page.evaluate(`window.__THREE_GAME_TEST_HOOKS__.setState('level${id}').then(() => true)`);
    await page.waitForTimeout(wait);
    const frame = page.locator('#stage, canvas').first();
    const box = await page.evaluate(`(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
    if (!views) {
        const file = path.join(out, `room${id}-${name}.png`);
        await page.screenshot({ path: file, animations: 'disabled', caret: 'hide', ...(has('canvas') || scale > 1 ? { clip: box } : {}) });
        console.log(file);
        continue;
    }
    for (const v of views[String(id)] ?? []) {
        await page.evaluate(
            `(() => { const s = window.__THREE_GAME_TEST_HOOKS__.stage(); s.sway = 0; s.home = null;
                if (window.gsap) { window.gsap.killTweensOf(s.rest); window.gsap.killTweensOf(s.look); }
                Object.assign(s.rest, { x: ${v.rest[0]}, y: ${v.rest[1]}, z: ${v.rest[2]} }); s.look.set(${v.look.join(',')});
                s.gaze.toYaw = 0; s.gaze.toPitch = 0; s.gaze.yaw = 0; s.gaze.pitch = 0;
                s.camera.fov = ${v.fov ?? 55}; s.camera.updateProjectionMatrix(); })()`,
        );
        await page.waitForTimeout(500);
        const file = path.join(out, `room${id}-${v.name}-${name}.png`);
        await page.screenshot({ path: file, animations: 'disabled', caret: 'hide', ...(has('canvas') || scale > 1 ? { clip: box } : {}) });
        console.log(file);
    }
}
await browser.close();
served?.close();
void H;
