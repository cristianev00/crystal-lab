/* board.ts  -  what Floor 4's split-flap boards show, as plain strings (pure: no three.js, so the tests use it).

   A room's CheckResult step carries what the student's array spells in `got`, written the way strings.ts shown()
   writes it: "YANAN0G" (quotes, the text up to the '\0'), with '…' after it when the array has no '\0' at all, or
   '—' when the program stopped with an error. The board shows that text, one character per flap, and blank flaps
   after it: printf stops at the '\0', and so does the board. */

/* the flap atlas of the Floor 4 kit (blender/floor4/kit.py): 8 × 5 cells */
export const FLAP_CHARS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-'";

/* one character as a flap can show it: letters in capitals; anything the atlas lacks shows as '-' */
export function flapChar(ch: string, chars = FLAP_CHARS): string {
    const up = ch.toUpperCase();
    return chars.includes(up) ? up : '-';
}

/* text cut or padded with blank flaps to exactly `count` cells */
export function padRow(text: string, count: number, chars = FLAP_CHARS): string {
    const cells = [...text].slice(0, count).map((c) => flapChar(c, chars));
    while (cells.length < count) cells.push(' ');
    return cells.join('');
}

/* the board row for a step's `got`, or null when there is nothing to show (the program stopped) */
export function boardText(got: string, count: number, chars = FLAP_CHARS): string | null {
    const m = /^"(.*?)(…?)"$/s.exec(got.trim());
    if (!m) return null;
    return padRow(m[1], count, chars);
}

/* The glyphs one flap shows on its way from `from` to `to`, ending with `to`. A real board turns its flaps forward
   through the atlas order; a long way round is cut to `max` flips (evenly spaced along the way), so a row settles
   in well under a second. */
export function flipPath(from: string, to: string, max = 5, chars = FLAP_CHARS): string[] {
    if (from === to) return [];
    const n = chars.length;
    const a = Math.max(0, chars.indexOf(from));
    const b = Math.max(0, chars.indexOf(to));
    const d = (b - a + n) % n;
    const steps = Math.min(d, Math.max(1, max));
    const out: string[] = [];
    for (let k = 1; k <= steps; k++) out.push(chars[(a + Math.round((d * k) / steps)) % n] as string);
    return out;
}

/* which cells differ between two rows */
export const changedCells = (from: string, to: string): number[] =>
    [...to].map((c, i) => (c === from[i] ? -1 : i)).filter((i) => i >= 0);
