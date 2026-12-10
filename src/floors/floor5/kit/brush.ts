/* brush.ts  -  room 4's writing, drawn per PC on canvases (the baked room leaves these faces blank): the register's
   right-hand page (vertical writing, right to left: each servant's name, pinyin small, then what the brush writes and a
   red tick), the 水牌 by the gate (the steward's note, boardText of room4.logic.ts), the bell tags and the door name
   panels. All brush text uses a 楷 font where the PC has one (KaiTi on the lab's Windows PCs, Kaiti SC on a Mac that
   downloaded it) and falls back to a 宋 serif (Songti SC, SimSun), so it is always real glyphs and always legible.
   Canvas helpers only (no three.js): the scene maps the canvases onto the faces. */

export const BRUSH = '"Kaiti SC","STKaiti",KaiTi,"楷体","Songti SC","STSong",SimSun,"Noto Serif CJK SC",serif';
export const LATIN = '"IBM Plex Mono","Courier New",monospace';
const INK = '#17110c';
const RED = '#a8231a';

/* paper with a faint vignette and a few stains (a fixed seed: the page looks the same every frame) */
export function paper(g: CanvasRenderingContext2D, w: number, h: number, tint: string, seed = 5): void {
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(255,250,235,0)');
    v.addColorStop(1, 'rgba(100,75,40,0.28)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    let s = seed * 9301 + 49297;
    const rnd = () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
    for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(120,90,50,${0.03 + rnd() * 0.05})`;
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, (0.04 + rnd() * 0.1) * Math.min(w, h), 0, Math.PI * 2);
        g.fill();
    }
}

/* characters one under another, centred on x, the first centred at y; returns the y after the last */
export function column(
    g: CanvasRenderingContext2D,
    chars: string,
    x: number,
    y: number,
    size: number,
    o: { step?: number; color?: string; font?: string; weight?: string; count?: number } = {},
): number {
    const step = o.step ?? size * 1.08;
    g.font = `${o.weight ?? '700'} ${size}px ${o.font ?? BRUSH}`;
    g.fillStyle = o.color ?? INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const list = [...chars];
    const n = Math.min(list.length, o.count ?? list.length);
    for (let k = 0; k < n; k++) g.fillText(list[k] as string, x, y + k * step);
    return y + list.length * step;
}

/* a short horizontal line of small Latin text, shrunk to fit */
function small(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, maxW: number, color = INK) {
    let px = size;
    g.font = `400 ${px}px ${LATIN}`;
    while (g.measureText(s).width > maxW && px > 7) {
        px -= 1;
        g.font = `400 ${px}px ${LATIN}`;
    }
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, x, y);
}

/* a red brush tick, drawn up to `k` (0 … 1) */
function tick(g: CanvasRenderingContext2D, x: number, y: number, s: number, k: number): void {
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

/* ------------------------------------------------------------------ the register page */

export interface PageLine {
    zh: string;
    pinyin: string;
    /* what the brush writes, how many of its characters show, and the ink's strength (fading: < 1) */
    text: string;
    shown: number;
    ink: number;
    /* the red tick and the stroke through the text, each 0 … 1 */
    tick: number;
    cross: number;
}

export const PAGE = { w: 512, h: 756, cols: 5 };

/* where line k's column is (right to left) */
export function pageColumn(k: number): number {
    const side = 26;
    const cw = (PAGE.w - side * 2) / PAGE.cols;
    return PAGE.w - side - cw * (k + 0.5);
}

export function drawPage(g: CanvasRenderingContext2D, lines: readonly PageLine[], blot = 0): void {
    const { w, h, cols } = PAGE;
    paper(g, w, h, '#e6d9b6', 7);
    const side = 26;
    const cw = (w - side * 2) / cols;
    /* the red ruling, as on the left-hand page */
    g.strokeStyle = 'rgba(170,60,40,0.55)';
    g.lineWidth = 2;
    for (let c = 0; c <= cols; c++) {
        const x = side + c * cw;
        g.beginPath();
        g.moveTo(x, 24);
        g.lineTo(x, h - 24);
        g.stroke();
    }
    g.beginPath();
    g.moveTo(side, 236);
    g.lineTo(w - side, 236);
    g.stroke();
    lines.forEach((l, k) => {
        if (k >= cols) return;
        const x = pageColumn(k);
        column(g, l.zh, x, 72, 60, { step: 66 });
        small(g, l.pinyin, x, 212, 22, cw - 8, '#3a2e22');
        if (l.shown > 0 && l.ink > 0) {
            g.globalAlpha = Math.max(0, Math.min(1, l.ink));
            column(g, l.text, x, 282, 50, { step: 56, count: l.shown });
            g.globalAlpha = 1;
        }
        if (l.cross > 0) {
            const top = 250;
            const len = 56 * [...l.text].length;
            g.strokeStyle = INK;
            g.lineWidth = 6;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(x + 26, top);
            g.lineTo(x + 26 - 52 * l.cross, top + len * l.cross);
            g.stroke();
        }
        tick(g, x, 660, 60, l.tick);
    });
    if (blot > 0) {
        /* the brush touched the first line and stopped: a blot of ink */
        const x = pageColumn(0);
        g.fillStyle = `rgba(23,17,12,${0.85 * Math.min(1, blot)})`;
        g.beginPath();
        g.ellipse(x, 300, 20 * blot, 26 * blot, 0.3, 0, Math.PI * 2);
        g.fill();
    }
}

/* ------------------------------------------------------------------ the 水牌 */

/* the board's text in columns, right to left: "冬至　戌时" | "十九点全院出门" | "往车站接少爷" | "— 管家" (low) */
export function boardColumns(text: string): { chars: string; low: boolean }[] {
    const parts = text.split('　').filter((p) => p.trim());
    const sign = parts.find((p) => p.includes('—'));
    const rest = parts.filter((p) => p !== sign);
    const cols: { chars: string; low: boolean }[] = [];
    if (rest.length >= 2) cols.push({ chars: `${rest[0]}　${rest[1]}`, low: false });
    for (const p of rest.slice(2)) cols.push({ chars: p, low: false });
    if (sign) cols.push({ chars: sign.replace(/[—\s]/g, ''), low: true });
    return cols;
}

export function drawBoard(g: CanvasRenderingContext2D, w: number, h: number, text: string): void {
    /* white lacquer, worn, in a dark frame */
    g.fillStyle = '#2a1a10';
    g.fillRect(0, 0, w, h);
    const f = Math.round(w * 0.045);
    g.save();
    g.translate(f, f);
    paper(g, w - f * 2, h - f * 2, '#ebe4d2', 11);
    g.restore();
    const cols = boardColumns(text);
    const longest = Math.max(...cols.map((c) => [...c.chars].length));
    const inner = h - f * 2 - 40;
    const step = Math.min(inner / longest, (w - f * 2 - 20) / cols.length);
    const size = step * 0.9;
    const cw = (w - f * 2 - 16) / cols.length;
    cols.forEach((c, k) => {
        const x = w - f - 8 - cw * (k + 0.5);
        const n = [...c.chars].length;
        if (c.low) {
            const y0 = h - f - 20 - step * (n - 0.5);
            /* the dash before the steward's name, as a vertical stroke */
            g.fillStyle = INK;
            g.fillRect(x - 3, y0 - step * 1.2, 6, step * 0.7);
            column(g, c.chars, x, y0, size * 0.85, { step: step * 0.95 });
        } else column(g, c.chars, x, f + 20 + step / 2, size, { step });
    });
}

/* ------------------------------------------------------------------ the bell tags and the door panels */

export function drawTag(g: CanvasRenderingContext2D, w: number, h: number, zh: string, pinyin: string): void {
    paper(g, w, h, '#cbae80', 3);
    g.strokeStyle = 'rgba(60,35,15,0.6)';
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    const size = w * 0.66;
    column(g, zh, w / 2, h * 0.24, size, { step: size * 1.08 });
    small(g, pinyin, w / 2, h * 0.86, w * 0.16, w - 10, '#3a2412');
}

export function drawPanel(g: CanvasRenderingContext2D, w: number, h: number, zh: string, pinyin: string): void {
    paper(g, w, h, '#e9dfc6', 9);
    g.strokeStyle = 'rgba(90,30,20,0.5)';
    g.lineWidth = 4;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.font = `700 ${h * 0.64}px ${BRUSH}`;
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(zh, w * 0.4, h * 0.54);
    small(g, pinyin, w * 0.8, h * 0.56, h * 0.2, w * 0.3, '#3a2a1e');
}
