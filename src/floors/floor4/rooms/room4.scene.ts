/* Floor 4 · Room 4  -  lost property (the scene half of the room contract; the check is room4.logic.ts).

   At rest: the counter, the shelves of luggage behind it, three labels with ink-blot smudges (this PC's three test
   labels, display.lab0–2), the desk lamp on the counter. The clerk's note lies under the lamp (clue.note): click the
   lamp to move it, then click the note to read it. It is decoration now (the task box says the letter): it never glows.
   play(): for each test, the blots on that label fade into the letters repair() wrote, then a small tag beside the
   label shows the number it returned (room4.labels.ts). Wrong: the tag is crossed out, the lights falter. Right:
   every label reads clearly, a small school bag slides down from the top shelf onto the counter (his), the door shot.
   Frights: a suitcase falls from the top shelf and opens: empty, except a school cap; lean in to the labels and they
   all spell FELIX for a moment; the old PA crackles and says his name. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { hasBakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';
import { type Belongings, belongings, freshSuitcase } from '../kit/belongings.ts';
import { clue, HAND, paper, SANS, text } from '../kit/clue.ts';
import { type DisplayRow, displayRow } from '../kit/display.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import * as samples from '../kit/samples.ts';
import { codeRunning, scaresOn } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import * as spook from '../kit/spook.ts';
import { emptyRoom, type Station, station, wait } from '../kit/station.ts';
import { labelBeats } from './room4.labels.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export const ROOM4_MARKERS = [
    'camera.rest',
    'focus.labels',
    'focus.counter',
    'clue.note',
    'pickable.desklamp',
    'display.lab0',
    'display.lab1',
    'display.lab2',
    'part.schoolbag',
    'part.suitcase',
    'door.room5',
    'clock.lost',
    'lamp.desk',
    ...[1, 2, 3, 4].map((k) => `lamp.L${k}`),
] as const;

const LOOK = {
    exposure: 1.15,
    background: '#050606',
    fog: ['#0a0c0b', 0.03] as const,
    glow: 1.9,
    bulb: 2.2,
    frightAfter: 30,
    /* Felix: beside the door to the platform, at the edge of the light */
    felix: [2.45, -4.75, -0.2] as const,
};

/* a small paper tag beside a label: the number repair() returned, in red pencil (crossed out when wrong) */
interface Tag {
    mesh: Three;
    show(n: number | null, wrong: boolean): void;
    hide(): void;
}

function tag(row: DisplayRow): Tag {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.62, 0.62, 0.62) });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.075), mat);
    const a = row.cellCentre(row.count - 2);
    const b = row.cellCentre(row.count - 1);
    const along = b.clone().sub(a);
    const at = b.clone().addScaledVector(along, 1.7);
    const n = row.marker.props.normal as number[] | undefined;
    const normal = new THREE.Vector3(n?.[0] ?? 0, n?.[1] ?? 0, n?.[2] ?? 1).normalize();
    mesh.position.copy(at).addScaledVector(normal, 0.006);
    mesh.lookAt(mesh.position.clone().add(normal));
    mesh.rotateZ(-0.12);
    mesh.visible = false;
    return {
        mesh,
        show(count, wrong) {
            paper(g, 128, 128, '#e8dcbc', 5);
            text(g, count === null ? '?' : String(count), 64, 66, 84, { font: HAND, color: '#a3241c' });
            if (wrong) {
                g.strokeStyle = '#a3241c';
                g.lineWidth = 7;
                g.beginPath();
                g.moveTo(22, 104);
                g.lineTo(106, 26);
                g.stroke();
            }
            tex.needsUpdate = true;
            mesh.visible = true;
        },
        hide() {
            mesh.visible = false;
        },
    };
}

export interface Room4Built extends BuiltRoom {
    station: Station | null;
    data: Floor4Data;
    labels: DisplayRow[];
    qa: {
        state(): { labels: string[]; tags: string[]; lamp: number; clue: boolean; bag: number; fright: string };
        fright(): Promise<void>;
        ink(): Promise<void>;
        lamp(): Promise<void>;
        clue(): Promise<void>;
        felix(hold?: number): Promise<void>;
        /* his things on the counter and the floor (kit/belongings.ts) */
        belongings: Belongings['qa'];
    };
}

function build(ctx: SceneContext, d: Floor4Data): Room4Built {
    /* room 4 played from scratch: a suitcase flag from an earlier run is dropped (kit/belongings.ts) */
    freshSuitcase(4);
    if (!hasBakedRoom('room4')) return { ...emptyRoom(), data: d, labels: [] } as unknown as Room4Built;
    const st = station(ctx, {
        name: 'room4',
        markers: ROOM4_MARKERS,
        look: LOOK,
        device: 'labels',
        /* closer than the marker: the three labels fill the short, wide view of the compact layout */
        deviceShot: { camera: { x: -1.12, y: 1.3, z: -2.05 }, look: { x: -1.3, y: 1.22, z: -4.95 }, fov: 30 },
        door: 'room5',
        clock: 'lost',
        felix: LOOK.felix,
        frightAfter: LOOK.frightAfter,
        tier: 4,
        spots: [
            [-3.6, -0.8],
            [3.8, -1.4],
            [2.45, -4.75, -0.2],
            [-3.7, -4.2],
        ],
    });
    const { room } = st;
    const labels = [0, 1, 2].map((k) => displayRow(room, `lab${k}`));
    const tags = labels.map((l) => tag(l));
    for (const t of tags) room.group.add(t.mesh);
    const rest = () => {
        d.room4.tests.forEach((t, k) => {
            labels[k]?.set(t.smudged);
        });
        for (const t of tags) t.hide();
    };
    rest();

    /* the desk lamp: click it and it slides aside, showing the note under it */
    const lm = room.markers.require('pickable', 'desklamp');
    const lamp = room.node(String(lm.props.node)) as Three;
    const lampAt = lamp.position.clone();
    const moveTo = lm.props.move_to as number[];
    let lampMoved = false;
    const moveLamp = async (duration = 0.9) => {
        if (lampMoved) return;
        lampMoved = true;
        sound('clank', { volume: 0.25, rate: 1.4 });
        await gsap
            .timeline()
            .to(lamp.position, { y: lampAt.y + 0.03, duration: duration * 0.25, ease: 'power1.out' })
            .to(lamp.position, {
                x: (moveTo[0] as number) - (lm.position.x - lampAt.x),
                z: (moveTo[2] as number) - (lm.position.z - lampAt.z),
                duration: duration * 0.55,
                ease: 'power2.inOut',
            })
            .to(lamp.position, { y: lampAt.y, duration: duration * 0.2, ease: 'power1.in' });
    };

    const F = d.room4.fix;
    const note = clue(st.stage, st.lens, room, 'note', {
        px: 600,
        /* decoration now: the task box says the value, so it never glows and writes nothing */
        found: true,
        nudgeAfter: 0,
        tint: 0.62,
        unlit: true,
        focus: { camera: { x: 0.83, y: 1.42, z: -2.55 }, look: { x: 0.83, y: 1.0, z: -2.85 }, fov: 30 },
        blocked: () => !lampMoved,
        draw: (g, w, h) => {
            paper(g, w, h, '#f1ead6', 4);
            text(g, '失物招领 · 留言', w / 2, h * 0.14, h * 0.1, { font: SANS, color: '#4a4036', maxW: w * 0.9 });
            text(g, `墨点下面都是 ${F}`, w / 2, h * 0.42, h * 0.22, { font: HAND, color: '#1b2350', maxW: w * 0.9 });
            text(g, `every smudge was ${F}`, w / 2, h * 0.66, h * 0.12, {
                font: 'Georgia,serif',
                weight: 'italic 400',
                color: '#1b2350',
                maxW: w * 0.88,
            });
            text(g, '— 管理员', w * 0.72, h * 0.86, h * 0.09, { font: HAND, color: '#3a3a52' });
        },
    });
    st.frames.push((dt) => note.frame(dt));
    const lampHit = new THREE.Mesh(
        new THREE.BoxGeometry(Number(lm.props.w) || 0.25, Number(lm.props.h) || 0.45, 0.25),
        new THREE.MeshBasicMaterial({ visible: false }),
    );
    lampHit.position.set(lm.position.x - lampAt.x, lm.position.y - lampAt.y, lm.position.z - lampAt.z);
    lamp.add(lampHit);
    lampHit.userData.glintOnce = true; /* it slides aside once: then it stops glinting (kit/glint.ts) */
    st.pickables.push(
        { object: lampHit, react: () => moveLamp() },
        note.pickable,
        ...labels.map((l) => ({
            object: l.mesh,
            react: async () => {
                const look = st.lens.focus({ ...st.device }, 3);
                void inkRuns();
                await look;
            },
        })),
    );

    /* his photograph, thermos and open suitcase (kit/dress.ts placed them): close-ups, the flashback, the flag */
    const things = belongings(st);

    /* the school bag on the top shelf, and the suitcase of the fright */
    const bm = room.markers.require('part', 'schoolbag');
    const bag = room.node(String(bm.props.node)) as Three;
    const bagAt = bag.position.clone();
    const bagTo = bm.props.slide_to as number[];
    const fm = room.markers.require('part', 'suitcase');
    const suitcase = room.node(String(fm.props.node)) as Three;
    const fallTo = fm.props.fall_to as number[];

    /* the school cap found in the suitcase: a small dark cap with a short peak */
    const cap = new THREE.Group();
    const capMat = new THREE.MeshBasicMaterial({ color: '#1a1f2a' });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.06, 16), capMat);
    crown.position.y = 0.03;
    const peak = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.006, 16, 1, false, -Math.PI / 2, Math.PI),
        capMat,
    );
    peak.scale.set(1, 1, 0.8);
    peak.position.set(0, 0.006, 0.07);
    cap.add(crown, peak);
    cap.position.set((fallTo[0] as number) + 0.32, 0.005, (fallTo[2] as number) + 0.18);
    cap.rotation.y = 0.6;
    cap.visible = false;
    room.group.add(cap);

    const fright = async () => {
        await gsap
            .timeline()
            .to(suitcase.rotation, { z: 0.08, duration: 0.12, yoyo: true, repeat: 3 })
            .to(suitcase.position, { z: '+=0.25', duration: 0.25, ease: 'power1.in' });
        sound('creakFar', { volume: 0.3 });
        await gsap.to(suitcase.position, {
            x: fallTo[0] as number,
            y: (fallTo[1] as number) + 0.1,
            z: fallTo[2] as number,
            duration: 0.55,
            ease: 'power2.in',
        });
        gsap.to(suitcase.rotation, { z: 0.35, x: -0.2, duration: 0.2 });
        sound('thud', { volume: 0.8 });
        st.stage.shake(0.25);
        if (!st.fright.live()) return;
        await wait(0.6);
        cap.visible = true;
        sound('latch', { volume: 0.4, rate: 0.8 });
    };
    st.fright.set(fright);

    /* lean in to read the labels, and as you look the ink runs: every label spells his name for a moment, then dries
       back into the old smudges (once a visit, 惊吓 on, never while code runs, not in the first seconds here) */
    let inRoom = 0;
    let inkDone = false;
    st.frames.push((dt) => {
        inRoom += dt;
    });
    const inkRuns = async (forced = false) => {
        if (!forced && (inkDone || !scaresOn() || codeRunning() || inRoom < 20)) return;
        inkDone = true;
        const before = labels.map((l) => l.text);
        await wait(1.3);
        if (!forced && (!st.stage.home || codeRunning())) return;
        const NAME = 'FELIX';
        for (let c = 0; c < Math.max(...labels.map((l) => l.count)); c++) {
            if (codeRunning()) return; /* play() owns the labels now (it set them back first) */
            labels.forEach((l) => {
                if (c < l.count) l.show(c, NAME[c] ?? ' ');
            });
            sound('page', { volume: 0.12, rate: 1.6 });
            await wait(0.08);
        }
        spook.thump({ volume: 0.45 });
        /* and the view is drawn in to the middle one, as if someone leaned you towards it */
        const mid = labels[1];
        if (mid && !codeRunning()) {
            const c = mid.cellCentre(Math.floor(mid.count / 2));
            st.fx.lean(0.4, 1.2);
            await st.lens.focus(
                {
                    camera: { x: c.x + 0.1, y: c.y + 0.06, z: c.z + 0.85 },
                    look: { x: c.x, y: c.y - 0.01, z: c.z },
                    fov: 24,
                },
                undefined,
                1.4,
            );
        }
        await wait(1.4);
        st.fx.lean(0, 1);
        if (codeRunning()) return;
        st.lens.focus({ ...st.device }, 3, 0.8);
        labels.forEach((l, k) => {
            l.set(before[k] ?? '');
        });
    };
    /* the old speaker in the ceiling crackles, a voice half read backwards under it, and then, softly, his name */
    st.frights.push({
        id: 'pa',
        tier: 4,
        after: 22,
        weight: 1.4,
        async run(ctl) {
            samples.hush(0.4, 0.6);
            ctl.undo(() => samples.hush(1, 1.5));
            spook.crackle({ seconds: 2.2, volume: 1 });
            spook.backwards(SAMPLE.broken, { volume: 0.6, length: 1.8, delay: 0.2 });
            if (!(await ctl.wait(2.1))) return;
            subtitle({ zh: '（广播里沙沙作响）……菲利克斯……', en: '(the PA crackles) …Felix…' }, { hold: 3 });
            sfx.say('菲利克斯……');
            spook.crackle({ seconds: 0.8, volume: 0.6, delay: 1.6 });
            await ctl.wait(3.4);
        },
    });
    st.onStop(() => {
        gsap.killTweensOf(lamp.position);
        gsap.killTweensOf(bag.position);
        gsap.killTweensOf(suitcase.position);
        gsap.killTweensOf(suitcase.rotation);
    });

    return st.built({
        station: st,
        data: d,
        labels,
        tags,
        rest,
        slideBag: async () => {
            sound('creakFar', { volume: 0.3, rate: 1.3 });
            await gsap.to(bag.position, {
                x: bagTo[0] as number,
                y: bagTo[1] as number,
                z: bagTo[2] as number,
                duration: 2.2,
                ease: 'power2.inOut',
            });
            sound('thud', { volume: 0.35 });
        },
        qa: {
            state: () => ({
                labels: labels.map((l) => l.text),
                tags: tags.map((t) => (t.mesh.visible ? 'shown' : '')),
                lamp: +lamp.position.x.toFixed(3),
                clue: note.found,
                bag: +bag.position.distanceTo(bagAt).toFixed(3),
                fright: st.fright.state,
            }),
            fright: () => st.fright.run(),
            ink: () => inkRuns(true),
            lamp: () => moveLamp(),
            clue: async () => {
                await moveLamp();
                await note.read();
            },
            felix: (hold = 30) => st.felix.show(hold),
            belongings: things.qa,
        },
    }) as Room4Built;
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room4Built & { tags: Tag[]; rest(): void; slideBag(): Promise<void> };
    const st = r.station;
    if (!st) return;
    await st.settle();
    r.rest();
    await wait(0.3);
    const beats = labelBeats(result, r.data.room4.tests);
    for (const beat of beats) {
        /* its line in OUTPUT as the label starts to change */
        ctx.reveal(beat.row);
        const label = r.labels[beat.row];
        const t = r.tags[beat.row];
        if (!label || !t) continue;
        /* close in on this label, so its letters read in the short, wide view */
        const c = label.cellCentre(Math.floor(label.count / 2));
        await st.lens.focus(
            {
                camera: { x: c.x + 0.12, y: c.y + 0.08, z: c.z + 0.95 },
                look: { x: c.x, y: c.y - 0.02, z: c.z },
                fov: 24,
            },
            undefined,
            0.7,
        );
        if (beat.shows !== null) {
            for (const k of beat.changed) {
                label.show(k, beat.shows[k] ?? ' ');
                sound('page', { volume: 0.18, rate: 1.6 });
                await wait(0.32);
            }
            /* letters past the old end (the label lost its '\0') */
            for (let k = beat.from.length; k < Math.min(label.count, beat.shows.length); k++)
                label.show(k, beat.shows[k] ?? ' ');
        }
        await wait(0.25);
        t.show(beat.count, !beat.good);
        sound('page', { volume: 0.3 });
        await wait(0.45);
        if (beat.good && !beat.finale) continue;
        if (beat.finale) {
            st.lights.calm(12);
            await wait(0.5);
            await st.lens.focus(st.device, undefined, 0.9);
            await r.slideBag();
            subtitle({ zh: '……一个小书包。是他的。', en: '…a small school bag. His.' }, { hold: 3 });
            await wait(2.6);
            await st.openDoor();
            return;
        }
        sfx.buzz({ volume: 0.6 });
        await st.lights.dip();
        await wait(0.5);
        return;
    }
}

export const room4Scene: RoomScene<Floor4Data> = {
    markers: ROOM4_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
};
