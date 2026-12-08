/* locks.ts  -  the row of room buttons in the header: locked, open, the current one, solved (with the stars earned
   when hints cost stars). */
import type { LegacyRoom } from '../engine/contract.ts';
import { $ } from './page.ts';
import { levelName } from './task.ts';

export interface LockState {
    rooms: readonly LegacyRoom[];
    current: LegacyRoom | null;
    unlocked(id: number): boolean;
    isSolved(id: number): boolean;
    /* stars earned for a solved room, shown in its tooltip; null when hints cost nothing */
    earned: ((l: LegacyRoom) => number) | null;
    pick(l: LegacyRoom): void;
}

export function drawLocks(s: LockState): void {
    const nav = $('locks');
    nav.innerHTML = '';
    for (const l of s.rooms) {
        const b = document.createElement('button');
        b.textContent = l.label ? l.label.short : String(l.id);
        b.title = `${levelName(l)} ${l.zh.title} · ${l.en.title}`;
        b.disabled = !s.unlocked(l.id);
        if (s.current && s.current.id === l.id) b.classList.add('active');
        if (s.isSolved(l.id)) {
            b.classList.add('solved');
            if (s.earned) b.title += `  ${'★'.repeat(s.earned(l))}`;
        }
        b.addEventListener('click', () => s.pick(l));
        nav.appendChild(b);
    }
}
