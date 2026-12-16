/* Floor 5 · Room 5  -  戏台院 the opera-stage courtyard (the scene half of the room contract; the check is
   room5.logic.ts, the spec artifacts/floor5-rooms-spec.md).

   At rest: 冬至 night, snow. Across the courtyard the family's opera stage, its curtain half drawn. At the stage front,
   on a red table under an oil lamp, the open 礼单 of Clara's wedding (1924): this PC's list 1 drawn in code (giver,
   the side's number, the value in 大洋; the 合计 column blank). Inside its cover the pasted slip (the hidden clue: which
   number is which side), which glints after 120 s like room 4's 水牌 and goes into the notebook when read. Paper
   figures (纸扎) stand in two rows beside the stage, their eyes left undotted. Felix stands before the table.

   play() (kit/lidan.ts says what a run shows): the close-up on the 礼单; each tally test of list 1 ticks its side's
   lines. Right: the bride's lines light one by one, black ink to gold, the clockmaker's last (舅舅 · 西洋座钟一座), the
   total is written in gold; the curtain draws back by itself on the clock standing on the empty stage at 23:59, with
   the subtitle; the door to the back hall opens. Count only: the lines tick, the 合计 stays blank and the lamp over the
   table gutters. A wrong total: written, then the ink fades. Another side: its lines light, then fade. A C error: a
   blot.

   The floor's one real scare (kit/dread.ts: once a visit, after about 50 quiet seconds, never with 惊吓 off or #calm,
   never while code runs or the student types, never in a close-up): the lanterns go out courtyard by courtyard,
   towards you; at each dark step the paper figures stand one row nearer, eyes undotted; black; the lanterns come back
   and the figures are where they were. No sound sting: the wind falls silent, then comes back. Nothing jumps at the
   screen: the figures stay more than 5 m away and are never seen moving.

   Sound (kit/samples.ts, each falling back to the engine's own sound): the courtyard bed (amb-courtyard), the stage
   curtain one-shot. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { bakedRoom, hasBakedRoom, type Shot } from '../../../engine/assets/bakedRoom.ts';
import { setAmbience, sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle, subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { clue } from '../../floor4/kit/clue.ts';
import { doorShot } from '../../floor4/kit/doorShot.ts';
import { stationGlints } from '../../floor4/kit/glint.ts';
import { lens } from '../../floor4/kit/lens.ts';
import { reach } from '../../floor4/kit/reach.ts';
import type { Floor5Data } from '../data.ts';
import { drawCover, drawLidan, LIDAN, type LidanLine, type LidanTotal } from '../kit/brush.ts';
import { type Dread, dread, type Fright, typedAgo } from '../kit/dread.ts';
import { idleFelix } from '../kit/felix.ts';
import { lidanPlan } from '../kit/lidan.ts';
import { exposure, lift, lifted } from '../kit/look.ts';
import { isFound, jotRoom, markFound } from '../kit/notebook.ts';
import { face, flame, hitBox, lanterns as lanternsOf, leaves } from '../kit/parts.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import * as samples from '../kit/samples.ts';
import { codeRunning } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import { snow } from '../kit/weather.ts';
import { coverText, lidanRows } from './room5.logic.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const LANTERNS = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8'] as const;
const FIGURES = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'] as const;

export const ROOM5_MARKERS = [
    'camera.rest',
    'character.felix',
    'focus.lidan',
    'focus.cover',
    'focus.stage',
    'display.lidan',
    'display.cover',
    'pickable.lidan',
    'pickable.cover',
    'clue.cover',
    'curtain.stageL',
    'curtain.stageR',
    'prop.clock',
    'door.room6',
    'flame.table',
    ...LANTERNS.map((l) => `lantern.${l}`),
    ...FIGURES.map((f) => `paper.${f}`),
] as const;

const LOOK = {
    exposure: 1.35,
    background: '#05070c',
    fog: ['#0b0e16', 0.011] as const,
    lantern: 0.85,
    /* the door shot's wide view of the side door to the back hall: down the alley beside the stage (from further left
       the stage's post and its lantern l6 stand in front of the door) */
    wide: { camera: { x: 5.0, y: 1.65, z: -5.2 }, fov: 48 },
    /* the scare: the courtyards, far to near, that go dark one after another (with the stage's own lanterns first) */
    steps: [['l1'], ['l5', 'l6', 'l2'], ['l3', 'l7'], ['l4', 'l8']] as const,
    /* the baked light left after each step, and the row the figures move up by (metres) */
    levels: [0.8, 0.6, 0.45, 0.32],
    row: 0.75,
    /* the scare comes after about this many quiet seconds */
    scareAfter: 50,
    stage: { camera: { x: 0, y: 2.25, z: -4.2 }, look: { x: 0, y: 2.05, z: -7.7 }, fov: 36 } as Shot,
    lidan: { camera: { x: 0.15, y: 1.3, z: -4.3 }, look: { x: 0.15, y: 0.864, z: -4.525 }, fov: 34 } as Shot,
};

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const tween = (target: object, vars: Record<string, unknown>) => gsap.to(target, vars) as unknown as Promise<void>;

export interface Room5State {
    ticks: number[];
    lit: number[];
    total: string;
    totalInk: number;
    clue: boolean;
    curtain: number;
    clock: boolean;
    door: number;
    lanterns: number[];
    flame: number;
    felix: boolean;
    figures: number[];
    fright: string | null;
    light: number;
}

export interface Room5Built extends BuiltRoom {
    parts: Parts | null;
    data: Floor5Data;
    qa: {
        state(): Room5State;
        fire(id: string): Promise<void>;
        clue(): Promise<void>;
    } | null;
}

interface Parts {
    stage: Stage;
    lens: ReturnType<typeof lens>;
    lines: LidanLine[];
    total: LidanTotal;
    draw(blot?: number): void;
    flame: ReturnType<typeof flame>;
    lamps: ReturnType<typeof lanternsOf>;
    curtains: { node: Three; side: number }[];
    clock: Three | null;
    door: ReturnType<typeof leaves>;
    director(): Dread | null;
    rest(): void;
    shots: { lidan: Shot; stage: Shot };
}

function emptyRoom(d: Floor5Data): Room5Built {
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

function build(ctx: SceneContext, d: Floor5Data): Room5Built {
    if (!hasBakedRoom('room5')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    const room = bakedRoom('room5', ROOM5_MARKERS);
    lift(room);
    const rest = room.shot('camera', 'rest');
    /* the 礼单's close-up: closer than the marker's (which shows the whole book), so the page reads at 1366x768 */
    const lidanShot: Shot = LOOK.lidan;
    /* the stage: closer than the marker's, on the clock (the marker shows the whole stage, the clock a dot) */
    const stageShot: Shot = LOOK.stage;
    const lensOf = lens(stage, rest, lidanShot);
    const frames: ((dt: number, t: number) => void)[] = [];
    const stops: (() => void)[] = [];
    samples.setBed(SAMPLE.ambCourtyard);
    samples.prefetch(SAMPLE.stageCurtain, SAMPLE.clockLine);

    const sky = room.node('sky_dome');
    let skyBase: Three = null;
    sky?.traverse((o: Three) => {
        if (o.isMesh) {
            o.material.fog = false;
            skyBase = o.material.color.clone();
        }
    });

    /* ------------------------------------------------------------ the 礼单 and the slip */

    const lines: LidanLine[] = lidanRows(d).map((r) => ({ zh: r.zh, side: r.side, value: r.value, tick: 0, lit: 0 }));
    const total: LidanTotal = { text: '', ink: 1, gold: 0 };
    const page = face(room.node('display_lidan'), LIDAN.w, LIDAN.h, 1.1);
    let blotK = 0;
    const draw = (blot = blotK) => {
        blotK = blot;
        page?.redraw((g, w, h) => {
            drawLidan(g, w, h, lines, total);
            if (blot > 0) {
                g.fillStyle = `rgba(23,12,8,${0.85 * Math.min(1, blot)})`;
                g.beginPath();
                g.ellipse(w * 0.62, h * 0.36, 26 * blot, 34 * blot, 0.3, 0, Math.PI * 2);
                g.fill();
            }
        });
    };
    draw();
    /* the faces drawn here have their own materials: they dim with the room in the scare */
    const ownFaces: Three[] = page ? [page.material] : [];

    const slip = clue(stage, lensOf, room, 'cover', {
        px: 300,
        focus: room.shot('focus', 'cover'),
        found: isFound(5),
        hold: 5,
        draw: (g, w, h) => drawCover(g, w, h, coverText(d)),
        onFound: () => {
            markFound(5);
            jotRoom(5, d);
        },
    });
    frames.push((dt) => slip.frame(dt));

    /* ------------------------------------------------------------ lanterns, lamp, curtain, clock, door, figures */

    const lamps = lanternsOf(room, LANTERNS, LOOK.lantern);
    const stageLamps = ['stage_lantern0', 'stage_lantern1']
        .map((n) => room.node(n))
        .filter(Boolean)
        .map((node: Three) => {
            node.material = node.material.clone();
            return { node, base: node.material.color.clone(), on: { k: 1 } };
        });
    const lamp = flame(room, 'table');
    const curtains = (['stageL', 'stageR'] as const).map((id) => {
        const m = room.markers.require('curtain', id);
        return { node: room.node(String(m.props.node)) as Three, side: Number(m.props.side) || 1 };
    });
    const clockNode = room.node(String(room.markers.require('prop', 'clock').props.node)) ?? null;
    const setClock = () => {
        const hour = room.node('hand_hour');
        const min = room.node('hand_min');
        /* 23:59; clockwise seen from the front is a negative turn about z */
        min?.rotation.set(0, 0, -(59 / 60) * Math.PI * 2);
        hour?.rotation.set(0, 0, -((11 + 59 / 60) / 12) * Math.PI * 2);
    };
    setClock();
    if (clockNode) clockNode.visible = false;
    const door = leaves(room, 'room6');
    door.set(0);

    /* the paper figures come up towards where you stand (the rest camera), turned to face you: one row (LOOK.row)
       at each dark step; they stop well short of you (four rows: still about 6 m away) */
    const figures = FIGURES.map((id) => {
        const m = room.markers.require('paper', id);
        const node = room.node(String(m.props.node)) as Three;
        const look = Array.isArray(m.props.look_at)
            ? (m.props.look_at as number[])
            : [m.position.x, 0, m.position.z + 1];
        const dx = rest.camera.x - m.position.x;
        const dz = rest.camera.z - m.position.z;
        const n = Math.hypot(dx, dz) || 1;
        /* how much to turn it so it faces you instead of where Blender pointed it */
        const turn = Math.atan2(dx, dz) - Math.atan2(Number(look[0]) - m.position.x, Number(look[2]) - m.position.z);
        return {
            node,
            home: node.position.clone(),
            yaw: node.rotation.y,
            turn,
            dir: { x: dx / n, z: dz / n },
            rows: 0,
        };
    });
    const placeFigures = (rows: number) => {
        for (const f of figures) {
            f.rows = rows;
            f.node.position.set(f.home.x + f.dir.x * LOOK.row * rows, f.home.y, f.home.z + f.dir.z * LOOK.row * rows);
            f.node.rotation.y = f.yaw + (rows > 0 ? f.turn : 0);
        }
    };

    /* ------------------------------------------------------------ Felix, the snow */

    const boy = idleFelix(room.markers.get('character', 'felix') ?? null);
    room.group.add(boy.group);
    const flakes = snow({ x: [-8, 8], y: [0, 7.5], z: [-8, 5] });
    room.group.add(flakes.points);

    /* ------------------------------------------------------------ the light of the whole yard (the scare) */

    const yard = { k: 1 };
    const applyYard = () => {
        room.dim(lifted(yard.k));
        for (const m of ownFaces) m.lightMapIntensity = (m.userData.lightMapBase ?? 1) * lifted(yard.k);
        if (sky && skyBase)
            sky.traverse((o: Three) => {
                if (o.isMesh) o.material.color.copy(skyBase).multiplyScalar(Math.max(0.05, yard.k));
            });
    };

    /* ------------------------------------------------------------ what you can click */

    const pickables: { object: Three; react(): unknown; busy?: boolean }[] = [];
    const pm = room.markers.require('pickable', 'lidan');
    const lidanHit = hitBox(
        room.node('display_lidan'),
        pm.position,
        Number(pm.props.w),
        Number(pm.props.h),
        Number(pm.props.d),
    );
    lidanHit.name = 'lidan_hit';
    pickables.push(
        {
            object: lidanHit,
            react: async () => {
                sound('page', { volume: 0.4 });
                await lensOf.focus(lidanShot, 4.5);
            },
        },
        slip.pickable,
    );
    const reaches = reach(stage, pickables);
    frames.push(() => reaches.adopt());
    stops.push(() => reaches.stop());

    /* ------------------------------------------------------------ the scare */

    let director: Dread | null = null;
    /* the scare goes on only while nobody types: a key stops it and the yard is put back at once */
    const frights: Fright[] = [
        {
            id: 'lanterns',
            after: LOOK.scareAfter,
            watching: true,
            async run(ctl) {
                const still = async (s: number) => (await ctl.wait(s)) && typedAgo() > 1.2 && !codeRunning();
                const s = stage as Stage & { exposure: number };
                const exp0 = s.exposure;
                ctl.undo(() => {
                    for (const l of lamps.list) gsap.killTweensOf(l.on);
                    for (const sl of stageLamps) gsap.killTweensOf(sl.on);
                    gsap.killTweensOf(yard);
                    lamps.relight();
                    for (const sl of stageLamps) {
                        sl.on.k = 1;
                        sl.node.material.color.copy(sl.base);
                    }
                    if (lamp) lamp.level.k = 1;
                    yard.k = 1;
                    applyYard();
                    placeFigures(0);
                    boy.group.visible = true;
                    flakes.points.visible = true;
                    s.exposure = exp0;
                    if (s.renderer) s.renderer.toneMappingExposure = exp0;
                    samples.hush(1, 3);
                    setAmbience('wind');
                });
                /* the wind drops away */
                samples.hush(0.15, 3);
                if (!(await still(2.5))) return;
                for (const [k, ids] of LOOK.steps.entries()) {
                    /* the lanterns of this courtyard flutter and go out */
                    const out = ids.map((id) => lamps.byId(id)).filter((l) => !!l);
                    for (const l of out)
                        gsap.timeline()
                            .to(l.on, { k: 0.4, duration: 0.15 })
                            .to(l.on, { k: 0.8, duration: 0.12 })
                            .to(l.on, { k: 0, duration: 0.35, ease: 'power2.in' });
                    if (k === 0)
                        for (const sl of stageLamps)
                            gsap.to(sl.on, {
                                k: 0,
                                duration: 0.6,
                                onUpdate: () => sl.node.material.color.copy(sl.base).multiplyScalar(sl.on.k),
                            });
                    if (k === 1 && lamp) gsap.to(lamp.level, { k: 0, duration: 0.6, ease: 'power2.in' });
                    if (k === 2) boy.group.visible = false;
                    sfx.brush({ volume: 0.12, length: 0.5 });
                    /* a blink of full dark: the figures stand one row nearer when it lifts */
                    await tween(yard, { k: 0.04, duration: 0.5, ease: 'power2.in', onUpdate: applyYard });
                    placeFigures(k + 1);
                    if (!(await still(0.35))) return;
                    await tween(yard, {
                        k: LOOK.levels[k] ?? 0.2,
                        duration: 0.9,
                        ease: 'sine.out',
                        onUpdate: applyYard,
                    });
                    if (k === 0) setAmbience('f5-still');
                    if (!(await still(3.4))) return;
                }
                /* black */
                flakes.points.visible = false;
                await tween(yard, { k: 0, duration: 0.8, ease: 'power1.in', onUpdate: applyYard });
                await tween(s, {
                    exposure: exp0 * 0.03,
                    duration: 0.6,
                    onUpdate: () => {
                        if (s.renderer) s.renderer.toneMappingExposure = s.exposure;
                    },
                });
                if (!(await still(2.6))) return;
                /* the lanterns come back, near to far; the figures are where they were */
                placeFigures(0);
                boy.group.visible = true;
                flakes.points.visible = true;
                s.exposure = exp0;
                if (s.renderer) s.renderer.toneMappingExposure = exp0;
                yard.k = 0.3;
                applyYard();
                for (const ids of [...LOOK.steps].reverse()) {
                    for (const id of ids) {
                        const l = lamps.byId(id);
                        if (l) gsap.to(l.on, { k: 1, duration: 0.5, ease: 'power1.out' });
                    }
                    if (!(await ctl.wait(0.35))) return;
                }
                for (const sl of stageLamps)
                    gsap.to(sl.on, {
                        k: 1,
                        duration: 0.6,
                        onUpdate: () => sl.node.material.color.copy(sl.base).multiplyScalar(sl.on.k),
                    });
                if (lamp) gsap.to(lamp.level, { k: 1, duration: 0.8 });
                await tween(yard, { k: 1, duration: 1.4, ease: 'sine.out', onUpdate: applyYard });
                /* silence a moment longer, then the wind */
                if (!(await ctl.wait(2))) return;
                setAmbience('wind');
                samples.hush(1, 4);
                await ctl.wait(1);
            },
        },
    ];
    const quiet = () => !!stage.home || stage.sway < 0.9 || codeRunning();
    const makeDirector = () => dread({ stage, room: 5, quiet, frights, first: LOOK.scareAfter, gap: [60, 90] });

    /* ------------------------------------------------------------ the frame */

    let t = 0;
    frames.push((dt) => {
        t += dt;
        const low = !!stage.lowQuality;
        lamps.frame(t, low);
        lamp?.frame(t, low);
        flakes.frame(dt, low);
        boy.frame(dt, low);
        if (!director) director = makeDirector();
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
        for (const l of lines) Object.assign(l, { tick: 0, lit: 0 });
        Object.assign(total, { text: '', ink: 1, gold: 0 });
        draw(0);
        lamps.relight();
        if (lamp) {
            gsap.killTweensOf(lamp.level);
            lamp.level.k = 1;
        }
    };

    const parts: Parts = {
        stage,
        lens: lensOf,
        lines,
        total,
        draw,
        flame: lamp,
        lamps,
        curtains,
        clock: clockNode,
        door,
        director: () => director,
        rest: restState,
        shots: { lidan: lidanShot, stage: stageShot },
    };

    reaches.adopt();
    return {
        group: room.group,
        camera: rest.camera,
        look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
        focus: { ...lidanShot } as BuiltRoom['focus'],
        fov: rest.fov,
        exposureAtOnce: true,
        background: LOOK.background,
        exposure: exposure(LOOK.exposure),
        fog: new THREE.FogExp2(LOOK.fog[0], LOOK.fog[1]),
        dust: false,
        frames,
        pickables,
        parts,
        data: d,
        stop() {
            director?.stop();
            clearSubtitle();
            samples.stopTag('clock-line');
            for (const fn of stops) fn();
        },
        qa: {
            state: () => ({
                ticks: lines.map((l) => +l.tick.toFixed(2)),
                lit: lines.map((l) => +l.lit.toFixed(2)),
                total: total.text,
                totalInk: +total.ink.toFixed(2),
                clue: slip.found,
                curtain: +(curtains[0]?.node.scale.x ?? 1).toFixed(2),
                clock: !!clockNode?.visible,
                door: +door.angle.toFixed(2),
                lanterns: lamps.list.map((l) => +l.on.k.toFixed(2)),
                flame: +(lamp?.level.k ?? 1).toFixed(2),
                felix: boy.model,
                figures: figures.map((f) => f.rows),
                fright: director?.playing ?? null,
                light: +yard.k.toFixed(2),
            }),
            fire: async (id) => {
                if (!director) director = makeDirector();
                await director.fire(id);
            },
            clue: () => slip.read(),
        },
    } as Room5Built;
}

/* ---------------------------------------------------------------- play */

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room5Built;
    const p = r.parts;
    if (!p) return;
    const d = r.data;
    p.director()?.cancel();
    p.rest();
    const plan = lidanPlan(result, d);
    await p.lens.focus(p.shots.lidan, undefined, 0.6);
    await wait(0.3);

    if (plan.kind === 'error') {
        /* a C error: the brush touches the page and stops */
        for (const tk of plan.ticks.slice(0, -1)) ctx.reveal(tk.step);
        sfx.brush({ volume: 0.6 });
        const b = { k: 0 };
        await tween(b, { k: 1, duration: 0.5, ease: 'power2.out', onUpdate: () => p.draw(b.k) });
        await wait(0.6);
        return;
    }

    /* the tally tests: each test of list 1 ticks its side's lines, one by one */
    for (const tk of plan.ticks) {
        if (tk.side === null) {
            ctx.reveal(tk.step);
            await wait(0.15);
            continue;
        }
        const rows = p.lines.map((l, k) => (l.side === tk.side ? k : -1)).filter((k) => k >= 0);
        for (const k of rows) {
            const line = p.lines[k] as LidanLine;
            sfx.brush({ volume: 0.4, length: 0.14 });
            await tween(line, { tick: 1, duration: 0.22, ease: 'power1.in', onUpdate: () => p.draw() });
            await wait(0.06);
        }
        ctx.reveal(tk.step);
        await wait(0.2);
    }

    if (plan.kind === 'countOnly') {
        /* the 合计 stays blank; the lamp over the table gutters */
        await wait(0.4);
        sound('creakFar', { volume: 0.2, rate: 1.2 });
        await p.flame?.gutter(2.4);
        await wait(0.3);
        return;
    }
    if (plan.kind === 'wrongTotal') {
        p.total.text = plan.total;
        const n = [...plan.total].length;
        for (let c = 0; c < n; c++) sfx.brush({ volume: 0.4, length: 0.16, delay: c * 0.14 });
        p.total.ink = 1;
        p.draw();
        await wait(0.5 + n * 0.1);
        await tween(p.total, { ink: 0, duration: 0.8, ease: 'power1.in', onUpdate: () => p.draw() });
        await wait(0.4);
        return;
    }

    /* main's line: the side it asked for */
    if (plan.main >= 0) ctx.reveal(plan.main);
    if (plan.kind === 'none') {
        await wait(0.3);
        await p.flame?.gutter(2);
        return;
    }
    for (const k of plan.light) {
        const line = p.lines[k] as LidanLine;
        sound('page', { volume: 0.12, rate: 1.6 });
        await tween(line, { lit: 1, duration: 0.55, ease: 'sine.inOut', onUpdate: () => p.draw() });
        await wait(0.25);
    }
    if (plan.kind === 'side') {
        await wait(0.6);
        await Promise.all(
            plan.light.map((k) =>
                tween(p.lines[k] as LidanLine, { lit: 0, duration: 1.1, ease: 'power1.in', onUpdate: () => p.draw() }),
            ),
        );
        await wait(0.3);
        return;
    }

    /* right: the total in gold */
    p.total.text = plan.total;
    p.total.ink = 1;
    sfx.brush({ volume: 0.5, length: 0.4 });
    await tween(p.total, { gold: 1, duration: 0.8, ease: 'sine.out', onUpdate: () => p.draw() });
    await wait(1.2);

    /* the curtain draws back by itself: the clock on the empty stage, at 23:59 */
    if (p.clock) p.clock.visible = true;
    await p.lens.focus(p.shots.stage, undefined, 1.4);
    if (!samples.play(SAMPLE.stageCurtain)) {
        sound('creak', { volume: 0.35, rate: 0.7 });
        sfx.brush({ volume: 0.5, length: 2.2 });
    }
    await Promise.all(
        p.curtains.map((c, i) =>
            tween(c.node.scale, { x: 0.15, duration: 2.8, delay: i * 0.12, ease: 'power2.inOut' }),
        ),
    );
    sound('tickReal', { volume: 0.35 });
    /* the narrator says the line (no recording, sound off or #calm: the subtitle alone, as long as before) */
    const line = samples.play(SAMPLE.clockLine, { delay: 0.7, duck: true, tag: 'clock-line' });
    const spoken = line ? line.left() : 0;
    subtitle(
        {
            zh: '送钟……送终。舅舅是外国人，他不知道。',
            en: "A clock as a gift sounds like 'seeing someone to their death'. Uncle was foreign; he didn't know.",
        },
        { hold: Math.max(4.5, spoken + 0.6) },
    );
    await wait(Math.max(4.2, spoken + 0.5));
    await doorShot(p.stage, p.door, LOOK.wide);
}

export const room5Scene = {
    markers: ROOM5_MARKERS,
    build: (ctx: SceneContext, d: Floor5Data) => build(ctx, d),
    play,
};
