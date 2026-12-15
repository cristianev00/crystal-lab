/* The six rooms on classroom screens with every hint open, and the slow-PC picture. node test/floor6/small.mjs <out dir> */
import { chromium } from '@playwright/test';
const out = process.argv[2], b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=metal', '--enable-gpu'] }), errs = [];
for (const [W, H] of [[1280, 720], [1366, 768], [1366, 633], [1280, 600], [1920, 1080]]) {
    const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`file://${process.cwd()}/dist-floor6/index.html#teacher&seed=44`); await p.waitForFunction(() => window.__T, null, { timeout: 60000 });
    for (let id = 1; id <= 6; id++) {
        await p.evaluate((k) => { window.__T.page.store.set('desks', true); window.__T.go(`code${k}`); }, id); await p.waitForTimeout(1500);
        for (let i = 0; i < 6; i++) { const h = p.getByRole('button', { name: /提示/ }).first(); if (!(await h.count()) || !(await h.isEnabled())) break; await h.click(); await p.waitForTimeout(120); }
        const cut = await p.evaluate(() => { const bad = []; const vis = (e) => { const r = e.getBoundingClientRect(); return r.width && r.height; }; if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) bad.push(`page scrolls ${document.documentElement.scrollHeight}`); for (const e of document.querySelectorAll('main *, section, button')) { if (!vis(e) || e.closest('#ghost-code')) continue; const s = getComputedStyle(e); if (/auto|scroll|hidden/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 3 && !e.closest('.cm-editor') && e.id !== 'view') bad.push(`${e.id || e.className} ${e.scrollHeight}>${e.clientHeight}`); const r = e.getBoundingClientRect(); if (e.tagName === 'BUTTON' && !e.closest('#view') && (r.bottom > innerHeight + 1 || r.right > innerWidth + 1)) bad.push(`button off screen: ${e.textContent.slice(0, 12)}`); } return [...new Set(bad)]; });
        console.log(`${W}x${H} room ${id}:`, cut.length ? cut.join(' | ') : 'fits'); if (H !== 1080) await p.screenshot({ path: `${out}/r-${W}x${H}-${id}.png` });
    }
    await p.close();
}
if (process.argv[3] === "rooms") { await b.close(); process.exit(); }
const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); await p.goto(`file://${process.cwd()}/dist-floor6/index.html#teacher&seed=44`); await p.waitForFunction(() => window.__T, null, { timeout: 60000 });
const perf = async (label) => { for (const n of ['clocks', 'platform', 'classroom', 'ending']) { await p.evaluate((k) => { window.__T.go(k); }, n); await p.waitForTimeout(3500); const a = await p.evaluate(() => [window.__T.frames, performance.now()]); await p.waitForTimeout(2000); const z = await p.evaluate(() => [window.__T.frames, performance.now(), window.__T.info().calls, window.__T.info().triangles]); console.log(label, n, `${Math.round(((z[0] - a[0]) / (z[1] - a[1])) * 1000)} fps`, `${z[2]} calls`, `${Math.round(z[3] / 1000)}k triangles`); await p.screenshot({ path: `${out}/q-${label}-${n}.png` }); } };
await perf('best'); await p.evaluate(() => { for (let i = 0; i < 3; i++) window.__T.lower(); }); await perf('low'); const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 }); await perf('low-cpu6');
console.log('errors:', errs.length ? [...new Set(errs)].join('\n') : 'none'); await b.close();
