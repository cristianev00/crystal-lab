/* task.ts  -  the TASK window and the 3D window's title: the room's name, stars, concept, goal, note, the clue
   notebook, the "game calls" line, the hints shown so far and the story line. */
import type { Bilingual, LegacyRoom } from '../engine/contract.ts';
import { both, esc } from './output.ts';
import { $ } from './page.ts';

const stars = (n: number): string => '★'.repeat(n) + '☆'.repeat(4 - n);

/* the name of a room in the lock buttons' tooltips */
export const levelName = (l: LegacyRoom): string => (l.label ? l.label.zh : `第 ${l.id} 关`);

export function showTask(level: LegacyRoom): void {
    const z = level.zh;
    const e = level.en;
    $('scene-title').textContent = level.label
        ? `${level.label.zh} · ${level.label.en}`
        : `第 ${level.id} 关 / 5 · LEVEL ${level.id}`;
    $('task').innerHTML = `
        <div class="level"><h1>${z.title}</h1><span class="en">${e.title}</span><span class="stars" title="难度 Difficulty">${stars(level.stars)}</span><span class="concept">${z.concept}</span></div>
        <p class="goal">${both({ zh: z.task, en: e.task })}</p>
        <div class="note">${esc(z.note)}${e.note ? `<span class="en">${esc(e.note)}</span>` : ''}</div>
        <div class="cluebook" id="cluebook"></div>
        <div class="calls"><b>游戏会调用</b>${level.calls.map((c) => `<code>${esc(c)}</code>`).join(' ')}<span class="why">${esc(z.call)}<span class="en">${esc(e.call)}</span></span></div>
        <div class="hints" id="hints"></div>
        <p class="line story">${both({ zh: z.story, en: e.story })}</p>`;
}

/* the clue notebook in the task box: what the student found in this room (or nothing) */
export function showClue(clue: Bilingual | undefined): void {
    const el = document.getElementById('cluebook');
    if (!el) return;
    el.innerHTML = clue ? `<b>✓ 找到的线索 · clue found</b>${esc(clue.zh)}<span class="en">${esc(clue.en)}</span>` : '';
    el.classList.toggle('on', !!clue);
}

export const clueShown = (): boolean => !!document.getElementById('cluebook')?.classList.contains('on');

/* one more hint under the task; returns the element so the caller can scroll it into view */
export function addHint(number: number, hint: Bilingual, costLabel: string): HTMLDivElement {
    const div = document.createElement('div');
    div.className = 'hint';
    div.innerHTML = `<b>HINT ${number}${costLabel}</b>${hint.zh}<span class="en">${hint.en}</span>`;
    $('hints').appendChild(div);
    div.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return div;
}
