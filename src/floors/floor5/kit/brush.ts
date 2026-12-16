/* brush.ts  -  Floor 5's writing, drawn per PC on canvases (the baked rooms leave these faces blank): room 4's register
   page (vertical writing, right to left: each servant's name, pinyin small, then what the brush writes and a red tick),
   the 水牌 by the gate (boardText of room4.logic.ts), the bell tags and the door name panels; rooms 5 and 6 draw their
   gift list, slip, code book and letter with the same helpers. Canvas helpers only (no three.js): the scene maps the
   canvases onto the faces.

   The brush font. All brush text is in a 楷 (regular script) font where the PC has one, else a 宋 serif, so it is
   always real glyphs and always legible. In the pilot the list named the Mac's Kaiti first and the Windows one third,
   and the canvases were drawn once, at build: where the 楷 font is installed but Chrome had not opened it yet (the
   lab's Windows PCs load CJK fonts lazily) the page was drawn in the fallback and stayed so, and on a Mac without the
   downloadable Kaiti it was Songti with no word said. Now:
   - KAI lists the 楷 fonts of every system the game meets (Windows KaiTi / 楷体 / KaiTi_GB2312 / DFKai-SB, the Mac's
     Kaiti SC / STKaiti / BiauKai, Linux's AR PL UKai and the free LXGW WenKai where someone installed it);
   - loadBrush() (a prepare step of the floor, before the first room is built) asks Chrome to open each of them, then
     finds the first one the PC really has by drawing a test character with it and without it, and sets BRUSH to that
     font first, then the 宋 fallbacks; window.__F5_BRUSH__ says which (kai: false when the PC has none: Songti);
   - drawing is synchronous after that, so every face is drawn in the font it will keep. */

export const KAI = [
    'KaiTi',
    '楷体',
    'KaiTi_GB2312',
    '楷体_GB2312',
    'Kaiti SC',
    'STKaiti',
    'Kaiti TC',
    'BiauKai',
    'DFKai-SB',
    '标楷体',
    'LXGW WenKai',
    '霞鹜文楷',
    'AR PL UKai CN',
    'AR PL UKai TW',
    'FZKai-Z03S',
];
export const SONG = ['Songti SC', 'STSong', 'SimSun', '宋体', 'Noto Serif CJK SC', 'Source Han Serif SC'];

const family = (names: readonly string[]) => names.map((n) => `"${n}"`).join(',');

/* the brush font (a live binding: loadBrush() puts the PC's own 楷 font first) */
export let BRUSH = `${family([...KAI, ...SONG])},serif`;
export const LATIN = '"IBM Plex Mono","Courier New",monospace';

/* which 楷 font this PC has (null: none, the text is in the 宋 fallback) */
export const brushFont: { kai: string | null; checked: boolean } = { kai: null, checked: false };

/* does the PC have this font? A character drawn in it differs from the same character in the browser's own fallback */
export function hasFont(name: string, probe = '院永楷'): boolean {
    if (typeof document === 'undefined') return false;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 56;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return false;
    const draw = (font: string) => {
        g.clearRect(0, 0, c.width, c.height);
        g.font = font;
        g.textBaseline = 'top';
        g.fillStyle = '#000';
        g.fillText(probe, 2, 2);
        return g.getImageData(0, 0, c.width, c.height).data;
    };
    const base = draw('48px "Courier New"');
    const test = draw(`48px "${name}","Courier New"`);
    for (let i = 3; i < base.length; i += 4) if (base[i] !== test[i]) return true;
    return false;
}

/* the prepare step: open the 楷 fonts, find the PC's own, put it first */
export async function loadBrush(): Promise<void> {
    if (typeof document === 'undefined' || brushFont.checked) return;
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts?.load) await Promise.allSettled(KAI.map((n) => fonts.load(`700 48px "${n}"`, '院永楷')));
    const kai = KAI.find((n) => hasFont(n)) ?? null;
    brushFont.kai = kai;
    brushFont.checked = true;
    BRUSH = `${family(kai ? [kai, ...SONG] : SONG)},serif`;
    (window as unknown as { __F5_BRUSH__: unknown }).__F5_BRUSH__ = { kai: !!kai, family: kai, brush: BRUSH };
}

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

/* ------------------------------------------------------------------ numbers as the brush writes them */

const ZH_DIGIT = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/* 0 … 999 in Chinese: 25 -> 二十五, 50 -> 五十, 105 -> 一百〇五, 120 -> 一百二十 */
export function zhAmount(n: number): string {
    const v = Math.max(0, Math.min(999, Math.round(n)));
    if (v < 10) return v === 0 ? '零' : (ZH_DIGIT[v] as string);
    const h = Math.floor(v / 100);
    const t = Math.floor((v % 100) / 10);
    const u = v % 10;
    if (!h) return `${t === 1 ? '' : ZH_DIGIT[t]}十${u ? ZH_DIGIT[u] : ''}`;
    if (!t && !u) return `${ZH_DIGIT[h]}百`;
    if (!t) return `${ZH_DIGIT[h]}百〇${ZH_DIGIT[u]}`;
    return `${ZH_DIGIT[h]}百${ZH_DIGIT[t]}十${u ? ZH_DIGIT[u] : ''}`;
}

const mix = (a: [number, number, number], b: [number, number, number], k: number) =>
    `rgb(${a.map((x, i) => Math.round(x + ((b[i] as number) - x) * Math.max(0, Math.min(1, k)))).join(',')})`;

/* ------------------------------------------------------------------ room 5: the 礼单 and the slip in its cover */

export interface LidanLine {
    zh: string;
    side: number;
    value: number;
    /* the tick of a count (0 … 1), the ink lit from black to gold (0 … 1) */
    tick: number;
    lit: number;
}
export interface LidanTotal {
    /* what the brush writes in the 合计 column ('' = blank) and how strong its ink is */
    text: string;
    ink: number;
    gold: number;
}

export const LIDAN = { w: 512, h: 784 };

const LIDAN_INK: [number, number, number] = [26, 12, 8];
const LIDAN_GOLD: [number, number, number] = [246, 206, 104];

/* the open 礼单 page: red paper, gold ruling; right to left the title column, one column per gift (the giver, the
   side's number in a ring, the value in 大洋) and, last, the 合计 column, blank until a total is written */
export function drawLidan(
    g: CanvasRenderingContext2D,
    w: number,
    h: number,
    lines: readonly LidanLine[],
    total: LidanTotal,
): void {
    paper(g, w, h, '#a3261b', 13);
    const cols = lines.length + 2;
    const side = 18;
    const cw = (w - side * 2) / cols;
    const x = (k: number) => w - side - cw * (k + 0.5);
    g.strokeStyle = 'rgba(232,190,96,0.65)';
    g.lineWidth = 2;
    g.strokeRect(side - 6, 16, w - side * 2 + 12, h - 32);
    for (let c = 1; c < cols; c++) {
        const lx = w - side - c * cw;
        g.beginPath();
        g.moveTo(lx, 24);
        g.lineTo(lx, h - 24);
        g.stroke();
    }
    /* the title column: 礼单 large, the year small */
    column(g, '礼单', x(0), 92, 58, { step: 76, color: '#f2cf6e' });
    column(g, '民国十三年', x(0), 300, 34, { step: 40, color: 'rgba(242,207,110,0.85)', weight: '600' });
    lines.forEach((l, k) => {
        const cx = x(k + 1);
        const ink = mix(LIDAN_INK, LIDAN_GOLD, l.lit);
        if (l.lit > 0.02) {
            g.save();
            g.shadowColor = `rgba(255,214,120,${0.75 * l.lit})`;
            g.shadowBlur = 16 * l.lit;
        }
        column(g, l.zh, cx, 70, 46, { step: 52, color: ink });
        /* the side's number in a ring */
        g.lineWidth = 2.5;
        g.strokeStyle = ink;
        g.beginPath();
        g.arc(cx, 200, 19, 0, Math.PI * 2);
        g.stroke();
        column(g, ZH_DIGIT[l.side] ?? String(l.side), cx, 201, 26, { color: ink });
        column(g, `洋${zhAmount(l.value)}元`, cx, 266, 36, { step: 42, color: ink });
        if (l.lit > 0.02) g.restore();
        tick(g, cx, h - 70, 44, l.tick);
    });
    /* the 合计 column */
    const tx = x(cols - 1);
    column(g, '合计', tx, 92, 40, { step: 50, color: '#f2cf6e' });
    if (total.text && total.ink > 0) {
        g.globalAlpha = Math.max(0, Math.min(1, total.ink));
        if (total.gold > 0.02) {
            g.save();
            g.shadowColor = `rgba(255,214,120,${0.8 * total.gold})`;
            g.shadowBlur = 18 * total.gold;
        }
        column(g, total.text, tx, 200, 36, { step: 42, color: mix(LIDAN_INK, LIDAN_GOLD, total.gold) });
        if (total.gold > 0.02) g.restore();
        g.globalAlpha = 1;
    }
}

/* the slip pasted inside the cover (the hidden clue): one column per side, right to left, e.g. 男方亲友记作三 */
export function drawCover(g: CanvasRenderingContext2D, w: number, h: number, text: string): void {
    paper(g, w, h, '#e7d4a8', 17);
    g.strokeStyle = 'rgba(120,60,30,0.45)';
    g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
    const parts = text.split('·').map((p) => p.replace(/\s+/g, ''));
    const cw = (w - 24) / Math.max(1, parts.length);
    const longest = Math.max(...parts.map((p) => [...p].length));
    const step = Math.min((h - 48) / longest, cw * 0.95);
    parts.forEach((p, k) => {
        column(g, p, w - 12 - cw * (k + 0.5), 24 + step / 2, step * 0.88, { step });
    });
}

/* ------------------------------------------------------------------ room 6: the code book, the lock's rings, the letter */

export const CODEBOOK = { w: 600, h: 840 };

/* the 账房's 暗码本 card: a heading, a worked example (not a real row), then one row per room, six numbers each in 苏州码子 with the ring position under
   it in small plain digits; the hints (after a jam) in a strip at the foot */
export function drawCodebook(
    g: CanvasRenderingContext2D,
    w: number,
    h: number,
    rows: readonly { room: number; cells: readonly { suzhou: string; pos: number }[] }[],
    hints: readonly { zh: string; en: string }[],
    example: { n: number; suzhou: string; pos: number },
): void {
    paper(g, w, h, '#d9c49a', 23);
    g.strokeStyle = 'rgba(90,40,20,0.55)';
    g.lineWidth = 3;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.font = `700 40px ${BRUSH}`;
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('暗 码 本', w / 2, 46);
    drawExample(g, w, 74, example);
    const top = 162;
    const foot = hints.length ? 24 + hints.length * 92 : 24;
    const rh = (h - top - foot) / Math.max(1, rows.length);
    const left = 70;
    rows.forEach((r, k) => {
        const y = top + rh * k;
        g.strokeStyle = 'rgba(90,40,20,0.35)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(18, y);
        g.lineTo(w - 18, y);
        g.stroke();
        g.font = `700 30px ${BRUSH}`;
        g.fillStyle = RED;
        g.fillText(`${ZH_DIGIT[r.room] ?? r.room}`, 40, y + rh * 0.42);
        const cw = (w - left - 20) / Math.max(1, r.cells.length);
        r.cells.forEach((c, j) => {
            const x = left + cw * (j + 0.5);
            let px = 38;
            g.font = `600 ${px}px ${BRUSH}`;
            while (g.measureText(c.suzhou).width > cw * 0.86 && px > 12) {
                px -= 1;
                g.font = `600 ${px}px ${BRUSH}`;
            }
            g.fillStyle = INK;
            g.fillText(c.suzhou, x, y + rh * 0.36);
            small(g, String(c.pos), x, y + rh * 0.76, 24, cw * 0.8, 'rgba(150,35,25,0.95)');
        });
    });
    if (hints.length) {
        const y0 = h - foot + 8;
        g.fillStyle = 'rgba(160,40,30,0.12)';
        g.fillRect(18, y0, w - 36, foot - 26);
        g.fillStyle = RED;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        let y = y0 + 8;
        hints.forEach((hint, k) => {
            g.font = `600 19px ${BRUSH}`;
            for (const line of wrapZh(g, `${k + 1}. ${hint.zh}`, w - 60)) {
                g.fillText(line, 30, y);
                y += 24;
            }
            y += 4;
        });
        g.textAlign = 'center';
        g.textBaseline = 'middle';
    }
}

/* "例：结果是 305 → 〣〇〥 over 4 → 这个环填 4", the cell drawn the way the rows draw theirs */
function drawExample(
    g: CanvasRenderingContext2D,
    w: number,
    y: number,
    ex: { n: number; suzhou: string; pos: number },
): void {
    const hh = 78;
    const mid = y + hh / 2;
    const red = 'rgba(150,35,25,0.95)';
    g.fillStyle = 'rgba(255,248,225,0.5)';
    g.fillRect(22, y, w - 44, hh);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = INK;
    g.font = `600 25px ${BRUSH}`;
    g.fillText(`例：结果是 ${ex.n}`, 125, mid);
    g.fillText('→', 235, mid);
    g.fillText('→', 365, mid);
    g.strokeStyle = red;
    g.lineWidth = 2;
    g.strokeRect(256, y + 5, 88, hh - 10);
    g.font = `600 32px ${BRUSH}`;
    g.fillText(ex.suzhou, 300, y + 27);
    small(g, String(ex.pos), 300, y + 57, 24, 60, red);
    g.font = `600 25px ${BRUSH}`;
    g.fillText(`这个环填 ${ex.pos}`, 470, mid);
}

function wrapZh(g: CanvasRenderingContext2D, s: string, maxW: number): string[] {
    const out: string[] = [];
    let line = '';
    for (const ch of s) {
        if (g.measureText(line + ch).width > maxW && line) {
            out.push(line);
            line = '';
        }
        line += ch;
    }
    if (line) out.push(line);
    return out;
}

export const RING = { w: 128, h: 1024 };

/* one ring of the lock: eight brass cells, cell k centred at v = (k + 0.5) / 8 of the texture (the marker's v counts
   up from the foot, as Blender's does: on this canvas, drawn with glTF's v from the top, cell k sits (k + 0.5) / 8 up
   from the bottom), its character in black, or lit gold */
export function drawRing(
    g: CanvasRenderingContext2D,
    w: number,
    h: number,
    chars: readonly string[],
    lit: number,
): void {
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#5a3e1a');
    grad.addColorStop(0.5, '#b88a42');
    grad.addColorStop(1, '#5a3e1a');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const ch = h / 8;
    for (let k = 0; k < 8; k++) {
        const y = h - ch * (k + 0.5);
        g.strokeStyle = 'rgba(40,25,10,0.6)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(0, ch * k);
        g.lineTo(w, ch * k);
        g.stroke();
        g.save();
        if (lit > 0.02) {
            g.shadowColor = `rgba(255,214,120,${0.9 * lit})`;
            g.shadowBlur = 18 * lit;
        }
        g.font = `700 ${Math.round(w * 0.62)}px ${BRUSH}`;
        g.fillStyle = mix([22, 14, 8], [255, 224, 140], lit);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(chars[k] ?? '', w / 2, y);
        g.restore();
    }
}

export const LETTER = { w: 560, h: 760 };

/* the father's last letter: vertical columns right to left, each line of LETTER_TEXT broken into columns of up to
   `per` characters; `shown` characters brushed in so far */
export function drawLetter(
    g: CanvasRenderingContext2D,
    w: number,
    h: number,
    lines: readonly string[],
    shown: number,
): void {
    paper(g, w, h, '#efe2c2', 31);
    const per = 13;
    const cols: string[] = [];
    for (const l of lines) {
        const chars = [...l.replace(/\s+/g, '')];
        for (let k = 0; k < chars.length; k += per) cols.push(chars.slice(k, k + per).join(''));
    }
    const step = (h - 70) / per;
    const cw = Math.min(step * 1.15, (w - 50) / Math.max(1, cols.length));
    let left = shown;
    cols.forEach((c, k) => {
        if (left <= 0) return;
        const n = Math.min([...c].length, left);
        column(g, c, w - 30 - cw * (k + 0.5), 40 + step / 2, step * 0.82, { step, count: n });
        left -= n;
    });
}

export const letterLength = (lines: readonly string[]): number =>
    lines.reduce((n, l) => n + [...l.replace(/\s+/g, '')].length, 0);
