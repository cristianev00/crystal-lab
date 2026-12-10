/* lineage.ts  -  room 3's 世系图, the long scroll on the side wall (display.scroll, which is also the hidden clue's face
   clue.scroll): the 孟 family's generations as names joined by lines, drawn per PC from room3.logic scrollNames.
   - the elders (born before 1885) in the top row, joined by a bar; a line down to the 怀 generation (the father and
     his brothers), each joined to the bar under the elders
   - at the bottom, in fresh, darker ink, 孟乐安, newly added and not yet joined to anyone; beside him, small, the note
     父 · 第 X 号 (room3.logic scrollNote): the clue
   - the red thread (play): from 孟乐安 up to a name; it can glow there (the father, solved), fall slack (find gave up:
     NULL), or burn away (the wrong man). The name it reaches can glow gold.
   Respectful: names and lines only; no faces, no talismans. Canvas only (no three.js); layout() is pure. */
import { FELIX, PERSON_ZH, type Person } from '../data.ts';
import { BRUSH, column, paper } from './brush.ts';

export const SCROLL = { w: 512, h: 1240 };

export interface Spot {
    name: string;
    zh: string;
    /* the name's column centre and its top and bottom (canvas px) */
    x: number;
    top: number;
    bottom: number;
    gen: 0 | 1 | 2;
}

const NAME = 50;
const STEP = 56;
const ROW = [270, 600, 900] as const;

/* where each man of the list is written: elders on top, the 怀 generation in the middle, 乐安 at the bottom */
export function layout(list: readonly Person[]): Spot[] {
    const felix = list.filter((p) => p.name === FELIX);
    const elders = list.filter((p) => p.name !== FELIX && p.born < 1885);
    const middle = list.filter((p) => p.name !== FELIX && p.born >= 1885);
    const row = (men: readonly Person[], gen: 0 | 1 | 2): Spot[] => {
        const n = men.length;
        const span = Math.min(SCROLL.w - 90, n * 96);
        return men.map((p, k) => {
            /* right to left, as the generations are read */
            const x = SCROLL.w / 2 + span / 2 - (span / n) * (k + 0.5);
            const zh = PERSON_ZH[p.name] ?? p.name;
            const top = ROW[gen];
            return { name: p.name, zh, x, top, bottom: top + STEP * [...zh].length, gen };
        });
    };
    return [...row(elders, 0), ...row(middle, 1), ...row(felix, 2)];
}

export interface Thread {
    /* the name it goes to (a Spot's name), how far it has gone (0 … 1) */
    to: string | null;
    k: number;
    /* 0 taut … 1 fallen; 0 red … 1 burnt away */
    slack: number;
    burn: number;
    /* the gold on the name it reached (0 … 1) */
    glow: number;
}

export const restThread = (): Thread => ({ to: null, k: 0, slack: 0, burn: 0, glow: 0 });

/* where the note sits: left of 乐安, a little lower */
export function noteSpot(spots: readonly Spot[]): { x: number; y: number } {
    const f = spots.find((s) => s.gen === 2);
    return { x: (f?.x ?? SCROLL.w / 2) - 110, y: (f?.top ?? ROW[2]) + 8 };
}

export function drawScroll(g: CanvasRenderingContext2D, spots: readonly Spot[], note: string, thread: Thread): void {
    const { w, h } = SCROLL;
    /* old paper on a silk mount: the mount's border, then the paper */
    g.fillStyle = '#3d2a1a';
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(22, 70);
    paper(g, w - 44, h - 140, '#dccaa0', 13);
    g.restore();
    /* the title, across the top */
    g.font = `700 64px ${BRUSH}`;
    g.fillStyle = '#1b130c';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('孟氏世系', w / 2, 150);
    g.strokeStyle = 'rgba(30,20,12,0.75)';
    g.lineWidth = 4;
    g.lineCap = 'round';
    const line = (x0: number, y0: number, x1: number, y1: number) => {
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
    };
    const gen0 = spots.filter((s) => s.gen === 0);
    const gen1 = spots.filter((s) => s.gen === 1);
    /* the elders joined by a bar under them, a line down to the bar over the 怀 generation */
    const barY0 = (gen0[0]?.bottom ?? 460) + 30;
    if (gen0.length) {
        for (const s of gen0) line(s.x, s.bottom, s.x, barY0);
        line(Math.min(...gen0.map((s) => s.x)), barY0, Math.max(...gen0.map((s) => s.x)), barY0);
    }
    const barY1 = ROW[1] - 40;
    if (gen1.length) {
        line(w / 2, gen0.length ? barY0 : barY1 - 60, w / 2, barY1);
        const xs = gen1.map((s) => s.x);
        line(Math.min(...xs, w / 2), barY1, Math.max(...xs, w / 2), barY1);
        for (const s of gen1) line(s.x, barY1, s.x, s.top - 26);
    }
    /* the glow on the name the thread reached */
    const target = spots.find((s) => s.name === thread.to);
    if (target && thread.glow > 0) {
        const cy = (target.top + target.bottom) / 2 - STEP / 2;
        const r = g.createRadialGradient(target.x, cy, 4, target.x, cy, 110);
        r.addColorStop(0, `rgba(255,205,110,${0.75 * thread.glow})`);
        r.addColorStop(1, 'rgba(255,205,110,0)');
        g.fillStyle = r;
        g.fillRect(target.x - 120, cy - 130, 240, 260);
    }
    /* the names */
    for (const s of spots) {
        const fresh = s.gen === 2;
        const gold = target && s === target ? thread.glow : 0;
        const color = gold > 0.2 ? mix('#1b130c', '#8a5a08', gold) : fresh ? '#050302' : '#1f170f';
        column(g, s.zh, s.x, s.top, NAME, { step: STEP, color, weight: fresh ? '800' : '700' });
    }
    /* the note beside 乐安, in the same fresh ink, smaller: 父 · 第二十三号 (the clue) */
    const at = noteSpot(spots);
    const chars = [...note.replace(/\s/g, '')];
    column(g, chars.join(''), at.x, at.y, 32, { step: 35, color: '#0b0705', weight: '700' });
    /* the red thread */
    const felix = spots.find((s) => s.gen === 2);
    if (felix && thread.k > 0 && thread.burn < 1) drawThread(g, felix, target ?? null, thread);
}

function drawThread(g: CanvasRenderingContext2D, from: Spot, to: Spot | null, t: Thread): void {
    const x0 = from.x;
    const y0 = from.top - 30;
    /* with no name to go to, it reaches up towards the 怀 generation and finds nothing */
    const x1 = to ? to.x + 2 : from.x + 30;
    const y1 = to ? to.bottom + 6 : ROW[1] + 60;
    const n = 40;
    const k = Math.min(1, t.k);
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = 5;
    const burnt = t.burn;
    g.strokeStyle = burnt > 0 ? mix('#c0261b', '#5a5048', burnt) : '#c0261b';
    g.globalAlpha = 1 - burnt * 0.85;
    g.shadowColor = 'rgba(220,40,30,0.6)';
    g.shadowBlur = burnt > 0 ? 0 : 6;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
        const u = (i / n) * k;
        /* taut: a straight line with the slightest sag; slack: it falls back down in a loop under 乐安 */
        let x = x0 + (x1 - x0) * u;
        let y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 12;
        if (t.slack > 0) {
            const drop = t.slack * (y0 - y) * 1.15;
            x += Math.sin(u * Math.PI * 2) * 30 * t.slack;
            y += drop * Math.sin(u * Math.PI * 0.5);
        }
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
    }
    g.stroke();
    /* embers where it burns */
    if (burnt > 0 && burnt < 1) {
        g.globalAlpha = 1 - burnt;
        g.fillStyle = '#ff9a3c';
        for (let i = 0; i < 12; i++) {
            const u = ((i * 0.37 + burnt * 1.7) % 1) * k;
            g.beginPath();
            g.arc(x0 + (x1 - x0) * u + Math.sin(i * 7) * 6, y0 + (y1 - y0) * u, 3.5, 0, Math.PI * 2);
            g.fill();
        }
    }
    g.restore();
}

function mix(a: string, b: string, k: number): string {
    const p = (s: string) => [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16));
    const [r0, g0, b0] = p(a);
    const [r1, g1, b1] = p(b);
    const t = Math.max(0, Math.min(1, k));
    const c = (u: number, v: number) => Math.round(u + (v - u) * t);
    return `rgb(${c(r0 as number, r1 as number)},${c(g0 as number, g1 as number)},${c(b0 as number, b1 as number)})`;
}
