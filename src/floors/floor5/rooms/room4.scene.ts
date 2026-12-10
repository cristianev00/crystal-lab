/* Floor 5 · Room 4  -  下人院 the servants' courtyard (the scene half of the room contract; the check is room4.logic.ts,
   the shared spec artifacts/floor5-room4-spec.md).

   At rest: 冬至 night, snow falling lightly on the yard. Five cave doors in a row, each with its padded curtain, a name
   panel (this PC's first list of servants, drawn in code: Chinese large, pinyin small) and a red lantern still lit,
   its glow on the snow. Under the eave on the left the open register (下人名册) beside an oil lamp, its right-hand page
   listing the same five names in vertical writing; the row of call bells with the names on their tags. Warm air rises
   out of the one open door (the 炕 is still warm). Felix stands in the snow by the gate, small, his back to you,
   looking at the doors. On the gatepost, half hidden, the 水牌 (the hidden clue): the steward's note with the hour.

   play(): the brush goes down the register page, one servant at a time (each line's OUTPUT step is revealed as it is
   written; kit/register.ts says what each line shows). Right: "十九点出门" and a red tick on every line; then, door by
   door, each lantern and its glow go out and the curtain sways once, as if someone just went through; the bells under
   the eave stir together, softly, though no rope moves; the side door to the next courtyard opens.
   Wrong: the starter's copy: written, and the ink fades at once, line by line; a wrong hour: written, then struck
   through; only some marked: those lanterns go out, the rest stay lit. A C error: a blot, and the engine shows the
   problem.
   Frights (惊吓 switch and #calm off, never while code runs, in a close-up, while typing or just after a run;
   kit/dread.ts, a copy of Floor 4's): the bells ring one by one down the row, no rope moving; the steam swells out of
   the warm room. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { bakedRoom, hasBakedRoom, type Shot } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, SceneContext } from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { clue } from '../../floor4/kit/clue.ts';
import { doorShot } from '../../floor4/kit/doorShot.ts';
import { stationGlints } from '../../floor4/kit/glint.ts';
import { lens } from '../../floor4/kit/lens.ts';
import { reach } from '../../floor4/kit/reach.ts';
import { type Floor5Data, SERVANT_ZH } from '../data.ts';
import { drawBoard, drawPage, drawPanel, drawTag, PAGE, type PageLine } from '../kit/brush.ts';
import { type Dread, dread, type Fright } from '../kit/dread.ts';
import { idleFelix } from '../kit/felix.ts';
import { exposure, lift } from '../kit/look.ts';
import { isFound, jotRoom, markFound } from '../kit/notebook.ts';
import { registerPlan } from '../kit/register.ts';
import { codeRunning } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import { snow, steam } from '../kit/weather.ts';
import { boardText } from './room4.logic.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const DOORS = ['d1', 'd2', 'd3', 'd4', 'd5'] as const;
const BELLS = ['b1', 'b2', 'b3', 'b4', 'b5'] as const;

export const ROOM4_MARKERS = [
    'camera.rest',
    'character.felix',
    'focus.register',
    'focus.bells',
    'focus.board',
    'display.register',
    'display.board',
    'pickable.register',
    'pickable.bells',
    'pickable.board',
    'clue.board',
    'door.room5',
    'flame.lamp',
    'fx.steam',
    ...DOORS.flatMap((d) => [`door.${d}`, `lantern.${d}`, `curtain.${d}`]),
    ...BELLS.flatMap((b) => [`bell.${b}`, `tag.${b}`]),
] as const;

const LOOK = {
    exposure: 1.45,
    background: '#05070c',
    fog: ['#0b0e16', 0.012] as const,
    /* the lanterns' paper, brightest channel (the stage blooms above 1.35) */
    lantern: 0.85,
    /* the register close-up: closer than the marker's, so the page reads at 1366x768 (the reader stands at +x) */
    register: { camera: { x: -6.15, y: 1.6, z: -2.34 }, look: { x: -6.272, y: 1.118, z: -2.34 }, fov: 34 } as Shot,
    /* the five doors at once, for the lanterns going out */
    doors: { camera: { x: -0.4, y: 1.75, z: 2.2 }, look: { x: -0.5, y: 1.75, z: -6.3 }, fov: 50 } as Shot,
    /* the door shot's wide view of the side door to the next courtyard */
    wide: { camera: { x: -3.2, y: 1.65, z: -3.4 }, fov: 50 },
};

const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

/* a face of the baked room whose picture is drawn here (its own material: the copy shares one per kind) */
interface Face {
    canvas: HTMLCanvasElement;
    g: CanvasRenderingContext2D;
    redraw(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): void;
}
function face(node: Three, w: number, h: number, tint = 1): Face | null {
    let mesh: Three = null;
    node?.traverse((o: Three) => {
        if (!mesh && o.isMesh) mesh = o;
    });
    if (!mesh) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d') as CanvasRenderingContext2D;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false; /* glTF UVs: v = 0 at the top */
    tex.anisotropy = 8;
    const mat = mesh.material.clone();
    mat.userData = { ...mesh.material.userData };
    mat.map = tex;
    mat.color.setScalar(tint);
    mat.needsUpdate = true;
    mesh.material = mat;
    return {
        canvas,
        g,
        redraw(draw) {
            g.clearRect(0, 0, w, h);
            draw(g, w, h);
            tex.needsUpdate = true;
        },
    };
}

/* an invisible hit box of w × h × d metres centred at a world point, square to the world, hung under `parent` (so the
   glint finds the thing's own meshes beside it: kit/glint.ts looks at the hit box's parent) */
function hitBox(parent: Three, at: { x: number; y: number; z: number }, w: number, h: number, d: number): Three {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    parent.updateWorldMatrix(true, false);
    box.position.copy(parent.worldToLocal(new THREE.Vector3(at.x, at.y, at.z)));
    const q = new THREE.Quaternion();
    parent.getWorldQuaternion(q);
    box.quaternion.copy(q.invert());
    const s = new THREE.Vector3();
    parent.getWorldScale(s);
    box.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
    parent.add(box);
    return box;
}

interface Lantern {
    /* 0 out … 1 lit */
    on: { k: number };
    mat: Three;
    base: Three;
    glow: Three;
    glowBase: number;
    seed: number;
}

export interface Room4Built extends BuiltRoom {
    parts: Parts | null;
    data: Floor5Data;
    qa: {
        state(): {
            lines: string[];
            ticks: number[];
            lanterns: number[];
            glows: number[];
            clue: boolean;
            door: number;
            steam: number;
            felix: boolean;
            fright: string | null;
        };
        fire(id: string): Promise<void>;
        clue(): Promise<void>;
        lines(): PageLine[];
    } | null;
}

interface Parts {
    stage: Stage;
    lens: ReturnType<typeof lens>;
    page: PageLine[];
    drawRegister(blot?: number): void;
    lanterns: Lantern[];
    curtains: Three[];
    bells: Three[];
    door: ReturnType<ReturnType<typeof bakedRoom>['door']>;
    director(): Dread | null;
    rest(): void;
    shots: { register: Shot; bells: Shot; doors: Shot };
}

function emptyRoom(d: Floor5Data): Room4Built {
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

function build(ctx: SceneContext, d: Floor5Data): Room4Built {
    if (!hasBakedRoom('room4')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    /* the bells, lanterns and curtains hang where Blender put them: each marker's `hang` says from what (a hook, the
       top), and the GLB's node origins are those points, so turning the node swings the thing about it */
    const room = bakedRoom('room4', ROOM4_MARKERS);
    /* the floor's lift for the projector (kit/look.ts) */
    lift(room);
    const rest = room.shot('camera', 'rest');
    const lensOf = lens(stage, rest, LOOK.register);
    const names = d.room4.tests[0] as string[];
    const zhOf = (n: string) => SERVANT_ZH[n] ?? n;
    const frames: ((dt: number, t: number) => void)[] = [];
    const stops: (() => void)[] = [];

    /* the sky is far and lit by nothing: no fog on it */
    room.node('sky_dome')?.traverse((o: Three) => {
        if (o.isMesh) o.material.fog = false;
    });

    /* ------------------------------------------------------------ the writing */

    const page: PageLine[] = names.map((n) => ({
        zh: zhOf(n),
        pinyin: n,
        text: '',
        shown: 0,
        ink: 1,
        tick: 0,
        cross: 0,
    }));
    const register = face(room.node('display_register'), PAGE.w, PAGE.h, 1.05);
    const drawRegister = (blot = 0) => register?.redraw((g) => drawPage(g, page, blot));
    drawRegister();
    DOORS.forEach((id, k) => {
        const name = names[k];
        const m = room.markers.require('door', id);
        if (!name || !m.props.panel) return;
        face(room.node(String(m.props.panel)), 512, 140, 1.15)?.redraw((g, w, h) =>
            drawPanel(g, w, h, zhOf(name), name),
        );
    });
    BELLS.forEach((id, k) => {
        const name = names[k];
        const m = room.markers.require('tag', id);
        if (!name) return;
        face(room.node(String(m.props.node)), 96, 232, 1.1)?.redraw((g, w, h) => drawTag(g, w, h, zhOf(name), name));
    });

    /* the 水牌 by the gate: the hidden clue (kit/clue.ts of Floor 4: the face, the close-up, the glow after 120 s) */
    const board = clue(stage, lensOf, room, 'board', {
        px: 360,
        focus: room.shot('focus', 'board'),
        found: isFound(4),
        hold: 5,
        draw: (g, w, h) => drawBoard(g, w, h, boardText(d)),
        onFound: () => {
            markFound(4);
            jotRoom(4, d);
        },
    });
    frames.push((dt) => board.frame(dt));

    /* ------------------------------------------------------------ the lanterns, curtains, bells, lamp, door */

    const lanterns: Lantern[] = DOORS.map((id, k) => {
        const m = room.markers.require('lantern', id);
        const lm = room.node(String(m.props.mesh));
        const mat = lm.material.clone();
        mat.userData = { ...lm.material.userData };
        const base = (mat.userData.colorBase ?? mat.color).clone();
        /* a deeper red than the paper's own colour, so it stays red under the tone mapping */
        base.g *= 0.42;
        base.b *= 0.3;
        base.multiplyScalar(LOOK.lantern / Math.max(0.001, ...base.toArray()));
        lm.material = mat;
        const gn = room.node(String(m.props.glow));
        const glow = gn.material.clone();
        glow.userData = { ...gn.material.userData };
        glow.depthWrite = false;
        glow.polygonOffset = true;
        glow.polygonOffsetFactor = -2;
        glow.polygonOffsetUnits = -2;
        gn.material = glow;
        gn.renderOrder = 2;
        return { on: { k: 1 }, mat, base, glow, glowBase: glow.opacity ?? 1, seed: k * 1.7 + 0.3 };
    });
    const curtains = DOORS.map((id) => room.node(String(room.markers.require('curtain', id).props.node)));
    const bells = BELLS.map((id) => room.markers.require('bell', id).object as Three);
    const flameNode = room.node(String(room.markers.require('flame', 'lamp').props.node));
    const flameBase = flameNode?.material?.color?.clone();
    const door = room.door('room5');
    door.set(0);

    /* ------------------------------------------------------------ Felix, the snow, the steam */

    const boy = idleFelix(room.markers.get('character', 'felix') ?? null);
    room.group.add(boy.group);
    const flakes = snow({ x: [-9, 9], y: [0, 7.5], z: [-6.2, 8] });
    room.group.add(flakes.points);
    const sm = room.markers.require('fx', 'steam');
    const air = steam(sm.position, Number(sm.props.radius) || 0.35);
    room.group.add(air.group);

    /* ------------------------------------------------------------ what you can click */

    const pickables: { object: Three; react(): unknown; busy?: boolean }[] = [];
    const rm = room.markers.require('pickable', 'register');
    /* the register's box reaches up over its oil lamp to the eave (y 2.3): seen from the rest view the book alone is
       a sliver 28 × 12 px, and a click a little above it (the lamp, the dark under the eave) went to the bells. The
       box stays under the eave, 0.75 m behind the bells' beam, so where the bells hang they are nearer */
    const regBottom = rm.position.y - Number(rm.props.h) / 2;
    const regTop = 2.3;
    const regHit = hitBox(
        room.node('display_register'),
        { x: rm.position.x, y: (regBottom + regTop) / 2, z: rm.position.z },
        Number(rm.props.w),
        regTop - regBottom,
        Number(rm.props.d),
    );
    regHit.name = 'register_hit';
    const bm = room.markers.require('pickable', 'bells');
    /* the marker's box reaches down to y 1.39, over the register's top as seen from the rest view (the two then
       fight for the same clicks): the hit box is cut to the bells and their tags, y 1.62 to 2.30. The row runs along
       the wall (z), so the marker's width goes along z and its depth along x: laid the other way (as in the pilot)
       the box stuck 1 m out towards the register's eave and took the clicks just above the register */
    const bz = bells.map((b) => {
        const v = new THREE.Vector3();
        b.getWorldPosition(v);
        return v.z;
    });
    const bellHit = hitBox(
        bells[2],
        { x: bm.position.x, y: 1.96, z: (Math.min(...bz) + Math.max(...bz)) / 2 },
        Math.min(0.35, Number(bm.props.d)),
        0.68,
        Math.max(...bz) - Math.min(...bz) + 0.3,
    );
    bellHit.name = 'bells_hit';
    const bellShot = room.shot('focus', 'bells');
    pickables.push(
        {
            object: regHit,
            react: async () => {
                sound('page', { volume: 0.4 });
                await lensOf.focus(LOOK.register, 4);
            },
        },
        {
            object: bellHit,
            react: async () => {
                const look = lensOf.focus(bellShot, 3.5);
                /* the nearest one moves a little, as a bell does when you brush past it */
                gsap.to(bells[2].rotation, { z: 0.08, duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' });
                sfx.ting(2, { volume: 0.3, delay: 0.1 });
                await look;
            },
        },
        board.pickable,
        /* the side door to room 5 is not clickable: from the rest view it stands right behind the register and the
           bells, and as a big pickable it took clicks meant for them; it opens on its own when the room is solved */
    );
    const reaches = reach(stage, pickables);
    frames.push(() => reaches.adopt());
    stops.push(() => reaches.stop());

    /* ------------------------------------------------------------ the frights */

    let director: Dread | null = null;
    const frights: Fright[] = [
        {
            id: 'bells',
            after: 25,
            weight: 1.3,
            async run(ctl) {
                /* one by one down the row, each a little later, no rope moving */
                ctl.undo(() => {
                    for (const b of bells) {
                        gsap.killTweensOf(b.rotation);
                        b.rotation.z = 0;
                    }
                });
                for (let k = 0; k < bells.length; k++) {
                    if (!(await ctl.wait(k === 0 ? 0.2 : 0.75))) return;
                    const b = bells[k];
                    gsap.timeline()
                        .to(b.rotation, { z: 0.22, duration: 0.18, ease: 'sine.out' })
                        .to(b.rotation, { z: -0.14, duration: 0.36, ease: 'sine.inOut' })
                        .to(b.rotation, { z: 0.07, duration: 0.36, ease: 'sine.inOut' })
                        .to(b.rotation, { z: 0, duration: 0.5, ease: 'sine.inOut' });
                    sfx.ting(k, { volume: 0.55 });
                }
                await ctl.wait(2);
            },
        },
        {
            id: 'steam',
            after: 35,
            weight: 1,
            async run(ctl) {
                /* warm air pours out of the open room, as if someone had just got up off the 炕 */
                ctl.undo(() => {
                    gsap.killTweensOf(air);
                    air.level = 1;
                });
                sfx.hiss({ volume: 0.8, seconds: 6 });
                gsap.to(air, { level: 3, duration: 2, ease: 'sine.in' });
                if (!(await ctl.wait(3.2))) return;
                await gsap.to(air, { level: 1, duration: 2.5, ease: 'sine.out' });
                await ctl.wait(0.3);
            },
        },
    ];
    const quiet = () => !!stage.home || stage.sway < 0.9 || codeRunning();

    /* ------------------------------------------------------------ the frame */

    let t = 0;
    frames.push((dt) => {
        t += dt;
        const low = !!stage.lowQuality;
        for (const l of lanterns) {
            /* a candle behind paper: a slow breathing and a quick small flutter (held still on the low tier) */
            const f = low ? 1 : 1 + 0.05 * Math.sin(t * 2.1 + l.seed * 3) + 0.035 * Math.sin(t * 9.7 + l.seed * 11);
            const k = l.on.k;
            l.mat.color.copy(l.base).multiplyScalar(0.05 + 0.95 * k * f);
            l.glow.opacity = l.glowBase * k * (low ? 1 : 0.92 + 0.08 * f);
            l.glow.visible = l.glow.opacity > 0.003;
        }
        if (flameNode && flameBase && !low) {
            const f = 1 + 0.08 * Math.sin(t * 13.3) + 0.05 * Math.sin(t * 7.1 + 1);
            flameNode.scale.set(1, f, 1);
            flameNode.material.color.copy(flameBase).multiplyScalar(0.92 + 0.12 * f);
        }
        flakes.frame(dt, low);
        air.frame(dt, low);
        boy.frame(dt, low);
        if (!director) director = dread({ stage, room: 4, quiet, frights, first: 22, gap: [30, 55] });
        director.frame(dt);
    });

    /* what you can click catches the light now and then (Floor 4's kit/glint.ts; the board only after 120 s or a hint) */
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
        for (const l of page) Object.assign(l, { text: '', shown: 0, ink: 1, tick: 0, cross: 0 });
        drawRegister();
        for (const l of lanterns) {
            gsap.killTweensOf(l.on);
            l.on.k = 1;
        }
        for (const c of curtains) {
            gsap.killTweensOf(c.rotation);
            c.rotation.x = 0;
        }
    };

    const parts: Parts = {
        stage,
        lens: lensOf,
        page,
        drawRegister,
        lanterns,
        curtains,
        bells,
        door,
        director: () => director,
        rest: restState,
        shots: { register: LOOK.register, bells: bellShot, doors: LOOK.doors },
    };

    reaches.adopt();
    const built: Room4Built = {
        group: room.group,
        camera: rest.camera,
        look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
        focus: { ...LOOK.register } as BuiltRoom['focus'] /* with its own fov: the stage reads it (StageRoom) */,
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
            for (const fn of stops) fn();
        },
        qa: {
            state: () => ({
                lines: page.map((l) => [...l.text].slice(0, l.shown).join('')),
                ticks: page.map((l) => +l.tick.toFixed(2)),
                lanterns: lanterns.map((l) => +l.on.k.toFixed(2)),
                glows: lanterns.map((l) => +l.glow.opacity.toFixed(3)),
                clue: board.found,
                door: +door.angle.toFixed(2),
                steam: +air.level.toFixed(2),
                felix: boy.model,
                fright: director?.playing ?? null,
            }),
            fire: async (id) => {
                if (!director) director = dread({ stage, room: 4, quiet, frights, first: 22, gap: [30, 55] });
                await director.fire(id);
            },
            clue: () => board.read(),
            lines: () => page.map((l) => ({ ...l })),
        },
    };
    return built;
}

/* ---------------------------------------------------------------- play */

const tween = (target: object, vars: Record<string, unknown>) => gsap.to(target, vars) as unknown as Promise<void>;

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room4Built;
    const p = r.parts;
    if (!p) return;
    const d = r.data;
    p.director()?.cancel();
    p.rest();
    const plan = registerPlan(result, d.room4.tests[0] as string[], d.room4.hour);
    await p.lens.focus(p.shots.register, undefined, 0.6);
    await wait(0.3);

    if (plan.lines.every((l) => l.step < 0)) {
        /* a C error before the first list was read back: the brush touches the page and stops */
        sfx.brush({ volume: 0.6 });
        const b = { k: 0 };
        await tween(b, { k: 1, duration: 0.5, ease: 'power2.out', onUpdate: () => p.drawRegister(b.k) });
        await wait(0.6);
        return;
    }

    /* the brush goes down the page, line by line */
    for (const [k, l] of plan.lines.entries()) {
        const line = p.page[k];
        if (!line) continue;
        if (l.step >= 0) ctx.reveal(l.step);
        if (l.kind === 'none') {
            await wait(0.35);
            continue;
        }
        line.text = l.text;
        const n = [...l.text].length;
        for (let c = 1; c <= n; c++) {
            line.shown = c;
            p.drawRegister();
            sfx.brush({ volume: 0.45, length: 0.16 });
            await wait(0.14);
        }
        if (l.kind === 'done') {
            sound('page', { volume: 0.15, rate: 1.5 });
            await tween(line, { tick: 1, duration: 0.35, ease: 'power1.in', onUpdate: () => p.drawRegister() });
        } else if (l.kind === 'fade') {
            await wait(0.15);
            await tween(line, { ink: 0, duration: 0.7, ease: 'power1.in', onUpdate: () => p.drawRegister() });
        } else {
            await wait(0.2);
            sfx.brush({ volume: 0.7, length: 0.3 });
            await tween(line, { cross: 1, duration: 0.3, ease: 'power2.in', onUpdate: () => p.drawRegister() });
        }
        await wait(0.12);
    }

    const gone = plan.lines.map((l, k) => (l.kind === 'done' ? k : -1)).filter((k) => k >= 0);
    if (gone.length) {
        /* door by door: the lantern goes out, the curtain sways once, as if someone just went through */
        await wait(0.4);
        await p.lens.focus(p.shots.doors, undefined, 1.1);
        for (const k of gone) {
            const l = p.lanterns[k];
            const c = p.curtains[k];
            if (!l) continue;
            void tween(l.on, { k: 0, duration: 0.9, ease: 'power2.in' });
            if (c)
                gsap.timeline()
                    .to(c.rotation, { x: -0.16, duration: 0.35, ease: 'sine.out' })
                    .to(c.rotation, { x: 0.07, duration: 0.6, ease: 'sine.inOut' })
                    .to(c.rotation, { x: -0.025, duration: 0.6, ease: 'sine.inOut' })
                    .to(c.rotation, { x: 0, duration: 0.6, ease: 'sine.inOut' });
            sfx.brush({ volume: 0.3, length: 0.5 });
            await wait(0.75);
        }
        await wait(0.8);
    }

    if (result.ok) {
        /* the bells stir together, softly; no rope moves */
        await p.lens.focus(p.shots.bells, undefined, 1.1);
        p.bells.forEach((b, k) => {
            gsap.timeline({ delay: k * 0.05 })
                .to(b.rotation, { z: 0.07, duration: 0.5, ease: 'sine.inOut' })
                .to(b.rotation, { z: -0.05, duration: 0.7, ease: 'sine.inOut' })
                .to(b.rotation, { z: 0.02, duration: 0.7, ease: 'sine.inOut' })
                .to(b.rotation, { z: 0, duration: 0.6, ease: 'sine.inOut' });
            sfx.ting(k, { volume: 0.22, delay: 0.1 + k * 0.06 });
        });
        await wait(2.6);
        await doorShot(p.stage, p.door, LOOK.wide);
        return;
    }
    if (plan.allDone) {
        /* the first list was right but a later one was not: the lanterns come back on, one after another */
        for (const l of p.lanterns) {
            void tween(l.on, { k: 1, duration: 0.5, ease: 'power1.out' });
            await wait(0.2);
        }
    }
    await wait(0.6);
}

export const room4Scene = {
    markers: ROOM4_MARKERS,
    build: (ctx: SceneContext, d: Floor5Data) => build(ctx, d),
    play,
};
