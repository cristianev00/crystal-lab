/* Floor 4 · Room 1  -  the station hall and its split-flap departure board (the scene half of the room contract;
   the check is room1.logic.ts). Built from the baked Blender room models/room1.glb through engine/assets/bakedRoom.

   At rest: the hall at 23:59, the old long name on the board, FEL… on the row below, tubes humming (one dead, two
   faltering), the door to room 2 shut. Felix stands at the edge of the light now and then.
   play(): the board clacks the beats of room1.board.ts. Wrong: the flaps jam and the station lights falter once.
   Right: the old flaps blank one by one, a chime, a soft voice says the name (the recorded station-<PINYIN>, else the
   PC's own voice), the door opens (door shot). Under it all: the recorded hall ambience and the rooms' music
   (kit/samples.ts); the board's recorded clatter under its clacks when it turns in play().
   Fright (惊吓 on, not #calm): once, about 25 s in and never while code runs, the board clacks round to FEL by
   itself, holds, and clacks back. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import {
    type BakedDoor,
    type BakedRoom,
    bakedRoom,
    hasBakedRoom,
    type Shot,
} from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle, subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage, StageRoom } from '../../../engine/render/stage.ts';
import type { Floor4Data } from '../data.ts';
import { type Felix, felix } from '../kit/felix.ts';
import { type FlapBoard, flapBoard } from '../kit/flaps.ts';
import { type StationLights, stationLights } from '../kit/lights.ts';
import { SAMPLE, stationSample } from '../kit/sampleNames.ts';
import * as samples from '../kit/samples.ts';
import { codeRunning, scaresOn } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import { stationName } from '../kit/stations.ts';
import { boardBeats, restRow } from './room1.board.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export const ROOM1_MARKERS = [
    'camera.rest',
    'focus.board',
    'flapRow.r0',
    'flapRow.r1',
    'flapRow.t0',
    'flapRow.t1',
    'character.felix',
    'door.room2',
    'clock.hall',
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `lamp.L${k}`),
] as const;

/* how the hall is shown (tuned against artifacts/blender-floor4/room1-rest.png) */
const LOOK = {
    exposure: 1.2,
    background: '#050606',
    fog: ['#0a0c0b', 0.024] as const,
    /* the tubes' brightest channel (the stage blooms above 1.35) */
    glow: 1.9,
    /* the corridor bulb behind the door */
    bulb: 2.6,
    frightAfter: 25,
    /* where Felix stands (x, z): see build() */
    felixAt: [-3.0, -6.45] as const,
};

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

export interface Room1Built extends StageRoom {
    /* the close-up, with its own lens (Stage.focus changes the fov on the way) */
    focus?: Shot;
    baked: BakedRoom | null;
    board: FlapBoard | null;
    lights: StationLights | null;
    felix: Felix | null;
    data: Floor4Data;
    /* stop the fright if it is playing and wait until the board stands still */
    settle(): Promise<void>;
    openDoor(stage: Stage): Promise<void>;
    /* QA: what the room is doing, and its moments on demand */
    qa: {
        state(): { board: string; door: number; felix: number; fright: string };
        felix(hold?: number): Promise<void>;
        fright(): Promise<void>;
    };
}

/* without its model (a failed load): an empty dark room, so the code checks still work */
function emptyRoom(d: Floor4Data): Room1Built {
    return {
        group: new THREE.Group(),
        camera: { x: 0, y: 1.6, z: 1.4 },
        look: new THREE.Vector3(0, 2, -7),
        background: LOOK.background,
        baked: null,
        board: null,
        lights: null,
        felix: null,
        data: d,
        settle: async () => {},
        openDoor: async () => {},
        qa: {
            state: () => ({ board: '', door: 0, felix: 0, fright: 'none' }),
            felix: async () => {},
            fright: async () => {},
        },
    };
}

/* an invisible box over the departure board: click it to look closely */
function boardHitBox(room: BakedRoom): Three {
    const box = new THREE.Box3();
    for (const id of ['r0', 'r1', 't0', 't1']) {
        for (const c of room.flapRow(id).cells) {
            box.expandByObject(c.top.mesh);
            box.expandByObject(c.bot.mesh);
        }
    }
    box.expandByScalar(0.18);
    const size = box.getSize(new THREE.Vector3());
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size.x, size.y, Math.max(size.z, 0.1)),
        new THREE.MeshBasicMaterial({ visible: false }),
    );
    box.getCenter(mesh.position);
    mesh.name = 'board_hit';
    return mesh;
}

function build(ctx: SceneContext, d: Floor4Data): Room1Built {
    if (!hasBakedRoom('room1')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    const room = bakedRoom('room1', ROOM1_MARKERS);
    const rest: Shot = room.shot('camera', 'rest');
    const focus: Shot = room.shot('focus', 'board');
    const tests = d.room1.tests;

    /* the board: the old long name on top, Felix's half name below, both rows at 23:59 */
    const r0row = room.flapRow('r0');
    const count = r0row.cells.length;
    const board = flapBoard(r0row, { onClack: (v) => sfx.clack({ volume: v }) });
    board.set(restRow(tests, count));
    room.clock('hall').set(23, 59);

    /* the door to room 2 is shut until the board is right (the bake has it ajar) */
    const door = room.door('room2');
    door.set(0);

    /* the warm bulb in the corridor behind the door: bright, but no flare */
    room.group.traverse((o: Three) => {
        const m = o.isMesh ? o.material : null;
        if (m?.userData.selfLit && o.name === 'cor_bulb')
            m.color.multiplyScalar(LOOK.bulb / Math.max(0.001, ...m.color.toArray()));
    });

    /* the hall's recorded room tone and the quiet music (from the first click on), and the board's clatter */
    samples.setBed(SAMPLE.ambHall);
    samples.setMusic(SAMPLE.musicRooms);
    samples.prefetch(SAMPLE.flapboard);
    const humming = sfx.hum(1);
    sfx.primeVoices();
    const lights = stationLights(room, room.lamps(), {
        glow: LOOK.glow,
        onFalter: (k) => {
            humming.level(1 - k * 0.8);
            setTimeout(() => humming.level(1), 260);
            if (k >= 1) sfx.buzz({ volume: 0.9 });
        },
    });

    const boy = felix(room.markers.get('character', 'felix') ?? null);
    /* the marker stands him behind the left pillar, out of sight from the rest view: move him to the green
       tiles beside it, still under the dead tube (asked of the Blender side: move M.character.felix here) */
    boy.group.position.set(LOOK.felixAt[0], 0, LOOK.felixAt[1]);
    room.group.add(boy.group);

    const quiet = () => !!stage.home || stage.sway < 0.9 || codeRunning();

    /* the fright: the board turns to FEL by itself, holds, and turns back */
    let frightState: 'waiting' | 'playing' | 'done' | 'cancelled' = 'waiting';
    let frightT = 0;
    const fright = async () => {
        frightState = 'playing';
        const before = board.text;
        lights.stutter();
        await wait(0.5);
        await board.spell('FEL', { stagger: 0.08, volume: 0.8 });
        for (let k = 0; k < 26 && frightState === 'playing'; k++) await wait(0.1);
        if (frightState === 'playing') await board.spell(before, { stagger: 0.07, volume: 0.8 });
        if (frightState === 'playing') frightState = 'done';
    };

    /* the far chime of an announcement for a train that never comes */
    let nextChime = 38 + Math.random() * 20;
    let t = 0;

    const frames = [
        (dt: number) => lights.frame(dt),
        (dt: number) => boy.frame(dt, { away: (stage.gaze?.yaw ?? 0) < 0.3, quiet: quiet() && boy.shown === 0 }),
        (dt: number) => {
            t += dt;
            if (frightState === 'waiting') {
                frightT += dt;
                if (frightT > LOOK.frightAfter && !quiet() && !board.busy) {
                    if (scaresOn()) fright();
                    else frightState = 'done';
                }
            }
            if (t > nextChime) {
                nextChime = t + 70 + Math.random() * 40;
                if (!codeRunning()) sfx.chime({ volume: 0.45 });
            }
        },
    ];

    const hit = boardHitBox(room);
    room.group.add(hit);

    const built: Room1Built = {
        group: room.group,
        camera: rest.camera,
        look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
        /* the rest view and the close-up each have their own lens (the markers' fov and focus_fov); the stage
           sets the rest lens and the room's exposure from the first frame, and changes the lens for the close-up */
        fov: rest.fov,
        focus: { camera: focus.camera, look: focus.look, fov: focus.fov },
        background: LOOK.background,
        exposure: LOOK.exposure,
        exposureAtOnce: true,
        fog: new THREE.FogExp2(LOOK.fog[0], LOOK.fog[1]),
        dust: true,
        frames,
        pickables: [
            {
                object: hit,
                react: async () => {
                    await stage.focus(built.focus);
                    stage.release(2.6);
                },
            },
            {
                object: door.leaf,
                react: async () => {
                    sound('latch', { volume: 0.5 });
                    await door.rattle();
                },
            },
        ],
        baked: room,
        board,
        lights,
        felix: boy,
        data: d,
        async settle() {
            if (frightState === 'playing') frightState = 'cancelled';
            else if (frightState === 'waiting') frightT = 0; /* not right after a run */
            await board.idle();
        },
        async openDoor(s: Stage) {
            await doorShot(s, door);
        },
        stop() {
            board.stop();
            humming.stop();
            clearSubtitle();
            frightState = 'cancelled';
        },
        qa: {
            state: () => ({ board: board.text, door: door.angle, felix: boy.shown, fright: frightState }),
            felix: (hold = 30) => boy.show(hold),
            fright: () => fright(),
        },
    };
    return built;
}

/* The door shot of the solved room, in three beats like Stage.doorShot, framed for this hall: 1. step back for a
   wide view with the board (now right) on the left and the door on the right, 2. the door opens, 3. walk up to it
   and through into the corridor, fading out. (Stage.doorShot stands left of a right-hand door, which cuts the board
   off this hall's frame.) */
async function doorShot(s: Stage, door: BakedDoor): Promise<void> {
    s.pendingRelease?.kill();
    s.home = null;
    s.sway = 0;
    s.walking = 0;
    gsap.killTweensOf(s.rest);
    gsap.killTweensOf(s.look);
    const cam = s.camera;
    const fov = (v: number, duration: number, ease: string) =>
        gsap.to(cam, { fov: v, duration, ease, onUpdate: () => cam.updateProjectionMatrix() });
    const { x, z } = door.at;
    await Promise.all([
        gsap.to(s.rest, { x: 0.9, y: 1.85, z: 0.9, duration: 1.4, ease: 'power2.inOut' }),
        gsap.to(s.look, { x: 1.7, y: 1.9, z: z, duration: 1.4, ease: 'power2.inOut' }),
        fov(52, 1.4, 'power2.inOut'),
    ]);
    gsap.to(s.rest, { x: '+=0.25', duration: 3, ease: 'sine.inOut' });
    gsap.to(s.look, { x: x - 0.6, y: 1.5, duration: 3, ease: 'sine.inOut' });
    sound('doorOpen', { volume: 0.8 });
    await door.open(1.9);
    await wait(0.5);
    gsap.killTweensOf(s.rest);
    gsap.killTweensOf(s.look);
    await Promise.all([
        gsap.to(s.rest, { x: x - 0.15, y: 1.6, z: z + 2.4, duration: 1.5, ease: 'power2.inOut' }),
        gsap.to(s.look, { x, y: 1.45, z: z - 2, duration: 1.5, ease: 'power2.inOut' }),
        fov(46, 1.5, 'power2.inOut'),
    ]);
    if (s.renderer) gsap.to(s.renderer, { toneMappingExposure: 0.02, duration: 0.9, delay: 0.7, ease: 'power1.in' });
    s.walking = 1;
    await gsap.to(s.rest, { x, y: 1.55, z: z - 0.6, duration: 1.6, ease: 'power1.in' });
    s.walking = 0;
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room1Built;
    const { board, lights } = r;
    if (!board || !lights) return;
    await r.settle();
    const count = board.row.cells.length;
    const beats = [...boardBeats(result, r.data.room1.tests, count)];
    /* the voice for the name the board will settle on, decoded while the board turns */
    samples.prefetch(...beats.filter((b) => b.finale).map((b) => stationSample(b.word)));
    /* the row turns over its recorded clatter (the clacks on top) */
    const spell = async (text: string) => {
        const c = sfx.clatter();
        try {
            await board.spell(text);
        } finally {
            c.stop();
        }
    };
    let k = 0;
    for (const beat of beats) {
        /* its lines in OUTPUT as the board starts to turn (all of them when the room is solved: only one name shows) */
        if (beat.finale) for (let i = 0; i < result.steps.length; i++) ctx.reveal(i);
        else ctx.reveal(k);
        k++;
        /* the new name clacks over the old one */
        await spell(beat.tape);
        await wait(0.5);
        if (beat.finale) {
            /* the old flaps after the name go blank, one by one */
            await board.blank(beat.blank, 0.32);
            lights.calm(12);
            await wait(0.6);
            const name = stationName(beat.word);
            sfx.chime({ volume: 0.7 });
            subtitle({ zh: `……${name.zh}。`, en: `…${name.en}.` }, { delay: 2.1, hold: 3.4 });
            sfx.stationVoice(beat.word, name.zh, { delay: 2.2 });
            await wait(4.6);
            await r.openDoor(ctx.stage as Stage);
            return;
        }
        if (beat.shows !== null) await spell(beat.shows);
        if (beat.good) {
            await wait(0.6);
            continue;
        }
        /* wrong: the flaps jam, the lights falter */
        await wait(0.35);
        await Promise.all([board.stutter(beat.wrong.length ? beat.wrong : undefined), lights.dip()]);
        await wait(0.5);
    }
}

export const room1Scene: RoomScene<Floor4Data> = {
    markers: ROOM1_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
};
