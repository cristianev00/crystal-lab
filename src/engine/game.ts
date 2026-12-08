/* game.ts  -  startGame(manifest): the escape room page for one floor. Wires the store, the progress, the hints, the
   clue notebook, the 3D stage, the editor and the RUN pipeline together. Moved from src/main.js; it behaves the same
   for Floors 1-3 (the manifest now says what used to be `FLOOR.number >= 2` and `>= 3`). Never imports a floor. */
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-700.css';
import '@fontsource/silkscreen/latin-400.css';
import '../style.css';

import { gsap } from 'gsap';
import { createEditor } from '../ui/editor.ts';
import { drawLocks as paintLocks } from '../ui/locks.ts';
import { idle } from '../ui/output.ts';
import { $, setBrand, showScares, showSound, WIPE } from '../ui/page.ts';
import { addHint, clueShown, showClue, showTask } from '../ui/task.ts';
import { setAmbience, setSound, sound, soundOn } from './audio/sound.ts';
import type { FloorManifest, LegacyBuiltRoom } from './contract.ts';
import { isTeacher, pcSeed } from './flags.ts';
import { createHints } from './hints.ts';
import { createNotebook } from './notebook.ts';
import { codeKey, createProgress } from './progress.ts';
import { Stage } from './render/stage.ts';
import { type PlayableRoom, playable } from './rooms.ts';
import { createRunner } from './run.ts';
import { createStore, freshStartIfStale } from './store.ts';
import { installTestHooks } from './testHooks.ts';

export async function startGame<D>(manifest: FloorManifest<D>): Promise<void> {
    const teacher = isTeacher();
    setBrand(manifest.title);

    const store = createStore(manifest.slot, manifest.keepAcrossReset);
    freshStartIfStale(store);

    /* per-PC data only for ported rooms (today's rooms read their own seed, so no seed is made for Floors 1-2) */
    const data = manifest.data ? manifest.data(pcSeed(manifest.slot)) : undefined;
    const LEVELS: PlayableRoom[] = manifest.rooms.map((r) => playable(r, data, teacher));

    const progress = createProgress(store, LEVELS, () => teacher);
    let level: PlayableRoom | null = null;
    let room: LegacyBuiltRoom | null = null;
    let hintsShown = 0;
    const hints = createHints(store, manifest.hintCost, teacher);

    const stage = new Stage($('scene'));
    if (manifest.look) {
        stage.enableLook(); /* look around the room with the mouse or trackpad */
        stage.onStep = () =>
            sound(`step${1 + Math.floor(Math.random() * 3)}`, {
                volume: 0.35,
                rate: 0.9 + Math.random() * 0.12,
            }); /* footsteps on old wood */
    }
    const editor = createEditor($('code'), {
        onChange: (text) => {
            if (level) store.set(codeKey(level), text);
        },
        onRun: () => runner.run(),
    });

    /* ------------------------------------------------------------------ locks, task, clues */

    const drawLocks = (): void =>
        paintLocks({
            rooms: LEVELS,
            current: level,
            unlocked: progress.unlocked,
            isSolved: progress.isSolved,
            earned: hints.cost ? hints.earned : null,
            pick: (l) => goTo(l as PlayableRoom, true),
        });

    const notebook = createNotebook(
        store,
        () => level,
        () => {
            const was = clueShown();
            showClue(notebook.clue((level as PlayableRoom).id));
            if (!was)
                gsap.fromTo(
                    '#cluebook',
                    { backgroundColor: '#fff3b0' },
                    { backgroundColor: 'rgba(0,0,0,0)', duration: 1.6 },
                );
        },
    );

    async function goTo(next: PlayableRoom, withWipe?: boolean): Promise<void> {
        if (runner.running) return;
        level = next;
        hintsShown = 0;
        progress.saveCurrent(level.id);
        if (withWipe) await gsap.to(WIPE, { scaleY: 1, duration: 0.35, ease: 'power3.in' });
        room = level.build(stage);
        stage.show(room);
        setAmbience(level.ambience || 'house');
        showTask(level);
        showClue(notebook.clue(level.id));
        editor.value = store.get(codeKey(level), level.starter);
        editor.clearMarks();
        $<HTMLButtonElement>('hint').disabled = false;
        idle();
        drawLocks();
        if (withWipe) {
            gsap.set(WIPE, { transformOrigin: 'bottom' });
            if (manifest.look) stage.enter(); /* first person: you walk in through the door behind you */
            await gsap.to(WIPE, { scaleY: 0, duration: 0.45, ease: 'power3.out' });
            gsap.set(WIPE, { transformOrigin: 'top' });
        }
    }

    /* ------------------------------------------------------------------ buttons */

    $('hint').addEventListener('click', () => {
        if (!level || hintsShown >= level.hints.length) return;
        if (hints.mustPay(level, hintsShown, progress.isSolved(level.id))) {
            if (
                !confirm(
                    '第二个提示要花掉 1 颗星：这一间通关时少得 1 颗星。要看吗？\nThe second hint costs 1 star: you get one star less for this room. Show it?',
                )
            )
                return;
            hints.pay(level);
        }
        addHint(hintsShown + 1, level.hints[hintsShown] as PlayableRoom['hints'][number], hints.costLabel(hintsShown));
        hintsShown++;
        $<HTMLButtonElement>('hint').disabled = hintsShown >= level.hints.length;
    });

    $('reset').addEventListener('click', () => {
        if (!level || runner.running) return;
        if (!confirm('恢复这一关的初始代码？你的修改会丢失。\nPut back the starting code for this level?')) return;
        store.set(codeKey(level), level.starter);
        goTo(level);
    });

    if (teacher) {
        $('clear').hidden = false;
        $('clear').addEventListener('click', () => {
            if (!confirm('清除这台电脑上所有关卡的进度和代码？\nClear all progress and code on this PC?')) return;
            store.clearProgress();
            location.reload();
        });
        $('answer').hidden = false;
        $('answer').addEventListener('click', () => {
            if (level && !runner.running) editor.value = level.answer;
        });
    }

    /* frights (Floor 3): anyone can switch them off here, saved on this PC (the floor's scare code reads the same key) */
    if (manifest.scares) {
        const key = manifest.scares.key;
        const on = (): boolean => {
            try {
                return localStorage.getItem(key) !== 'off';
            } catch {
                return true;
            }
        };
        $('scares').hidden = false;
        $('scares').addEventListener('click', () => {
            try {
                localStorage.setItem(key, on() ? 'off' : 'on');
            } catch {
                /* private window */
            }
            showScares(on());
        });
        showScares(on());
    }
    $('sound').addEventListener('click', () => {
        setSound(!soundOn());
        store.set('sound', soundOn());
        showSound(soundOn());
    });
    setSound(store.get('sound', true));
    showSound(soundOn());

    /* ------------------------------------------------------------------ running */

    const runner = createRunner({
        current: () => level,
        built: () => room,
        rebuild(l) {
            room = l.build(stage);
            stage.show(room);
            return room;
        },
        source: () => editor.value,
        editor,
        stage,
        sound,
        teacher,
        starsText: (l) =>
            hints.cost ? `  ${'★'.repeat(hints.earned(l))}${'☆'.repeat(l.stars - hints.earned(l))}` : '',
        markSolved(l) {
            progress.markSolved(l.id);
            drawLocks();
        },
        next: (l) => LEVELS[LEVELS.indexOf(l) + 1] ?? null,
        goTo: (l) => goTo(l, true),
        done: manifest.done,
        setRunning(on) {
            $<HTMLButtonElement>('run').disabled = on;
        },
    });
    $('run').addEventListener('click', runner.run);

    installTestHooks(stage, LEVELS, (l) => goTo(l));

    stage.onFlicker = () =>
        sound('spark', { volume: 0.08 }); /* a faulty bulb, barely there: you feel it more than hear it */
    for (const load of manifest.prepare)
        await load().catch(() => {}); /* models are inlined; a failure only leaves the rooms without them */
    goTo(progress.startRoom<PlayableRoom>());
}
