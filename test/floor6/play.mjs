/* Plays the scare test in Chrome and takes pictures. node proto/floor6/play.mjs <scenario> <out dir> */
import { chromium } from '@playwright/test';
const [, , which = 'reveal', out = '.'] = process.argv;
const b = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(`file://${import.meta.dirname}/dist/index.html`); await p.waitForFunction(() => window.__T, null, { timeout: 30000 });
let n = 0; const shot = (name) => p.screenshot({ path: `${out}/${which}-${String(n++).padStart(2, '0')}-${name}.png` });
const go = (k) => p.locator(`[data-go="${k}"]`).first().click(); const w = (ms) => p.waitForTimeout(ms); const choice = (t = 60000) => p.waitForFunction(() => window.__T.choice, null, { timeout: t }); const pick = (id) => p.evaluate((i) => window.__T.pick(i), id);
const bad = () => p.evaluate(() => window.__T.S.bad); const sub = () => p.locator('#sub').innerText();
/* change a line of the code the way a student does: click it, select it, type */
const retype = async (from, lines) => { await survive(); await p.locator('.cm-line', { hasText: from }).first().click(); await p.keyboard.press('Home'); await p.keyboard.press('Shift+End'); await p.keyboard.type(lines, { delay: 15 }); };
const haunted = () => p.evaluate(() => window.__T.haunt.on);
/* live through whatever the Keeper is doing: hit keys when it has the keyboard */
const survive = async () => { for (let i = 0; i < 400 && (await haunted()); i++) { if (await p.locator('#fight').isVisible()) await p.keyboard.press('f'); await w(90); } };
const press = async () => { await survive(); await p.locator('#run').hover(); await w(250); await survive(); await p.locator('#run').click(); await w(250); if (await haunted()) { await survive(); await w(300); await p.locator('#run').click(); } };
const verdict = async (text) => { await press(); await p.locator('#log .verdict', { hasText: text }).waitFor({ timeout: 15000 }); await w(450); };
const listen = async () => { await choice(); await w(300); await p.getByRole('button', { name: '听身边的' }).click(); await w(500); await choice(); await p.getByRole('button', { name: '听门后的' }).click(); await p.waitForFunction(() => !document.body.classList.contains('action'), null, { timeout: 20000 }); await w(400); };
const solve3 = async () => { await retype('if (a > b)', 'if (*a > *b)'); await verdict('通过'); }, solve4 = async () => { await retype('*a = *b;', 'int temp = *a;\n*a = *b;'); await retype('*b = *a;', '*b = temp;'); await verdict('通过'); };
const onward = async () => { await p.locator('#log .next').click(); await w(900); };
if (which === 'haunt') {
    const codeNow = () => p.evaluate(() => window.__T.page.editor.value), saved = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.includes('code.')))), on = () => p.waitForFunction(() => window.__T.haunt.on, null, { timeout: 60000 }), off = () => p.waitForFunction(() => !window.__T.haunt.on, null, { timeout: 60000 });
    const same = async (name, before) => { const now = await codeNow(); console.log(name, now === before[0] && (await saved()) === before[1] ? 'code and save unchanged' : 'CODE CHANGED', '| focus in editor:', await p.evaluate(() => !!document.activeElement?.closest('#code'))); };
    await p.evaluate(() => { window.__T.go('code3'); }); await w(1800); await p.locator('.cm-line', { hasText: 'return 2' }).click(); let was = [await codeNow(), await saved()];
    await on(); await w(1900); await shot('cheat1'); await p.keyboard.type('xyz'); await w(1800); await shot('cheat2'); await w(2600); await shot('cheat3'); await w(2300); await shot('cheat4'); await off(); await same('rewrite', was);
    await p.keyboard.press('ControlOrMeta+z'); console.log('undo after it changes nothing:', (await codeNow()) === was[0]);
    await retype('if (a > b)', 'if (*a > *b)'); was = [await codeNow(), await saved()]; await p.locator('#run').hover(); await on(); await w(700); await shot('pointer1'); await w(1500); await shot('pointer2'); await w(2300); await shot('pointer3'); await off(); await same('pointer', was);
    await w(300); await p.locator('#run').click(); await p.locator('#log .verdict', { hasText: '通过' }).waitFor({ timeout: 15000 }); await w(400); await shot('solved3');
    for (const win of [true, false]) {
        await p.evaluate(() => { window.__T.go('code4'); }); await w(1500); await retype(win ? '*a = *b;' : 'int temp', win ? 'int temp = *a;\n*a = *b;' : 'int temp = *a; '); was = [await codeNow(), await saved()]; await on(); await w(1700); await shot('fight1'); await p.locator('#fight').waitFor({ state: 'visible' }); await w(900); await shot('fight2');
        if (win) { const t0 = Date.now(); await survive(); console.log('pushed out in', ((Date.now() - t0) / 1000).toFixed(1), 's'); await w(300); await shot('won'); } else { await w(1800); await shot('losing'); await off(); for (let i = 0; i < 8; i++) { await w(350); await shot('lost'); } await w(2500); await shot('after'); }
        await same(win ? 'fight won' : 'fight lost', was);
    }
    await w(3000); await retype('*b = *a;', '*b = temp;'); await verdict('通过'); await shot('solved4');
}
if (which === 'code') {
    await shot('title'); await go(1); await w(4000); await shot('story'); await listen(); await shot('room3'); await verdict('还差一点'); await shot('room3-wrong'); await p.locator('#hint').click(); await w(400); await shot('room3-hint');
    await retype('if (a > b)', 'if (*a > b)'); await verdict('代码有问题'); await shot('room3-error'); await retype('if (*a > b)', 'if (*a > *b)'); await verdict('通过'); await shot('room3-solved'); await onward(); await shot('who');
    await p.evaluate(() => { window.__T.go(2); }); await p.waitForFunction(() => !document.body.classList.contains('action'), null, { timeout: 40000 }); await w(700); await shot('room4'); await w(3000); await shot('room4-knock'); await verdict('还差一点'); await shot('room4-wrong'); await solve4(); await shot('room4-solved'); await p.locator('#log .next').click(); await w(350); await shot('grow'); await w(1500); await shot('open'); await w(2600); await shot('run');
}
if (which === 'reveal' || which === 'wrong') {
    await go(1); await listen(); await solve3(); await onward(); await choice(); await pick(which === 'reveal' ? 'real' : 'fake');
    if (which === 'reveal') { for (const [t, name] of [[7000, 'smile'], [4300, 'near'], [1400, 'nearer'], [1300, 'dark'], [2900, 'grow1'], [1500, 'grow2'], [1500, 'a'], [300, 'b'], [300, 'c'], [300, 'd'], [300, 'e'], [300, 'f']]) { await w(t); await shot(name); } }
    else { await p.waitForFunction(() => window.__T.knock, null, { timeout: 30000 }); await w(900); await shot('clock'); for (let i = 0; i < 3; i++) { await p.mouse.click(640, 360); await w(300); } await shot('cracked'); await choice(); await shot('back'); }
}
if (which === 'hall' || which === 'halllose') {
    await go(3); await w(1500); await shot('run'); await p.mouse.move(640, 360); await p.mouse.down(); await p.mouse.move(1240, 360, { steps: 4 }); await p.mouse.up(); await w(200); await shot('back1'); await w(3000); await shot('back2'); await p.mouse.down(); await p.mouse.move(640, 360, { steps: 4 }); await p.mouse.up(); await choice(); await w(400); await shot('fork'); const x = await bad(); const right = x === 'L' ? 'R' : 'L';
    if (which === 'hall') { await p.keyboard.press(right === 'L' ? 'ArrowLeft' : 'ArrowRight'); await w(900); await shot('through'); await w(2200); await shot('next'); } else { await w(10300); for (let i = 0; i < 5; i++) { await shot('late'); await w(250); } }
}
if (which === 'hide' || which === 'hidemove') {
    await go(4); await w(3000); await shot('in'); await w(5200); await shot('pass'); await w(3500); await shot('near'); if (which === 'hidemove') { await w(1200); for (let i = 0; i < 8; i++) await p.mouse.move(200 + i * 60, 300); for (let i = 0; i < 6; i++) { await w(250); await shot('caught'); } await p.waitForFunction(() => window.__T.knock); await w(1200); await shot('clock'); for (let i = 0; i < 3; i++) { await p.mouse.click(640, 360); await w(250); } await shot('cracked'); await w(5500); await shot('again'); } else { for (let i = 0; i < 7; i++) { await w(1400); await shot(`t${i}`); } await w(6000); await shot('end'); console.log('part now:', await p.evaluate(() => window.__T.S.set === window.__T.sets.yard)); }
}
if (which === 'snow' || which === 'snowlose') {
    await go(5); await w(3500); await shot('walk'); await choice(); await w(800); await shot('doors'); const x = await bad(); const right = x === 'L' ? 'R' : 'L'; await pick(which === 'snow' ? right : x); await w(2000); await shot('go'); await w(which === 'snow' ? 11500 : 1600); await shot('end');
}
if (which === 'full') {
    /* start to end, the way a student does it: real clicks and keys, no jumping between parts */
    const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(0); const set = (k) => p.waitForFunction((n) => window.__T.S.set === window.__T.sets[n], k, { timeout: 90000 });
    await go(1); await listen(); console.log('room 3', at()); await solve3(); await onward(); await choice(); await p.getByRole('button', { name: '门后的菲利克斯' }).click(); console.log('chosen', at());
    await set('lobby'); await p.waitForFunction(() => !document.body.classList.contains('action'), null, { timeout: 40000 }); await w(800); console.log('room 4', at()); await solve4(); await onward(); await set('hall'); console.log('hall', at()); await choice(); await w(500); let x = await bad(); await p.mouse.click(x === 'L' ? 680 : 490, 480); await set('booth'); console.log('booth', at()); await set('yard'); console.log('yard', at()); await choice(); await w(400); x = await bad(); await p.keyboard.press(x === 'L' ? 'ArrowRight' : 'ArrowLeft'); await p.getByText('试玩结束').waitFor({ timeout: 60000 }); console.log('end', at()); await shot('end');
}
const perf = await p.evaluate(async () => { const a = window.__T.frames; await new Promise((r) => setTimeout(r, 1500)); return { fps: Math.round((window.__T.frames - a) / 1.5), ...window.__T.info() }; });
console.log(which, 'errors:', JSON.stringify(errs), 'perf:', JSON.stringify(perf)); await b.close();
