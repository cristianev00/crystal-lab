/* bookCard.ts  -  the 暗码本 to read: a flat, large copy of the code book over the 3D window, opened by clicking the card
   in the room. The room's own card is tall and the 3D window is wide and low (about 540 x 270 px at 1366x768), so on
   the lab PCs its years came out a few pixels high and 1898 could not be told from 1899. Same content as
   brush.ts drawCodebook(): the worked example, five rows, the newest hint after a jam (one fits without scrolling). It sits in #scene, so the notebook and
   the editor stay in view; a click on it, Esc, a run, or leaving the room closes it. */
import type { Bilingual } from '../../../engine/contract.ts';
import { BRUSH } from './brush.ts';

export interface BookCardContent {
    rows: readonly { room: number; cells: readonly { suzhou: string; pos: number }[] }[];
    example: { n: number; suzhou: string; pos: number };
    hints: readonly Bilingual[];
}

const CSS = `
.f5-book { position: absolute; inset: 0; z-index: 5; overflow: auto; cursor: pointer; box-sizing: border-box;
  display: flex; flex-direction: column; padding: 5px 10px; background: #e3d0a6; color: #17110c; }
.f5-book .ex { display: flex; align-items: center; justify-content: center; gap: 8px; flex: none; padding: 1px 0;
  background: rgba(255, 250, 232, 0.75); font: 600 14px/1.2 system-ui, sans-serif; }
.f5-book .ex .cell { border: 1.5px solid #96231a; padding: 0 8px; }
.f5-book .ex small { font: 400 11px/1.2 var(--mono, monospace); color: #5d4a30; }
.f5-book .row { display: grid; grid-template-columns: 50px repeat(6, minmax(0, 1fr)); align-items: center; flex: 1 0 auto;
  border-top: 1px solid rgba(90, 40, 20, 0.35); }
.f5-book .row b { font: 600 13px/1.15 system-ui, sans-serif; color: #96231a; white-space: nowrap; }
.f5-book .cell { text-align: center; }
.f5-book .row .cell { border-left: 1px solid rgba(90, 40, 20, 0.2); }
.f5-book .n { display: block; font-size: 20px; line-height: 1.05; white-space: nowrap; }
.f5-book .n.long { font-size: 17px; line-height: 1.24; }
.f5-book .p { display: block; font: 700 14px/1 var(--mono, monospace); color: #96231a; }
.f5-book .hint { flex: none; margin: 0; padding: 3px 0; border-top: 1px solid #96231a; color: #7c1c14;
  font: 600 12px/1.35 system-ui, sans-serif; }
@media (max-height: 740px) {
  .f5-book { padding: 3px 10px; }
  .f5-book .n { font-size: 18px; }
  .f5-book .n.long { font-size: 17px; line-height: 1.1; }
  .f5-book .p { font-size: 13px; }
  .f5-book .hint { padding: 1px 0; line-height: 1.25; }
}
@media (min-height: 801px) {
  .f5-book .row { grid-template-columns: 76px repeat(6, minmax(0, 1fr)); }
  .f5-book .n, .f5-book .n.long { font-size: 26px; line-height: 1.05; }
  .f5-book .p { font-size: 17px; }
  .f5-book .ex, .f5-book .row b { font-size: 16px; }
  .f5-book .hint { font-size: 14px; }
}
`;

const cell = (c: { suzhou: string; pos: number }) =>
    `<span class="cell"><span class="n${[...c.suzhou].length > 3 ? ' long' : ''}">${c.suzhou}</span><span class="p">${c.pos}</span></span>`;

/* show the card (in place of one already up); returns what closes it */
export function showBookCard({ rows, example, hints }: BookCardContent): () => void {
    const scene = document.getElementById('scene');
    if (!scene) return () => {};
    if (!document.getElementById('f5-book-css')) {
        const st = document.createElement('style');
        st.id = 'f5-book-css';
        st.textContent = CSS;
        document.head.appendChild(st);
    }
    scene.querySelector('.f5-book')?.remove();
    const newest = hints[hints.length - 1];
    const el = document.createElement('div');
    el.className = 'f5-book';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '暗码本 Code book');
    el.innerHTML = `<div class="ex">例：结果是 ${example.n} → ${cell(example)} → 这个环填 ${example.pos}
        <small>点击关闭 · click to close</small></div>
        ${rows.map((r) => `<div class="row"><b>第 ${r.room} 间</b>${r.cells.map(cell).join('')}</div>`).join('')}
        ${newest ? `<p class="hint">${hints.length}. ${newest.zh}</p>` : ''}`;
    for (const n of el.querySelectorAll<HTMLElement>('.n')) n.style.fontFamily = BRUSH;
    scene.appendChild(el);
    const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') close();
    };
    const close = () => {
        window.removeEventListener('keydown', onKey);
        el.remove();
    };
    window.addEventListener('keydown', onKey);
    el.addEventListener('click', close);
    return close;
}
