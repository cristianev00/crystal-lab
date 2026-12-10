/* ending.ts  -  Floor 5's ending card over the 3D window, after the finale (room6.logic.ts endingText(): the household
   at the station, this PC's phrase, the lesson, the next floor, done), with the media credit line under it. Floor 4's
   card (floor4/kit/ending.ts) in short: the ending picture (art/ending-card.webp: Felix in the doorway, the lanterns
   going out to the halt) full frame behind a dark, half-clear card on its right (Felix stands on the left), Chinese
   large, English small, one line after the other (no picture: the plain dark card over the room); in a short 3D
   window it sets the lines a little smaller, then rolls (the oldest go, never the last nor the phrase).
   It sits in #scene, so it never covers the editor; a click on it, or leaving the room, takes it away.
   skipControl(): the finale's way out for the teacher, a 跳过 Skip button, Esc, or a click on the 3D window. */
import type { Bilingual } from '../../../engine/contract.ts';
import type { Floor5Data } from '../data.ts';
import { endingText } from '../rooms/room6.logic.ts';

export const CREDIT = 'Music: Google Magenta RealTime 2 (CC-BY 4.0) · Voices & sounds: ElevenLabs';

export const endingLines = (d: Floor5Data): Bilingual[] => endingText(d);

const esc = (s: string) =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const CSS = `
.f5-ending { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; z-index: 5;
  background: rgba(0, 0, 0, 0); transition: background 1.6s; cursor: pointer; }
.f5-ending.on { background: rgba(0, 0, 0, 0.45); }
.f5-ending.pic { justify-content: flex-end; padding-right: 2%; box-sizing: border-box;
  background: #040507 var(--f5-pic) 30% 50% / cover no-repeat; opacity: 0; transition: opacity 1.6s; }
.f5-ending.pic.on { opacity: 1; }
.f5-ending.pic .card { max-width: min(560px, 68%); background: rgba(6, 7, 8, 0.78); backdrop-filter: blur(2px); }
.f5-ending .card { max-width: min(560px, 90%); max-height: calc(100% - 16px); overflow: auto; padding: 10px 16px;
  background: rgba(8, 9, 9, 0.92); color: #eceae2; border: 1px solid #4a4a44; box-shadow: 3px 3px 0 #000; }
.f5-ending p { margin: 0 0 calc(6px * var(--k, 1)); font: 600 calc(14px * var(--k, 1))/1.3 system-ui, sans-serif;
  opacity: 0; transform: translateY(4px); transition: opacity 0.9s, transform 0.9s; }
.f5-ending p.on { opacity: 1; transform: none; }
.f5-ending p span { display: block; font: 400 calc(11px * var(--k, 1))/1.3 var(--mono, monospace); color: #a9a69b;
  margin-top: 1px; }
.f5-ending p.last { margin: 8px 0 0; font-size: calc(17px * var(--k, 1)); letter-spacing: 1px; }
.f5-ending .credit { margin: 6px 0 0; font: 400 calc(10px * var(--k, 1))/1.3 var(--mono, monospace); color: #a8a59a;
  opacity: 0; transition: opacity 0.9s; }
.f5-ending .credit.on { opacity: 1; }
.f5-ending.roll p:not(.on), .f5-ending p.gone { display: none; }
@keyframes f5-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.f5-ending.roll p.on { animation: f5-in 0.9s both; }
.f5-skip { position: absolute; right: 8px; bottom: 8px; z-index: 6; padding: 3px 9px; cursor: pointer;
  font: 600 12px/1.3 system-ui, sans-serif; color: #eceae2; background: rgba(8, 9, 9, 0.78);
  border: 1px solid #4a4a44; box-shadow: 2px 2px 0 #000; opacity: 0.8; }
.f5-skip:hover { opacity: 1; }
.f5-skip span { font: 400 11px/1.3 var(--mono, monospace); color: #a9a69b; margin-left: 6px; }
@media (min-height: 801px) {
  .f5-ending .card { padding: 16px 22px; }
  .f5-ending p { margin-bottom: calc(10px * var(--k, 1)); font-size: calc(16px * var(--k, 1)); }
  .f5-ending p span { font-size: calc(12px * var(--k, 1)); }
  .f5-ending p.last { font-size: calc(20px * var(--k, 1)); }
}
`;

function ensureCss(): void {
    if (document.getElementById('f5-ending-css')) return;
    const st = document.createElement('style');
    st.id = 'f5-ending-css';
    st.textContent = CSS;
    document.head.appendChild(st);
}

export interface Ending {
    el: HTMLElement;
    remove(): void;
}

const SHRINK = 0.92;

export function fitCard(el: HTMLElement): void {
    const card = el.querySelector<HTMLElement>('.card');
    if (!card) return;
    const over = () => card.scrollHeight > card.clientHeight + 1;
    const ps = [...card.querySelectorAll('p')];
    el.classList.remove('roll');
    for (const p of ps) p.classList.remove('gone');
    let k = 1;
    card.style.setProperty('--k', '1');
    while (over() && k > SHRINK + 1e-6) {
        k = Math.max(SHRINK, k - 0.04);
        card.style.setProperty('--k', String(k));
    }
    if (!over()) return;
    el.classList.add('roll');
    const shown = ps.filter((p) => p.classList.contains('on'));
    /* the oldest go first; never the last, and never the phrase (.keep) unless nothing else is left to go */
    const goable = shown.slice(0, -1);
    for (const p of [
        ...goable.filter((q) => !q.classList.contains('keep')),
        ...goable.filter((q) => q.classList.contains('keep')),
    ]) {
        if (!over()) break;
        p.classList.add('gone');
    }
}

/* picture: the ending picture's URL (kit/art.ts pictureUrl('ending-card'), passed in so this file stays free of the
   art loader: the tests import it) */
export function showEnding(
    lines: Bilingual[],
    { gap = 1.4, picture = null }: { gap?: number; picture?: string | null } = {},
): Ending | null {
    const scene = document.getElementById('scene');
    if (!scene) return null;
    ensureCss();
    scene.querySelector('.f5-ending')?.remove();
    const el = document.createElement('div');
    el.className = 'f5-ending';
    const pic = picture;
    if (pic) {
        el.classList.add('pic');
        el.style.setProperty('--f5-pic', `url("${pic}")`);
    }
    el.setAttribute('role', 'dialog');
    el.innerHTML = `<div class="card">${lines
        .map((l, i) => {
            /* the phrase (the line that quotes it) stays up when the card rolls */
            const cls = [i === lines.length - 1 ? 'last' : '', l.zh.includes('「') ? 'keep' : ''].filter(Boolean);
            return `<p class="${cls.join(' ')}">${esc(l.zh)}<span>${esc(l.en)}</span></p>`;
        })
        .join('')}<div class="credit">${esc(CREDIT)}</div></div>`;
    scene.appendChild(el);
    const timers: ReturnType<typeof setTimeout>[] = [setTimeout(() => el.classList.add('on'), 30)];
    const ps = [...el.querySelectorAll('p')];
    ps.forEach((p, i) => {
        timers.push(
            setTimeout(
                () => {
                    p.classList.add('on');
                    fitCard(el);
                },
                400 + i * gap * 1000,
            ),
        );
    });
    timers.push(setTimeout(() => el.querySelector('.credit')?.classList.add('on'), 400 + ps.length * gap * 1000));
    const refit = () => fitCard(el);
    refit();
    window.addEventListener('resize', refit);
    const remove = () => {
        window.removeEventListener('resize', refit);
        for (const t of timers) clearTimeout(t);
        el.remove();
    };
    el.addEventListener('click', remove);
    return { el, remove };
}

export interface SkipControl {
    readonly asked: Promise<void>;
    readonly used: boolean;
    remove(): void;
}

export function skipControl(): SkipControl {
    let used = false;
    let resolve: () => void = () => {};
    const asked = new Promise<void>((r) => {
        resolve = r;
    });
    const scene = typeof document !== 'undefined' ? document.getElementById('scene') : null;
    if (!scene)
        return {
            asked,
            get used() {
                return used;
            },
            remove() {},
        };
    ensureCss();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'f5-skip';
    button.innerHTML = '跳过 ▸▸<span>Skip · Esc</span>';
    const skip = (e?: Event) => {
        if (used) return;
        e?.preventDefault();
        e?.stopPropagation();
        used = true;
        remove();
        resolve();
    };
    const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') skip(e);
    };
    const onClick = (e: Event) => skip(e);
    const remove = () => {
        button.remove();
        window.removeEventListener('keydown', onKey, true);
        scene.removeEventListener('pointerdown', onClick, true);
    };
    scene.appendChild(button);
    window.addEventListener('keydown', onKey, true);
    scene.addEventListener('pointerdown', onClick, true);
    return {
        asked,
        get used() {
            return used;
        },
        remove,
    };
}
