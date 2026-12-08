/* Floor 4 · Room 2  -  the ticket window (the scene half of the room contract; the check is room2.logic.ts).

   At rest: the ticket hall at 23:59, three windows, the middle one with its brass grille and a desk lamp on behind
   it, nobody there. The rate card taped behind the grille (clue.ratecard) shows this PC's price per letter; click it
   to read it close up (it glows now and then until found). The door to room 3 is shut.
   play(): the printer prints a ticket per test, the station name letter by letter, then the fare (ticket.beats).
   Good tickets slide out and back. Wrong: the fare it charged, the printer jams (or the name runs off the ticket when
   the loop never stops), the lights falter. Right: the first ticket clicks out and slides towards you, then the
   door shot. Fright: the window's shutter drops by itself; behind it the printer runs; it rises on a blank ticket. */
import { gsap } from 'gsap';
import { hasBakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';
import { clue, HAND, paper, SANS, text } from '../kit/clue.ts';
import { displayRow } from '../kit/display.ts';
import { isFound, jotRoom, markFound } from '../kit/notebook.ts';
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
    };
}

function build(ctx: SceneContext, d: Floor4Data): Room2Built {
    if (!hasBakedRoom('room2')) return { ...emptyRoom(), data: d } as Room2Built;
    const st = station(ctx, {
        name: 'room2',
        markers: ROOM2_MARKERS,
        look: LOOK,
        device: 'window',
        /* lower than the marker's: the counter where the ticket comes out, the grille and the rate card above it */
        deviceShot: { camera: { x: 0, y: 1.24, z: -4.92 }, look: { x: 0, y: 0.96, z: -5.34 }, fov: 28 },
        door: 'room3',
        clock: 'tickets',
        felix: LOOK.felix,
        frightAfter: LOOK.frightAfter,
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
    ticket.visible = false;

    /* the shutter of the window (up at rest) */
    const sm = room.markers.require('part', 'shutter');
    const shutter = room.node(String(sm.props.node)) as Three;
    const shutterUp = shutter.position.y;
    const shutterDown = shutterUp + Number(sm.props.down);

    const P = d.room2.price;
    const card = clue(st.stage, st.lens, room, 'ratecard', {
        px: 600,
        found: isFound(2),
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
        onFound: () => {
            markFound(2);
            jotRoom(2, d);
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

    const fright = async () => {
        sound('clank', { volume: 0.6 });
        await gsap.to(shutter.position, { y: shutterDown, duration: 0.35, ease: 'bounce.out' });
        sound('thud', { volume: 0.4 });
        if (!st.fright.live()) return;
        await wait(1.6);
        sfx.printer({ volume: 0.45, seconds: 0.9 });
        ticket.position.set(inside.x, inside.y, inside.z);
        name.set('');
        fare.set('');
        ticket.visible = true;
        await wait(1.4);
        await gsap.to(shutter.position, { y: shutterUp, duration: 2.6, ease: 'power1.inOut' });
        if (!st.fright.live()) return;
        await slide(out, 1.1, 'power1.out');
    };
    st.fright.set(fright);
    st.onStop(() => {
        gsap.killTweensOf(shutter.position);
        gsap.killTweensOf(ticket.position);
        gsap.killTweensOf(ticket.scale);
    });

    const built = st.built({
        station: st,
        data: d,
        print,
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
        },
    }) as Room2Built;
    return built;
}

interface Room2Play extends Room2Built {
    print(name: string, fare: string, quick?: boolean): Promise<void>;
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
            await r.slide('out', 1.3);
            st.lights.calm(12);
            sfx.chime({ volume: 0.55 });
            subtitle(
                { zh: '……一张去往远方的票。', en: '…a ticket for somewhere far away.' },
                { delay: 0.4, hold: 3.2 },
            );
            await wait(2.6);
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
        /* wrong: the printer jams on the ticket it printed */
        await r.slide('out', 0.7);
        await wait(0.3);
        sfx.buzz({ volume: 0.7 });
        await st.lights.dip();
        if (beat.ranOff) subtitle({ zh: '打印机停不下来……', en: 'The printer will not stop…' }, { hold: 2.6 });
        await wait(0.6);
        return;
    }
}

export const room2Scene: RoomScene<Floor4Data> = {
    markers: ROOM2_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
};
