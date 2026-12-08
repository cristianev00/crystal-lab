/* Floor 4 · Room 1  -  the station hall and its split-flap departure board (the scene half of the room contract;
   the check is room1.logic.ts). Built from the baked Blender room models/room1.glb through engine/assets/bakedRoom.

   At rest: the hall at 23:59, the old long name on the board, FEL… on the row below, tubes humming (one dead, two
   faltering), the door to room 2 shut. Felix stands at the edge of the light now and then.
   play(): the board clacks the beats of room1.board.ts. Wrong: the flaps jam and the station lights falter once.
   Right: the old flaps blank one by one, a chime, a soft voice says the name, the door opens (door shot).
   Fright (惊吓 on, not #calm): once, about 25 s in and never while code runs, the board clacks round to FEL by
   itself, holds, and clacks back. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { type BakedRoom, bakedRoom, hasBakedRoom, type Shot } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle, subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import type { Floor4Data } from '../data.ts';
import { type Felix, felix } from '../kit/felix.ts';
import { type FlapBoard, flapBoard } from '../kit/flaps.ts';
import { type StationLights, stationLights } from '../kit/lights.ts';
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
    exposure: 1.0,
    background: '#050606',
    fog: ['#0a0c0b', 0.024] as const,
    /* the tubes: × their baked emissive colour, above the bloom threshold so they glow a little */
    glow: 2.4,
    frightAfter: 25,
};

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

export interface Room1Built extends BuiltRoom {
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

    const humming = sfx.hum(1);
    const lights = stationLights(room, room.lamps(), {
        glow: LOOK.glow,
        onFalter: (k) => {
            humming.level(1 - k * 0.8);
            setTimeout(() => humming.level(1), 260);
            if (k >= 1) sfx.buzz({ volume: 0.9 });
        },
    });

    const boy = felix(room.markers.get('character', 'felix') ?? null);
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

    /* lens: the rest view and the close-up each have their own field of view (the markers' fov and focus_fov) */
    let lens: 'auto' | 'manual' = 'auto';
    let firstFrame = true;
    const lensFrame = (dt: number) => {
        if (lens !== 'auto' || !stage.camera) return;
        const want = stage.home ? focus.fov : rest.fov;
        const cam = stage.camera;
        if (firstFrame) cam.fov = want;
        else cam.fov += (want - cam.fov) * (1 - Math.exp(-dt * 3.2));
        firstFrame = false;
        cam.updateProjectionMatrix();
    };

    const frames = [
        lensFrame,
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
        focus: { camera: focus.camera, look: focus.look },
        background: LOOK.background,
        exposure: LOOK.exposure,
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
            lens = 'manual';
            const cam = s.camera;
            await gsap.to(cam, { fov: 46, duration: 0.5, onUpdate: () => cam.updateProjectionMatrix() });
            await s.doorShot(door.at, async () => {
                sound('doorOpen', { volume: 0.8 });
                await door.open(1.8);
            });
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

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room1Built;
    const { board, lights } = r;
    if (!board || !lights) return;
    await r.settle();
    const count = board.row.cells.length;
    for (const beat of boardBeats(result, r.data.room1.tests, count)) {
        /* the new name clacks over the old one */
        await board.spell(beat.tape);
        await wait(0.5);
        if (beat.finale) {
            /* the old flaps after the name go blank, one by one */
            await board.blank(beat.blank, 0.32);
            lights.calm(12);
            await wait(0.6);
            const name = stationName(beat.word);
            sfx.chime({ volume: 0.7 });
            subtitle({ zh: `……${name.zh}。`, en: `…${name.en}.` }, { delay: 2.1, hold: 3.4 });
            sfx.say(name.zh, { delay: 2.2 });
            await wait(4.6);
            await r.openDoor(ctx.stage as Stage);
            return;
        }
        if (beat.shows !== null) await board.spell(beat.shows);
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
