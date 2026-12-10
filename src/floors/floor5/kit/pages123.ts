/* pages123.ts  -  the brush pages of rooms 1-3, drawn per PC on canvases (the baked rooms leave these faces blank;
   canvas helpers only, no three.js), all in vertical writing, right to left, as kit/brush.ts draws room 4's register:
   - the gate book's right-hand page (room 1, display.book): tonight's entries (room1.logic bookLines), the lantern
     first; what each cost, brushed beside it during play; the red circle round the lantern entry once solved
   - the ledger page (room 2, display.ledger): one column per line, the goods, then 数 qty, 价 price and 计 amount in
     苏州码子 (room2.logic ledgerRows); at the foot the total, brushed in 苏州码子 once solved, and the red stamp 孟记;
     and, in the scare, a line in a hand that is not the clerk's: 少爷
   - the 族谱 page (room 3, display.zupu): each man's number, name and year of birth; a red tick on the father's line
   Numbers in the books are Chinese numerals or 苏州码子, never Arabic: the Arabic digits are on the brass strip only. */
import { suzhou } from '../data.ts';
import { zhNumber } from '../structs.ts';
import { BRUSH, column, paper } from './brush.ts';

const INK = '#17110c';
const RED = '#a8231a';

/* 1899 -> 一八九九 (years are read digit by digit) */
export const zhYear = (n: number): string => [...String(n)].map((c) => '〇一二三四五六七八九'[+c]).join('');

/* a red brush ellipse round a box, drawn up to k (0 … 1), starting at the top right as a brush would */
export function ring(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, k: number): void {
    if (k <= 0) return;
    g.strokeStyle = RED;
    g.lineCap = 'round';
    g.lineWidth = 7;
    g.beginPath();
    const a0 = -Math.PI * 0.35;
    g.ellipse(x, y, rx, ry, -0.04, a0, a0 + Math.PI * 2.08 * Math.min(1, k));
    g.stroke();
}

/* a red brush tick, drawn up to k */
export function tick(g: CanvasRenderingContext2D, x: number, y: number, s: number, k: number): void {
    if (k <= 0) return;
    g.strokeStyle = RED;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = s * 0.16;
    g.beginPath();
    const a = { x: x - s * 0.42, y: y - s * 0.02 };
    const b = { x: x - s * 0.1, y: y + s * 0.3 };
    const c = { x: x + s * 0.45, y: y - s * 0.4 };
    g.moveTo(a.x, a.y);
    const k1 = Math.min(1, k / 0.35);
    g.lineTo(a.x + (b.x - a.x) * k1, a.y + (b.y - a.y) * k1);
    if (k > 0.35) {
        const k2 = (k - 0.35) / 0.65;
        g.lineTo(b.x + (c.x - b.x) * k2, b.y + (c.y - b.y) * k2);
    }
    g.stroke();
}

/* a square red seal with two characters (孟记), stamped at alpha k */
export function stamp(g: CanvasRenderingContext2D, x: number, y: number, s: number, text: string, k: number): void {
    if (k <= 0) return;
    g.save();
    g.globalAlpha = Math.min(1, k) * 0.9;
    g.translate(x, y);
    g.rotate(-0.05);
    g.fillStyle = '#b3261c';
    g.fillRect(-s / 2, -s / 2, s, s);
    g.fillStyle = '#efe2c4';
    g.font = `700 ${s * 0.42}px ${BRUSH}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const ch = [...text];
    /* a seal reads right column first, top to bottom */
    g.fillText(ch[0] ?? '', s * 0.2, -s * 0.2);
    g.fillText(ch[1] ?? '', s * 0.2, s * 0.22);
    g.fillText(ch[2] ?? '', -s * 0.2, 0);
    g.strokeStyle = '#efe2c4';
    g.lineWidth = s * 0.05;
    g.strokeRect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.8);
    g.restore();
}

/* a stroke through a column of text from y0 to y1 at x, drawn up to k */
function strike(g: CanvasRenderingContext2D, x: number, y0: number, y1: number, k: number): void {
    if (k <= 0) return;
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 20, y0);
    g.lineTo(x + 20 - 40 * k, y0 + (y1 - y0) * k);
    g.stroke();
}

/* ------------------------------------------------------------------ room 1: the gate book */

export const BOOK = { w: 512, h: 756 };

export interface BookLine {
    text: string;
    /* what it cost, brushed beside it: the text, how many of its characters show, its ink, the stroke through it */
    sum: string;
    shown: number;
    ink: number;
    cross: number;
    /* the red circle round the entry (the lantern's, once solved) */
    circle: number;
}

/* where entry k's column is (right to left), and its sum column just left of it */
export function bookColumn(k: number): { x: number; sumX: number } {
    const side = 34;
    const cw = (BOOK.w - side * 2) / 3;
    const x = BOOK.w - side - cw * k - cw * 0.36;
    return { x, sumX: x - cw * 0.44 };
}

export function drawBook(g: CanvasRenderingContext2D, lines: readonly BookLine[]): void {
    const { w, h } = BOOK;
    paper(g, w, h, '#e6d9b6', 4);
    /* the red ruling, as on the left-hand page */
    g.strokeStyle = 'rgba(170,60,40,0.5)';
    g.lineWidth = 2;
    const side = 34;
    const cw = (w - side * 2) / 3;
    for (let c = 0; c <= 3; c++) {
        g.beginPath();
        g.moveTo(side + c * cw, 26);
        g.lineTo(side + c * cw, h - 26);
        g.stroke();
    }
    lines.forEach((l, k) => {
        if (k >= 3) return;
        const { x, sumX } = bookColumn(k);
        const n = [...l.text].length;
        const step = Math.min(46, (h - 80) / n);
        column(g, l.text, x, 46 + step / 2, step * 0.9, { step });
        if (l.shown > 0 && l.ink > 0) {
            g.globalAlpha = Math.max(0, Math.min(1, l.ink));
            column(g, l.sum, sumX, 80, 36, { step: 40, count: l.shown, color: '#2a1d12' });
            g.globalAlpha = 1;
        }
        strike(g, sumX, 60, 80 + 40 * [...l.sum].length, l.cross);
        ring(g, (x + sumX) / 2 + 4, h / 2, cw * 0.47, h / 2 - 18, l.circle);
    });
}

/* "共二十四块" for 24 */
export const sumText = (n: number): string => `共${n >= 0 && n < 100 ? zhNumber(n) : String(n)}块`;

/* ------------------------------------------------------------------ room 2: the ledger page */

export const LEDGER = { w: 512, h: 757 };

export interface LedgerRow {
    zh: string;
    qty: string;
    price: string;
    amount: string;
}

export interface LedgerState {
    rows: LedgerRow[];
    /* the total in 苏州码子 and how many of its digits are brushed; the stamp; the hidden line (0 … 1) */
    total: string;
    shown: number;
    stamp: number;
    master: number;
}

/* the bands of a column: the goods, 数, 价, 计 (top y of each) */
const BANDS = { item: 34, qty: 196, price: 262, amount: 364, foot: 500 };

export function ledgerColumn(k: number, n: number): number {
    const label = 54;
    const side = 22;
    const cw = (LEDGER.w - side * 2 - label) / Math.max(n, 5);
    return LEDGER.w - side - label - cw * (k + 0.5);
}

export function drawLedger(g: CanvasRenderingContext2D, s: LedgerState): void {
    const { w, h } = LEDGER;
    paper(g, w, h, '#e4d6b0', 6);
    const side = 22;
    const label = 54;
    const n = s.rows.length;
    const cw = (w - side * 2 - label) / Math.max(n, 5);
    /* the ruling: columns and the bands */
    g.strokeStyle = 'rgba(170,60,40,0.5)';
    g.lineWidth = 2;
    for (let c = 0; c <= Math.max(n, 5); c++) {
        const x = w - side - label - c * cw;
        g.beginPath();
        g.moveTo(x, 22);
        g.lineTo(x, BANDS.foot - 8);
        g.stroke();
    }
    g.strokeRect(side, 22, w - side * 2, h - 44);
    for (const y of [BANDS.qty - 10, BANDS.price - 10, BANDS.amount - 10, BANDS.foot - 8]) {
        g.beginPath();
        g.moveTo(side, y);
        g.lineTo(w - side, y);
        g.stroke();
    }
    /* the labels, in red: 品 数 价 计 */
    const lx = w - side - label / 2;
    for (const [ch, y] of [
        ['品', BANDS.item + 40],
        ['数', BANDS.qty + 22],
        ['价', BANDS.price + 40],
        ['计', BANDS.amount + 56],
    ] as const)
        column(g, ch, lx, y, 34, { color: RED });
    s.rows.forEach((r, k) => {
        const x = ledgerColumn(k, n);
        column(g, r.zh, x, BANDS.item + 34, 46, { step: 52 });
        column(g, r.qty, x, BANDS.qty + 22, 40, { step: 40 });
        column(g, r.price, x, BANDS.price + 22, 38, { step: 40 });
        column(g, r.amount, x, BANDS.amount + 24, 38, { step: 40 });
    });
    /* the foot: 合计, the total (written in play), the stamp */
    column(g, '合计', w - side - label / 2, BANDS.foot + 48, 36, { step: 42, color: RED });
    if (s.shown > 0) {
        const digits = [...s.total].slice(0, s.shown).join('');
        g.font = `700 84px ${BRUSH}`;
        g.fillStyle = INK;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(digits, w - side - label - cw * 3.4, BANDS.foot + 90);
    }
    stamp(g, w - side - label - cw * 1.2, BANDS.foot + 180, 82, '孟记', s.stamp);
    if (s.master > 0) {
        /* another hand: thinner, slanting, a browner ink, in the margin at the left of the foot */
        g.save();
        g.globalAlpha = Math.min(1, s.master) * 0.85;
        g.translate(side + 46, BANDS.foot + 60);
        g.rotate(0.06);
        column(g, '少爷', 0, 0, 58, { step: 70, weight: '400', color: '#3b1712' });
        g.restore();
    }
}

/* ------------------------------------------------------------------ room 3: the 族谱 page */

export const ZUPU = { w: 512, h: 745 };

export interface ZupuMan {
    id: number;
    zh: string;
    born: number;
}

export function zupuColumn(k: number, n: number): number {
    const side = 24;
    const cw = (ZUPU.w - side * 2) / Math.max(n, 6);
    return ZUPU.w - side - cw * (k + 0.5);
}

export function drawZupu(g: CanvasRenderingContext2D, men: readonly ZupuMan[], ticked = -1, tickK = 0): void {
    const { w, h } = ZUPU;
    paper(g, w, h, '#e2d4ae', 8);
    const side = 24;
    const n = men.length;
    const cw = (w - side * 2) / Math.max(n, 6);
    g.strokeStyle = 'rgba(170,60,40,0.5)';
    g.lineWidth = 2;
    for (let c = 0; c <= Math.max(n, 6); c++) {
        const x = w - side - c * cw;
        g.beginPath();
        g.moveTo(x, 24);
        g.lineTo(x, h - 24);
        g.stroke();
    }
    const size = Math.min(46, cw * 0.78);
    men.forEach((m, k) => {
        const x = zupuColumn(k, n);
        const id = `第${zhNumber(m.id)}号`;
        const idSize = Math.min(28, (196 - 20) / [...id].length);
        column(g, id, x, 46, idSize, { step: idSize * 1.08, color: '#4a2a1a' });
        column(g, m.zh, x, 250, size, { step: size * 1.1 });
        column(g, `${zhYear(m.born)}生`, x, 440, 28, { step: 31, color: '#3a2e22' });
        if (k === ticked) tick(g, x, 655, Math.min(56, cw * 0.9), tickK);
    });
}

/* the 苏州码子 of a total, for the ledger's foot */
export const ledgerTotal = (n: number): string => suzhou(n);
