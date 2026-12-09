/* Floor 4 · Room 2  -  the ticket window (the scene half of the room contract; the check is room2.logic.ts).

   At rest: the ticket hall at 23:59, three windows, the middle one with its brass grille and a desk lamp on behind
   it, nobody there. The rate card taped behind the grille (clue.ratecard) shows this PC's price per letter; click it
   to read it close up. It is decoration now (the task box says the price): it never glows. The door to room 3 is shut.
   play(): the printer prints a ticket per test, the station name letter by letter, then the fare (ticket.beats).
   Good tickets slide out and back. Wrong: a close look at the fare it charged, then the printer jams (or the name
   runs off the ticket when the loop never stops), the lights falter. Right: the first ticket clicks out and slides
   towards you, the camera leans over it (ticketShot: the ticket fills most of the 3D window, so the name and the fare read at 1280x720), then
   the door shot. The printed letters are drawn darker than the atlas (inkier(): thin dot-matrix strokes would go grey
   at this size); on the pink card picture only their ink is printed, multiplied onto the card. Frights: the window's shutter drops by itself, the printer runs behind it, and it rises on a ticket for FELIX;
   knocks from inside the dark window; lean in to the rate card and a small hand fogs onto its glass. */
import { gsap } from 'gsap';
import * as THREE from 'three';
import { hasBakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';
import { texture } from '../kit/art.ts';
import { clue, HAND, paper, SANS, text } from '../kit/clue.ts';
import { displayRow } from '../kit/display.ts';
import type { Ctl } from '../kit/dread.ts';
import { handprint } from '../kit/handprint.ts';
import { SAMPLE } from '../kit/sampleNames.ts';
import { codeRunning, scaresOn } from '../kit/scares.ts';
import * as sfx from '../kit/sound.ts';
import { emptyRoom, type Station, station, wait } from '../kit/station.ts';
import { ticketBeats } from './room2.ticket.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

export const ROOM2_MARKERS = [
    'camera.rest',
    'focus.window',
    'clue.ratecard',
    'display.ticket_name',
    'display.ticket_fare',
    'part.ticket',
    'part.shutter',
    'door.room3',
    'clock.tickets',
    'lamp.desk',
    ...[1, 2, 3, 4].map((k) => `lamp.L${k}`),
] as const;

const LOOK = {
    exposure: 1.15,
    background: '#050606',
    fog: ['#0a0c0b', 0.03] as const,
    glow: 1.9,
    bulb: 2.4,
    frightAfter: 30,
    /* the hand print on the rate card's glass, just in front of the card (seen from its close-up) */
    handAt: { x: 0.31, y: 1.175, z: -5.535 },
    /* Felix: by the bench on the left, under the dark end of the hall */
    felix: [-3.7, -4.3, 0.5] as const,
};

export interface Room2Built extends BuiltRoom {
    station: Station | null;
    data: Floor4Data;
    qa: {
        state(): { name: string; fare: string; ticket: number; shutter: number; clue: boolean; fright: string };
        fright(): Promise<void>;
        clue(): Promise<void>;
        felix(hold?: number): Promise<void>;
        /* the printed ticket out on the counter, and the close-up on it (the screenshots) */
        ticket(nm: string, fr: string, hold?: number): Promise<void>;
    };
}

function build(ctx: SceneContext, d: Floor4Data): Room2Built {
    if (!hasBakedRoom('room2')) return { ...emptyRoom(), data: d } as Room2Built;
    const st = station(ctx, {
        name: 'room2',
        prefetch: [SAMPLE.printer],
        markers: ROOM2_MARKERS,
        look: LOOK,
        device: 'window',
        /* lower than the marker's: the counter where the ticket comes out, the grille and the rate card above it */
        deviceShot: { camera: { x: 0, y: 1.24, z: -4.92 }, look: { x: 0, y: 0.96, z: -5.34 }, fov: 28 },
        door: 'room3',
        clock: 'tickets',
        felix: LOOK.felix,
        frightAfter: LOOK.frightAfter,
        tier: 2,
        spots: [
            [-3.9, -0.4],
            [3.8, -0.9],
            [-3.7, -4.3, 0.5],
            [-4.4, -2.2],
        ],
    });
    const { room } = st;

    /* the ticket: inside the window at rest, slides out to the counter */
    const tm = room.markers.require('part', 'ticket');
    const ticket = room.node(String(tm.props.node)) as Three;
    const inside = { x: ticket.position.x, y: ticket.position.y, z: ticket.position.z };
    const to = tm.props.to as number[];
    /* a little further out than the marker's, and shown larger, so the printed letters can be read */
    const out = { x: to[0] as number, y: to[1] as number, z: (to[2] as number) + 0.08 };
    const BIG = 1.5;
    const name = displayRow(room, 'ticket_name');
    const fare = displayRow(room, 'ticket_fare');
    name.set('');
    fare.set('');
    /* the card is the pink hard-card ticket of the art (kit/art.ts), under the printed rows */
    const cardMesh = room.node('ticket_card') as Three;
    const cardMap = texture('ticket-zhengzhou');
    if (cardMesh?.material && cardMap) {
        const m = cardMesh.material.clone();
        const k = Number(m.userData.light ?? 1);
        m.map = cardMap;
        m.color = new THREE.Color(1, 1, 1).multiplyScalar(Math.min(1, k * 1.05));
        m.alphaTest = 0.4;
        cardMesh.material = m;
    }
    inkier([name.mesh, fare.mesh], !!(cardMesh?.material && cardMap));
    ticket.visible = false;

    /* the shutter of the window (up at rest) */
    const sm = room.markers.require('part', 'shutter');
    const shutter = room.node(String(sm.props.node)) as Three;
    const shutterUp = shutter.position.y;
    const shutterDown = shutterUp + Number(sm.props.down);

    const P = d.room2.price;
    const card = clue(st.stage, st.lens, room, 'ratecard', {
        px: 600,
        /* decoration now: the task box says the value, so it never glows and writes nothing */
        found: true,
        nudgeAfter: 0,
        onRead: () => void closeHand(),
        /* lean in behind the brass bars (from in front of them, a bar crosses the price) */
        focus: { camera: { x: 0.33, y: 1.17, z: -5.445 }, look: { x: 0.33, y: 1.17, z: -5.558 }, fov: 58 },
        draw: (g, w, h) => {
            paper(g, w, h, '#efe7cf', 2);
            g.fillStyle = '#7a1f1a';
            g.fillRect(w * 0.06, h * 0.07, w * 0.88, h * 0.2);
            text(g, '票价 · FARE', w / 2, h * 0.17, h * 0.13, { font: SANS, color: '#f4ead2', maxW: w * 0.84 });
            text(g, `每个字母 ¥${P}`, w / 2, h * 0.47, h * 0.2, { font: HAND, color: '#1c1a2a', maxW: w * 0.88 });
            text(g, `${P} yuan per letter`, w / 2, h * 0.68, h * 0.11, {
                font: 'Georgia,serif',
                weight: 'italic 400',
                color: '#2a2630',
                maxW: w * 0.86,
            });
            text(g, '2 号窗口 · WINDOW 2', w / 2, h * 0.86, h * 0.085, {
                font: SANS,
                weight: '400',
                color: '#3d3528',
                maxW: w * 0.86,
            });
        },
    });
    st.frames.push((dt) => card.frame(dt));
    st.pickables.push(card.pickable, {
        object: ticket,
        react: async () => {
            await st.lens.focus({ ...st.device }, 3);
        },
    });

    /* the ticket moves */
    const slide = (where: { x: number; y: number; z: number }, duration: number, ease = 'power2.out') => {
        const k = where === out ? BIG : 1;
        gsap.to(ticket.scale, { x: k, y: k, z: k, duration, ease });
        return gsap.to(ticket.position, { ...where, duration, ease });
    };
    const print = async (nameText: string, fareText: string, quick = false) => {
        gsap.killTweensOf(ticket.position);
        gsap.killTweensOf(ticket.scale);
        ticket.position.set(inside.x, inside.y, inside.z);
        ticket.scale.setScalar(1);
        ticket.visible = true;
        name.set('');
        fare.set('');
        sfx.printer({ volume: 0.8, seconds: quick ? 0.6 : 1.1 });
        const step = quick ? 0.04 : 0.09;
        for (let k = 0; k < name.count; k++) {
            name.show(k, nameText[k] ?? ' ');
            if (nameText[k] && nameText[k] !== ' ') await wait(step);
        }
        await wait(step * 2);
        for (let k = 0; k < fare.count; k++) {
            fare.show(k, fareText[k] ?? ' ');
            await wait(step);
        }
    };

    /* the room's fright: the shutter drops by itself; behind it the printer runs; it rises, and a ticket slides out
       to you with his name on it, no fare; it lies there a moment, and slides back in */
    const fright = async (ctl: Ctl) => {
        ctl.undo(() => {
            gsap.killTweensOf(shutter.position);
            gsap.killTweensOf(ticket.position);
            gsap.killTweensOf(ticket.scale);
            shutter.position.y = shutterUp;
            ticket.visible = false;
            name.set('');
            fare.set('');
        });
        sound('clank', { volume: 0.6 });
        await gsap.to(shutter.position, { y: shutterDown, duration: 0.35, ease: 'bounce.out' });
        sound('thud', { volume: 0.4 });
        if (!(await ctl.wait(1.6))) return;
        await print('FELIX', '', true);
        if (!(await ctl.wait(1.2))) return;
        await gsap.to(shutter.position, { y: shutterUp, duration: 2.6, ease: 'power1.inOut' });
        if (!ctl.alive()) return;
        await slide(out, 1.1, 'power1.out');
        if (!(await ctl.wait(4.5))) return;
        sound('squeak', { volume: 0.25, rate: 0.7 });
        await slide(inside, 0.9, 'power2.in');
        ticket.visible = false;
    };
    st.fright.set(fright);

    /* knocking from inside the dark window, three soft knocks, and a finger drawn slowly down its glass */
    st.frights.push({
        id: 'knock',
        tier: 2,
        after: 24,
        weight: 1.4,
        async run(ctl) {
            for (const [dt, v] of [
                [0, 0.32],
                [0.42, 0.28],
                [0.36, 0.36],
            ] as const) {
                if (!(await ctl.wait(dt))) return;
                sound('thud', { volume: v, rate: 1.7 });
            }
            if (!(await ctl.wait(1.6))) return;
            sound('squeak', { volume: 0.22, rate: 0.55 });
            await ctl.wait(2);
        },
    });

    /* lean in to read the rate card, and a small hand fogs onto the glass in front of it, and a breath: once a visit,
       惊吓 on only, never while code runs, not in the first seconds in the room */
    const hand = handprint(room.group, LOOK.handAt, { size: 0.075 });
    let inRoom = 0;
    let handDone = false;
    st.frames.push((dt) => {
        inRoom += dt;
    });
    const closeHand = async () => {
        if (handDone || !scaresOn() || codeRunning() || inRoom < 20) return;
        handDone = true;
        await wait(1.1);
        if (!st.stage.home || codeRunning()) return;
        sound('whisper', { volume: 0.22, rate: 0.6 });
        await hand.appear(1.3);
        sound('squeak', { volume: 0.16, rate: 1.5 });
        await wait(2.2);
        await hand.fade(2.5);
    };
    st.onStop(() => {
        hand.clear();
        gsap.killTweensOf(shutter.position);
        gsap.killTweensOf(ticket.position);
        gsap.killTweensOf(ticket.scale);
    });

    /* the close-up of the ticket on the counter: from above and a little in front, the ticket across most of the view */
    const ticketShot = () => {
        ticket.updateWorldMatrix(true, true);
        const box = new THREE.Box3().setFromObject(ticket);
        const c = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const fov = 30;
        const aspect = Math.max(1, st.stage.camera?.aspect ?? 2);
        const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
        /* the ticket's width at 80 % of the view's width */
        const dist = Math.max(size.x, 0.12) / 0.8 / (2 * Math.tan(hfov / 2));
        return {
            camera: { x: c.x, y: c.y + dist * 0.86, z: c.z + dist * 0.5 },
            look: { x: c.x, y: c.y, z: c.z + 0.012 } /* a little low: the subtitle bar takes the bottom */,
            fov,
        };
    };

    const built = st.built({
        station: st,
        data: d,
        print,
        closeUp: (hold: number) => st.lens.focus(ticketShot(), hold, 0.8),
        slide: (where: 'in' | 'out', duration: number) => slide(where === 'in' ? inside : out, duration),
        shutterUp: () => gsap.to(shutter.position, { y: shutterUp, duration: 0.5 }),
        qa: {
            state: () => ({
                name: name.text,
                fare: fare.text,
                ticket: +ticket.position.z.toFixed(3),
                shutter: +shutter.position.y.toFixed(3),
                clue: card.found,
                fright: st.fright.state,
            }),
            fright: () => st.fright.run(),
            clue: () => card.read(),
            felix: (hold = 30) => st.felix.show(hold),
            ticket: async (nm: string, fr: string, hold = 4) => {
                ticket.visible = true;
                slide(out, 0.01);
                await wait(0.05);
                name.set(nm);
                fare.set(fr);
                await st.lens.focus(ticketShot(), hold, 0.4);
            },
        },
    }) as Room2Built;
    return built;
}

interface Room2Play extends Room2Built {
    print(name: string, fare: string, quick?: boolean): Promise<void>;
    closeUp(hold: number): Promise<void>;
    slide(where: 'in' | 'out', duration: number): Promise<void>;
    shutterUp(): Promise<void>;
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room2Play;
    const st = r.station;
    if (!st) return;
    await st.settle();
    await r.shutterUp();
    const beats = ticketBeats(result, r.data.room2.tests);
    for (const beat of beats) {
        /* its line in OUTPUT as the ticket prints (all of them when solved: only the first ticket prints) */
        if (beat.finale) for (let i = 0; i < result.steps.length; i++) ctx.reveal(i);
        else ctx.reveal(beat.step);
        await r.print(beat.name, beat.fare, beats.length > 1 && beat.good && !beat.finale);
        await wait(0.25);
        if (beat.finale) {
            /* right: the ticket clicks out and slides towards you */
            sound('click', { volume: 0.6 });
            await r.slide('out', 1.1);
            st.lights.calm(12);
            sfx.chime({ volume: 0.55 });
            /* lean over the ticket: the name and the fare it printed, large */
            await r.closeUp(2.6);
            subtitle(
                { zh: '……一张去往远方的票。', en: '…a ticket for somewhere far away.' },
                { delay: 0.2, hold: 2.6 },
            );
            await wait(2.8);
            await st.openDoor();
            return;
        }
        if (beat.good) {
            await r.slide('out', 0.5);
            sound('click', { volume: 0.35 });
            await wait(0.35);
            await r.slide('in', 0.35);
            continue;
        }
        /* wrong: the printer jams on the ticket it printed; a close look at what it charged */
        await r.slide('out', 0.7);
        await r.closeUp(1.4);
        await wait(0.9);
        sfx.buzz({ volume: 0.7 });
        await st.lights.dip();
        if (beat.ranOff) subtitle({ zh: '打印机停不下来……', en: 'The printer will not stop…' }, { hold: 2.6 });
        await wait(0.6);
        return;
    }
}

/* The printed letters, darker: the atlas's thin dot-matrix strokes go grey when filtered down, so anything darker than
   the card is pushed towards the ink (one cloned material for both rows of the ticket, nothing else changes). */
function inkier(meshes: Three[], onCard = false): void {
    const src = meshes[0]?.material;
    if (!src) return;
    const mat = src.clone();
    mat.onBeforeCompile = (shader: { fragmentShader: string }) => {
        shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            onCard
                ? /* only the ink, multiplied onto the card picture under it: the cell's paper is the card's own */
                  `#include <map_fragment>
            float f4ink = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / max(0.02, dot(diffuse, vec3(0.3, 0.59, 0.11)));
            diffuseColor.rgb = mix(vec3(0.07, 0.06, 0.09), vec3(1.0), smoothstep(0.12, 0.45, f4ink));`
                : `#include <map_fragment>
            float f4ink = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
            diffuseColor.rgb *= mix(0.22, 1.0, smoothstep(0.07, 0.24, f4ink));`,
        );
    };
    mat.customProgramCacheKey = () => (onCard ? 'f4-ticket-ink-card' : 'f4-ticket-ink');
    if (onCard) {
        mat.transparent = true;
        mat.premultipliedAlpha = true;
        mat.blending = THREE.MultiplyBlending;
        mat.depthWrite = false;
        mat.fog = false;
    }
    for (const m of meshes) m.material = mat;
}

export const room2Scene: RoomScene<Floor4Data> = {
    markers: ROOM2_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
};
