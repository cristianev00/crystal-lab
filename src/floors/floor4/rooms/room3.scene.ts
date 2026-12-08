/* Floor 4 · Room 3  -  the waiting room (the scene half of the room contract; the check is room3.logic.ts).

   At rest: rows of wooden benches, the timetable on the wall with this PC's three test names in its letter cells
   (the fourth row is Felix's own train, FEL…), the clock at 23:59, the door to room 4 shut. On the back of the bench on
   the right a child scratched one letter, with tally marks beside it (clue.scratch): turn to look (drag or →), click
   it to read it close up. It is decoration now (the task box says the letter): it never glows.
   play(): for each test, the letters the student's count_code counted light up on the timetable one by one
   (room3.timetable.ts). Wrong: the lit letters flicker out and the lights falter. Right: every row counts, a bench
   creaks as if someone has just stood up, the door shot.
   Frights: a child's whisper counts 一、二、三…, and a bench creaks as if someone sat down; the lights die bank by bank
   towards you, Felix a step nearer each time. */
import { hasBakedRoom } from '../../../engine/assets/bakedRoom.ts';
import { sound } from '../../../engine/audio/sound.ts';
import { subtitle } from '../../../engine/audio/subtitles.ts';
import type { BuiltRoom, CheckResult, PlayContext, RoomScene, SceneContext } from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';
import { clue } from '../kit/clue.ts';
import { type DisplayRow, displayRow } from '../kit/display.ts';
import * as sfx from '../kit/sound.ts';
import * as spook from '../kit/spook.ts';
import { emptyRoom, type Station, station, wait } from '../kit/station.ts';
import { timetableBeats } from './room3.timetable.ts';

export const ROOM3_MARKERS = [
    'camera.rest',
    'focus.timetable',
    'focus.bench',
    'clue.scratch',
    'display.tt0',
    'display.tt1',
    'display.tt2',
    'display.tt3',
    'door.room4',
    'clock.waiting',
    ...[1, 2, 3, 4, 5, 6].map((k) => `lamp.L${k}`),
] as const;

const LOOK = {
    exposure: 1.15,
    background: '#050606',
    fog: ['#0a0c0b', 0.028] as const,
    glow: 1.9,
    bulb: 2.4,
    frightAfter: 28,
    /* Felix: by the left pillar, beside the water boiler, at the edge of the light */
    felix: [-2.35, -3.4, 0.35] as const,
};

export interface Room3Built extends BuiltRoom {
    station: Station | null;
    data: Floor4Data;
    rows: DisplayRow[];
    qa: {
        state(): { rows: string[]; lit: string[]; clue: boolean; fright: string };
        fright(): Promise<void>;
        clue(): Promise<void>;
        felix(hold?: number): Promise<void>;
    };
}

/* the scratches: a letter cut into dark varnished wood, and a child's tally marks beside it */
function scratch(code: string) {
    return (g: CanvasRenderingContext2D, w: number, h: number) => {
        /* the bench's dark wood, with its grain */
        g.fillStyle = '#2a1710';
        g.fillRect(0, 0, w, h);
        for (let k = 0; k < 26; k++) {
            g.strokeStyle = `rgba(${k % 2 ? 70 : 20},${k % 2 ? 40 : 10},${k % 2 ? 24 : 6},0.5)`;
            g.lineWidth = 1 + (k % 3);
            g.beginPath();
            const y = (k / 26) * h + Math.sin(k * 3.1) * 3;
            g.moveTo(0, y);
            g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 2);
            g.stroke();
        }
        /* scratched: pale wood shows where the varnish is cut, with a dark edge under it */
        const cut = (draw: () => void) => {
            g.save();
            g.lineCap = 'round';
            g.lineJoin = 'round';
            g.strokeStyle = 'rgba(10,5,2,0.8)';
            g.lineWidth = h * 0.07;
            g.translate(1.5, 2);
            draw();
            g.restore();
            g.save();
            g.lineCap = 'round';
            g.lineJoin = 'round';
            g.strokeStyle = '#c9a77a';
            g.lineWidth = h * 0.05;
            draw();
            g.restore();
        };
        /* the letter, a little crooked */
        cut(() => {
            g.save();
            g.translate(w * 0.3, h * 0.52);
            g.rotate(-0.06);
            g.font = `700 ${h * 0.78}px "Arial Rounded MT Bold","Arial",sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.strokeText(code, 0, 0);
            g.restore();
        });
        /* tally marks: four strokes and one across (he counted) */
        cut(() => {
            g.beginPath();
            for (let k = 0; k < 4; k++) {
                const x = w * (0.5 + k * 0.07);
                g.moveTo(x, h * 0.25);
                g.lineTo(x + w * 0.01, h * 0.78);
            }
            g.moveTo(w * 0.47, h * 0.66);
            g.lineTo(w * 0.76, h * 0.34);
            g.stroke();
            g.beginPath();
            for (let k = 0; k < 2; k++) {
                const x = w * (0.82 + k * 0.07);
                g.moveTo(x, h * 0.25);
                g.lineTo(x - w * 0.01, h * 0.78);
            }
            g.stroke();
        });
    };
}

function build(ctx: SceneContext, d: Floor4Data): Room3Built {
    if (!hasBakedRoom('room3')) return { ...emptyRoom(), data: d, rows: [] } as unknown as Room3Built;
    const st = station(ctx, {
        name: 'room3',
        markers: ROOM3_MARKERS,
        look: LOOK,
        device: 'timetable',
        door: 'room4',
        clock: 'waiting',
        felix: LOOK.felix,
        frightAfter: LOOK.frightAfter,
        tier: 3,
        spots: [
            [-5.0, -0.5],
            [3.6, 1.3],
            [4.8, -2.6],
            [-2.35, -3.4, 0.35],
            [-5.2, -5.5],
        ],
    });
    const { room } = st;
    const rows = [0, 1, 2, 3].map((k) => displayRow(room, `tt${k}`));
    const rest = () => {
        d.room3.tests.forEach((name, k) => {
            rows[k]?.set(name);
        });
        rows[3]?.set('FEL');
        for (const r of rows) for (let k = 0; k < r.count; k++) r.light(k, false);
    };
    rest();

    const bench = room.shot('focus', 'bench');
    const card = clue(st.stage, st.lens, room, 'scratch', {
        px: 700,
        /* decoration now: the task box says the value, so it never glows and writes nothing */
        found: true,
        nudgeAfter: 0,
        draw: scratch(d.room3.code),
        focus: bench,
    });
    st.frames.push((dt) => card.frame(dt));
    st.pickables.push(card.pickable, {
        object: rows[0]?.mesh,
        react: async () => {
            await st.lens.focus({ ...st.device }, 3);
        },
    });

    const fright = async () => {
        const words = [
            ['一', 'one'],
            ['二', 'two'],
            ['三', 'three'],
        ];
        sound('whisper', { volume: 0.5, rate: 1.15 });
        for (let k = 0; k < words.length && st.fright.live(); k++) {
            const said = words.slice(0, k + 1);
            subtitle(
                { zh: `${said.map((w) => w[0]).join('、')}……`, en: `${said.map((w) => w[1]).join(', ')}…` },
                { hold: 2.2 },
            );
            await wait(1.3);
        }
        if (!st.fright.live()) return;
        await wait(0.8);
        sound('creak', { volume: 0.55, rate: 0.85 });
    };
    st.fright.set(fright);

    /* the lights die bank by bank down the waiting room towards you; each time the dark comes one bank nearer, Felix
       stands at its edge, one step closer; the last bank goes, a breath of black, and they all come back: nobody */
    const banks = [...new Set(st.tubes.map((l) => l.marker.position.z))]
        .sort((a, b) => a - b)
        .map((z) => st.tubes.filter((l) => l.marker.position.z === z));
    st.frights.push({
        id: 'banks',
        tier: 3,
        after: 40,
        weight: 1.8,
        watching: true,
        async run(ctl) {
            const { lights, field, felix: boy, fx } = st;
            ctl.undo(() => {
                for (const l of st.tubes) lights.set(l, 1);
                lights.shade(1);
                field.reset();
                fx.reset();
                boy.pop(0);
                boy.pale(0);
            });
            const cam = st.stage.camera.position;
            field.shade({ dir: [0, -1], front: 30, soft: 1.6, k: 0.9 });
            for (let i = 0; i < banks.length; i++) {
                const bank = banks[i] as typeof st.tubes;
                const z = (bank[0]?.marker.position.z ?? 0) as number;
                lights.stutter('drop');
                for (const l of bank) lights.set(l, 0);
                sfx.buzz({ volume: 0.5 });
                sound('clank', { volume: 0.25, rate: 0.6 });
                /* the dark reaches just past this bank (dot(xz, (0,-1)) = -z) */
                field.shade({ front: -(z + 1.4) });
                lights.shade(1 - (i + 1) * 0.28);
                const next = banks[i + 1];
                if (next) {
                    const nz = (next[0]?.marker.position.z ?? 0) as number;
                    const x = -0.9 + i * 0.35;
                    const fz = (z + nz) / 2;
                    boy.group.position.set(x, 0, fz);
                    boy.group.rotation.y = Math.atan2(cam.x - x, cam.z - fz);
                    boy.pop(1);
                    /* the dark is too deep for a shadow to show in: he is pale here */
                    boy.pale(0.5);
                    spook.thump({ volume: 0.5 + i * 0.25 });
                    fx.lean(0.25 + i * 0.25, 1.4);
                }
                if (!(await ctl.wait(2.2))) return;
                boy.pop(0);
            }
            fx.dark(0.6, 0.3);
            if (!(await ctl.wait(1.4))) return;
            spook.steps({ side: Math.random() < 0.5 ? -1 : 1, volume: 0.6 });
            if (!(await ctl.wait(1.2))) return;
            for (const l of st.tubes) lights.set(l, 1);
            lights.shade(1);
            field.shade({ k: 0 });
            lights.stutter('strike');
            fx.dark(0, 0.4);
            fx.lean(0, 1.5);
            await ctl.wait(2);
        },
    });

    return st.built({
        station: st,
        data: d,
        rows,
        rest,
        qa: {
            state: () => ({
                rows: rows.map((r) => r.text),
                lit: rows.map((r) => r.litCells.map((l) => (l ? '#' : '.')).join('')),
                clue: card.found,
                fright: st.fright.state,
            }),
            fright: () => st.fright.run(),
            clue: () => card.read(),
            felix: (hold = 30) => st.felix.show(hold),
        },
    }) as Room3Built;
}

async function play(result: CheckResult, built: BuiltRoom, ctx: PlayContext): Promise<void> {
    const r = built as Room3Built & { rest(): void };
    const st = r.station;
    if (!st) return;
    await st.settle();
    r.rest();
    await wait(0.3);
    const beats = timetableBeats(result, r.data.room3.tests, r.data.room3.code);
    for (const beat of beats) {
        /* its line in OUTPUT as the row starts counting */
        ctx.reveal(beat.row);
        const row = r.rows[beat.row];
        if (!row) continue;
        for (const k of beat.cells) {
            row.light(k, true);
            sfx.clack({ volume: 0.35 });
            await wait(beat.cells.length > 5 ? 0.16 : 0.3);
        }
        await wait(0.4);
        if (beat.good && !beat.finale) continue;
        if (beat.finale) {
            st.lights.calm(12);
            await wait(0.6);
            sound('creak', { volume: 0.55 });
            subtitle({ zh: '（长椅轻轻响了一声）', en: '(a bench creaks softly)' }, { hold: 2.4 });
            await wait(2.2);
            await st.openDoor();
            return;
        }
        /* wrong: the counted letters flicker out, the lights falter */
        for (let n = 0; n < 3; n++) {
            for (const k of beat.cells) row.light(k, n % 2 === 1);
            await wait(0.09);
        }
        for (const k of beat.cells) row.light(k, false);
        if (beat.over) sfx.buzz({ volume: 0.7 });
        await st.lights.dip();
        await wait(0.5);
        return;
    }
}

export const room3Scene: RoomScene<Floor4Data> = {
    markers: ROOM3_MARKERS,
    build: (ctx, d) => build(ctx, d),
    play,
};
