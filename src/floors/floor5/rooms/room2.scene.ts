/* Floor 5 · Room 2  -  账房 the counting house in the warehouse wing (the scene half of the room contract; the check is
   room2.logic.ts, the shared spec artifacts/floor5-rooms-spec.md).

   At rest: the clerks' tables, shelves of stitched ledgers, the oil lamp. Tonight's ledger page lies open, its lines
   drawn in code (room2.logic ledgerRows): the goods, and how many, the price and what each line cost in 苏州码子. On
   the head clerk's table the abacus, all its beads at rest (nought), and nailed along its frame the brass strip that
   gives the 苏州码子 for 0-9 (baked; its close-up is the key the bonus room's code book needs). Felix stands a step
   back from the desk, looking at the ledger.

   play(): the beads slide, rod by rod, to what total() returned. Right: the brush writes the total at the foot of the
   page in 苏州码子 and the red stamp 孟记 comes down; the door to the ancestral hall opens. Wrong: the beads run, jam,
   and slide back. Off the end of the page (i <= n, a C error): the beads run up and the last bead flies off its rod.
   Frights (kit/dread.ts, as room 4): the beads click by themselves, as if someone were totting up; and, once you have
   looked away from the ledger, one more line is there when you look back, in a hand that is not the clerk's: 少爷. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { bakedRoom, hasBakedRoom, type Shot } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { doorShot } from '../../floor4/kit/doorShot.ts';
import { stationGlints } from '../../floor4/kit/glint.ts';
import { lens } from '../../floor4/kit/lens.ts';
import { reach } from '../../floor4/kit/reach.ts';
import { type Floor5Data, pageTotal, suzhou } from '../data.ts';
import { abacus } from '../kit/abacus.ts';
import { type Dread, dread, type Fright, inView } from '../kit/dread.ts';
import { drawLedger, LEDGER, type LedgerState } from '../kit/pages123.ts';
import {
    abacusSample,
    bead,
    brushSample,
    face,
    flame,
    flameFrame,
    hitBox,
    tween,
    twinDoor,
    wait,
} from '../kit/rooms123.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import { prefetch, setBed, setMusic } from '../kit/samples.ts';
import { codeRunning } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import { walker } from '../kit/walker.ts';
import { ledgerRows } from './room2.logic.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const RODS = ['rod1', 'rod2', 'rod3', 'rod4', 'rod5'] as const;

export const ROOM2_MARKERS = [
    'camera.rest',
    'character.felix',
    'focus.ledger',
    'focus.abacus',
    'focus.strip',
    'display.ledger',
    'pickable.ledger',
    'pickable.abacus',
    'pickable.strip',
    'flame.lamp',
    'door.room3',
    ...RODS.map((r) => `abacus.${r}`),
] as const;

const LOOK = {
    exposure: 1.45,
    background: '#07060a',
    fog: ['#0d0b10', 0.02] as const,
    /* the ledger close-up: nearer than the marker's, so the 苏州码子 read at 1366x768 */
    ledger: { camera: { x: -0.33, y: 1.2, z: -0.47 }, look: { x: -0.33, y: 0.839, z: -0.69 }, fov: 36 } as Shot,
    /* the brass strip: straight down onto it, near, so every digit reads (the bonus room needs it) */
    strip: { camera: { x: 0.3, y: 1.15, z: -0.33 }, look: { x: 0.3, y: 0.849, z: -0.552 }, fov: 36 } as Shot,
    wide: { camera: { x: 0.6, y: 1.65, z: 0.9 }, fov: 50 },
};

export interface Room2Built extends BuiltRoom {
    parts: Parts | null;
    data: Floor5Data;
    qa: {
        state(): {
            digits: number[];
            value: number;
            total: string;
            stamp: number;
            master: number;
            door: number;
            felix: boolean;
            fright: string | null;
        };
        fire(id: string): Promise<void>;
    } | null;
}

interface Parts {
    stage: Stage;
    lens: ReturnType<typeof lens>;
    ledger: LedgerState;
    drawLedger(): void;
    beads: NonNullable<ReturnType<typeof abacus>>;
    door: ReturnType<typeof twinDoor>;
    director(): Dread | null;
    rest(): void;
    shots: { ledger: Shot; abacus: Shot };
    boy: ReturnType<typeof walker>;
}

function emptyRoom(d: Floor5Data): Room2Built {
    return {
        group: new THREE.Group(),
        camera: { x: 0, y: 1.6, z: 6 },
        look: new THREE.Vector3(0, 1.6, -5),
        background: LOOK.background,
        parts: null,
        data: d,
        qa: null,
    };
}

function build(ctx: SceneContext, d: Floor5Data): Room2Built {
    if (!hasBakedRoom('room2')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    const room = bakedRoom('room2', ROOM2_MARKERS);
    const beads = abacus(room);
    if (!beads) return emptyRoom(d);
    const rest = room.shot('camera', 'rest');
    const abacusShot = room.shot('focus', 'abacus');
    const lensOf = lens(stage, rest, LOOK.ledger);
    const frames: ((dt: number, t: number) => void)[] = [];
    const stops: (() => void)[] = [];
    setBed(SAMPLE.ambCave);
    setMusic(SAMPLE.musicRooms);
    prefetch(SAMPLE.abacus, SAMPLE.brush);

    /* ------------------------------------------------------------ the ledger page */

    const ledger: LedgerState = { rows: ledgerRows(d), total: '', shown: 0, stamp: 0, master: 0 };
    const page = face(room.node('display_ledger'), LEDGER.w, LEDGER.h, 1.08);
    const draw = () => page?.redraw((g) => drawLedger(g, ledger));
    draw();
    const lm = room.markers.require('display', 'ledger');

    /* ------------------------------------------------------------ the lamp, the door, Felix */

    const lamp = flame(room, 'lamp');
    const door = twinDoor(room, 'room3');
    door.set(0);
    const boy = walker(room.markers.get('character', 'felix') ?? null);
    /* the marker puts him 1.5 m in front of the rest camera, half the 3D window: two steps nearer the desk's end */
    boy.group.position.set(1.3, 0, 0.0);
    boy.group.rotation.y = Math.atan2(-0.33 - 1.3, -0.69 - 0.0);
    boy.home();
    room.group.add(boy.group);

    /* ------------------------------------------------------------ what you can click */

    const pickables: { object: Three; react(): unknown; busy?: boolean }[] = [];
    const pl = room.markers.require('pickable', 'ledger');
    const ledgerHit = hitBox(
        room.node('display_ledger'),
        pl.position,
        Number(pl.props.w),
        Number(pl.props.h),
        Number(pl.props.d),
    );
    ledgerHit.name = 'ledger_hit';
    /* the abacus's marker box reaches over the brass strip in front of it: cut back to the frame behind the strip, and
       raised (the abacus lies flat: from the rest view its own box is a sliver just over the strip's) */
    const pa = room.markers.require('pickable', 'abacus');
    const ps = room.markers.require('pickable', 'strip');
    const front = ps.position.z - Number(ps.props.d) / 2 - 0.004;
    const back = pa.position.z - Number(pa.props.d) / 2;
    const abacusHit = hitBox(
        room.group,
        { x: pa.position.x, y: pa.position.y + 0.07, z: (front + back) / 2 },
        Number(pa.props.w),
        Number(pa.props.h) + 0.14,
        front - back,
    );
    abacusHit.name = 'abacus_hit';
    const stripHit = hitBox(room.group, ps.position, Number(ps.props.w), 0.045, Number(ps.props.d));
    stripHit.name = 'strip_hit';
    pickables.push(
        {
            object: ledgerHit,
            react: async () => {
                sound('page', { volume: 0.4 });
                await lensOf.focus(LOOK.ledger, 5);
            },
        },
        {
            object: abacusHit,
            react: async () => {
                const look = lensOf.focus(abacusShot, 3.5);
                for (let k = 0; k < 3; k++) bead({ volume: 0.4, delay: 0.5 + k * 0.09 });
                await look;
            },
        },
        {
            object: stripHit,
            react: async () => {
                sound('key', { volume: 0.2 });
                await lensOf.focus(LOOK.strip, 6);
            },
        },
    );
    const reaches = reach(stage, pickables);
    frames.push(() => reaches.adopt());
    stops.push(() => reaches.stop());

    /* ------------------------------------------------------------ the frights */

    let director: Dread | null = null;
    const ledgerAt = lm.position;
    const frights: Fright[] = [
        {
            id: 'beads',
            after: 25,
            weight: 1.2,
            async run(ctl) {
                /* someone totting up: a few rods click to a sum, a pause, then back */
                ctl.undo(() => beads.reset());
                const sum = 37 + Math.floor(Math.random() * 600);
                await beads.to(sum, {
                    perRod: 0.28,
                    onRod: () => {
                        for (let k = 0; k < 3; k++) bead({ volume: 0.5, delay: k * 0.07 });
                    },
                });
                if (!(await ctl.wait(2.2))) return;
                for (let k = 0; k < 6; k++) bead({ volume: 0.4, delay: k * 0.05 });
                await beads.to(0, { perRod: 0.25 });
                await ctl.wait(0.4);
            },
        },
        {
            id: 'master',
            after: 40,
            weight: 1,
            /* only once the ledger is out of sight: the line is written while nobody looks */
            when: () => !inView(stage, ledgerAt, 0.05),
            async run(ctl) {
                ctl.undo(() => {
                    gsap.killTweensOf(ledger);
                    ledger.master = 0;
                    draw();
                });
                await tween(ledger, { master: 1, duration: ctl.forced ? 1.5 : 0.6, onUpdate: draw });
                /* wait for you to look back (at most a minute), then let you read it */
                for (let s = 0; s < 60 && !ctl.forced && !inView(stage, ledgerAt, 0.1); s++)
                    if (!(await ctl.wait(1))) return;
                if (!(await ctl.wait(6))) return;
                /* it is gone the next time you look away (or after a while) */
                for (let s = 0; s < 20 && !ctl.forced && inView(stage, ledgerAt, 0); s++)
                    if (!(await ctl.wait(1))) return;
                await tween(ledger, { master: 0, duration: 0.8, onUpdate: draw });
            },
        },
    ];
    const quiet = () => !!stage.home || stage.sway < 0.9 || codeRunning();

    /* ------------------------------------------------------------ the frame */

    let t = 0;
    frames.push((dt) => {
        t += dt;
        const low = !!stage.lowQuality;
        flameFrame(lamp, t, low);
        boy.frame(dt, low);
        if (!director) director = dread({ stage, room: 2, quiet, frights, first: 22, gap: [30, 55] });
        director.frame(dt);
    });

    const shine = stationGlints({
        stage,
        group: room.group,
        pickables,
        door: { object: door.leaf, open: () => Math.abs(door.angle) > 0.2 },
        arrival: () => false,
        fright: () => !!director?.playing,
    });
    frames.push((dt) => shine.frame(dt));
    stops.push(() => shine.stop());

    const restState = () => {
        gsap.killTweensOf(ledger);
        Object.assign(ledger, { total: '', shown: 0, stamp: 0, master: 0 });
        draw();
        beads.reset();
        boy.reset();
    };

    const parts: Parts = {
        stage,
        lens: lensOf,
        ledger,
        drawLedger: draw,
        beads,
        door,
        director: () => director,
        rest: restState,
        shots: { ledger: LOOK.ledger, abacus: abacusShot },
        boy,
    };

    reaches.adopt();
    return {
        group: room.group,
        camera: rest.camera,
        look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
        focus: { ...LOOK.ledger } as BuiltRoom['focus'],
        fov: rest.fov,
        exposureAtOnce: true,
        background: LOOK.background,
        exposure: LOOK.exposure,
        fog: new THREE.FogExp2(LOOK.fog[0], LOOK.fog[1]),
        dust: false,
        frames,
        pickables,
        parts,
        data: d,
        stop() {
            director?.stop();
            clearSubtitle();
            for (const fn of stops) fn();
        },
        qa: {
            state: () => ({
                digits: beads.digits,
                value: beads.value,
                total: [...ledger.total].slice(0, ledger.shown).join(''),
                stamp: +ledger.stamp.toFixed(2),
                master: +ledger.master.toFixed(2),
                door: +door.angle.toFixed(2),
                felix: boy.model,
                fright: director?.playing ?? null,
            }),
            fire: async (id) => {
                if (!director) director = dread({ stage, room: 2, quiet, frights, first: 22, gap: [30, 55] });
                await director.fire(id);
            },
        },
    };
}

/* ---------------------------------------------------------------- play */

const clicks = (n = 3) => {
    for (let k = 0; k < n; k++) bead({ volume: 0.5, delay: k * 0.06 + Math.random() * 0.02 });
};

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room2Built;
    const p = r.parts;
    if (!p) return;
    const page = r.data.room2.pages[0] ?? [];
    p.director()?.cancel();
    p.rest();
    await p.lens.focus(p.shots.abacus, undefined, 0.6);
    await wait(0.3);
    const ran = abacusSample(0.55);
    const onRod = ran ? undefined : () => clicks();

    const first = result.steps[0];
    const got = first ? Number(first.got) : Number.NaN;
    if (!first || !Number.isFinite(got)) {
        const off = /outside the array/.test(first?.note?.en ?? '');
        /* the beads run up the rods as the loop adds … and, one step off the page, the last bead flies off */
        await p.beads.to(
            page.reduce((s, e) => s + e.qty, 0),
            { perRod: 0.22, onRod },
        );
        if (off) {
            await wait(0.15);
            bead({ volume: 0.7 });
            await p.beads.fly();
            sound('click', { volume: 0.35, rate: 1.6 });
            await wait(1.2);
        } else {
            await p.beads.jam();
        }
        return;
    }

    /* the beads slide, rod by rod, to the sum */
    await p.beads.to(got, { perRod: 0.3, onRod });
    ran?.stop(0.25);
    ctx.reveal(0);
    await wait(0.5);
    if (!first.good) {
        /* they jam, and slide back */
        clicks(5);
        await p.beads.jam();
        await wait(0.4);
        return;
    }
    for (let k = 1; k < result.steps.length; k++) {
        ctx.reveal(k);
        await wait(0.35);
        if (!result.steps[k]?.good) {
            clicks(4);
            await p.beads.jam();
            return;
        }
    }
    if (!result.ok) return;

    /* the brush writes the total at the foot of the page in 苏州码子, and the stamp comes down: 孟记 */
    await p.lens.focus(p.shots.ledger, undefined, 0.9);
    await wait(0.3);
    p.ledger.total = suzhou(pageTotal(page));
    /* one recording for the whole number, stopped with the last stroke */
    const writing = brushSample(0.45);
    for (let c = 1; c <= [...p.ledger.total].length; c++) {
        p.ledger.shown = c;
        p.drawLedger();
        if (!writing) sfx.brush({ volume: 0.5, length: 0.25 });
        await wait(0.32);
    }
    writing?.stop(0.2);
    await wait(0.3);
    sound('thud', { volume: 0.3, rate: 1.4 });
    await tween(p.ledger, { stamp: 1, duration: 0.18, ease: 'power3.in', onUpdate: () => p.drawLedger() });
    await wait(1.2);
    /* he goes to the door at the back (out of the door shot's way), and it opens */
    void p.boy.walk({ x: 2.3, z: -2.4 }, 2.4);
    await doorShot(p.stage, p.door, LOOK.wide);
}

export const room2Scene = {
    markers: ROOM2_MARKERS,
    build: (ctx: SceneContext, d: Floor5Data) => build(ctx, d),
    play,
};
