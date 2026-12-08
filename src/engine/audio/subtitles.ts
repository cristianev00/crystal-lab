/* subtitles.ts  -  a spoken line as text over the 3D window: Chinese large, English small under it (architecture §3).
   Uses the page's existing .caption style (src/style.css), the same bar Floor 3's singer uses, so nothing is lost
   with the sound off. One bar at a time: a new line replaces the old one. */
import type { Bilingual } from '../contract.ts';

let bar: HTMLElement | null = null;
let hideTimer: ReturnType<typeof setTimeout> | undefined;
let showTimer: ReturnType<typeof setTimeout> | undefined;

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] as string);

/* show `line` after `delay` seconds, for `hold` seconds (default: long enough to read it) */
export function subtitle(line: Bilingual, { delay = 0, hold }: { delay?: number; hold?: number } = {}): void {
    clearTimeout(showTimer);
    showTimer = setTimeout(() => {
        const scene = document.getElementById('scene');
        if (!scene) return;
        if (!bar?.isConnected) {
            bar = document.createElement('div');
            bar.className = 'caption';
            scene.appendChild(bar);
        }
        bar.innerHTML = `「${esc(line.zh)}」<span>${esc(line.en)}</span>`;
        bar.classList.add('on');
        clearTimeout(hideTimer);
        const ms = (hold ?? 3.2 + line.zh.length * 0.12) * 1000;
        hideTimer = setTimeout(() => bar?.classList.remove('on'), ms);
    }, delay * 1000);
}

/* take the bar away now (a room change) */
export function clearSubtitle(): void {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    bar?.classList.remove('on');
}
