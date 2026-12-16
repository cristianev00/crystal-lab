/* Floor 5 · Bonus  -  后堂 the back hall (the scene half of the room contract; the check is room6.logic.ts, the spec
   artifacts/floor5-rooms-spec.md).

   At rest: the cave vault behind the house (窑洞), an altar table with an oil lamp, the strongbox on it with its brass
   字码锁 (five rings of eight characters, drawn here from this PC's ringChars), the counting house's 暗码本 card over
   the desk (this PC's codebookRows, the numbers in 苏州码子, each with its ring position), the bundle of letters, the
   grandmother's rocking chair by a second lamp at the back, the double door to the river path. Felix stands before the
   altar table.

   play(): latest()'s tests first (a C error dims the altar lamp: "best starts as NULL"). Once latest() is right, main's
   printed line is the key: the close-up on the lock, each ring turns to its position with a click. A wrong key: a
   subtitle says how many rings are right (never which) and all five spin back. The right key: all light gold. Wrong keys count (kit/lock.ts): three in a row jam the lock for 15 s (the rings
   rattle, a subtitle) and hint 1 appears on the code book (hint 2 after the second jam); a run while jammed does not
   count and says so (verdictMessage).

   The right key: the finale (about 25 s; 跳过 Skip / Esc / a click on the 3D window jumps to the ending card): the rings
   click into the phrase, the lid opens, the father's letter unfolds and is brushed in (his voice if recorded, else the
   subtitles), Clara's song on the music box over the middle with the music bed lowered, the back door opens on a line
   of lanterns going out into the snow, Felix in the doorway holding the clock's back plate (its engraving worn past
   reading), then the ending card (kit/ending.ts) with the credit line.

   The bonus room's own unease (kit/dread.ts, once a visit, never with 惊吓 off, #calm, typing or running code): the
   stopped clock ticks once, backwards (sound only); the lamp at the back dims; the grandmother's chair rocks once;
   then the back door opens by itself on the father, a dark figure standing in the doorway against the snow, and
   shuts again on nothing. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { bakedRoom, hasBakedRoom, type Shot } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { clearSubtitle, subtitle } from '../../../engine/audio/subtitles.ts';
import type {
    Bilingual,
    BuiltRoom,
    CheckResult,
    PlayContext,
    RoomScene,
    SceneContext,
} from '../../../engine/contract.ts';
import type { Stage } from '../../../engine/render/stage.ts';
import { lens } from '../../floor4/kit/lens.ts';
import { reach } from '../../floor4/kit/reach.ts';
import { type Floor5Data, LOCKOUT, ringFeedback } from '../data.ts';
import { pictureUrl } from '../kit/art.ts';
import { showBookCard } from '../kit/bookCard.ts';
import { CODEBOOK, drawCodebook, drawLetter, drawRing, LETTER, letterLength, RING } from '../kit/brush.ts';
import { type Dread, dread, type Fright } from '../kit/dread.ts';
import { type Ending, endingLines, showEnding, skipControl } from '../kit/ending.ts';
import { idleFelix } from '../kit/felix.ts';
import { modelBody, type PoseState } from '../kit/felixModel.ts';
import { FINALE_BEATS as B, claraSong, lanternLine, prefetchSong } from '../kit/finale.ts';
import { afterRun, keyOf, type LockState, loadLock, lockLeft, lockRun, ringAngle, saveLock } from '../kit/lock.ts';
import { exposure, lift } from '../kit/look.ts';
import { face, flame, hitBox, leaves } from '../kit/parts.ts';
import { playReel, type Reel } from '../kit/reel.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import * as samples from '../kit/samples.ts';
import { codeRunning } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import { snow } from '../kit/weather.ts';
import { BOOK_EXAMPLE, codebookRows, LETTER_TEXT, LOCK_HINTS, ringChars } from './room6.logic.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const RINGS = ['r1', 'r2', 'r3', 'r4', 'r5'] as const;

export const ROOM6_MARKERS = [
    'camera.rest',
    'character.felix',
    'box.lid',
    'chair.rock',
    'display.codebook',
    'display.letter',
    'letter.last',
    'door.river',
    'flame.altar',
    'flame.lamp',
    'focus.codebook',
    'focus.door',
    'focus.letters',
    'focus.lock',
    'fx.lanterns',
    'pickable.codebook',
    'pickable.letters',
    'pickable.lock',
    ...RINGS.map((r) => `ring.${r}`),
] as const;

const LOOK = {
    exposure: 1.4,
    background: '#040507',
    fog: ['#07080b', 0.02] as const,
    book: { camera: { x: -1.57, y: 1.71, z: -4.2 }, look: { x: -1.62, y: 1.72, z: -4.832 }, fov: 40 } as Shot,
    /* the letter (in front of the lid), set at the top of the frame and kept to the upper ~40 % of it: in the small 3D
       window (about 540 × 270 px at 1366x768, 500 × 250 at 1280x720) the subtitle bar with its English line takes the
       lower half, so the camera stands back far enough that the whole letter fits above it */
    letter: { camera: { x: 0.08, y: 1.27, z: -1.63 }, look: { x: 0, y: 1.2, z: -3.33 }, fov: 40 } as Shot,
    /* the door to the river path and the lanterns beyond it, from behind the altar table */
    door: { camera: { x: 0.8, y: 1.4, z: -7.1 }, look: { x: 0.45, y: 1.2, z: -20 }, fov: 52 } as Shot,
    /* where Felix stands in the doorway (to the right: the lanterns go off to the left), and the lanterns' height */
    felix: { x: 1.1, z: -9.75 },
    lanternY: 0.95,
};

const FINALE = 'finale';
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const tween = (target: object, vars: Record<string, unknown>) => gsap.to(target, vars) as unknown as Promise<void>;

export interface Room6State {
    rings: number[];
    lit: boolean[];
    word: string;
    lock: LockState;
    locked: number;
    hints: number;
    lid: number;
    letter: number;
    door: number;
    lanterns: number;
    lanternsFar: number;
    felixDoor: boolean;
    plate: boolean;
    ending: string;
    skip: boolean;
    fright: string | null;
    chair: number;
    /* the father in the back doorway (his node's scale: 0 hidden, 1 shown) and the lamp at the back */
    father: number;
    backLamp: number;
}

interface Ring {
    node: Three;
    chars: string[];
    position: number;
    lit: { k: number };
    redraw(): void;
}

interface Inner {
    lock: { state: LockState };
    note: Bilingual | null;
    rings: Ring[];
    turn(positions: readonly number[], o?: { quick?: boolean }): Promise<void>;
    light(right: readonly boolean[]): Promise<void>;
    jam(which: 1 | 2): Promise<void>;
    lockedRun(): Promise<boolean>;
    dimAltar(): Promise<void>;
    finale(): Promise<void>;
    closeBook(): void;
    focusLock(): Promise<void>;
}

export interface Room6Built extends BuiltRoom {
    data: Floor5Data;
    inner: Inner | null;
    qa: {
        state(): Room6State;
        fire(id: string): Promise<void>;
        jam(): Promise<void>;
    } | null;
}

function emptyRoom(d: Floor5Data): Room6Built {
    return {
        group: new THREE.Group(),
        camera: { x: 0, y: 1.6, z: 6 },
        look: new THREE.Vector3(0, 1.6, -5),
        background: LOOK.background,
        data: d,
        inner: null,
        qa: null,
    };
}

/* a paper lantern carried out into the snow: a red lit body and its glow */
function lanternMesh(): Three {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 8),
        new THREE.MeshBasicMaterial({ color: '#ff6a3a', transparent: true, opacity: 0.95, fog: true }),
    );
    body.scale.set(1, 1.2, 1);
    g.add(body);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,170,90,0.9)');
    grad.addColorStop(0.35, 'rgba(255,110,50,0.35)');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    x.fillStyle = grad;
    x.fillRect(0, 0, 64, 64);
    const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(c),
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false,
        }),
    );
    glow.scale.setScalar(1.3);
    g.add(glow);
    /* the handle's pole */
    const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.9, 5),
        new THREE.MeshBasicMaterial({ color: '#1a120c' }),
    );
    pole.position.y = 0.55;
    g.add(pole);
    g.userData = { body, glow };
    return g;
}

/* the clock's back plate: a brass disc, its engraving worn past reading */
function plateMesh(): Three {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = x.createRadialGradient(110, 100, 10, 128, 128, 128);
    grad.addColorStop(0, '#d8b36a');
    grad.addColorStop(1, '#6e5126');
    x.fillStyle = grad;
    x.beginPath();
    x.arc(128, 128, 126, 0, Math.PI * 2);
    x.fill();
    /* the worn engraving: a few broken strokes, nothing that reads */
    x.strokeStyle = 'rgba(60,40,15,0.45)';
    x.lineWidth = 3;
    let s = 7;
    const r = () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
    for (let k = 0; k < 18; k++) {
        const y = 80 + (k % 6) * 18;
        const x0 = 60 + r() * 100;
        x.beginPath();
        x.moveTo(x0, y + r() * 4);
        x.lineTo(x0 + 8 + r() * 26, y + r() * 4);
        x.stroke();
    }
    x.strokeStyle = 'rgba(60,40,15,0.6)';
    x.lineWidth = 5;
    x.beginPath();
    x.arc(128, 128, 112, 0, Math.PI * 2);
    x.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    /* unlit, so it has to be painted down to sit in the dark doorway: half the brass, and a rim that gives it an edge */
    const face = new THREE.Mesh(
        new THREE.CircleGeometry(0.11, 40),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: new THREE.Color(0.5, 0.5, 0.5) }),
    );
    const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.006, 8, 48),
        new THREE.MeshBasicMaterial({ color: '#3a2a12' }),
    );
    const m = new THREE.Group();
    m.name = 'back_plate';
    m.add(face, rim);
    return m;
}

/* a tick played backwards (sound only): the click swells in and stops dead */
function backwardsTick(volume = 0.5): void {
    const ch = samples.fxChannel();
    if (!ch) return;
    const { ctx, fx } = ch;
    const len = Math.floor(ctx.sampleRate * 0.16);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (i / len) ** 4;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(bp).connect(g).connect(fx);
    src.start();
}

function build(ctx: SceneContext, d: Floor5Data): Room6Built {
    if (!hasBakedRoom('room6')) return emptyRoom(d);
    const stage = ctx.stage as Stage;
    const room = bakedRoom('room6', ROOM6_MARKERS);
    lift(room);
    const rest = room.shot('camera', 'rest');
    const lockShot = room.shot('focus', 'lock');
    /* the code book: closer than the marker's, so its numbers read at 1280x720 */
    const bookShot: Shot = LOOK.book;
    const lettersShot = room.shot('focus', 'letters');
    const lensOf = lens(stage, rest, lockShot);
    const frames: ((dt: number, t: number) => void)[] = [];
    const stops: (() => void)[] = [];
    samples.setBed(SAMPLE.ambCave);
    samples.prefetch(SAMPLE.lockClick, SAMPLE.boxOpen, SAMPLE.letter, SAMPLE.fatherLine1, SAMPLE.fatherLine2);
    samples.prefetch(SAMPLE.musicFinale);
    prefetchSong(samples.fxChannel());

    let left = false;
    let onLeave: () => void = () => {};
    const leaving = new Promise<void>((r) => {
        onLeave = r;
    });

    /* ------------------------------------------------------------ the lock and its rings */

    const lock = { state: loadLock() };
    const chars = ringChars(d);
    const rings: Ring[] = RINGS.map((id, k) => {
        const m = room.markers.require('ring', id);
        const node = room.node(String(m.props.node)) as Three;
        const f = face(node, RING.w, RING.h, 0.62);
        /* the bake's light turns with a turned ring (its dark underside comes round to the front): the rings drop it
           and take one even level instead */
        if (f) {
            f.material.lightMap = null;
            f.material.needsUpdate = true;
        }
        const ring: Ring = {
            node,
            chars: chars[k] ?? [],
            position: 1,
            lit: { k: 0 },
            redraw: () => f?.redraw((g, w, h) => drawRing(g, w, h, ring.chars, ring.lit.k)),
        };
        ring.redraw();
        return ring;
    });
    const setRing = (r: Ring, position: number) => {
        r.position = position;
        r.node.rotation.x = ringAngle(position);
    };
    for (const r of rings) setRing(r, 1);

    /* ------------------------------------------------------------ the code book */

    const book = face(room.node('display_codebook'), CODEBOOK.w, CODEBOOK.h, 1.15);
    const rows = codebookRows(d);
    const bookHints = () => LOCK_HINTS.slice(0, Math.min(2, lock.state.locks));
    const drawBook = () => book?.redraw((g, w, h) => drawCodebook(g, w, h, rows, bookHints(), BOOK_EXAMPLE));
    let closeBook = () => {};
    const openBook = () => {
        closeBook();
        closeBook = showBookCard({ rows, example: BOOK_EXAMPLE, hints: bookHints() });
    };
    stops.push(() => closeBook());
    drawBook();

    /* ------------------------------------------------------------ the letter, the lid, the lamps, the chair, the door */

    const letterNode = room.node('display_letter');
    const paperSheet = face(letterNode, LETTER.w, LETTER.h, 1.2);
    const letterLines = LETTER_TEXT.map((l) => l.zh);
    const letterFull = letterLength(letterLines);
    const letter = { shown: 0, open: 0 };
    const drawLetterNow = () => paperSheet?.redraw((g, w, h) => drawLetter(g, w, h, letterLines, letter.shown));
    if (letterNode) letterNode.visible = false;

    const lid = room.node(String(room.markers.require('box', 'lid').props.node));
    const lidOpen = Number(room.markers.require('box', 'lid').props.open) || -1.9;
    const lidState = { k: 0 };
    const applyLid = () => {
        if (lid) lid.rotation.x = lidOpen * lidState.k;
    };

    const altar = flame(room, 'altar');
    const backLamp = flame(room, 'lamp');
    const chairM = room.markers.require('chair', 'rock');
    const chair = room.node(String(chairM.props.node));
    const chairAmp = Number(chairM.props.amp) || 0.12;
    const chairRest = chair ? chair.rotation.x : 0;
    const rock = { k: 0 };
    const applyChair = () => {
        if (chair) chair.rotation.x = chairRest + rock.k * chairAmp;
    };

    const door = leaves(room, 'river');
    door.set(0);

    /* the father in the back doorway (blender/floor5/room6.py father(): in the room's GLB at scale 0, baked where he
       stands, just outside the door, facing in). The door fright shows him as a dark figure against the snow: a dimmed
       copy of his own material, and the room's own put back when the fright ends. */
    const fatherM = room.markers.get('figure', 'father');
    const fatherNode = (fatherM ? room.node(String(fatherM.props.node)) : undefined) ?? room.node('figure_father');
    const fatherParts: { mesh: Three; material: Three }[] = [];
    fatherNode?.traverse((o: Three) => {
        if (o.material) fatherParts.push({ mesh: o, material: o.material });
    });
    const silhouette = fatherParts.map(({ material }) => {
        const m = material.clone();
        m.color.setRGB(0.16, 0.17, 0.2);
        m.lightMapIntensity = (material.lightMapIntensity ?? 1) * 0.35;
        return m;
    });
    const showFather = (on: boolean) => {
        if (!fatherNode) return;
        for (const [i, part] of fatherParts.entries())
            part.mesh.material = on ? (silhouette[i] ?? part.material) : part.material;
        fatherNode.scale.setScalar(on ? 1 : 0);
    };
    showFather(false);
    /* the fright drives the door with a tween of its own (leaves()'s own one cannot be stopped half-way) */
    const doorOpen = Number(door.marker.props.open) || 1.4;
    const swing = { k: 0 };
    const applyDoor = () => door.set(swing.k * doorOpen);

    /* ------------------------------------------------------------ the lanterns into the snow, Felix in the doorway */

    const lm = room.markers.require('fx', 'lanterns');
    const far = (lm.props.far as number[]) ?? [-2.15, 0, -49];
    const spots = lanternLine(
        { x: lm.position.x, y: LOOK.lanternY, z: lm.position.z },
        { x: Number(far[0]), y: LOOK.lanternY, z: Number(far[2]) },
        {
            count: Number(lm.props.count) || 24,
            spacing: Number(lm.props.spacing) || 1.6,
            maxDist: Number(lm.props.max_dist_from_rest) || 55,
            rest: rest.camera,
            jitter: (i) => ((i * 37) % 10) / 40,
        },
    );
    const line = new THREE.Group();
    line.name = 'lantern_line';
    const lamps = spots.map((p) => {
        const m = lanternMesh();
        m.position.set(p.x, p.y, p.z);
        m.visible = false;
        line.add(m);
        return m;
    });
    room.group.add(line);
    const outside = snow({ x: [-6, 6], y: [0, 6], z: [-46, -10] }, 1400);
    outside.points.visible = false;
    room.group.add(outside.points);

    const doorBoy = new THREE.Group();
    doorBoy.name = 'felix_door';
    doorBoy.position.set(LOOK.felix.x, 0, LOOK.felix.z);
    doorBoy.rotation.y = Math.atan2(rest.camera.x - LOOK.felix.x, rest.camera.z - LOOK.felix.z);
    doorBoy.visible = false;
    const body = modelBody(1.45);
    const plate = plateMesh();
    const pose: PoseState = { phase: 0, amp: 0, raise: 1, carry: 0, stare: 0.3, gaze: null, gazeRate: 0.6 };
    if (body) {
        body.opacity(0.85);
        doorBoy.add(body.root);
        body.pose(pose, 1, 0);
    } else {
        const stand = idleFelix(null);
        doorBoy.add(stand.group);
    }
    /* the plate: at his chest until the first frame puts it in his raised hand (the stand-in figure has no hand to
       give), its face to you, turned a little so it reads as a thing he holds */
    plate.position.set(0, 1.0, 0.24);
    plate.rotation.set(-0.08, -0.18, 0.04);
    doorBoy.add(plate);
    const handAt = new THREE.Vector3();
    room.group.add(doorBoy);

    const boy = idleFelix(room.markers.get('character', 'felix') ?? null);
    room.group.add(boy.group);

    /* ------------------------------------------------------------ what you can click */

    const pickables: { object: Three; react(): unknown; busy?: boolean }[] = [];
    const pick = (id: string, shot: Shot, parent: Three, then?: () => void) => {
        const m = room.markers.require('pickable', id);
        const box = hitBox(parent ?? room.group, m.position, Number(m.props.w), Number(m.props.h), Number(m.props.d));
        box.name = `${id}_hit`;
        pickables.push({
            object: box,
            react: async () => {
                sound('page', { volume: 0.3 });
                await lensOf.focus(shot, 5);
                if (!left && !codeRunning()) then?.();
            },
        });
    };
    pick('lock', lockShot, rings[2]?.node?.parent ?? room.group);
    pick('codebook', bookShot, room.node('display_codebook'), openBook);
    pick('letters', lettersShot, room.group);
    const reaches = reach(stage, pickables);
    frames.push(() => reaches.adopt());
    stops.push(() => reaches.stop());

    /* ------------------------------------------------------------ the unease */

    let director: Dread | null = null;
    let finaleOn = false;
    const frights: Fright[] = [
        {
            id: 'tick',
            after: 40,
            watching: true,
            async run(ctl) {
                ctl.undo(() => {
                    gsap.killTweensOf(rock);
                    rock.k = 0;
                    applyChair();
                    if (backLamp) {
                        gsap.killTweensOf(backLamp.level);
                        backLamp.level.k = 1;
                    }
                });
                samples.hush(0.4, 2);
                if (!(await ctl.wait(1.6))) return;
                backwardsTick(0.45);
                if (!(await ctl.wait(1.4))) return;
                if (backLamp) await tween(backLamp.level, { k: 0.35, duration: 1.6, ease: 'sine.inOut' });
                if (!(await ctl.wait(0.8))) return;
                /* the chair: once forward, once back, then still */
                await tween(rock, { k: 1, duration: 0.9, ease: 'sine.inOut', onUpdate: applyChair });
                await tween(rock, { k: -0.6, duration: 1.1, ease: 'sine.inOut', onUpdate: applyChair });
                await tween(rock, { k: 0, duration: 1.2, ease: 'sine.out', onUpdate: applyChair });
                if (!(await ctl.wait(1.5))) return;
                if (backLamp) await tween(backLamp.level, { k: 1, duration: 2.2 });
                samples.hush(1, 3);
            },
        },
        {
            /* the door opens by itself on the father: he stands in it, a dark figure against the snow, and does not
               move; the door shuts and he is gone. Nothing jumps at the screen and there is no sting. */
            id: 'father',
            after: 70,
            watching: true,
            async run(ctl) {
                if (!fatherNode || door.angle !== 0) return;
                ctl.undo(() => {
                    gsap.killTweensOf(swing);
                    swing.k = 0;
                    door.set(0);
                    showFather(false);
                    if (backLamp) {
                        gsap.killTweensOf(backLamp.level);
                        backLamp.level.k = 1;
                    }
                    samples.hush(1, 1);
                });
                samples.hush(0.4, 2);
                if (!(await ctl.wait(1.6))) return;
                if (backLamp) await tween(backLamp.level, { k: 0.3, duration: 1.6, ease: 'sine.inOut' });
                if (!(await ctl.wait(0.9))) return;
                /* behind the shut door: the leaves open on him */
                showFather(true);
                sound('creak', { volume: 0.28, rate: 0.78 });
                await tween(swing, { k: 1, duration: 1.8, ease: 'power2.inOut', onUpdate: applyDoor });
                if (!(await ctl.wait(3.4))) return;
                await tween(swing, { k: 0, duration: 1.2, ease: 'power2.in', onUpdate: applyDoor });
                showFather(false);
                if (!(await ctl.wait(1.1))) return;
                if (backLamp) await tween(backLamp.level, { k: 1, duration: 2.2 });
                samples.hush(1, 3);
            },
        },
    ];
    const quiet = () =>
        !!stage.home || stage.sway < 0.9 || codeRunning() || finaleOn || !!document.querySelector('#scene .f5-book');
    const makeDirector = () => dread({ stage, room: 6, quiet, frights, first: 45, gap: [70, 100] });

    /* ------------------------------------------------------------ the frame */

    let t = 0;
    frames.push((dt) => {
        t += dt;
        const low = !!stage.lowQuality;
        altar?.frame(t, low);
        backLamp?.frame(t, low);
        boy.frame(dt, low);
        if (outside.points.visible) outside.frame(dt, low);
        if (doorBoy.visible && body) {
            body.pose(pose, dt, t);
            /* the plate rides in his raised hand, held by its rim: the disc sits inboard of the hand, so it stays clear
               of the open door leaf beside him */
            body.hand(handAt);
            plate.position.set(handAt.x - 0.12, handAt.y + 0.02, handAt.z + 0.02);
        }
        for (const [i, l] of lamps.entries())
            if (l.visible && !low) {
                const f = 0.85 + Math.sin(t * 7 + i * 1.7) * 0.06 + Math.sin(t * 13 + i) * 0.04;
                l.userData.glow.material.opacity = f;
            }
        if (!director) director = makeDirector();
        director.frame(dt);
    });

    /* ------------------------------------------------------------ the inner flow (play() drives it) */

    let ending: Ending | null = null;
    let skipping = false;
    const click = (delay = 0) => {
        if (!samples.play(SAMPLE.lockClick, { delay })) sound('click', { volume: 0.35, delay });
    };

    const inner: Inner = {
        lock,
        note: null,
        rings,
        closeBook: () => closeBook(),
        async focusLock() {
            await lensOf.focus(lockShot, undefined, 0.7);
        },
        async turn(positions, o = {}) {
            for (const [k, r] of rings.entries()) {
                const to = positions[k] ?? 1;
                const from = r.position;
                if (to === from) continue;
                const steps = (((to - from) % 8) + 8) % 8;
                const target = r.node.rotation.x + steps * (Math.PI / 4);
                for (let s = 0; s < steps; s++) click(s * (o.quick ? 0.05 : 0.09));
                await tween(r.node.rotation, {
                    x: target,
                    duration: o.quick ? 0.25 : 0.2 + steps * 0.09,
                    ease: 'power1.inOut',
                });
                r.position = to >= 1 && to <= 8 ? to : 1;
                r.node.rotation.x = ringAngle(r.position);
                if (!o.quick) await wait(0.12);
            }
        },
        async light(right) {
            await Promise.all(
                rings.map((r, k) =>
                    right[k] ? tween(r.lit, { k: 1, duration: 0.5, delay: k * 0.12, onUpdate: r.redraw }) : null,
                ),
            );
        },
        async jam(which) {
            for (const r of rings) {
                gsap.to(r.node.rotation, { x: r.node.rotation.x + 0.06, duration: 0.05, yoyo: true, repeat: 5 });
            }
            sound('latch', { volume: 0.5 });
            await wait(0.5);
            drawBook();
            subtitle(
                {
                    zh: `字码锁卡住了，${LOCKOUT.seconds} 秒内转不动。暗码本上出现了提示 ${which}。`,
                    en: `The lock jams for ${LOCKOUT.seconds} s. Hint ${which} is on the code book.`,
                },
                { hold: 3 },
            );
            await wait(1.1);
            await lensOf.focus(bookShot, 7, 1.3);
            await wait(0.6);
            if (!left) openBook();
            await wait(0.6);
        },
        async lockedRun() {
            const sec = lockLeft(lock.state, Date.now());
            if (sec <= 0) return false;
            for (const r of rings)
                gsap.to(r.node.rotation, { x: r.node.rotation.x + 0.05, duration: 0.05, yoyo: true, repeat: 3 });
            sound('latch', { volume: 0.45 });
            subtitle(
                { zh: `锁还卡着，还要等 ${sec} 秒。`, en: `The lock is still jammed: ${sec} more seconds.` },
                { hold: 2.6 },
            );
            await wait(0.6);
            return true;
        },
        async dimAltar() {
            if (!altar) return;
            await tween(altar.level, { k: 0.25, duration: 0.5, ease: 'power2.in' });
            await wait(0.7);
            await tween(altar.level, { k: 1, duration: 1 });
        },
        async finale() {
            finaleOn = true;
            director?.cancel();
            /* the music box's recording, if the sound was off at build time */
            prefetchSong(samples.fxChannel());
            const sk = skipControl();
            const SKIPPED = Symbol('skipped');
            const LEFT = Symbol('left');
            const at = async <T>(p: Promise<T> | T): Promise<T> => {
                const r = await Promise.race([Promise.resolve(p), sk.asked.then(() => SKIPPED), leaving]);
                if (left) throw LEFT;
                if (sk.used) throw SKIPPED;
                return r as T;
            };
            const pause = (s: number) => at(wait(s));
            const opened = () => {
                lidState.k = 1;
                applyLid();
                if (letterNode) {
                    letterNode.visible = true;
                    letterNode.scale.set(1, 1, 1);
                }
                letter.open = 1;
                letter.shown = letterFull;
                drawLetterNow();
            };
            const outsideOn = () => {
                door.set(1);
                outside.points.visible = true;
                for (const l of lamps) l.visible = true;
                doorBoy.visible = true;
            };
            const card = () => {
                if (!ending)
                    ending = showEnding(endingLines(d), {
                        gap: skipping ? 0.5 : 1.3,
                        picture: pictureUrl('ending-card'),
                    });
            };
            const music = samples.play(SAMPLE.musicFinale, { music: true, tag: FINALE, fadeIn: 1.5, volume: 0.8 });
            let film: Reel | null = null;
            try {
                /* 1. the rings, all lit; the lid opens */
                await pause(B.start);
                if (!samples.play(SAMPLE.boxOpen, { tag: FINALE })) sound('creak', { volume: 0.4, rate: 0.9 });
                await at(tween(lidState, { k: 1, duration: B.lid, ease: 'power2.out', onUpdate: applyLid }));
                /* 2. the letter unfolds and is brushed in, his voice over it */
                if (letterNode) {
                    letterNode.visible = true;
                    letterNode.scale.set(1, 0.04, 1);
                }
                drawLetterNow();
                await at(lensOf.focus(LOOK.letter, undefined, B.toLetter));
                if (!samples.play(SAMPLE.letter, { tag: FINALE })) sound('page', { volume: 0.4 });
                for (let c = 0; c < 6; c++) sfx.brush({ volume: 0.18, length: 0.3, delay: 1 + c * 0.5 });
                if (letterNode) await at(tween(letterNode.scale, { y: 1, duration: B.unfold, ease: 'power2.out' }));
                letter.open = 1;
                const firstLen = [...letterLines[0].replace(/\s+/g, '')].length;
                /* Both lines are asked for together. The first line's recording (4.6 s) is longer than the brush used to
                   take (B.line1): the first half is brushed in for as long as he speaks, and the second line starts a
                   breath after he stops, so the two never sound at once and the music stays down between them (a second
                   voice still waiting holds the duck of the first). Without the recording the old beats stand. */
                const v1 = samples.play(SAMPLE.fatherLine1, { tag: FINALE, duck: true, speaker: 'soft' });
                const line1 = v1 ? Math.max(B.line1, v1.left()) : B.line1;
                const gap = v1 ? B.lineGap : 0.4;
                const v2 = samples.play(SAMPLE.fatherLine2, {
                    tag: FINALE,
                    duck: true,
                    speaker: 'soft',
                    delay: line1 + gap,
                });
                /* each subtitle stays for as long as its line is heard (the second used to go at 5.5 s of 8.7) */
                subtitle(LETTER_TEXT[0] as Bilingual, { hold: line1 + 0.4 });
                await at(
                    tween(letter, {
                        shown: firstLen,
                        duration: line1,
                        ease: 'none',
                        onUpdate: () => {
                            letter.shown = Math.floor(letter.shown);
                            drawLetterNow();
                        },
                    }),
                );
                void v1;
                void v2;
                subtitle(LETTER_TEXT[1] as Bilingual, { delay: gap, hold: v2 ? v2.left() - gap + 0.5 : 5.5 });
                if (v1) await pause(gap);
                /* 3. Clara's song over the middle, the bed lowered */
                samples.hush(0.35, 1.2);
                const song = claraSong(samples.fxChannel(), { delay: 0.2, beat: 0.6, volume: 0.45 });
                await at(
                    tween(letter, {
                        shown: letterFull,
                        duration: B.line2,
                        ease: 'none',
                        onUpdate: () => {
                            letter.shown = Math.floor(letter.shown);
                            drawLetterNow();
                        },
                    }),
                );
                letter.shown = letterFull;
                drawLetterNow();
                await pause(Math.max(0.4, song - B.line2 - B.songOverlap));
                samples.hush(1, 2);
                /* 4. the back door opens on the lanterns going into the snow; Felix in the doorway with the plate */
                await at(lensOf.focus(LOOK.door, undefined, B.toDoor));
                outside.points.visible = true;
                doorBoy.visible = true;
                sound('creak', { volume: 0.35, rate: 0.75 });
                door.open();
                await pause(B.doorOpen);
                for (const l of lamps) {
                    l.visible = true;
                    await pause(B.lamp);
                }
                await pause(B.hold);
                /* 5. the ending film (art/ending-lanterns.mp4, 10 s: the lanterns go out to the halt), then the card.
                   Not on the low tier (kit/reel.ts makes none there: the card at once); 跳过 / Esc ends it with the rest */
                film = playReel('ending-lanterns', {
                    low: () => !!stage.lowQuality,
                    skippable: false,
                    duringRun: true,
                    fadeIn: 0.8,
                    fadeOut: 0.6,
                    hold: true,
                });
                if (film.playing) {
                    samples.hush(0.5, 1);
                    await at(film.ended);
                }
                /* 6. the ending card */
                sk.remove();
                card();
                await pause(0.5);
            } catch (e) {
                (film as Reel | null)?.stop(e === SKIPPED ? 'skipped' : 'stopped', e === SKIPPED ? 0.3 : 0);
                samples.stopTag(FINALE, e === SKIPPED ? 0.6 : 0.3);
                samples.hush(1, 1);
                if (e === LEFT) return;
                if (e !== SKIPPED) throw e;
                skipping = true;
                gsap.killTweensOf(lidState);
                gsap.killTweensOf(letter);
                if (letterNode) gsap.killTweensOf(letterNode.scale);
                opened();
                outsideOn();
                clearSubtitle();
                await stage.focus({ camera: LOOK.door.camera, look: LOOK.door.look, fov: LOOK.door.fov }, 0.4);
                card();
            } finally {
                sk.remove();
                /* the film's last frame (held) or the film itself, once the card is up over it */
                const f = film as Reel | null;
                if (f) setTimeout(() => f.stop('stopped', 0), 1800);
                void music;
            }
        },
    };

    const qaState = (): Room6State => ({
        rings: rings.map((r) => r.position),
        lit: rings.map((r) => r.lit.k > 0.5),
        word: rings.map((r) => r.chars[r.position - 1] ?? '?').join(''),
        lock: lock.state,
        locked: lockLeft(lock.state, Date.now()),
        hints: Math.min(2, lock.state.locks),
        lid: +lidState.k.toFixed(2),
        letter: letter.shown,
        door: +door.angle.toFixed(2),
        lanterns: lamps.filter((l) => l.visible).length,
        lanternsFar: +Math.max(
            0,
            ...lamps.map((l) =>
                Math.hypot(l.position.x - rest.camera.x, l.position.y - rest.camera.y, l.position.z - rest.camera.z),
            ),
        ).toFixed(1),
        felixDoor: doorBoy.visible,
        plate: !!plate.parent,
        ending: ending?.el.isConnected ? ending.el.textContent || '' : '',
        skip: !!document.querySelector('#scene .f5-skip'),
        fright: director?.playing ?? null,
        chair: +rock.k.toFixed(2),
        father: fatherNode ? +fatherNode.scale.x.toFixed(2) : 0,
        backLamp: backLamp ? +backLamp.level.k.toFixed(2) : 1,
    });

    reaches.adopt();
    return {
        group: room.group,
        camera: rest.camera,
        look: new THREE.Vector3(rest.look.x, rest.look.y, rest.look.z),
        focus: { ...lockShot } as BuiltRoom['focus'],
        fov: rest.fov,
        exposureAtOnce: true,
        background: LOOK.background,
        exposure: exposure(LOOK.exposure),
        fog: new THREE.FogExp2(LOOK.fog[0], LOOK.fog[1]),
        dust: false,
        frames,
        pickables,
        data: d,
        inner,
        stop() {
            left = true;
            onLeave();
            director?.stop();
            ending?.remove();
            document.querySelector('#scene .f5-skip')?.remove();
            samples.stopTag(FINALE, 0.3);
            clearSubtitle();
            for (const fn of stops) fn();
        },
        qa: {
            state: qaState,
            fire: async (id) => {
                if (!director) director = makeDirector();
                await director.fire(id);
            },
            jam: async () => {
                lock.state = { wrong: 0, locks: lock.state.locks + 1, until: Date.now() + LOCKOUT.seconds * 1000 };
                saveLock(lock.state);
                await inner.jam(lock.state.locks >= 2 ? 2 : 1);
            },
        },
    } as Room6Built;
}

/* ---------------------------------------------------------------- play */

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room6Built;
    const inner = r.inner;
    if (!inner) return;
    const d = r.data;
    inner.note = null;
    inner.closeBook();
    const last = result.steps.length - 1;
    const mainStep = last >= 0 && /^main\(\)/.test(result.steps[last]?.call ?? '') ? last : -1;
    /* latest()'s tests */
    for (let i = 0; i < result.steps.length; i++) {
        if (i === mainStep) continue;
        ctx.reveal(i);
        await wait(0.15);
    }
    if (mainStep < 0) {
        /* latest() failed (a NULL, the wrong letter): the altar lamp dims */
        await inner.dimAltar();
        return;
    }
    const run = lockRun(result);
    const step = result.steps[mainStep];
    const key = keyOf(step?.got ?? '');
    await inner.focusLock();
    const secBefore = lockLeft(inner.lock.state, Date.now());
    if (await inner.lockedRun()) {
        ctx.reveal(mainStep);
        if (run !== 'right') {
            inner.note = {
                zh: `锁还卡着（还要 ${secBefore} 秒），这次不算。等它能转了，再看看暗码本上的提示。`,
                en: `The lock is still jammed (${secBefore} s), so this try does not count. When it turns again, read the hint on the code book.`,
            };
            return;
        }
        while (lockLeft(inner.lock.state, Date.now()) > 0) await wait(0.25);
        await wait(0.6);
    }
    /* the rings turn to the key's positions */
    if (key?.every((x) => x >= 1 && x <= 8)) await inner.turn(key);
    ctx.reveal(mainStep);
    if (run === 'right') {
        const { state } = afterRun(inner.lock.state, run, Date.now());
        inner.lock.state = state;
        saveLock(state);
        await inner.light([true, true, true, true, true]);
        await inner.finale();
        return;
    }
    if (run === 'notCounted') {
        /* 0 0 0 0 0, or main stopped: the rings rattle and stay */
        for (const ring of inner.rings)
            gsap.to(ring.node.rotation, { x: ring.node.rotation.x + 0.04, duration: 0.05, yoyo: true, repeat: 3 });
        sound('latch', { volume: 0.3 });
        await wait(0.6);
        return;
    }
    /* a wrong key: how many rings are right, never which; nothing lights and all five spin back */
    const inRange = key?.every((x) => x >= 1 && x <= 8) ?? false;
    if (key && inRange) {
        const count = ringFeedback(d, key).filter(Boolean).length;
        for (const ring of inner.rings)
            gsap.to(ring.node.rotation, { x: ring.node.rotation.x + 0.04, duration: 0.05, yoyo: true, repeat: 3 });
        sound('latch', { volume: 0.3 });
        subtitle(
            { zh: `五个环里，对了 ${count} 个。`, en: `${count} of the 5 rings ${count === 1 ? 'is' : 'are'} right.` },
            { hold: 3 },
        );
        await wait(1.6);
    }
    await inner.turn([1, 1, 1, 1, 1], { quick: true });
    await wait(0.4);
    const { state, lock } = afterRun(inner.lock.state, run, Date.now());
    inner.lock.state = state;
    saveLock(state);
    if (lock) {
        inner.note = {
            zh: `连错 ${LOCKOUT.wrongInARow} 次：字码锁卡住 ${LOCKOUT.seconds} 秒。暗码本上出现了提示 ${lock}。`,
            en: `${LOCKOUT.wrongInARow} wrong in a row: the lock jams for ${LOCKOUT.seconds} s. Hint ${lock} is now on the code book.`,
        };
        await inner.jam(lock);
    }
}

export const room6Scene: RoomScene<Floor5Data> = {
    markers: ROOM6_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
    verdictMessage(result, built) {
        const note = (built as Room6Built).inner?.note;
        if (!note || result.ok) return undefined;
        return { zh: `${result.message.zh} ${note.zh}`, en: `${result.message.en} ${note.en}` };
    },
};
