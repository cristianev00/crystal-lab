/* Floor 5 · Room 1  -  门房 the gate house by the river gate (the scene half of the room contract; the check is
   room1.logic.ts, the shared spec artifacts/floor5-rooms-spec.md).

   At rest: 冬至 night, snow falling on the yard. The black river gate stands ajar; beyond it the frozen dock, ice
   plates on black water, low mist, one lantern lit on the quay. Inside, the gatekeeper's lodge: the gate book open at
   tonight under the oil lamp (its right-hand page drawn in code: room1.logic bookLines, the lantern entry first).
   Along the path from the gate to the house door stand nine lanterns on posts, unlit. Felix stands just inside the
   gate, small, his back to you, looking along them.

   play(): the brush writes what the entry cost beside it (共……块). Right: a red circle round the lantern entry; then
   qty lanterns light one after another from the gate inwards, Felix walks a few steps in along them, and the door
   into the house opens. Wrong: the wrong number of lanterns light (the day's 9: all of them), then flicker out; the
   sum is struck through. A C error: the lamp gutters.
   Frights (惊吓 switch and #calm off, never while code runs, in a close-up, while typing or just after a run;
   kit/dread.ts): small footprints appear in the snow, one after another, from the gate to your feet, and the gate's
   knocker taps twice; the river gate swings a little in no wind. */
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
import type { Floor5Data } from '../data.ts';
import { type Dread, dread, type Fright } from '../kit/dread.ts';
import { BOOK, type BookLine, drawBook, sumText } from '../kit/pages123.ts';
import {
    face,
    flame,
    flameFrame,
    hitBox,
    knock,
    type Lantern,
    lantern,
    lanternFrame,
    lanternLight,
    tween,
    twinDoor,
    wait,
} from '../kit/rooms123.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import { prefetch, setBed, setMusic } from '../kit/samples.ts';
import { codeRunning } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import { walker } from '../kit/walker.ts';
import { snow } from '../kit/weather.ts';
import { bookLines } from './room1.logic.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const POSTS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'] as const;

export const ROOM1_MARKERS = [
    'camera.rest',
    'character.felix',
    'focus.book',
    'display.book',
    'pickable.book',
    'flame.lamp',
    'door.room2',
    'door.gate',
    'fx.prints',
    'fx.river',
    'lantern.dock',
    ...POSTS.map((p) => `lantern.${p}`),
] as const;

const LOOK = {
    exposure: 1.45,
    background: '#05070c',
    fog: ['#0b0e16', 0.011] as const,
    /* the gate book: nearer than the marker's shot, so the page fills the small 3D window (the reader stands at +z) */
    book: { camera: { x: -4.14, y: 1.31, z: -5.81 }, look: { x: -4.14, y: 0.959, z: -6.035 }, fov: 36 } as Shot,
    /* the door shot's wide view of the house door at the end of the path */
    wide: { camera: { x: 1.6, y: 1.7, z: -2.2 }, fov: 50 },
};

/* the small footprints of the fright: a soft dark print in the snow, a canvas shared by all */
function printTexture(): Three {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const blot = (x: number, y: number, rx: number, ry: number, a: number) => {
        const r = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
        r.addColorStop(0, `rgba(40,48,66,${a})`);
        r.addColorStop(1, 'rgba(40,48,66,0)');
        g.fillStyle = r;
        g.save();
        g.translate(x, y);
        g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
        g.translate(-x, -y);
        g.beginPath();
        g.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
        g.fill();
        g.restore();
    };
    blot(32, 40, 20, 30, 0.75); /* the sole */
    blot(32, 98, 15, 20, 0.7); /* the heel */
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* low mist over the ice and the black water: a few large soft sprites drifting (none on the low tier) */
function mist(at: { x: number; y: number; z: number }, w: number, d: number, count = 9) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,0.5)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    const group = new THREE.Group();
    group.name = 'river_mist';
    const puffs = Array.from({ length: count }, (_, k) => {
        const s = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: tex,
                color: new THREE.Color(0.62, 0.68, 0.8),
                transparent: true,
                opacity: 0.12,
                depthWrite: false,
                fog: true,
            }),
        );
        s.raycast = () => {};
        const size = 3 + (k % 3) * 1.4;
        s.scale.set(size * 1.8, size * 0.5, 1);
        const p = {
            s,
            x: at.x + (Math.random() - 0.5) * w,
            z: at.z + (Math.random() - 0.5) * d,
            v: 0.08 + Math.random() * 0.1,
        };
        s.position.set(p.x, at.y + 0.6 + (k % 4) * 0.12, p.z);
        group.add(s);
        return p;
    });
    return {
        group,
        frame(dt: number, low: boolean) {
            group.visible = !low;
            if (low) return;
            for (const p of puffs) {
                p.z += p.v * dt;
                if (p.z > at.z + d / 2) p.z -= d;
                p.s.position.z = p.z;
            }
        },
    };
}

export interface Room1Built extends BuiltRoom {
    parts: Parts | null;
    data: Floor5Data;
    qa: {
        state(): {
            sums: string[];
            circle: number;
            lanterns: number[];
            glows: number[];
            door: number;
            felix: boolean;
            felixAt: number[];
            prints: number;
            fright: string | null;
        };
        fire(id: string): Promise<void>;
        lines(): BookLine[];
    } | null;
}

interface Parts {
    stage: Stage;
    lens: ReturnType<typeof lens>;
    page: BookLine[];
    drawBook(): void;
    lanterns: Lantern[];
    lamp: ReturnType<typeof flame>;
    door: ReturnType<typeof twinDoor>;
    boy: ReturnType<typeof walker>;
    felixTo: { x: number; z: number };
    director(): Dread | null;
    rest(): void;
    shots: { book: Shot; path: Shot };
}

function emptyRoom(d: Floor5Data): Room1Built {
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

function build(ctx: SceneContext, d: Floor5Data): Room1Built {
    if (!hasBakedRoom('room1')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    const room = bakedRoom('room1', ROOM1_MARKERS);
    const rest = room.shot('camera', 'rest');
    const bookShot = LOOK.book;
    const lensOf = lens(stage, rest, bookShot);
    const frames: ((dt: number, t: number) => void)[] = [];
    const stops: (() => void)[] = [];
    setBed(SAMPLE.ambCourtyard);
    setMusic(SAMPLE.musicRooms);
    prefetch(SAMPLE.lanternLight);

    room.node('sky_dome')?.traverse((o: Three) => {
        if (o.isMesh) o.material.fog = false;
    });

    /* ------------------------------------------------------------ the gate book */

    const page: BookLine[] = bookLines(d).map((text) => ({ text, sum: '', shown: 0, ink: 1, cross: 0, circle: 0 }));
    const book = face(room.node('display_book'), BOOK.w, BOOK.h, 1.08);
    const drawPage = () => book?.redraw((g) => drawBook(g, page));
    drawPage();

    /* ------------------------------------------------------------ lanterns, lamp, gate, door */

    const lanterns = POSTS.map((id, k) => lantern(room, id, k, false));
    const lamp = flame(room, 'lamp');
    const gateM = room.markers.require('door', 'gate');
    const gateLeaf = room.node(String(gateM.props.leaf2));
    const gateRest = gateLeaf ? gateLeaf.rotation.y : 0;
    const door = twinDoor(room, 'room2');
    door.set(0);

    /* ------------------------------------------------------------ Felix, the snow, the mist */

    const fm = room.markers.get('character', 'felix') ?? null;
    const boy = walker(fm);
    room.group.add(boy.group);
    const look = Array.isArray(fm?.props.look_at) ? (fm?.props.look_at as number[]) : [-0.4, 0, -6];
    const from = { x: boy.group.position.x, z: boy.group.position.z };
    const dir = { x: (look[0] as number) - from.x, z: (look[2] as number) - from.z };
    const len = Math.hypot(dir.x, dir.z) || 1;
    const felixTo = { x: from.x + (dir.x / len) * 1.6, z: from.z + (dir.z / len) * 1.6 };
    const flakes = snow({ x: [-12, 6], y: [0, 7.5], z: [-10, 4] });
    room.group.add(flakes.points);
    const rm = room.markers.require('fx', 'river');
    const fog = mist(rm.position, Number(rm.props.w) || 14, Number(rm.props.d) || 20);
    room.group.add(fog.group);

    /* ------------------------------------------------------------ the footprints (the fright) */

    const pm = room.markers.require('fx', 'prints');
    const end = Array.isArray(pm.props.end) ? (pm.props.end as number[]) : [3, 0, 1];
    const stride = Number(pm.props.stride) || 0.42;
    const pTex = printTexture();
    const prints: Three[] = [];
    {
        const a = pm.position;
        const dx = (end[0] as number) - a.x;
        const dz = (end[2] as number) - a.z;
        const dist = Math.hypot(dx, dz);
        const n = Math.max(2, Math.floor(dist / stride));
        const yaw = Math.atan2(dx, dz);
        const side = { x: dz / dist, z: -dx / dist };
        for (let k = 0; k < n; k++) {
            const u = (k + 0.5) / n;
            const s = k % 2 ? 0.07 : -0.07;
            const mesh = new THREE.Mesh(
                new THREE.PlaneGeometry(0.1, 0.2),
                new THREE.MeshBasicMaterial({
                    map: pTex,
                    transparent: true,
                    opacity: 0,
                    depthWrite: false,
                    polygonOffset: true,
                    polygonOffsetFactor: -3,
                    polygonOffsetUnits: -3,
                }),
            );
            /* flat on the snow, the toe along the way they go (Y first: the yaw, then lay it down) */
            mesh.rotation.order = 'YXZ';
            mesh.rotation.set(-Math.PI / 2, yaw + Math.PI, 0);
            mesh.position.set(a.x + dx * u + side.x * s, 0.035, a.z + dz * u + side.z * s);
            mesh.visible = false;
            mesh.renderOrder = 3;
            mesh.raycast = () => {};
            room.group.add(mesh);
            prints.push(mesh);
        }
    }

    /* ------------------------------------------------------------ what you can click */

    const pickables: { object: Three; react(): unknown; busy?: boolean }[] = [];
    const bm = room.markers.require('pickable', 'book');
    const bookHit = hitBox(
        room.node('display_book'),
        bm.position,
        Number(bm.props.w),
        Number(bm.props.h),
        Number(bm.props.d),
    );
    bookHit.name = 'book_hit';
    pickables.push({
        object: bookHit,
        react: async () => {
            sound('page', { volume: 0.4 });
            await lensOf.focus(bookShot, 4.5);
        },
    });
    const reaches = reach(stage, pickables);
    frames.push(() => reaches.adopt());
    stops.push(() => reaches.stop());

    /* ------------------------------------------------------------ the frights */

    let director: Dread | null = null;
    const frights: Fright[] = [
        {
            id: 'prints',
            after: 25,
            weight: 1.3,
            async run(ctl) {
                ctl.undo(() => {
                    for (const m of prints) {
                        gsap.killTweensOf(m.material);
                        m.material.opacity = 0;
                        m.visible = false;
                    }
                });
                /* one after another, from the gate's threshold across the snow, to stop at your feet */
                for (const m of prints) {
                    if (!(await ctl.wait(0.32))) return;
                    m.visible = true;
                    gsap.to(m.material, { opacity: 0.85, duration: 0.25 });
                }
                if (!(await ctl.wait(1.4))) return;
                knock({ volume: 0.6 });
                if (!(await ctl.wait(0.55))) return;
                knock({ volume: 0.55 });
                if (!(await ctl.wait(3.5))) return;
                await Promise.all(prints.map((m) => gsap.to(m.material, { opacity: 0, duration: 2.5 })));
            },
        },
        {
            id: 'gate',
            after: 35,
            weight: 1,
            async run(ctl) {
                /* the river gate swings a little, in no wind, and back; the quay lantern dips */
                if (!gateLeaf) return;
                ctl.undo(() => {
                    gsap.killTweensOf(gateLeaf.rotation);
                    gateLeaf.rotation.y = gateRest;
                });
                const swing = Number(gateM.props.swing) || 0.12;
                sound('creakFar', { volume: 0.5, rate: 0.7 });
                await gsap
                    .timeline()
                    .to(gateLeaf.rotation, { y: gateRest - swing, duration: 1.6, ease: 'sine.inOut' })
                    .to(gateLeaf.rotation, { y: gateRest + swing * 0.3, duration: 1.8, ease: 'sine.inOut' })
                    .to(gateLeaf.rotation, { y: gateRest, duration: 1.4, ease: 'sine.inOut' });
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
        for (const l of lanterns) lanternFrame(l, t, low);
        flameFrame(lamp, t, low);
        flakes.frame(dt, low);
        fog.frame(dt, low);
        boy.frame(dt, low);
        if (!director) director = dread({ stage, room: 1, quiet, frights, first: 22, gap: [30, 55] });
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
        for (const l of page) Object.assign(l, { sum: '', shown: 0, ink: 1, cross: 0, circle: 0 });
        drawPage();
        for (const l of lanterns) {
            gsap.killTweensOf(l.on);
            l.on.k = 0;
        }
        if (lamp) {
            gsap.killTweensOf(lamp.on);
            lamp.on.k = 1;
        }
        boy.reset();
    };

    const parts: Parts = {
        stage,
        lens: lensOf,
        page,
        drawBook: drawPage,
        lanterns,
        lamp,
        door,
        boy,
        felixTo,
        director: () => director,
        rest: restState,
        shots: { book: bookShot, path: rest },
    };

    reaches.adopt();
    const built: Room1Built = {
        group: room.group,
        camera: rest.camera,
        look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
        focus: { ...bookShot } as BuiltRoom['focus'],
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
                sums: page.map((l) => [...l.sum].slice(0, l.shown).join('')),
                circle: +(page[0]?.circle ?? 0).toFixed(2),
                lanterns: lanterns.map((l) => +l.on.k.toFixed(2)),
                glows: lanterns.map((l) => +(l.glow?.opacity ?? 0).toFixed(3)),
                door: +door.angle.toFixed(2),
                felix: boy.model,
                felixAt: [+boy.group.position.x.toFixed(2), +boy.group.position.z.toFixed(2)],
                prints: prints.filter((m) => m.visible && m.material.opacity > 0.05).length,
                fright: director?.playing ?? null,
            }),
            fire: async (id) => {
                if (!director) director = dread({ stage, room: 1, quiet, frights, first: 22, gap: [30, 55] });
                await director.fire(id);
            },
            lines: () => page.map((l) => ({ ...l })),
        },
    };
    return built;
}

/* ---------------------------------------------------------------- play */

async function writeSum(p: Parts, k: number, text: string): Promise<void> {
    const line = p.page[k];
    if (!line) return;
    line.sum = text;
    line.ink = 1;
    line.cross = 0;
    const n = [...text].length;
    for (let c = 1; c <= n; c++) {
        line.shown = c;
        p.drawBook();
        sfx.brush({ volume: 0.45, length: 0.16 });
        await wait(0.13);
    }
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room1Built;
    const p = r.parts;
    if (!p) return;
    p.director()?.cancel();
    p.rest();
    await p.lens.focus(p.shots.book, undefined, 0.6);
    await wait(0.3);

    const first = result.steps[0];
    const n0 = first ? Number(first.got) : Number.NaN;
    if (!first || !Number.isFinite(n0)) {
        /* a C error before the first entry was costed: the lamp gutters, nothing is written */
        if (p.lamp) {
            await gsap
                .timeline()
                .to(p.lamp.on, { k: 0.25, duration: 0.25 })
                .to(p.lamp.on, { k: 0.9, duration: 0.2 })
                .to(p.lamp.on, { k: 0.15, duration: 0.3 })
                .to(p.lamp.on, { k: 1, duration: 0.6 });
        }
        await wait(0.3);
        return;
    }

    /* the brush costs each entry beside it; a wrong sum is struck through */
    for (const [k, s] of result.steps.entries()) {
        const n = Number(s.got);
        if (!Number.isFinite(n)) break;
        await writeSum(p, k, sumText(n));
        ctx.reveal(k);
        const line = p.page[k];
        if (!line) continue;
        if (!s.good) {
            await wait(0.25);
            sfx.brush({ volume: 0.7, length: 0.3 });
            await tween(line, { cross: 1, duration: 0.3, ease: 'power2.in', onUpdate: () => p.drawBook() });
            break;
        }
        if (k === 0 && result.ok) {
            sound('page', { volume: 0.15, rate: 1.5 });
            await tween(line, { circle: 1, duration: 0.6, ease: 'power1.inOut', onUpdate: () => p.drawBook() });
        }
        await wait(0.15);
    }
    await wait(0.4);

    /* the lanterns along the path, from the gate inwards */
    const want = r.data.room1.tests[0]?.qty ?? 0;
    const count = result.ok ? want : Math.max(0, Math.min(p.lanterns.length, Math.round(n0)));
    if (count > 0) {
        await p.lens.focus(p.shots.path, undefined, 1.1);
        for (let k = 0; k < count; k++) {
            const l = p.lanterns[k] as Lantern;
            void tween(l.on, { k: 1, duration: 0.45, ease: 'power2.out' });
            lanternLight({ volume: 0.45 });
            await wait(0.42);
        }
        await wait(0.8);
    }

    if (result.ok) {
        /* he walks a few steps in, along the lit lanterns; the door into the house opens */
        await p.boy.walk(p.felixTo, 2.6);
        await wait(0.3);
        await doorShot(p.stage, p.door, LOOK.wide);
        return;
    }
    if (count > 0) {
        /* they flicker, and go out, last first */
        for (let k = count - 1; k >= 0; k--) {
            const l = p.lanterns[k] as Lantern;
            gsap.timeline()
                .to(l.on, { k: 0.3, duration: 0.08 })
                .to(l.on, { k: 0.9, duration: 0.08 })
                .to(l.on, { k: 0.15, duration: 0.1 })
                .to(l.on, { k: 0.6, duration: 0.08 })
                .to(l.on, { k: 0, duration: 0.35, ease: 'power2.in' });
            await wait(0.12);
        }
        await wait(1.0);
    }
    await wait(0.4);
}

export const room1Scene = {
    markers: ROOM1_MARKERS,
    build: (ctx: SceneContext, d: Floor5Data) => build(ctx, d),
    play,
};
