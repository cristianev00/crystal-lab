/* page.js - the game's own page around the 3D room: header, TASK, student.c, OUTPUT. It wires the same modules as
   src/engine/game.ts (editor, task box, hints, saving, RUN), so a room here works as on Floors 1-5. What is new is the
   action mode: the room leaves its window and fills the screen while the story or a chase is running. */
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-700.css';
import '@fontsource/silkscreen/latin-400.css';
import '../../style.css';
import { isTeacher, pcSeed } from '../../engine/flags.ts';
import { createHints } from '../../engine/hints.ts';
import { codeKey, createProgress } from '../../engine/progress.ts';
import { playable } from '../../engine/rooms.ts';
import { createRunner } from '../../engine/run.ts';
import { createStore, freshStartIfStale } from '../../engine/store.ts';
import { createEditor } from '../../ui/editor.ts';
import { drawLocks } from '../../ui/locks.ts';
import { idle } from '../../ui/output.ts';
import { $, setBrand, showSound } from '../../ui/page.ts';
import { addHint, showTask } from '../../ui/task.ts';
import { ROOMS, roomData } from './rooms.js';

/* A 1366x768 PC with the browser's bars showing has a window about 630 px high. The shared style (src/style.css) then puts
   everything in one long column; a story cannot be told there, so on this floor the two columns stay (index.html makes the room flatter). */
function keepColumns() {
    for (const sheet of document.styleSheets) for (const r of sheet.cssRules) {
        const t = r.media?.mediaText ?? '';
        /* by its numbers: the build may write "width <= 1100px" for "max-width: 1100px" */
        if (/1100px/.test(t) && /640px/.test(t) && !/641px/.test(t)) r.media.mediaText = '(max-width: 1100px)';
        if (/800px/.test(t) && /641px/.test(t)) r.media.mediaText = '(max-height: 800px) and (min-width: 1101px)';
    }
}

/* on: { play(id, result, ctx), sound(name), jump(id), mute(bool), beforeRun() -> true when the Keeper will not let you } */
/* no 惊吓 switch on this floor: the scares are always on */
export function createPage(on) {
    keepColumns();
    const SLOT = 'escape6.', teacher = isTeacher();
    setBrand({ zh: '密室逃脱 · 钟表匠的房子 · 第六层', en: 'ESCAPE ROOM · FLOOR 6' });
    const store = createStore(SLOT); freshStartIfStale(store);
    const data = roomData(pcSeed(SLOT));
    const rooms = ROOMS.map((logic) => playable({ kind: 'contract', logic, scene: { markers: [], build: () => ({ opened: false }), play: async (result, _room, ctx) => { await on.play(logic.id, result, ctx); if (!result.ok) api.onFail?.(); } } }, data, teacher));
    const progress = createProgress(store, rooms, () => teacher), hints = createHints(store, true, teacher);
    let level = null, room = null, shown = 0, onNext = null;
    const editor = createEditor($('code'), { onChange: (t) => { if (level) store.set(codeKey(level), t); }, onRun: () => { if (level && !document.body.classList.contains('action')) run(); } });
    const locks = () => drawLocks({ rooms, current: level, unlocked: progress.unlocked, isSolved: progress.isSolved, earned: hints.earned, pick: (l) => { if (!runner.running) on.jump(l.id); } });
    const runner = createRunner({
        current: () => level, built: () => room, rebuild: (l) => { room = l.build(); return room; }, source: () => editor.value, editor,
        stage: { focus: async () => {}, release() {} }, sound: on.sound, teacher,
        starsText: (l) => `  ${'★'.repeat(hints.earned(l))}${'☆'.repeat(l.stars - hints.earned(l))}`,
        markSolved(l) {
            progress.markSolved(l.id); locks();
            /* the button under 通过 leads back into the story */
            queueMicrotask(() => { const b = document.querySelector('#log .next'); if (!b) return; const t = [['拿走钥匙', 'Take the key'], ['看看那些画', 'Look at the drawings'], ['谁是真的菲利克斯？', 'Which one is real?'], ['开门，快跑！', 'Open the door and run'], ['火车来了！', 'The train is coming!'], ['抬起头', 'Look up']][l.id - 1]; b.disabled = false; b.innerHTML = `${t[0]} → <small>${t[1]}</small>`; b.onclick = () => { const f = onNext; onNext = null; f?.(); }; });
        },
        next: () => null, goTo() {}, done: { zh: '', en: '' }, setRunning: (r) => { $('run').disabled = r; },
    });
    const run = () => { if (!runner.running && !on.beforeRun()) runner.run(); };
    $('run').addEventListener('click', run);
    $('hint').addEventListener('click', () => {
        if (!level || shown >= level.hints.length) return;
        if (hints.mustPay(level, shown, progress.isSolved(level.id))) { if (!confirm('第二个提示要花掉 1 颗星：这一间通关时少得 1 颗星。要看吗？\nThe second hint costs 1 star: you get one star less for this room. Show it?')) return; hints.pay(level); }
        addHint(shown + 1, level.hints[shown], hints.costLabel(shown)); shown++; $('hint').disabled = shown >= level.hints.length;
    });
    $('reset').addEventListener('click', () => { if (!level || runner.running || !confirm('恢复这一关的初始代码？你的修改会丢失。\nPut back the starting code for this level?')) return; editor.value = level.starter; editor.clearMarks(); idle(); });
    if (teacher) { $('answer').hidden = false; $('answer').addEventListener('click', () => { if (level && !runner.running) editor.value = level.answer; }); $('clear').hidden = false; $('clear').addEventListener('click', () => { if (confirm('清除这台电脑上所有关卡的进度和代码？\nClear all progress and code on this PC?')) { store.clearProgress(); location.reload(); } }); }
    let loud = store.get('sound', true);
    const setLoud = (v) => { loud = v; store.set('sound', v); showSound(v); on.mute(!v); };
    $('sound').addEventListener('click', () => setLoud(!loud));

    /* ---------- the room's window <-> the whole screen */
    const view = $('view'), others = [document.querySelector('.top'), ...document.querySelectorAll('.task-win, .code-win, .out-win')]; let timer = 0;
    const box = () => { const r = $('scene').getBoundingClientRect(); return `inset:${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px`; };
    function action(full, quick = false) {
        const was = document.body.classList.contains('action'); if (was === full) return; clearTimeout(timer);
        for (const o of others) o.inert = full; if (full) document.activeElement?.blur?.();
        if (quick) { document.body.classList.toggle('action', full); view.style.cssText = ''; return; }
        if (full) { view.style.cssText = `${box()};transition:none`; document.body.classList.add('action'); view.offsetWidth; view.style.cssText = 'inset:0px'; timer = setTimeout(() => { view.style.cssText = ''; }, 700); }
        else { view.style.cssText = box(); timer = setTimeout(() => { document.body.classList.remove('action'); view.style.cssText = ''; }, 700); }
    }
    const api = {
        data, store, teacher, action, progress,
        /* something else writes in the OUTPUT window */
        note(zh, en) { const p = document.createElement('p'); p.className = 'its-line'; p.innerHTML = `<b></b><span class="en"></span>`; $('log').append(p); const b = p.firstChild; return { type: (k) => { b.textContent = zh.slice(0, k); if (k >= zh.length) p.lastChild.textContent = en; p.scrollIntoView({ block: 'nearest' }); }, n: zh.length }; },
        get stars() { return rooms.reduce((a, l) => a + (progress.isSolved(l.id) ? hints.earned(l) : 0), 0); }, get allStars() { return rooms.reduce((a, l) => a + l.stars, 0); },
        get next() { return rooms.find((l) => !progress.isSolved(l.id)); },
        setLoud, get edited() { return !!level && editor.value !== level.starter; }, get solvedNow() { return !!room?.opened; }, get running() { return runner.running; }, get level() { return level; }, rooms, editor,
        /* open a room's task; next() is called when the student has solved it and presses the button */
        open(id, next) { level = rooms.find((l) => l.id === id); onNext = next; room = level.build(); shown = 0; progress.saveCurrent(id); showTask(level); editor.value = store.get(codeKey(level), level.starter); editor.clearMarks(); $('hint').disabled = false; idle(); locks(); action(false); },
        onFail: null,
        /* the page before any room: the first room is ready behind the title */
        sound: setLoud,
        ready() { if (!level) { level = rooms[0]; showTask(level); editor.value = store.get(codeKey(level), level.starter); idle(); locks(); } showSound(loud); on.mute(!loud); },
    };
    return api;
}
