/* Floor 4 · Bonus  -  the ticket gate (the scene half of the room contract; the check is room6.logic.ts).

   At rest: the concourse at 23:59 in front of the shut ticket gate; a small split-flap screen on the left booth
   (flapRow.pw, 5 flaps) asks for the password. Through the glazed partition, the station master's office: on its back
   wall the codebook (clue.codebook). It shows a row only for the rooms solved on this PC (every row in teacher mode),
   and once the gate has locked, hint 1 (then hint 2) at its foot. Click it to read it close up; finding it writes the
   five results into the notebook. Beyond the gate the passage runs to the platform, where Felix waits.
   play(): same() wrong: the flaps jam, the lights falter (not counted against the gate). same() right but the wrong
   password: the screen spells the typed word, the wrong flaps spin back to blank; three of those in a row bring the
   shutter down for LOCKOUT.seconds (kit/gate.ts, kept across a reload), the camera shows the codebook with its new
   hint, the screen counts down. Right: the finale (story doc, about 22 s from Run to the ending card): the flaps spell
   the word, each letter with its room's sound; the clock clicks to 00:00 (the bell, a jolt) and every tube comes on
   steady; the gate opens and the train is heard coming; through the gate onto the platform as the last train
   (kit/train.ts) comes in out of the dark and opens its door; Felix turns round, holds up his ticket, says thank you,
   walks to the door with it and gets on; the door shuts; at the gate the flaps read FELIX; the train pulls out into
   the tunnel mouth at the platform's far end, fading to dark; the ending text (kit/ending.ts). A 跳过 Skip button, Esc
   or a click on the 3D window jumps to the end at once (the gate open, FELIX on the screen, the ending text).
   Fright: in the dark the station clock ticks backwards, minute after minute, to 23:54; the lights come back at 23:59.
   Sound (kit/samples.ts; each falls back to the sound made in code until it is decoded, and none plays in #calm): the
   platform ambience under the room, no music until the finale; the finale has the far horn and the recorded train
   coming in (started as the camera turns to the clock, so its stop and hiss of air come as the carriage door opens),
   the clock's bell and announcer-midnight at 00:00, the gate, its own music from the gate opening (it swells as the
   train comes in and resolves under the ending card), announcer-boarding as the platform comes into view, the
   carriage doors, Felix's own thanks (felix-thanks; the whisper made in code before it is decoded), announcer-departing
   and soft footsteps as Felix walks to the door, and the train leaving into the
   tunnel. Every finale sound is tagged 'finale': Skip, Esc or leaving the room fades them all out. The lock-out
   shutter is the recorded roller shutter. */
import { gsap } from 'gsap';
import { hasBakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { type Floor4Data, HOME, LOCKOUT } from '../data.ts';
import { type FilmName, pictureUrl } from '../kit/art.ts';
import { carrySuitcase, hasSuitcase } from '../kit/belongings.ts';
import { padRow } from '../kit/board.ts';
import { clue, MONO, paper, SANS, text, wrap } from '../kit/clue.ts';
import {
    type Ending,
    type EndingPicture,
    endingAt,
    endingLines,
    type SkipControl,
    showEnding,
    skipControl,
} from '../kit/ending.ts';
import { felix } from '../kit/felix.ts';
import { type FlapBoard, flapBoard } from '../kit/flaps.ts';
import { afterRun, GATE_HINTS, type GateState, gateRun, loadGate, lockLeft, saveGate } from '../kit/gate.ts';
import { isFound, jot, markFound, resultsLine, solvedRooms } from '../kit/notebook.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import * as samples from '../kit/samples.ts';
import * as sfx from '../kit/sound.ts';
import * as spook from '../kit/spook.ts';
import { emptyRoom, type Station, station, wait } from '../kit/station.ts';
import { train, tunnelMouth } from '../kit/train.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export const ROOM6_MARKERS = [
    'camera.rest',
    'focus.gate',
    'focus.codebook',
    'clue.codebook',
    'flapRow.pw',
    'part.gate',
    'part.shutter',
    'path.train0',
    'path.train1',
    'character.felix',
    'clock.gate',
    ...[1, 2, 3, 4].map((k) => `lamp.L${k}`),
] as const;

const LOOK = {
    exposure: 1.15,
    background: '#030404',
    fog: ['#070909', 0.03] as const,
    glow: 1.9,
    bulb: 2.4,
    frightAfter: 40,
};

/* the finale's camera: the clock over the gate, the passage, out onto the platform, close on Felix, after him to the
   door, the gate's screen, and along the track as the train leaves */
const SHOTS = {
    clock: { camera: { x: 0.3, y: 1.55, z: 0.9 }, look: { x: 1.9, y: 2.3, z: -6 }, fov: 50 },
    passage: { camera: { x: 1.1, y: 1.6, z: -8.9 }, look: { x: 1.6, y: 1.4, z: -13 }, fov: 50 },
    platform: { camera: { x: 2.9, y: 1.55, z: -10.45 }, look: { x: 9, y: 1.1, z: -14.2 }, fov: 52 },
    felix: { camera: { x: 2.5, y: 1.45, z: -10.6 }, look: { x: 0.6, y: 1.05, z: -12.6 }, fov: 44 },
    board: { camera: { x: 2.6, y: 1.5, z: -10.5 }, look: { x: -0.6, y: 1.1, z: -13.1 }, fov: 48 },
    gate: { camera: { x: -0.15, y: 1.45, z: -4.45 }, look: { x: -0.15, y: 1.42, z: -5.6 }, fov: 40 },
    leave: { camera: { x: 4.2, y: 1.6, z: -10.4 }, look: { x: -2.5, y: 1.1, z: -14.2 }, fov: 56 },
};
/* the ending's pictures (kit/ending.ts): the station's front that night; 1936, Felix with his mother and father (the
   film flashback-1936 over the photograph); Felix boarding; home in 巩县 (Gongyi), the film ending-home over its still,
   its last shot. The low tier gets the stills (kit/reel.ts makes no film there): the same beats. */
function endingPictures(skipped = false): EndingPicture[] {
    const beats: [Parameters<typeof pictureUrl>[0], number, FilmName?][] = skipped
        ? [['gongyi-home', 0]]
        : [
              /* the first once the train's tail lamps are gone into the tunnel */
              ['station-facade-1996', 2.6],
              ['photo-felix-clara', 6.0, 'flashback-1936'],
              ['ending-card', 15.6],
              ['gongyi-home', 20.6, 'ending-home'],
          ];
    return beats.flatMap(([n, t, film]) => {
        const url = pictureUrl(n);
        return url ? [(film ? [url, t, film] : [url, t]) as EndingPicture] : [];
    });
}

/* the group of every recorded finale sound (samples.stopTag) */
const FINALE = 'finale';
/* how far to his left (−x) the door stops from where Felix waits: he walks to it */
const DOOR_ASIDE = 2.0;
/* the platform's far (left) end wall, where the tunnel mouth goes (blender/floor4/room6.py, passage(): px0) */
const PLATFORM = { leftEnd: -9.0 };

/* each letter of the finale with the sound of the room it came from */
const ROOM_SOUND: (() => void)[] = [
    () => sfx.clack({ volume: 1 }),
    () => sfx.printer({ volume: 0.7, seconds: 0.5 }),
    () => sound('creak', { volume: 0.5 }),
    () => sound('thud', { volume: 0.5 }),
    () => sfx.hiss({ volume: 0.6 }),
];

export interface Room6Built extends BuiltRoom {
    station: Station | null;
    data: Floor4Data;
    board: FlapBoard | null;
    qa: {
        state(): {
            pw: string;
            gate: GateState;
            locked: number;
            shutter: number;
            gateOpen: number;
            rows: number[];
            clue: boolean;
            fright: string;
            ending: string;
            /* he carries his suitcase (room 4's flag), and the bone it hangs from */
            suitcase: boolean;
            suitcaseBone: string | null;
        };
        fright(): Promise<void>;
        clue(): Promise<void>;
        felix(hold?: number): Promise<void>;
        lock(): void;
    };
}

interface Inner {
    /* what the last run did to the gate, for the verdict (null: the check's own message) */
    note: { zh: string; en: string } | null;
    finale(): Promise<void>;
    wrong(typed: string, flaps: boolean[]): Promise<void>;
    lock(which: 1 | 2): Promise<void>;
    lockedRun(): Promise<boolean>;
    gate: { state: GateState };
}

function build(ctx: SceneContext, d: Floor4Data): Room6Built {
    if (!hasBakedRoom('room6')) return { ...emptyRoom(), data: d, board: null } as unknown as Room6Built;
    const st = station(ctx, {
        name: 'room6',
        markers: ROOM6_MARKERS,
        look: LOOK,
        device: 'gate',
        clock: 'gate',
        platformClock: true,
        felix: 'felix',
        frightAfter: LOOK.frightAfter,
        tier: 4,
        spots: [
            [-4.5, 0.2],
            [4.2, -0.4],
            [1.1, -12.05, Math.PI],
            [3.6, -10.8],
        ],
        air: { mist: { x: [-9, 12], z: [-16, -9.2], drift: [0.016, 0.003] } },
        platform: true,
        music: false,
        prefetch: [
            SAMPLE.shutter,
            SAMPLE.trainArrive,
            SAMPLE.clockbell,
            SAMPLE.midnight,
            SAMPLE.gate,
            SAMPLE.musicFinale,
            SAMPLE.boarding,
            SAMPLE.doors,
            SAMPLE.departing,
            SAMPLE.footsteps,
            SAMPLE.trainLeave,
            SAMPLE.printer,
            SAMPLE.felixThanks,
            /* the ending's films' sound beds (kit/reel.ts) */
            SAMPLE.filmFlashback,
            SAMPLE.filmHome,
        ],
    });
    const { room, stage } = st;
    const clock = st.clock;

    /* the gate's password screen */
    const row = room.flapRow('pw');
    const chars = row.atlas.chars;
    const board = flapBoard(row, { onClack: (v) => sfx.clack({ volume: v * 0.8 }) });
    board.set('     ');

    /* the swing gates and the shutter */
    const gm = room.markers.require('part', 'gate');
    const leafL = room.node(String(gm.props.node)) as Three;
    const leafR = room.node(String(gm.props.right)) as Three;
    const openAngle = Number(gm.props.open) || 1.4;
    const swing = { k: 0 };
    const applySwing = () => {
        if (leafL) leafL.rotation.y = swing.k * openAngle;
        if (leafR) leafR.rotation.y = -swing.k * openAngle;
    };
    const sm = room.markers.require('part', 'shutter');
    const shutter = room.node(String(sm.props.node)) as Three;
    const shutterUp = shutter.position.y;
    const shutterDown = shutterUp + Number(sm.props.down);

    /* the lock-out, kept on the PC */
    const gate = { state: loadGate() };
    let shownLeft = -1;
    if (lockLeft(gate.state, Date.now()) > 0) shutter.position.y = shutterDown;

    /* the codebook: a row only for a solved room (every row for the teacher); the hints after a lock-out */
    const solved = solvedRooms();
    const visibleRows = () => (ctx.teacher ? [1, 2, 3, 4, 5] : solved.filter((r) => r >= 1 && r <= 5).sort());
    const drawBook = (g: CanvasRenderingContext2D, w: number, h: number) => {
        paper(g, w, h, '#e6dcc0', 11);
        g.fillStyle = '#2b2a26';
        g.fillRect(w * 0.04, h * 0.03, w * 0.92, h * 0.1);
        text(g, '站长密码本 · CODEBOOK', w / 2, h * 0.08, h * 0.05, { font: SANS, color: '#efe9d8', maxW: w * 0.86 });
        text(g, '第 k 个字母看第 k 行 · letter k is in row k', w / 2, h * 0.165, h * 0.028, {
            font: SANS,
            weight: '400',
            color: '#4a4438',
            maxW: w * 0.9,
        });
        const rows = visibleRows();
        const top = h * 0.2;
        const rh = h * (gate.state.locks >= 2 ? 0.095 : 0.11);
        for (let k = 0; k < 5; k++) {
            const y = top + k * rh + rh / 2;
            g.strokeStyle = 'rgba(40,36,30,0.35)';
            g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(w * 0.04, top + (k + 1) * rh);
            g.lineTo(w * 0.96, top + (k + 1) * rh);
            g.stroke();
            text(g, `${k + 1}`, w * 0.08, y, rh * 0.5, { font: MONO, color: '#8a1d16' });
            const cb = d.room6.codebook[k];
            if (!rows.includes(k + 1) || !cb) {
                text(g, '……  未通过 · not solved  ……', w * 0.55, y, rh * 0.26, {
                    font: SANS,
                    weight: '400',
                    color: '#9a9282',
                });
                continue;
            }
            const cw = (w * 0.84) / 6;
            cb.cells.forEach((c, i) => {
                const x = w * 0.15 + cw * i + cw / 2;
                text(g, String(c.n), x - cw * 0.17, y, rh * 0.4, { font: MONO, weight: '400', color: '#22201c' });
                text(g, c.letter, x + cw * 0.3, y, rh * 0.44, { font: MONO, color: '#1d3b6e' });
                if (i > 0) {
                    g.fillStyle = 'rgba(40,36,30,0.25)';
                    g.fillRect(x - cw / 2, y - rh * 0.3, 1.5, rh * 0.6);
                }
            });
        }
        const locks = gate.state.locks;
        let hy = top + 5 * rh + h * 0.03;
        for (const [i, hint] of GATE_HINTS.entries()) {
            if (locks < i + 1) break;
            const y0 = hy;
            hy = wrap(g, `提示 ${i + 1}：${hint.zh}`, w * 0.07, hy + h * 0.016, h * 0.026, w * 0.86, {
                font: SANS,
                color: '#8a1d16',
            });
            hy = wrap(g, hint.en, w * 0.07, hy - h * 0.004, h * 0.019, w * 0.86, {
                font: SANS,
                weight: '400',
                color: '#5a2620',
            });
            g.fillStyle = 'rgba(138,29,22,0.07)';
            g.fillRect(w * 0.04, y0, w * 0.92, hy - y0);
            hy += h * 0.008;
        }
    };
    const book = clue(st.stage, st.lens, room, 'codebook', {
        px: 760,
        nudgeAfter: 60,
        every: 45,
        found: isFound(6),
        draw: drawBook,
        onFound: () => {
            markFound(6);
            jot(resultsLine(d, solvedRooms()));
        },
    });
    /* the close-up of the codebook's foot, where the hints are written */
    const cm = book.marker;
    const hintShot = {
        camera: { x: cm.position.x, y: cm.position.y - 0.3, z: cm.position.z + 0.95 },
        look: { x: cm.position.x, y: cm.position.y - 0.33, z: cm.position.z },
        fov: 30,
    };
    st.frames.push((dt) => book.frame(dt));
    st.pickables.push(book.pickable);

    /* the shutter lifts when the lock-out is over; the screen counts down meanwhile */
    st.frames.push(() => {
        const left = lockLeft(gate.state, Date.now());
        if (left === shownLeft) return;
        const was = shownLeft;
        shownLeft = left;
        if (left > 0) {
            board.set(String(left).padStart(5, ' '));
            sound('click', { volume: 0.15, rate: 1.4 });
        } else if (was > 0) {
            board.set('     ');
            sound('creak', { volume: 0.4, rate: 1.3 });
            gsap.to(shutter.position, { y: shutterUp, duration: 2.2, ease: 'power1.inOut' });
            gate.state = { ...gate.state, until: 0 };
            saveGate(gate.state);
        }
    });

    /* the finale's train, Felix (his own figure: the station's one fades when looked at) with his ticket, and the
       tunnel mouth at the platform's far end the train leaves into */
    const p0 = room.markers.require('path', 'train0').position;
    const p1 = room.markers.require('path', 'train1').position;
    const fm = room.markers.get('character', 'felix') ?? null;
    /* his 1936 train, come at last: 郑州 → 巩县 on its board, 郑州 → 巩县 · 1936 on his ticket (data.ts HOME) */
    const last = train({ side: 1, trip: HOME });
    room.group.add(last.group);
    room.group.add(tunnelMouth({ x: PLATFORM.leftEnd + 0.06, z: p1.z - 0.1, width: 3.7, top: 3.6, facing: 1 }));
    const boy = felix(fm, { ticket: HOME, low: !!stage.lowQuality, eye: () => stage.camera?.position ?? null });
    room.group.add(boy.group);
    /* his suitcase in his right hand, when it was brought to him in room 4 (kit/belongings.ts) */
    const luggage = carrySuitcase(boy);
    luggage.on = hasSuitcase();
    const boyAt = { x: boy.group.position.x, z: boy.group.position.z, yaw: boy.group.rotation.y };
    let ending: Ending | null = null;
    let skip: SkipControl | null = null;
    /* the room is left while the finale plays: the finale stops where it is and touches nothing more */
    let left = false;
    let headlamp: () => void = () => {};
    let leave: () => void = () => {};
    const leaving = new Promise<void>((r) => {
        leave = r;
    });

    /* the fright: the lights go out; in the dark the clock ticks backwards, minute after minute, slower and slower, as
       if the night were trying to go back to before; the lights come back and it is 23:59 again */
    st.fright.set(async (ctl) => {
        const { lights } = st;
        ctl.undo(() => {
            for (const lamp of st.tubes) lights.set(lamp, 1);
            lights.shade(1);
            clock.set(23, 59);
        });
        for (const lamp of st.tubes) lights.set(lamp, 0);
        lights.shade(0.2);
        sfx.buzz({ volume: 0.5 });
        if (!(await ctl.wait(1.4))) return;
        for (let m = 58, gap = 0.55; m >= 54; m--, gap += 0.18) {
            sound('tickReal', { volume: 0.6, rate: 0.75 });
            clock.set(23, m);
            if (!(await ctl.wait(gap))) return;
        }
        spook.thump({ volume: 0.5 });
        if (!(await ctl.wait(1.2))) return;
        for (const lamp of st.tubes) lights.set(lamp, 1);
        lights.shade(1);
        lights.stutter('strike');
        if (!(await ctl.wait(1.5))) return;
        sound('tockReal', { volume: 0.5 });
        clock.set(23, 59);
    });

    st.onStop(() => {
        gsap.ticker.remove(headlamp);
        samples.stopTag(FINALE, 0.3);
        board.stop();
        ending?.remove();
        skip?.remove();
        left = true;
        leave();
        gsap.killTweensOf(swing);
        gsap.killTweensOf(shutter.position);
        boy.still();
        last.gone();
    });

    /* the camera by hand (the finale), like a door shot */
    const s = stage as Stage;
    const take = () => {
        s.pendingRelease?.kill();
        s.home = null;
        s.sway = 0;
        s.walking = 0;
        st.lens.manual();
        gsap.killTweensOf(s.rest);
        gsap.killTweensOf(s.look);
    };
    const move = (
        cam: { x: number; y: number; z: number },
        look: { x: number; y: number; z: number },
        fov: number,
        duration: number,
        ease = 'power2.inOut',
    ) =>
        Promise.all([
            gsap.to(s.rest, { ...cam, duration, ease }),
            gsap.to(s.look, { ...look, duration, ease }),
            gsap.to(s.camera, { fov, duration, ease, onUpdate: () => s.camera.updateProjectionMatrix() }),
        ]);

    const W = d.room6.word;
    const inner: Inner = {
        note: null,
        gate,
        async wrong(typed, flaps) {
            await board.spell(padRow(typed, 5, chars));
            await wait(0.6);
            const back = flaps.map((ok, k) => (ok ? -1 : k)).filter((k) => k >= 0);
            await board.blank(back, 0.3);
            sfx.buzz({ volume: 0.6 });
            await st.lights.dip();
        },
        async lock(which) {
            /* the recorded roller shutter rattling down and slamming; else a latch and a clank */
            const heard = samples.play(SAMPLE.shutter);
            if (!heard) sound('latch', { volume: 0.6 });
            sfx.buzz({ volume: 0.7 });
            await gsap.to(shutter.position, { y: shutterDown, duration: 1.6, ease: 'bounce.out' });
            if (!heard) sound('clank', { volume: 0.6 });
            book.redraw(drawBook);
            subtitle(
                {
                    zh: `闸门锁了 15 秒。密码本上出现了提示 ${which}。`,
                    en: `The gate is locked for 15 s. Hint ${which} is on the codebook.`,
                },
                { hold: 2.4 },
            );
            await wait(1.2);
            await st.lens.focus(hintShot, 7, 1.4);
            await wait(1.2);
        },
        async lockedRun() {
            const left = lockLeft(gate.state, Date.now());
            if (left <= 0) return false;
            sound('latch', { volume: 0.5 });
            await gsap.to(shutter.position, { y: shutterDown + 0.03, duration: 0.08, yoyo: true, repeat: 3 });
            shutter.position.y = shutterDown;
            subtitle(
                { zh: `闸门还锁着，还要等 ${left} 秒。`, en: `The gate is still locked: ${left} more seconds.` },
                { hold: 2.6 },
            );
            return true;
        },
        async finale() {
            /* about 22 s from Run to the ending card (story doc: "about 25 s"); the teacher can skip to the card */
            skip = skipControl();
            const sk = skip;
            const SKIPPED = Symbol('skipped');
            const LEFT = Symbol('left');
            /* every beat waits through this, so a skip stops the sequence where it is */
            const at = async <T>(p: Promise<T> | T): Promise<T> => {
                const r = await Promise.race([Promise.resolve(p), sk.asked.then(() => SKIPPED), leaving]);
                if (left) throw LEFT;
                if (sk.used) throw SKIPPED;
                return r as T;
            };
            const pause = (seconds: number) => at(wait(seconds));
            const cut = (
                cam: { x: number; y: number; z: number },
                look: { x: number; y: number; z: number },
                fov: number,
            ) => {
                gsap.killTweensOf(s.rest);
                gsap.killTweensOf(s.look);
                gsap.killTweensOf(s.camera);
                Object.assign(s.rest, cam);
                s.look.set(look.x, look.y, look.z);
                s.camera.fov = fov;
                s.camera.updateProjectionMatrix();
            };
            const midnight = () => {
                clock.set(0, 0);
                for (const lamp of st.tubes) st.lights.set(lamp, 1.15);
            };
            const gateShot = () => cut(SHOTS.gate.camera, SHOTS.gate.look, SHOTS.gate.fov);
            /* a recorded finale sound (null: not decoded, play the one made in code) */
            const rec = (name: string, o: samples.PlayOptions = {}) => samples.play(name, { ...o, tag: FINALE });
            samples.setMusic(null);
            st.lights.calm(9999);
            luggage.on = hasSuitcase();
            try {
                /* 1. the flaps spell the word, each letter with its room's sound */
                board.set('     ');
                for (let k = 0; k < 5; k++) {
                    ROOM_SOUND[k]?.();
                    await at(board.spell(padRow(W.slice(0, k + 1), 5, chars), { volume: 0.6, maxFlips: 2 }));
                    await pause(0.06);
                }
                await pause(0.3);
                /* 2. the clock clicks to 00:00 (the bell, the view jolts); every tube comes on steady */
                take();
                /* far off a horn: the last train is coming (its recording runs 8 s: started here, it stops with its
                   hiss of air about when the carriage door opens) */
                const trainHeard = rec(SAMPLE.trainArrive);
                await at(move(SHOTS.clock.camera, SHOTS.clock.look, SHOTS.clock.fov, 1.1));
                sound('tickReal', { volume: 0.9 });
                midnight();
                /* the bell (it strikes 0.7 s into the recording: 0.15 s from now) and "现在时间，零点整。" */
                if (!rec(SAMPLE.clockbell, { offset: 0.55 }))
                    sound('towerBell', { volume: 0.35, rate: 0.9, delay: 0.15 });
                rec(SAMPLE.midnight, { delay: 1.0, speaker: 'hall', duck: true });
                s.trauma = 0.55;
                await pause(0.55);
                /* the gate opens; far off, the train is coming */
                if (!rec(SAMPLE.gate)) {
                    sound('latch', { volume: 0.7 });
                    sound('creak', { volume: 0.6, delay: 0.2 });
                }
                gsap.to(swing, { k: 1, duration: 1.3, ease: 'power2.inOut', onUpdate: applySwing });
                /* the finale's music, from here to the ending card (it resolves about 18 s in) */
                rec(SAMPLE.musicFinale, { music: true, fadeIn: 0.3 });
                if (!trainHeard) {
                    sfx.rumble({ volume: 1, seconds: 6 });
                    sfx.brakes({ volume: 0.8, delay: 3 });
                }
                const stopX = boyAt.x - DOOR_ASIDE - last.doorX;
                const arriving = last.arrive({ x: p0.x + 8, z: p1.z }, { x: stopX, z: p1.z }, 5.0);
                /* its headlamp's light sweeps along the platform and the walls with it (field light 0), and settles to
                   the glow of its windows once it stands */
                const beam = { k: 0 };
                headlamp = () => {
                    const g = last.group.position;
                    st.field.lights[0]
                        .at(g.x - 1.5, 1.3, p1.z + 2.2)
                        .radius(7)
                        .color(0.62, 0.58, 0.46)
                        .power(beam.k);
                };
                gsap.ticker.add(headlamp);
                gsap.to(beam, { k: 1, duration: 1.4, ease: 'sine.in' });
                gsap.to(beam, { k: 0.35, duration: 1.5, delay: 4.6, ease: 'sine.inOut' });
                await pause(0.2);
                /* 3. through the gate, out onto the platform: the headlamp in the dark on the right */
                s.walking = 1;
                await at(move(SHOTS.passage.camera, SHOTS.passage.look, SHOTS.passage.fov, 2.0, 'power1.inOut'));
                boy.show(9999);
                await at(move(SHOTS.platform.camera, SHOTS.platform.look, SHOTS.platform.fov, 1.2, 'power1.out'));
                /* "末班车已经进站，请旅客们上车。" */
                rec(SAMPLE.boarding, { speaker: 'hall', duck: true });
                s.walking = 0;
                await at(move(SHOTS.platform.camera, SHOTS.felix.look, SHOTS.platform.fov, 1.6, 'sine.inOut'));
                await at(arriving);
                sfx.hiss({ volume: 1, tag: FINALE });
                await at(last.openDoor(0.8));
                /* 4. Felix turns round, holds up his ticket, thanks you */
                const closer = move(SHOTS.felix.camera, SHOTS.felix.look, SHOTS.felix.fov, 1.4, 'sine.inOut');
                const cam = SHOTS.felix.camera;
                await at(boy.turnTo(Math.atan2(cam.x - boyAt.x, cam.z - boyAt.z), 0.8));
                await at(boy.holdTicket(true, 0.5));
                await at(closer);
                subtitle({ zh: '谢谢你，我可以回家了。', en: 'Thank you. I can go home now.' }, { hold: 2.6 });
                /* his own voice (felix-thanks), over the music; before it is decoded, with the sound off and in #calm,
                   the soft whisper as before */
                const thanks = rec(SAMPLE.felixThanks, { duck: true });
                if (!thanks) sound('whisper', { volume: 0.3, rate: 0.9 });
                await pause(Math.max(2.0, (thanks?.left() ?? 0) + 0.3));
                /* he walks to the door with his ticket and gets on ("末班车就要开了……"; his soft steps) */
                rec(SAMPLE.departing, { speaker: 'hall', duck: true });
                const steps = rec(SAMPLE.footsteps, { fadeIn: 0.1 });
                const door = { x: boyAt.x - DOOR_ASIDE, z: p1.z + last.halfWidth };
                const follow = move(SHOTS.board.camera, SHOTS.board.look, SHOTS.board.fov, 2.2, 'sine.inOut');
                await at(boy.walkTo(door.x, door.z + 0.42, 1.1));
                await at(boy.walkTo(door.x, door.z - 0.25, 0.9));
                steps?.stop(0.35);
                boy.hide(true);
                await at(follow);
                sfx.hiss({ volume: 0.7, tag: FINALE });
                await at(last.closeDoor(0.6));
                /* 5. at the gate the board finishes his name */
                gateShot();
                await at(board.spell(padRow('FELIX', 5, chars), { volume: 0.6, maxFlips: 3 }));
                await pause(0.45);
                /* 6. the train pulls out into the tunnel, its tail lamps going away in the dark; the ending */
                cut(SHOTS.leave.camera, SHOTS.leave.look, SHOTS.leave.fov);
                if (!rec(SAMPLE.trainLeave)) sfx.rumble({ volume: 0.9, seconds: 5, out: true });
                const going = last.leave(30, 4.2);
                gsap.to(beam, { k: 0, duration: 3.2, ease: 'sine.in' });
                gsap.to(s.look, { x: SHOTS.leave.look.x - 2.5, duration: 4.2, ease: 'sine.inOut' });
                await pause(1.8);
                sk.remove();
                ending = showEnding(endingLines(d, { suitcase: luggage.on }), {
                    gap: 1.1,
                    pictures: endingPictures(),
                    low: () => !!st.stage.lowQuality,
                    /* each line with its picture: the station, the word over 1936, Felix boarding, home (his mother's
                       song, his father waiting) under its film, then the lesson and done */
                    at: endingAt([0.4, 6.4, 15.8, 20.8, 26.2, 28.8], luggage.on),
                });
                await at(going);
            } catch (e) {
                /* skipped or left: every finale sound fades out */
                samples.stopTag(FINALE, e === SKIPPED ? 0.6 : 0.3);
                if (e === LEFT) return;
                if (e !== SKIPPED) throw e;
                /* skipped: everything at its end at once, the view on the gate with FELIX on the screen */
                boy.still();
                boy.hide(true);
                last.gone();
                gsap.killTweensOf(swing);
                swing.k = 1;
                applySwing();
                midnight();
                s.walking = 0;
                take();
                gateShot();
                board.spell(padRow('FELIX', 5, chars), { volume: 0.3, maxFlips: 2 });
                if (!ending)
                    ending = showEnding(endingLines(d, { suitcase: luggage.on }), {
                        gap: 0.5,
                        pictures: endingPictures(true),
                        at: endingAt([0.2, 1.1, 2.0, 2.9, 3.8, 4.7], luggage.on),
                    });
            } finally {
                sk.remove();
                gsap.ticker.remove(headlamp);
                if (sk.used || left) st.field.lights[0].power(0);
            }
        },
    };

    return st.built({
        station: st,
        data: d,
        board,
        inner,
        qa: {
            state: () => ({
                pw: board.text,
                gate: gate.state,
                locked: lockLeft(gate.state, Date.now()),
                shutter: +(shutter.position.y - shutterUp).toFixed(3),
                gateOpen: swing.k,
                rows: visibleRows(),
                clue: book.found,
                fright: st.fright.state,
                ending: ending?.el.isConnected ? ending.el.textContent || '' : '',
                suitcase: luggage.on,
                suitcaseBone: luggage.bone,
            }),
            fright: () => st.fright.run(),
            clue: () => book.read(),
            felix: (hold = 30) => st.felix.show(hold),
            lock: () => {
                gate.state = { wrong: 0, locks: gate.state.locks + 1, until: Date.now() + 15000 };
                saveGate(gate.state);
                inner.lock(gate.state.locks >= 2 ? 2 : 1);
            },
        },
    }) as Room6Built;
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room6Built & { inner?: Inner };
    const st = r.station;
    const board = r.board;
    const inner = r.inner;
    if (!st || !board || !inner) return;
    await st.settle();
    await board.idle();
    const run = gateRun(result);
    /* OUTPUT: the same() lines one after the other at once; the gate's own line (main → gate) as the gate answers */
    const lastIdx = result.steps.length - 1;
    const gateStep = lastIdx >= 0 && /^main\(\)/.test(result.steps[lastIdx]?.call ?? '') ? lastIdx : -1;
    for (let i = 0; i < result.steps.length; i++) {
        if (i === gateStep) continue;
        ctx.reveal(i);
        await wait(0.12);
    }
    const answer = () => {
        if (gateStep >= 0) ctx.reveal(gateStep);
    };
    inner.note = null;
    const leftBefore = lockLeft(inner.gate.state, Date.now());
    if (await inner.lockedRun()) {
        answer();
        if (run !== 'right')
            inner.note = {
                zh: `闸门还锁着（还要 ${leftBefore} 秒），这次不算。等卷帘门升起来，再看看密码本上的提示。`,
                en: `The gate is still locked (${leftBefore} s), so this try does not count. When the shutter is up, read the hint on the codebook.`,
            };
        if (run !== 'right') return;
        /* right while locked: the shutter lifts first */
        while (lockLeft(inner.gate.state, Date.now()) > 0) await wait(0.25);
        await wait(2.4);
    }
    if (run === 'right') {
        const { state } = afterRun(inner.gate.state, run, Date.now());
        inner.gate.state = state;
        saveGate(state);
        answer();
        await inner.finale();
        return;
    }
    if (run === 'notCounted') {
        answer();
        const last = result.steps[result.steps.length - 1];
        if (last && /^main\(\)/.test(last.call) && last.got)
            await board.spell(padRow(last.got, 5, board.row.atlas.chars));
        await wait(0.3);
        await Promise.all([board.stutter(), st.lights.dip()]);
        sfx.buzz({ volume: 0.5 });
        await wait(0.4);
        return;
    }
    const last = result.steps[result.steps.length - 1];
    const typed = last?.got ?? '';
    const { state, lock } = afterRun(inner.gate.state, run, Date.now());
    inner.gate.state = state;
    saveGate(state);
    const word = r.data.room6.word;
    answer();
    await inner.wrong(
        typed,
        [...word].map((c, k) => typed[k] === c),
    );
    if (lock) {
        inner.note = {
            zh: `连错 ${LOCKOUT.wrongInARow} 次：闸门锁 ${LOCKOUT.seconds} 秒。密码本上出现了提示 ${lock}。`,
            en: `${LOCKOUT.wrongInARow} wrong in a row: the gate locks for ${LOCKOUT.seconds} s. Hint ${lock} is now on the codebook.`,
        };
        await inner.lock(lock);
    }
}

export const room6Scene: RoomScene<Floor4Data> = {
    markers: ROOM6_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
    /* a run while the gate is locked, or the run that locks it, says so (after the check's own message) */
    verdictMessage(result, built) {
        const note = (built as Room6Built & { inner?: Inner }).inner?.note;
        if (!note || result.ok) return undefined;
        return { zh: `${result.message.zh} ${note.zh}`, en: `${result.message.en} ${note.en}` };
    },
};
