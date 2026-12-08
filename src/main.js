/* main.js  -  the escape room page: locks, the 3D room, the task, the editor, the output. */
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-700.css';
import '@fontsource/silkscreen/latin-400.css';
import './style.css';

import { gsap } from 'gsap';
import { compile, CError } from './minic.js';
import { createEditor } from './editor.js';
import { Stage } from './three/stage.js';
import { loadFurniture } from './three/furniture.js';
import { LEVELS, FLOOR } from './levels/floors.js';
import { sound, soundOn, setSound, setAmbience } from './sound.js';

const $ = (id) => document.getElementById(id);
const teacher = /teacher/.test(location.hash);
document.title = FLOOR.title.zh;
document.querySelector('.brand .zh').textContent = FLOOR.title.zh;
document.querySelector('.brand .en').textContent = FLOOR.title.en;

const store = {
    get(key, fallback) {
        try { const v = localStorage.getItem(FLOOR.store + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) {
        try { localStorage.setItem(FLOOR.store + key, JSON.stringify(value)); } catch { /* private window */ }
    },
};

/* Lab PCs are shared: after 6 hours without use, start fresh so the next class
   does not find the last student's answers. */
const FRESH_AFTER = 6 * 60 * 60 * 1000;
function clearProgress() {
    try {
        Object.keys(localStorage).filter((k) => k.startsWith(FLOOR.store) && k !== FLOOR.store + 'sound' && k !== FLOOR.store + 'seed').forEach((k) => localStorage.removeItem(k));
    } catch { /* private window */ }
}
if (Date.now() - store.get('lastUsed', 0) > FRESH_AFTER) clearProgress();
store.set('lastUsed', Date.now());
setInterval(() => store.set('lastUsed', Date.now()), 60 * 1000);

let solved = store.get('solved', []);
let level = null;
let room = null;
let running = false;
/* where a room's code is saved; a room whose task changed gets a new slot (codeVersion) so old code is not reloaded */
const codeKey = (l) => 'code.' + l.id + (l.codeVersion ? '.' + l.codeVersion : '');
let hintsShown = 0;
/* from Floor 3 on, the second hint costs a star: a room solved with it earns one star less (never fewer than one) */
const hintCosts = FLOOR.number >= 3;
let paidHints = store.get('paidHints', []);
const earned = (l) => Math.max(1, l.stars - (paidHints.includes(l.id) ? 1 : 0));

const stage = new Stage($('scene'));
if (FLOOR.number >= 2) {
    stage.enableLook();                                  /* Floor 2: look around the room with the mouse or trackpad */
    stage.onStep = () => sound(`step${1 + Math.floor(Math.random() * 3)}`, { volume: 0.35, rate: 0.9 + Math.random() * 0.12 });   /* footsteps on old wood */
}
const editor = createEditor($('code'), {
    onChange: (text) => { if (level) store.set(codeKey(level), text); },
    onRun: () => run(),
});

/* ------------------------------------------------------------------ output */

const log = $('log');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const both = (t) => `${esc(t.zh)}<span class="en">${esc(t.en)}</span>`;

function idle() {
    log.innerHTML = '<div class="idle">运行结果会出现在这里。<span class="en">Results appear here.</span></div>';
}

function add(cls, html) {
    log.querySelector('.idle')?.remove();
    const div = document.createElement('div');
    div.className = cls;
    div.innerHTML = html;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
}

function verdict(kind, head, message, line) {
    const where = line ? `<span class="where">第 ${line} 行 · Line ${line}</span>` : '';
    return add(`verdict ${kind}`, `<div class="head">${esc(head.zh)}<span class="en">${esc(head.en)}</span></div><div class="msg">${where}${both(message)}</div>`);
}

/* ------------------------------------------------------------------ locks */

function unlocked(id) {
    const i = LEVELS.findIndex((l) => l.id === id);
    return teacher || i === 0 || solved.includes(id) || solved.includes(LEVELS[i - 1].id);
}
const levelName = (l) => (l.label ? l.label.zh : `第 ${l.id} 关`);

function drawLocks() {
    const nav = $('locks');
    nav.innerHTML = '';
    for (const l of LEVELS) {
        const b = document.createElement('button');
        b.textContent = l.label ? l.label.short : l.id;
        b.title = `${levelName(l)} ${l.zh.title} · ${l.en.title}`;
        b.disabled = !unlocked(l.id);
        if (level && level.id === l.id) b.classList.add('active');
        if (solved.includes(l.id)) { b.classList.add('solved'); if (hintCosts) b.title += `  ${'★'.repeat(earned(l))}`; }
        b.addEventListener('click', () => goTo(l, true));
        nav.appendChild(b);
    }
}

const stars = (n) => '★'.repeat(n) + '☆'.repeat(4 - n);

function showTask() {
    const z = level.zh;
    const e = level.en;
    $('scene-title').textContent = level.label ? `${level.label.zh} · ${level.label.en}` : `第 ${level.id} 关 / 5 · LEVEL ${level.id}`;
    $('task').innerHTML = `
        <div class="level"><h1>${z.title}</h1><span class="en">${e.title}</span><span class="stars" title="难度 Difficulty">${stars(level.stars)}</span><span class="concept">${z.concept}</span></div>
        <p class="goal">${both({ zh: z.task, en: e.task })}</p>
        <div class="note">${esc(z.note)}${e.note ? `<span class="en">${esc(e.note)}</span>` : ''}</div>
        <div class="cluebook" id="cluebook"></div>
        <div class="calls"><b>游戏会调用</b>${level.calls.map((c) => `<code>${esc(c)}</code>`).join(' ')}<span class="why">${esc(z.call)}<span class="en">${esc(e.call)}</span></span></div>
        <div class="hints" id="hints"></div>
        <p class="line story">${both({ zh: z.story, en: e.story })}</p>`;
    showClue();
}

/* the clue notebook: what the student found in this room stays in the task box (cleared with the progress) */
function showClue() {
    const c = store.get('clues', {})[level.id];
    const el = $('cluebook');
    if (!el) return;
    el.innerHTML = c ? `<b>✓ 找到的线索 · clue found</b>${esc(c.zh)}<span class="en">${esc(c.en)}</span>` : '';
    el.classList.toggle('on', !!c);
}
window.addEventListener('clue-found', (e) => {
    const all = store.get('clues', {});
    all[level.id] = e.detail;
    store.set('clues', all);
    const was = $('cluebook')?.classList.contains('on');
    showClue();
    if (!was) gsap.fromTo('#cluebook', { backgroundColor: '#fff3b0' }, { backgroundColor: 'rgba(0,0,0,0)', duration: 1.6 });
});

async function goTo(next, withWipe) {
    if (running) return;
    level = next;
    hintsShown = 0;
    store.set('level', level.id);
    if (withWipe) await gsap.to('#wipe', { scaleY: 1, duration: 0.35, ease: 'power3.in' });
    room = level.build(stage);
    stage.show(room);
    setAmbience(level.ambience || 'house');
    showTask();
    editor.value = store.get(codeKey(level), level.starter);
    editor.clearMarks();
    $('hint').disabled = false;
    idle();
    drawLocks();
    if (withWipe) {
        gsap.set('#wipe', { transformOrigin: 'bottom' });
        if (FLOOR.number >= 2) stage.enter();         /* first person: you walk in through the door behind you */
        await gsap.to('#wipe', { scaleY: 0, duration: 0.45, ease: 'power3.out' });
        gsap.set('#wipe', { transformOrigin: 'top' });
    }
}

$('hint').addEventListener('click', () => {
    if (!level || hintsShown >= level.hints.length) return;
    if (hintCosts && hintsShown >= 1 && !teacher && !paidHints.includes(level.id) && !solved.includes(level.id)) {
        if (!confirm('第二个提示要花掉 1 颗星：这一间通关时少得 1 颗星。要看吗？\nThe second hint costs 1 star: you get one star less for this room. Show it?')) return;
        paidHints.push(level.id); store.set('paidHints', paidHints);
    }
    const h = level.hints[hintsShown];
    const div = document.createElement('div');
    div.className = 'hint';
    const cost = hintCosts && hintsShown >= 1 ? ' <small>（−1 ★）</small>' : '';
    div.innerHTML = `<b>HINT ${hintsShown + 1}${cost}</b>${h.zh}<span class="en">${h.en}</span>`;
    $('hints').appendChild(div);
    div.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    hintsShown++;
    $('hint').disabled = hintsShown >= level.hints.length;
});

$('reset').addEventListener('click', () => {
    if (!level || running) return;
    if (!confirm('恢复这一关的初始代码？你的修改会丢失。\nPut back the starting code for this level?')) return;
    store.set(codeKey(level), level.starter);
    goTo(level);
});

if (teacher) {
    $('clear').hidden = false;
    $('clear').addEventListener('click', () => {
        if (!confirm('清除这台电脑上所有关卡的进度和代码？\nClear all progress and code on this PC?')) return;
        clearProgress();
        location.reload();
    });
    $('answer').hidden = false;
    $('answer').addEventListener('click', () => { if (level && !running) editor.value = level.answer; });
}

function showSound() { $('sound').textContent = soundOn() ? '声音 开' : '声音 关'; }
/* Floor 3 has frights (screamers). Anyone can switch them off here: saved on this PC (floor3/scare.js reads the same key) */
if (FLOOR.number === 3) {
    const key = 'escape3.scares';
    const on = () => { try { return localStorage.getItem(key) !== 'off'; } catch { return true; } };
    const show = () => { $('scares').textContent = on() ? '惊吓 开' : '惊吓 关'; $('scares').title = on() ? 'Scares on' : 'Scares off'; };
    $('scares').hidden = false;
    $('scares').addEventListener('click', () => { try { localStorage.setItem(key, on() ? 'off' : 'on'); } catch { /* private window */ } show(); });
    show();
}
$('sound').addEventListener('click', () => { setSound(!soundOn()); store.set('sound', soundOn()); showSound(); });
setSound(store.get('sound', true));
showSound();

/* ------------------------------------------------------------------ running */

async function run() {
    if (running || !level) return;
    running = true;
    $('run').disabled = true;
    editor.clearMarks();
    log.innerHTML = '';
    const current = level;

    try {
        const program = compile(editor.value);
        for (const w of program.warnings) {
            verdict('careful', { zh: '注意', en: 'CAREFUL' }, { zh: w.zh, en: w.en }, w.line);
            editor.mark(w.line, 'careful');
        }
        for (const name of [].concat(current.fn)) {
            if (!program.has(name)) {
                throw new CError(1, `student.c must contain the function ${name}(). Did you delete or rename it? Reset brings it back.`,
                    `student.c 里必须有函数 ${name}()。是不是删掉或改了名字？点“重置”可以恢复。`);
            }
        }
        if (current.fn !== 'main' && program.has('main')) {     /* run the student's main, like in Dev-C++ */
            const out = program.run('main', []).output;
            add('printed', `<span class="lbl">你的 main 打印了 · your main printed</span>${esc(out || '（什么也没打印）')}`);
        }
        if (room.opened) {                                  /* run again after solving: start from a fresh room */
            room = current.build(stage);
            stage.show(room);
        }
        await stage.focus(room.focus);                      /* look closely at the device the code controls */
        await current.run({
            callMain() {
                return program.run('main', []).output;
            },
            call(name, args) {
                const result = program.run(name, args);
                if (result.output) add('printed', esc(result.output));
                return result.value;
            },
            /* for rooms that read what the function prints: returns the printed text, logs nothing */
            capture(name, args) {
                return program.run(name, args).output || '';
            },
            printed(text) {
                add('printed', esc(text || '（什么也没打印 · nothing printed）'));
            },
            line(call, value, good, note) {
                const extra = note ? `  <span class="note2">${esc(note.zh)} · ${esc(note.en)}</span>` : '';
                add('call', `${esc(call.padEnd(18))}→ <b>${esc(String(value).padEnd(6))}</b> ${good ? '✓' : '✗'}${extra}`);
            },
            sound,
            solved(message) {
                room.opened = true;
                const got = hintCosts ? `  ${'★'.repeat(earned(current))}${'☆'.repeat(current.stars - earned(current))}` : '';
                const v = verdict('solved', { zh: '通过' + got, en: 'SOLVED' }, message);
                if (!solved.includes(current.id)) { solved.push(current.id); store.set('solved', solved); }
                drawLocks();
                const next = LEVELS[LEVELS.indexOf(current) + 1];
                const btn = document.createElement('button');
                btn.className = 'next';
                if (next) {
                    btn.innerHTML = `${next.bonus ? '附加关' : '下一关'}：${next.zh.title} → <small>${esc(next.en.title)}</small>`;
                    btn.addEventListener('click', () => goTo(next, true));
                } else {
                    btn.innerHTML = `${FLOOR.done.zh} <small>${FLOOR.done.en}</small>`;
                    btn.disabled = true;
                }
                v.appendChild(btn);
                log.scrollTop = log.scrollHeight;
            },
            notYet(message) {
                verdict('', { zh: '还差一点', en: 'NOT YET' }, message);
            },
        }, room);
    } catch (e) {
        if (e instanceof CError) {
            sound('buzz');
            verdict('', { zh: '代码有问题', en: 'PROBLEM IN YOUR CODE' }, { zh: e.zh, en: e.en }, e.line);
            editor.mark(e.line, 'problem');
        } else {
            verdict('', { zh: '程序出错了', en: 'SOMETHING WENT WRONG' }, { zh: '请叫老师来看看。', en: String(e?.message || e) });
            console.error(e);
        }
    } finally {
        if (room && !room.opened) stage.release(1.6);        /* not solved: stay on the result a moment, then step back */
        running = false;
        $('run').disabled = false;
    }
}

$('run').addEventListener('click', run);

/* Hooks for the QA inspector (threejs-qa-release): jump to a room without playing through. */
window.__THREE_GAME_TEST_HOOKS__ = {
    async setState(name) {
        const m = /^level(\d+)$/.exec(name);
        const target = m && LEVELS.find((l) => l.id === Number(m[1]));
        if (!target) throw new Error(`unknown state ${name}`);
        await goTo(target);
        return { state: name };
    },
    snapshot: () => stage.snapshot(),
    stage: () => stage,
    lowQuality: () => stage.setLowQuality(),
    camera: () => ({ rest: { ...stage.rest }, look: stage.look.toArray().map((v) => +v.toFixed(2)), home: !!stage.home }),
};

const startId = store.get('level', LEVELS[0].id);
stage.onFlicker = () => sound('spark', { volume: 0.08 });   /* a faulty bulb, barely there: you feel it more than hear it */
await loadFurniture().catch(() => {});      /* models are inlined; a failure only leaves the rooms without them */
await FLOOR.prepare?.().catch(() => {});    /* floor-specific models (Floor 2: Poly Haven props) */
goTo(LEVELS.find((l) => l.id === startId && unlocked(l.id)) || LEVELS[0]);
