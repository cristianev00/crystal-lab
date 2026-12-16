/* Floor 5 · Room 3  -  祠堂 the ancestral hall (the scene half of the room contract; the check is room3.logic.ts, the
   shared spec artifacts/floor5-rooms-spec.md).

   At rest: down the hall's axis, the shrine: tablets (牌位) in tiers, gilt worn to brown, two candles, the burner with
   three sticks of incense (two lit; the middle one cold), smoke rising in one shaft of moonlight from the high window.
   On a table before them the 族谱 lies open (its page drawn in code: each man's number, name and year). On the side wall
   hangs the long 世系图 (kit/lineage.ts): the generations as names joined by lines, and at the bottom, in fresh ink,
   孟乐安 with a small note: 父 · 第 X 号. That note is the hidden clue (clue.scroll: it glints after 120 s). On the top
   row one tablet is blank and turned to face the wall. Felix stands on the axis, half a step from the table.

   play(): find() is run on this PC's 族谱 and then main(). Right: on the 世系图 a red thread draws from 孟乐安 up to his
   father's name, which glows; in the 族谱 the father's line is ticked; the cold stick of incense lights by itself; the
   door to the servants' courtyard opens. Early NULL: the thread starts, finds nothing and falls slack. The wrong man:
   the thread goes to his name and burns away. A C error: the incense goes out at once.
   Frights (kit/dread.ts): the incense burns down in one breath and the blank tablet that faced the wall now faces you,
   still blank (put back only while you are not looking); the candles bow low together, in no draught. Respectful: no
   faces, no talismans, nothing broken or thrown. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { bakedRoom, hasBakedRoom, type Shot } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle, subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { clue } from '../../floor4/kit/clue.ts';
import { doorShot } from '../../floor4/kit/doorShot.ts';
import { stationGlints } from '../../floor4/kit/glint.ts';
import { lens } from '../../floor4/kit/lens.ts';
import { reach } from '../../floor4/kit/reach.ts';
import { FATHER, type Floor5Data, PERSON_ZH } from '../data.ts';
import { type Dread, dread, type Fright, inView } from '../kit/dread.ts';
import { drawScroll, layout, restThread, type Spot, type Thread } from '../kit/lineage.ts';
import { isFound, markFound } from '../kit/notebook.ts';
import { jotRoom123 } from '../kit/notes123.ts';
import { drawZupu, ZUPU } from '../kit/pages123.ts';
import { face, flame, flameFrame, hitBox, incenseLight, puff, tween, twinDoor, wait } from '../kit/rooms123.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import { prefetch, setBed, setMusic } from '../kit/samples.ts';
import { codeRunning } from '../kit/scares.ts';
import { walker } from '../kit/walker.ts';
import { steam } from '../kit/weather.ts';
import { scrollNote } from './room3.logic.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const STICKS = ['i1', 'i2', 'i3'] as const;

export const ROOM3_MARKERS = [
    'camera.rest',
    'character.felix',
    'focus.zupu',
    'focus.scroll',
    'focus.tablets',
    'display.zupu',
    'display.scroll',
    'pickable.zupu',
    'pickable.scroll',
    'clue.scroll',
    'tablet.blank',
    'flame.c1',
    'flame.c2',
    'door.room4',
    'fx.smoke',
    ...STICKS.map((s) => `incense.${s}`),
] as const;

const LOOK = {
    exposure: 1.45,
    background: '#060508',
    fog: ['#0c0a0e', 0.018] as const,
    /* the 族谱 close-up: nearer than the marker's (the reader stands at +z) */
    zupu: { camera: { x: -0.845, y: 1.22, z: -1.9 }, look: { x: -0.845, y: 0.859, z: -2.135 }, fov: 36 } as Shot,
    /* the note at the foot of the scroll: 孟乐安, the note, the 怀 generation above */
    note: { camera: { x: -2.85, y: 1.6, z: -1.45 }, look: { x: -4.37, y: 1.55, z: -1.45 }, fov: 42 } as Shot,
    /* the red thread: the foot of the scroll, 孟乐安 up to the 怀 generation, with room under him for the caption; and
       the whole tree, when the thread goes to one of the elders */
    thread: { camera: { x: -2.74, y: 1.53, z: -1.5 }, look: { x: -4.37, y: 1.53, z: -1.5 }, fov: 42 } as Shot,
    tree: { camera: { x: -1.95, y: 1.75, z: -1.5 }, look: { x: -4.37, y: 1.75, z: -1.5 }, fov: 42 } as Shot,
    /* a step back between the scroll and the table: both in the picture, so it is clear where the camera goes next */
    hall: { camera: { x: -0.5, y: 1.7, z: 0.7 }, look: { x: -2.3, y: 1.2, z: -2.1 }, fov: 52 } as Shot,
    /* the same page a little higher in the picture, so the caption does not cover the tick */
    tick: { camera: { x: -0.845, y: 1.22, z: -1.9 }, look: { x: -0.845, y: 0.859, z: -2.08 }, fov: 44 } as Shot,
    /* up from the book to the altar behind it (straight there, the camera looked at the dark floor on the way) */
    rise: { camera: { x: -0.5, y: 1.55, z: -1.1 }, look: { x: -0.1, y: 1.2, z: -3.63 }, fov: 44 } as Shot,
    /* the burner and the three sticks */
    altar: { camera: { x: 0.3, y: 1.55, z: -2.35 }, look: { x: 0, y: 1.28, z: -3.63 }, fov: 34 } as Shot,
    /* the door shot: in front of the door, past the red pillar that stood between it and the middle of the hall */
    wide: { camera: { x: 3.4, y: 1.65, z: -2.4 }, fov: 48 },
};

interface Stick {
    stick: Three;
    tip: Three;
    mat: Three;
    lit: Three;
    foot: number;
    length: number;
    /* 0 cold … 1 glowing; how much of the stick is left (1 whole) */
    on: { k: number };
    left: { k: number };
}

export interface Room3Built extends BuiltRoom {
    parts: Parts | null;
    data: Floor5Data;
    qa: {
        state(): {
            thread: Thread;
            tick: number;
            incense: number[];
            sticks: number[];
            tablet: number;
            clue: boolean;
            door: number;
            felix: boolean;
            fright: string | null;
        };
        fire(id: string): Promise<void>;
        clue(): Promise<void>;
        spots(): Spot[];
    } | null;
}

interface Parts {
    stage: Stage;
    lens: ReturnType<typeof lens>;
    thread: Thread;
    drawScroll(): void;
    spots: Spot[];
    tick: { k: number };
    drawZupu(): void;
    sticks: Stick[];
    door: ReturnType<typeof twinDoor>;
    director(): Dread | null;
    rest(): void;
    shots: { thread: Shot; tree: Shot; hall: Shot; tick: Shot; rise: Shot; altar: Shot };
}

function emptyRoom(d: Floor5Data): Room3Built {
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

/* the moonlight from the high window down to the floor: one faint additive shaft */
function moonShaft(a: number[], b: number[]): Three {
    const p0 = new THREE.Vector3(a[0], a[1], a[2]);
    const p1 = new THREE.Vector3(b[0], b[1], b[2]);
    /* start it at the window in the wall (x 4.4), not outside the hall */
    const u = Math.max(0, Math.min(0.9, ((a[0] as number) - 4.4) / ((a[0] as number) - (b[0] as number))));
    p0.lerp(p1, u);
    const dir = p1.clone().sub(p0);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(0.2, 0.36, len, 20, 1, true);
    const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.55, 0.62, 0.8),
        transparent: true,
        opacity: 0.012,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide,
        fog: false,
    });
    const shaft = new THREE.Mesh(geo, mat);
    shaft.name = 'moon_shaft';
    shaft.position.copy(p0).addScaledVector(dir, 0.5);
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    shaft.raycast = () => {};
    return shaft;
}

function build(ctx: SceneContext, d: Floor5Data): Room3Built {
    if (!hasBakedRoom('room3')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    const room = bakedRoom('room3', ROOM3_MARKERS);
    const rest = room.shot('camera', 'rest');
    const tabletsShot = room.shot('focus', 'tablets');
    const lensOf = lens(stage, rest, LOOK.zupu);
    const frames: ((dt: number, t: number) => void)[] = [];
    const stops: (() => void)[] = [];
    setBed(SAMPLE.ambAncestral);
    setMusic(SAMPLE.musicRooms);
    prefetch(SAMPLE.incense);

    /* ------------------------------------------------------------ the 族谱 page (before the scroll: they share a material) */

    const men = d.room3.list.map((m) => ({ id: m.id, zh: PERSON_ZH[m.name] ?? m.name, born: m.born }));
    const fatherAt = d.room3.list.findIndex((m) => m.name === FATHER);
    const tickK = { k: 0 };
    const zupu = face(room.node('display_zupu'), ZUPU.w, ZUPU.h, 1.08);
    const drawPage = () => zupu?.redraw((g) => drawZupu(g, men, fatherAt, tickK.k));
    drawPage();

    /* ------------------------------------------------------------ the 世系图: the clue's face */

    const spots = layout(d.room3.list);
    const note = scrollNote(d);
    const thread = restThread();
    const scroll = clue(stage, lensOf, room, 'scroll', {
        px: 512,
        focus: LOOK.note,
        found: isFound(3),
        hold: 6,
        tint: 1.05,
        draw: (g) => drawScroll(g, spots, note, thread),
        onFound: () => {
            markFound(3);
            jotRoom123(3, d);
        },
    });
    frames.push((dt) => scroll.frame(dt));
    const drawThread = () => scroll.redraw();

    /* ------------------------------------------------------------ incense, candles, tablet, smoke, moonlight */

    const sticks: Stick[] = STICKS.map((id, k) => {
        const m = room.markers.require('incense', id);
        const stick = room.node(String(m.props.stick));
        const tip = room.node(String(m.props.tip));
        const mat = tip.material.clone();
        mat.userData = { ...tip.material.userData };
        tip.material = mat;
        const foot = Array.isArray(m.props.foot) ? Number((m.props.foot as number[])[1]) : stick.position.y;
        /* the middle stick stands cold until the room is solved */
        return {
            stick,
            tip,
            mat,
            lit: (mat.userData.colorBase ?? mat.color).clone(),
            foot,
            length: Number(m.props.length) || 0.3,
            on: { k: k === 1 ? 0 : 1 },
            left: { k: 1 },
        };
    });
    const cold = new THREE.Color(0.05, 0.04, 0.035);
    const candles = [flame(room, 'c1'), flame(room, 'c2')];
    const tm = room.markers.require('tablet', 'blank');
    const tablet = room.node(String(tm.props.node));
    const turn = Number(tm.props.turn) || Math.PI;
    const sm = room.markers.require('fx', 'smoke');
    const smoke = steam(sm.position, Number(sm.props.radius) || 0.15, 6);
    room.group.add(smoke.group);
    const shaftProp = sm.props.shaft as number[][] | undefined;
    if (Array.isArray(shaftProp) && shaftProp.length === 2)
        room.group.add(moonShaft(shaftProp[0] as number[], shaftProp[1] as number[]));
    const door = twinDoor(room, 'room4');
    door.set(0);
    const boy = walker(room.markers.get('character', 'felix') ?? null);
    room.group.add(boy.group);

    /* ------------------------------------------------------------ what you can click */

    const pickables: { object: Three; react(): unknown; busy?: boolean }[] = [];
    const pz = room.markers.require('pickable', 'zupu');
    const zupuHit = hitBox(
        room.node('display_zupu'),
        pz.position,
        Number(pz.props.w),
        Number(pz.props.h),
        Number(pz.props.d),
    );
    zupuHit.name = 'zupu_hit';
    /* the tablets: the tiers behind the burner (not the burner and candles in front, which nothing needs) */
    const tabletsHit = hitBox(room.group, { x: 0, y: 1.78, z: -4.95 }, 1.3, 0.75, 0.35);
    tabletsHit.name = 'tablets_hit';
    pickables.push(
        {
            object: zupuHit,
            react: async () => {
                sound('page', { volume: 0.4 });
                await lensOf.focus(LOOK.zupu, 5);
            },
        },
        {
            object: tabletsHit,
            react: async () => {
                await lensOf.focus(tabletsShot, 4);
            },
        },
        scroll.pickable,
    );
    const reaches = reach(stage, pickables);
    frames.push(() => reaches.adopt());
    stops.push(() => reaches.stop());

    /* ------------------------------------------------------------ the frights */

    let director: Dread | null = null;
    const tabletAt = tm.position;
    const away = (s: number, ctl: { wait(s: number): Promise<boolean>; forced: boolean }) =>
        (async () => {
            /* until you look away from the shrine (at most s seconds) */
            for (let k = 0; k < s && !ctl.forced && inView(stage, tabletAt, -0.1); k++)
                if (!(await ctl.wait(1))) return false;
            return true;
        })();
    const frights: Fright[] = [
        {
            id: 'incense',
            after: 25,
            weight: 1.3,
            async run(ctl) {
                ctl.undo(() => {
                    for (const s of sticks) {
                        gsap.killTweensOf(s.left);
                        s.left.k = 1;
                    }
                    gsap.killTweensOf(smoke);
                    smoke.level = 1;
                    if (tablet) {
                        gsap.killTweensOf(tablet.rotation);
                        tablet.rotation.y = 0;
                    }
                });
                /* the sticks burn down in one breath, the smoke pouring up */
                gsap.to(smoke, { level: 3, duration: 0.8, ease: 'sine.in' });
                puff({ volume: 0.5 });
                await Promise.all(sticks.map((s) => tween(s.left, { k: 0.12, duration: 1.3, ease: 'power2.in' })));
                gsap.to(smoke, { level: 1, duration: 3, ease: 'sine.out' });
                if (!(await ctl.wait(1.6))) return;
                /* the blank tablet turns round, slowly, to face the hall: still blank */
                if (tablet) {
                    sound('creakFar', { volume: 0.35, rate: 0.55 });
                    await tween(tablet.rotation, { y: turn, duration: 2.6, ease: 'sine.inOut' });
                }
                if (!(await ctl.wait(6))) return;
                /* put back only while you are not looking */
                if (!(await away(40, ctl))) return;
                if (tablet) tablet.rotation.y = 0;
                for (const s of sticks) s.left.k = 1;
            },
        },
        {
            id: 'candles',
            after: 40,
            weight: 1,
            async run(ctl) {
                /* both flames bow low together, in no draught, and rise again */
                ctl.undo(() => {
                    for (const c of candles) {
                        if (!c) continue;
                        gsap.killTweensOf(c.on);
                        c.on.k = 1;
                    }
                });
                await Promise.all(
                    candles.map((c) =>
                        c
                            ? gsap
                                  .timeline()
                                  .to(c.on, { k: 0.18, duration: 1.4, ease: 'sine.inOut' })
                                  .to(c.on, { k: 0.25, duration: 1.6 })
                                  .to(c.on, { k: 1, duration: 1.8, ease: 'sine.inOut' })
                            : null,
                    ),
                );
                await ctl.wait(0.5);
            },
        },
    ];
    const quiet = () => !!stage.home || stage.sway < 0.9 || codeRunning();

    /* ------------------------------------------------------------ the frame */

    let t = 0;
    frames.push((dt) => {
        t += dt;
        const low = !!stage.lowQuality;
        for (const [k, s] of sticks.entries()) {
            const f = low ? 1 : 0.85 + 0.15 * Math.sin(t * 1.7 + k * 2.1);
            s.mat.color.copy(cold).lerp(s.lit, Math.max(0, Math.min(1, s.on.k * f)));
            const left = Math.max(0.02, s.left.k);
            s.stick.scale.y = left;
            s.tip.position.y = s.foot + s.length * left;
        }
        flameFrame(candles[0] ?? null, t, low, 0);
        flameFrame(candles[1] ?? null, t, low, 1.7);
        smoke.frame(dt, low);
        boy.frame(dt, low);
        if (!director) director = dread({ stage, room: 3, quiet, frights, first: 22, gap: [30, 55] });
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
        Object.assign(thread, restThread());
        gsap.killTweensOf(thread);
        drawThread();
        gsap.killTweensOf(tickK);
        tickK.k = 0;
        drawPage();
        sticks.forEach((s, k) => {
            gsap.killTweensOf(s.on);
            gsap.killTweensOf(s.left);
            s.on.k = k === 1 ? 0 : 1;
            s.left.k = 1;
        });
    };

    const parts: Parts = {
        stage,
        lens: lensOf,
        thread,
        drawScroll: drawThread,
        spots,
        tick: tickK,
        drawZupu: drawPage,
        sticks,
        door,
        director: () => director,
        rest: restState,
        shots: {
            thread: LOOK.thread,
            tree: LOOK.tree,
            hall: LOOK.hall,
            tick: LOOK.tick,
            rise: LOOK.rise,
            altar: LOOK.altar,
        },
    };

    reaches.adopt();
    return {
        group: room.group,
        camera: rest.camera,
        look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
        focus: { ...LOOK.zupu } as BuiltRoom['focus'],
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
                thread: { to: thread.to, k: thread.k, slack: thread.slack, burn: thread.burn, glow: thread.glow },
                tick: +tickK.k.toFixed(2),
                incense: sticks.map((s) => +s.on.k.toFixed(2)),
                sticks: sticks.map((s) => +s.left.k.toFixed(2)),
                tablet: tablet ? +tablet.rotation.y.toFixed(2) : 0,
                clue: scroll.found,
                door: +door.angle.toFixed(2),
                felix: boy.model,
                fright: director?.playing ?? null,
            }),
            fire: async (id) => {
                if (!director) director = dread({ stage, room: 3, quiet, frights, first: 22, gap: [30, 55] });
                await director.fire(id);
            },
            clue: () => scroll.read(),
            spots: () => spots.map((s) => ({ ...s })),
        },
    };
}

/* ---------------------------------------------------------------- play */

/* "&list[3]" -> 3, "NULL" -> null, anything else -> undefined */
const pointed = (got: string): number | null | undefined => {
    if (/NULL/.test(got)) return null;
    const m = /\[(\d+)\]/.exec(got);
    return m ? Number(m[1]) : undefined;
};

async function slack(p: Parts): Promise<void> {
    /* the thread starts up from 孟乐安, finds nothing, and falls */
    p.thread.to = null;
    await tween(p.thread, { k: 1, duration: 1.3, ease: 'power1.inOut', onUpdate: p.drawScroll });
    subtitle({ zh: '没找到：返回了 NULL', en: 'Not found: it returned NULL' }, { hold: 2.6 });
    await wait(0.3);
    await tween(p.thread, { slack: 1, duration: 1.1, ease: 'power2.in', onUpdate: p.drawScroll });
    await wait(0.8);
}

async function burn(p: Parts, name: string): Promise<void> {
    /* the thread goes to the wrong name, and burns away */
    if (p.spots.find((s) => s.name === name)?.gen === 0) await p.lens.focus(p.shots.tree, undefined, 0.8);
    p.thread.to = name;
    await tween(p.thread, { k: 1, duration: 1.4, ease: 'power1.inOut', onUpdate: p.drawScroll });
    subtitle({ zh: '指到别人那里去了', en: 'It points to the wrong man' }, { hold: 2.6 });
    await wait(0.4);
    sound('crack', { volume: 0.15, rate: 1.8 });
    await tween(p.thread, { burn: 1, duration: 1.4, ease: 'power1.in', onUpdate: p.drawScroll });
    await wait(0.4);
}

async function snuff(p: Parts): Promise<void> {
    /* the incense goes out at once */
    await p.lens.focus(p.shots.altar, undefined, 0.8);
    puff({ volume: 0.7 });
    for (const s of p.sticks) gsap.to(s.on, { k: 0, duration: 0.25, ease: 'power3.in' });
    await wait(1.4);
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room3Built;
    const p = r.parts;
    if (!p) return;
    const d = r.data;
    p.director()?.cancel();
    p.rest();
    await p.lens.focus(p.shots.thread, undefined, 1.3);
    subtitle({ zh: '孟乐安的父亲是谁？', en: 'Who is his father?' }, { hold: 2.2 });
    await wait(0.5);

    const finds = result.steps.filter((s) => s.call.startsWith('find'));
    for (const [k, s] of finds.entries()) {
        if (s.got === '—') {
            ctx.reveal(k);
            await snuff(p);
            return;
        }
        ctx.reveal(k);
        await wait(0.25);
        if (s.good) continue;
        const at = pointed(s.got);
        const man = at === null || at === undefined ? null : d.room3.list[at];
        if (man) await burn(p, man.name);
        else await slack(p);
        return;
    }

    const main = result.steps[finds.length];
    if (!main) return;
    if (main.got === '—') {
        ctx.reveal(finds.length);
        await snuff(p);
        return;
    }
    if (main.good) {
        /* the thread draws from 孟乐安 up to his father, whose name glows */
        p.thread.to = FATHER;
        await tween(p.thread, { k: 1, duration: 1.8, ease: 'power1.inOut', onUpdate: p.drawScroll });
        ctx.reveal(finds.length);
        sound('chime', { volume: 0.2, rate: 0.8 });
        subtitle({ zh: '找到了：指针指向孟怀远', en: 'Found: the pointer points to him' }, { hold: 2.6 });
        await tween(p.thread, { glow: 1, duration: 0.9, onUpdate: p.drawScroll });
        await wait(1.7);
        /* a step back (the scroll and the table together), then the father's line in the 族谱 is ticked */
        await p.lens.focus(p.shots.hall, undefined, 1.3);
        await wait(0.2);
        await p.lens.focus(p.shots.tick, undefined, 1.3);
        subtitle({ zh: '族谱里，就是这一条', en: 'This is his record in the book' }, { hold: 2 });
        await wait(0.4);
        sound('page', { volume: 0.15, rate: 1.5 });
        await tween(p.tick, { k: 1, duration: 0.45, ease: 'power1.in', onUpdate: p.drawZupu });
        await wait(1.4);
        /* the cold stick lights by itself */
        await p.lens.focus(p.shots.rise, undefined, 1.0);
        await p.lens.focus(p.shots.altar, undefined, 1.0);
        subtitle({ zh: '中间那炷香自己点着了', en: 'The middle stick lights itself' }, { hold: 2.2 });
        await wait(0.4);
        incenseLight({ volume: 0.5 });
        const cold = p.sticks[1];
        if (cold) await tween(cold.on, { k: 1, duration: 1.2, ease: 'power2.out' });
        await wait(1.0);
        await doorShot(p.stage, p.door, LOOK.wide);
        return;
    }
    /* main printed nothing (still no. 0), or another man's line */
    const other = d.room3.list.find((m) => main.got.startsWith(`${m.name} `));
    if (other) await burn(p, other.name);
    else await slack(p);
    ctx.reveal(finds.length);
}

export const room3Scene = {
    markers: ROOM3_MARKERS,
    build: (ctx: SceneContext, d: Floor5Data) => build(ctx, d),
    play,
};
