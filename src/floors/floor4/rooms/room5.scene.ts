/* Floor 4 · Room 5  -  the platform (the scene half of the room contract; the check is room5.logic.ts).

   At rest: the platform at 23:59, the last carriage waiting with one window lit, its destination sign a row of old
   '#' flaps (flapRow.sign). an old ticket lies on the bench (display.ticket: this PC's first ticket, e.g. ZJNANYANG);
   click it to read it. The notice on the pillar under the clock (clue.notice) says how long a train number is; click
   it to read it close up (it glows now and then until found). The door to the ticket gate (room 6) is shut.
   play(): for each test the sign clacks to what copy_from left in it (sign.beats in room5.sign.ts): the train
   number when it starts at 0, the old '#' flaps after the name when it forgets the '\0'. Wrong: the flaps that
   differ from the right sign jam, the lights falter. Right: the name clacks in, the old flaps after it turn blank one
   by one, the lights come on in the carriage, its door slides open, and Felix stands by it. Then the door shot.
   Frights: Felix black against the carriage's lit window (found, the film scare-window flashes up full frame); and the floor's jump scare (see `jump` below): the
   announcer breaks off, the dark comes down the platform, Felix nearer each time the lights stutter back, then right
   in front of you.
   Sound: the recorded platform ambience; now and then after the far chime, the full announcement (announcer-arriving)
   half heard through the old speaker; a far train horn across the yard now and then (sfx-horn-far, kit/station.ts
   farHorn); the carriage door is the recorded train door (kit/sound.ts hiss); Felix's sigh as he stands up. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { hasBakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle, subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';
import { warmUp } from '../kit/art.ts';
import { clue, paper, SANS, text } from '../kit/clue.ts';
import { displayRow } from '../kit/display.ts';
import { angleTo, type Ctl, inView } from '../kit/dread.ts';
import { type FlapBoard, flapBoard } from '../kit/flaps.ts';
import { hollowFace } from '../kit/hollow.ts';
import { isFound, jotRoom, markFound } from '../kit/notebook.ts';
import { playReel } from '../kit/reel.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import * as samples from '../kit/samples.ts';
import { codeRunning, scaresOn } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import * as spook from '../kit/spook.ts';
import { emptyRoom, type Station, station, wait } from '../kit/station.ts';
import { yardLife } from '../kit/yard.ts';
import { signBeats } from './room5.sign.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export const ROOM5_MARKERS = [
    'camera.rest',
    'focus.sign',
    'focus.ticket',
    'clue.notice',
    'pickable.ticket',
    'display.ticket',
    'flapRow.sign',
    'part.cardoor',
    'character.felix',
    'door.room6',
    'clock.platform',
    'lamp.carriage',
    'lamp.carwin',
    ...[1, 2, 3, 4, 5, 6, 7].map((k) => `lamp.L${k}`),
] as const;

const LOOK = {
    exposure: 1.15,
    background: '#030404',
    fog: ['#070909', 0.034] as const,
    glow: 1.9,
    bulb: 2.4,
    /* the jump scare: not before this many quiet seconds in the room */
    frightAfter: 48,
    /* the carriage windows when the lights come on (brightest channel) */
    windows: 1.25,
};

export interface Room5Built extends BuiltRoom {
    station: Station | null;
    data: Floor4Data;
    board: FlapBoard | null;
    qa: {
        state(): { sign: string; ticket: string; door: number; windows: number; clue: boolean; fright: string };
        fright(): Promise<void>;
        clue(): Promise<void>;
        felix(hold?: number): Promise<void>;
        /* the jump scare's hit alone, held for `hold` seconds (the screenshots) */
        hit(hold?: number): Promise<void>;
    };
}

function build(ctx: SceneContext, d: Floor4Data): Room5Built {
    if (!hasBakedRoom('room5')) return { ...emptyRoom(), data: d, board: null } as unknown as Room5Built;
    const st = station(ctx, {
        name: 'room5',
        platform: true,
        announce: SAMPLE.arriving,
        farHorn: SAMPLE.hornFar,
        prefetch: [SAMPLE.broken, SAMPLE.doors, SAMPLE.felixSigh, SAMPLE.filmScare],
        markers: ROOM5_MARKERS,
        look: LOOK,
        device: 'sign',
        door: 'room6',
        clock: 'platform',
        platformClock: true,
        felix: 'felix',
        frightAfter: LOOK.frightAfter,
        tier: 5,
        spots: [
            [-5.2, -0.6],
            [-4.6, -7.5],
            [1.25, -12.2],
            [-5.4, 1.2],
        ],
        air: { mist: { x: [-6.4, 6.6], z: [-25, 1.5], drift: [0.004, 0.018] } },
    });
    const { room } = st;
    /* the yard across the tracks: the tower's beacon, windows, drizzle, a lorry beyond the wall (kit/yard.ts) */
    yardLife(st);

    /* the carriage's destination sign: old '#' flaps */
    const row = room.flapRow('sign');
    const board = flapBoard(row, { onClack: (v) => sfx.clack({ volume: v * 0.8 }) });
    const OLD = '#'.repeat(row.cells.length);
    board.set(OLD);

    /* the old ticket on the bench */
    const ticket = displayRow(room, 'ticket');
    ticket.set(d.room5.tests[0]?.src ?? '');
    const ticketShot = room.shot('focus', 'ticket');
    const tm = room.markers.require('pickable', 'ticket');
    const ticketNode = room.node(String(tm.props.node)) as Three;

    /* the carriage: its windows (dim until the sign is right), its one lit window, its door */
    const windows = st.others.find((l) => l.id === 'carriage');
    const lit = st.others.find((l) => l.id === 'carwin');
    const peakOf = (l: typeof windows) => Math.max(0.001, ...((l?.material?.color.toArray() as number[]) ?? [1]));
    const winPeak = peakOf(windows);
    const litPeak = peakOf(lit);
    lit?.level(LOOK.windows / litPeak);
    const glow = { k: 0 };
    /* the carriage's light spills out over the platform edge as its windows come on (field light 1) */
    const spillAt = windows?.marker.position ?? { x: 2.24, y: 1.5, z: -19 };
    const applyWindows = () => {
        windows?.level(1 + glow.k * (LOOK.windows / winPeak - 1));
        st.field.lights[1]
            .at(spillAt.x - 0.6, 0.9, spillAt.z + 4)
            .radius(7.5)
            .color(0.55, 0.48, 0.32)
            .power(glow.k);
    };
    applyWindows();
    const dm = room.markers.require('part', 'cardoor');
    const carDoor = room.node(String(dm.props.node)) as Three;
    const doorAt = carDoor.position.clone();
    const slide = (dm.props.slide as number[]) ?? [0, 0, -0.8];

    const K = d.room5.k;
    const notice = clue(st.stage, st.lens, room, 'notice', {
        px: 640,
        found: isFound(5),
        draw: (g, w, h) => {
            paper(g, w, h, '#ece6d2', 6);
            g.fillStyle = '#1d3b6e';
            g.fillRect(w * 0.05, h * 0.06, w * 0.9, h * 0.17);
            text(g, '旅客须知 · NOTICE', w / 2, h * 0.145, h * 0.1, { font: SANS, color: '#eef0f4', maxW: w * 0.85 });
            text(g, '车票上的车次', w / 2, h * 0.34, h * 0.1, { font: SANS, color: '#22201c', maxW: w * 0.86 });
            text(g, `占前 ${K} 个字符`, w / 2, h * 0.51, h * 0.17, { font: SANS, color: '#8a1d16', maxW: w * 0.88 });
            text(g, `a train number is the first ${K} characters`, w / 2, h * 0.7, h * 0.075, {
                font: 'Georgia,serif',
                weight: 'italic 400',
                color: '#22201c',
                maxW: w * 0.88,
            });
            text(g, '站名从它后面开始 · the station comes after it', w / 2, h * 0.85, h * 0.062, {
                font: SANS,
                weight: '400',
                color: '#4a4438',
                maxW: w * 0.88,
            });
        },
        onFound: () => {
            markFound(5);
            jotRoom(5, d);
        },
    });
    st.frames.push((dt) => notice.frame(dt));
    st.pickables.push(notice.pickable, {
        object: ticketNode,
        react: async () => {
            sound('page', { volume: 0.4 });
            await st.lens.focus({ ...ticketShot }, 4);
        },
    });

    /* THE jump scare of the floor (惊吓 on only; the director keeps it out of runs, close-ups and typing, and gives it
       once a visit after LOOK.frightAfter seconds here, while you are watching the platform).
       1 the build-up: the chime, the announcer breaking off; the music and the room tone sink away.
       2 the dark comes down the platform towards you: the tubes die from the far end, one by one, and the dark
         (field.shade) follows them.
       3 three times the lights stutter back: Felix stands on the platform, nearer each time, facing you.
       4 black and silence; a rush rising out of nothing; the hit: the lights flash on, he is right in front of you
         for a third of a second, the picture tears; a cut to black; then the lights come slowly back, and he is gone.
         The hit is his hollow face (kit/hollow.ts: black eyes, wet hair) filling the view; without that model, the
         whole figure a step in front of you. */
    const order = [...st.tubes].sort((a, b) => Number(b.marker.props.order ?? 0) - Number(a.marker.props.order ?? 0));
    const NEARER: [number, number][] = [
        [-1.7, -13.8],
        [-2.0, -9.6],
        [-2.1, -5.6],
    ];
    const face = st.stage.lowQuality ? null : hollowFace();
    if (face) {
        room.group.add(face.group);
        warmUp(st.stage, face.group);
    }
    const jump = async (ctl: Ctl) => {
        const { lights, field, fx, felix: boy, stage } = st;
        const all = (k: number) => {
            for (const l of order) lights.set(l, k);
        };
        ctl.undo(() => {
            all(1);
            lights.shade(1);
            field.reset();
            fx.reset();
            boy.pop(0);
            boy.group.position.y = 0;
            face?.hide();
            clearSubtitle();
            samples.hush(1, 1.5);
        });
        const facing = (x: number, z: number) => {
            const c = stage.camera.position;
            boy.group.position.set(x, 0, z);
            boy.group.rotation.y = Math.atan2(c.x - x, c.z - z);
        };

        /* 1 */
        sfx.chime({ volume: 0.6 });
        subtitle(
            { zh: '末班车……即将进站……请旅客……', en: 'The last train… is now arriving… passengers please…' },
            { delay: 2, hold: 3.6 },
        );
        if (!samples.play(SAMPLE.broken, { delay: 2, speaker: 'radio', duck: true }))
            sound('whisper', { volume: 0.25, rate: 0.7, delay: 2 });
        samples.hush(0.3, 4);
        if (!(await ctl.wait(5.6))) return;

        /* 2 */
        const edge = { f: 28 };
        field.shade({ dir: [0, -1], front: 28, soft: 3, k: 0.94 });
        const creep = gsap.to(edge, {
            f: -3,
            duration: order.length * 0.5 + 0.6,
            ease: 'power1.in',
            onUpdate: () => field.shade({ front: edge.f }),
        });
        ctl.undo(() => creep.kill());
        fx.lean(0.35, order.length * 0.5);
        let n = 0;
        for (const lamp of order) {
            lights.set(lamp, 0);
            n++;
            lights.shade(Math.max(0.2, 1 - n * 0.13));
            sfx.buzz({ volume: 0.3 + n * 0.04 });
            if (!(await ctl.wait(0.5))) return;
        }
        lights.shade(0.12);
        fx.tint(0.82, 0.9, 1.05, 2);
        if (!(await ctl.wait(1.4))) return;

        /* 3 */
        for (let i = 0; i < NEARER.length; i++) {
            const [x, z] = NEARER[i] as [number, number];
            facing(x, z);
            boy.pop(1);
            all(1);
            lights.shade(0.9);
            field.shade({ k: 0.15 + i * 0.1 });
            lights.stutter('strike');
            sfx.buzz({ volume: 0.7 });
            spook.thump({ volume: 0.7 + i * 0.2 });
            fx.kick({ split: 0.25 + i * 0.15, fall: 0.5 });
            fx.lean(0.45 + i * 0.2, 1.2);
            if (!(await ctl.wait(1.25 - i * 0.2))) return;
            all(0);
            lights.shade(0.1);
            field.shade({ k: 0.97 });
            boy.pop(0);
            spook.thump({ volume: 0.5 + i * 0.2, delay: 0.5 });
            if (!(await ctl.wait(1.5 - i * 0.25))) return;
        }

        /* 4 */
        samples.hush(0, 0.4);
        await fx.dark(0.9, 0.5);
        if (!(await ctl.wait(1.8))) return;
        spook.swell({ seconds: 2.3 });
        fx.lean(1, 2.3);
        if (!(await ctl.wait(2.3))) return;
        if (face) face.hit(stage.camera);
        else {
            const c = stage.camera.position;
            const ahead = new THREE.Vector3();
            stage.camera.getWorldDirection(ahead);
            ahead.y = 0;
            ahead.normalize();
            /* right in front of you, a little right of the middle: his head against the lit carriage, not the pillar */
            facing(c.x + ahead.x * 1.3 - ahead.z * 0.32, c.z + ahead.z * 1.3 + ahead.x * 0.32);
            boy.group.position.y = 0.2;
            boy.pop(1);
        }
        all(1);
        lights.shade(1.25);
        field.shade({ k: 0 });
        fx.dark(0, 0);
        spook.hit();
        fx.kick({ split: 1, warp: 1, flash: 0.55, fall: 0.7 });
        fx.flinch(1);
        if (!(await ctl.wait(0.36))) return;
        all(0);
        lights.shade(0.05);
        fx.dark(1, 0);
        face?.hide();
        boy.pop(0);
        boy.group.position.y = 0;
        if (!(await ctl.wait(1.1))) return;

        /* the release: the lights come back slowly, the station's hum and music with them */
        fx.dark(0, 2.2);
        fx.lean(0, 2.5);
        fx.tint(1, 1, 1, 3);
        field.shade({ k: 0 });
        for (const lamp of [...order].reverse()) {
            lights.set(lamp, 1);
            sfx.tink({ volume: 0.5 });
            if (!(await ctl.wait(0.18))) return;
        }
        lights.shade(1);
        samples.hush(1, 4);
        await ctl.wait(2);
    };
    st.fright.set(jump, { watching: true });

    /* in front of the carriage's one lit window: he stands at the platform's edge, black against it, looking at you,
       while you look elsewhere on the platform; look at the window straight and he is gone */
    const winAt = lit?.marker.position;
    if (winAt)
        st.frights.push({
            id: 'window',
            tier: 4,
            after: 20,
            weight: 1.8,
            async run(ctl) {
                const boy = st.felix;
                const head = { x: Math.min(winAt.x - 0.4, 1.85), y: 1.25, z: winAt.z + 3.1 };
                for (let k = 0; k < 60 && !ctl.forced && inView(st.stage, head, -0.05); k++)
                    if (!(await ctl.wait(0.25))) return;
                ctl.undo(() => {
                    boy.hide(true);
                    boy.group.position.y = 0;
                });
                const c = st.stage.camera.position;
                /* on the platform's edge, his back to the lit window: a shape cut out of its light */
                /* nearer than the window, so that from the rest view he stands clear of the pillar, against the light */
                const x = Math.min(winAt.x - 0.4, 1.85);
                boy.group.position.set(x, 0, winAt.z + 3.1);
                boy.group.rotation.y = Math.atan2(c.x - x, c.z - (winAt.z + 3.1));
                /* he fades in by hand (pop: the station's own look-away rule must not take him at once) */
                for (let k = 1; k <= 12; k++) {
                    boy.pop(k / 12);
                    if (!(await ctl.wait(0.1))) return;
                }
                let found = false;
                for (let k = 0; k < 70; k++) {
                    if (!(await ctl.wait(0.1))) return;
                    if (!ctl.forced && angleTo(st.stage, head) < 0.16) {
                        found = true;
                        break;
                    }
                }
                /* found him: he is gone from the platform, and for a moment the window fills the screen with him
                   behind it (the film scare-window, kit/reel.ts): only with the 惊吓 switch on and no #calm (even
                   when the screenshots force the fright), never on the low tier, never while code runs; a press or a
                   key ends it; when it cannot play, he is simply gone, as before */
                boy.hide(true);
                if ((found || ctl.forced) && scaresOn() && !codeRunning() && !st.stage.lowQuality) {
                    const film = playReel('scare-window', {
                        low: () => !!st.stage.lowQuality,
                        fadeIn: 0.06,
                        fadeOut: 0.6,
                        className: 'f4-reel-scare',
                    });
                    if (film.playing) {
                        ctl.undo(() => film.stop('stopped', 0));
                        sfx.buzz({ volume: 0.7 });
                        while (film.playing)
                            if (!(await ctl.wait(0.1)) || !scaresOn()) {
                                film.stop('stopped', 0);
                                return;
                            }
                    }
                }
                await ctl.wait(0.5);
                boy.group.position.y = 0;
            },
        });
    st.onStop(() => {
        board.stop();
        gsap.killTweensOf(glow);
        gsap.killTweensOf(carDoor.position);
    });

    return st.built({
        station: st,
        data: d,
        board,
        lightCarriage: async () => {
            for (const k of [0.35, 0.6, 1]) {
                sound('click', { volume: 0.3, rate: 0.8 });
                await gsap.to(glow, { k, duration: 0.35, onUpdate: applyWindows });
                await wait(0.3);
            }
        },
        openCarDoor: async () => {
            sfx.hiss({ volume: 1 });
            await gsap.to(carDoor.position, {
                x: doorAt.x + (slide[0] as number),
                y: doorAt.y + (slide[1] as number),
                z: doorAt.z + (slide[2] as number),
                duration: 1.1,
                ease: 'power2.inOut',
            });
        },
        qa: {
            state: () => ({
                sign: board.text,
                ticket: ticket.text,
                door: +carDoor.position.distanceTo(doorAt).toFixed(3),
                windows: glow.k,
                clue: notice.found,
                fright: st.fright.state,
            }),
            fright: () => st.fright.run(),
            clue: () => notice.read(),
            felix: (hold = 30) => st.felix.show(hold),
            hit: async (hold = 3) => {
                const { lights, field, fx, stage } = st;
                for (const l of order) lights.set(l, 1);
                lights.shade(1.25);
                field.shade({ k: 0 });
                if (face) face.hit(stage.camera, { lunge: 0.02, seconds: hold });
                fx.kick({ split: 0.6, warp: 0.6, flash: 0.3, fall: 2 });
                await wait(hold);
                face?.hide();
                lights.shade(1);
                fx.reset();
            },
        },
    }) as Room5Built;
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room5Built & { lightCarriage(): Promise<void>; openCarDoor(): Promise<void> };
    const st = r.station;
    const board = r.board;
    if (!st || !board) return;
    await st.settle();
    await board.idle();
    const count = board.row.cells.length;
    for (const beat of signBeats(result, r.data.room5.tests, count, board.row.atlas.chars)) {
        /* its line in OUTPUT as the sign starts to turn (all of them when solved: only the first ticket shows) */
        if (beat.finale) for (let i = 0; i < result.steps.length; i++) ctx.reveal(i);
        else ctx.reveal(beat.step);
        board.set('#'.repeat(count));
        await wait(0.2);
        if (beat.finale) {
            /* the name clacks in over the old flaps; after its '\0' they turn blank one by one */
            await board.spell(beat.over);
            await wait(0.4);
            await board.blank(beat.blank, 0.22);
            st.lights.calm(14);
            await wait(0.5);
            await r.lightCarriage();
            await r.openCarDoor();
            st.felix.show(6);
            /* his small sigh as he stands up (the recording only; else the subtitle alone, as before) */
            samples.play(SAMPLE.felixSigh, { delay: 0.6, speaker: 'soft' });
            subtitle(
                { zh: '（有人从长椅上站了起来）', en: '(someone stands up from the bench)' },
                { delay: 0.6, hold: 2.6 },
            );
            await wait(3.4);
            await st.openDoor();
            return;
        }
        if (beat.shows !== null) await board.spell(beat.shows);
        await wait(0.45);
        if (beat.good) continue;
        await wait(0.2);
        await Promise.all([board.stutter(beat.wrong.length ? beat.wrong : undefined), st.lights.dip()]);
        await wait(0.5);
        return;
    }
}

export const room5Scene: RoomScene<Floor4Data> = {
    markers: ROOM5_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
};
