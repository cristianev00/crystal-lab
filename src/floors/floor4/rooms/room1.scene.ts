/* Floor 4 · Room 1  -  the station hall and its split-flap departure board (the scene half of the room contract;
   the check is room1.logic.ts). Built from the baked Blender room models/room1.glb through engine/assets/bakedRoom.

   At rest: the hall at 23:59, the old long name on the board, FEL… on the row below, tubes humming (one dead, two
   faltering), the door to room 2 shut. Felix stands at the edge of the light now and then.
   play(): the board clacks the beats of room1.board.ts. Wrong: the flaps jam and the station lights falter once.
   Right: the old flaps blank one by one, a chime, a soft voice says the name (the recorded station-<PINYIN>, else the
   PC's own voice), the door opens (door shot). Under it all: the recorded hall ambience and the rooms' music
   (kit/samples.ts); the board's recorded clatter under its clacks when it turns in play().
   Frights (惊吓 on, not #calm; kit/dread.ts picks them, never while code runs): the board clacks round to FEL by
   itself, holds, and clacks back; the row under it clacks to DON'T GO while you look away; and the station's own
   (kit/station.ts: Felix out of the corner of your eye, the clock's hand twitching). */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { type BakedDoor, type BakedRoom, hasBakedRoom, type Shot } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Stage, StageRoom } from '../../../engine/render/stage.ts';
import type { Floor4Data } from '../data.ts';
import { freshSuitcase } from '../kit/belongings.ts';
import { angleTo } from '../kit/dread.ts';
import type { Felix } from '../kit/felix.ts';
import { type FlapBoard, flapBoard } from '../kit/flaps.ts';
import type { StationLights } from '../kit/lights.ts';
import { SAMPLE, stationSample } from '../kit/sampleNames.ts';
import * as samples from '../kit/samples.ts';
import * as sfx from '../kit/sound.ts';
import { type Station, station } from '../kit/station.ts';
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
    station?: Station | null;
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
    /* a fresh run (nothing solved): a suitcase flag from an earlier run is dropped (kit/belongings.ts) */
    freshSuitcase(1);
    if (!hasBakedRoom('room1')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    const st = station(ctx, {
        name: 'room1',
        markers: ROOM1_MARKERS,
        look: LOOK,
        device: 'board',
        door: 'room2',
        clock: 'hall',
        /* the marker stands him behind the left pillar, out of sight from the rest view: on the green tiles beside it,
           under the dead tube, facing the board's end of the hall */
        felix: [LOOK.felixAt[0], LOOK.felixAt[1], 1.83],
        frightAfter: LOOK.frightAfter,
        tier: 1,
        spots: [
            [-4.8, -0.8],
            [4.7, -1.4],
            [-3.0, -6.45, 1.83],
            [-5.3, -4.6],
        ],
        prefetch: [SAMPLE.flapboard],
    });
    const { room } = st;
    const tests = d.room1.tests;

    /* the board: the old long name on top, Felix's half name below, both rows at 23:59 */
    const r0row = room.flapRow('r0');
    const count = r0row.cells.length;
    const board = flapBoard(r0row, { onClack: (v) => sfx.clack({ volume: v }) });
    board.set(restRow(tests, count));
    const r1 = flapBoard(room.flapRow('r1'), { onClack: (v) => sfx.clack({ volume: v * 0.8 }) });
    const r1Rest = r1.text;

    /* the room's own fright: the board turns to FEL by itself, holds, and turns back */
    st.fright.set(async (ctl) => {
        const before = board.text;
        ctl.undo(() => {
            if (board.text !== before && !board.busy) board.set(before);
        });
        st.lights.stutter('strike');
        if (!(await ctl.wait(0.5))) return;
        const c = sfx.clatter({ volume: 0.7 });
        await board.spell('FEL', { stagger: 0.08, volume: 0.8 });
        c.stop();
        if (!(await ctl.wait(2.6))) return;
        await board.spell(before, { stagger: 0.07, volume: 0.8 });
    });
    /* a small wrong thing: the row under it clacks to DON'T GO while you look away from the board, and back */
    st.frights.push({
        id: 'dontgo',
        tier: 1,
        after: 45,
        weight: 1.4,
        async run(ctl) {
            ctl.undo(() => {
                if (!r1.busy) r1.set(r1Rest);
            });
            const c = sfx.clatter({ volume: 0.55 });
            await r1.spell("DON'T GO", { stagger: 0.06, volume: 0.7, maxFlips: 4 });
            c.stop();
            /* it stays until you have looked at it for a moment (or a while has passed) */
            let seen = 0;
            for (let k = 0; k < 90 && seen < 14; k++) {
                if (!(await ctl.wait(0.1))) return;
                if (angleTo(stage, { x: -0.9, y: 2.9, z: -6.74 }) < 0.35) seen++;
            }
            if (!(await ctl.wait(0.6))) return;
            await r1.spell(r1Rest, { stagger: 0.05, volume: 0.6, maxFlips: 4 });
        },
    });

    const hit = boardHitBox(room);
    room.group.add(hit);
    st.pickables.unshift({
        object: hit,
        react: async () => {
            await stage.focus(st.device);
            stage.release(2.6);
        },
    });
    st.onStop(() => {
        board.stop();
        r1.stop();
    });

    const built = st.built({
        baked: room,
        board,
        lights: st.lights,
        felix: st.felix,
        station: st,
        data: d,
        async settle() {
            await st.settle();
            await board.idle();
        },
        async openDoor(s: Stage) {
            if (!st.door) return;
            await doorShot(s, st.door);
            /* the hall's own door shot ends in the dark doorway too: the next room travels on from it */
            st.film.exited();
        },
        qa: {
            state: () => ({
                board: board.text,
                door: st.door?.angle ?? 0,
                felix: st.felix.shown,
                fright: st.fright.state,
            }),
            felix: (hold = 30) => st.felix.show(hold),
            fright: () => st.fright.run(),
        },
    }) as unknown as Room1Built;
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
