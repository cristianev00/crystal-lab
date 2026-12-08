/* ending.ts  -  Floor 4's ending text (story doc, "Ending text") over the 3D window, after the last train has gone.
   The page's retro mono look: a dark card, Chinese large, English small under each line, one line after the other.
   It sits inside #scene (like the subtitle bar), so it never covers the editor or the task box; a click on it, or the
   room being left, takes it away. endingLines() is pure, so the tests use it.
   skipControl() is the finale's way out for the teacher: a small 跳过 Skip button in the corner of the 3D window, the
   Esc key, or a click anywhere on the 3D window jumps to the ending card. */
import type { Bilingual } from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';

export function endingLines(d: Floor4Data): Bilingual[] {
    const w = d.room6.word;
    return [
        { zh: '钟走到了 00:00。末班车进站了。', en: 'The clock reaches 00:00. The last train comes in.' },
        { zh: `他留下的词是「${w}」——${d.room6.meaning.zh}`, en: `The word he left was ${w}: ${d.room6.meaning.en}` },
        {
            zh: '菲利克斯回过头，向你挥了挥车票，上了开往巩义南的末班车。他终于可以回家了。',
            en: 'Felix turns round, waves his ticket at you, and gets on the last train to Gongyi South. He is going home at last.',
        },
        {
            zh: "五个房间，五个字母：一排字符，最后放一个 '\\0'，就是一句话。",
            en: "Five rooms, five letters: a row of characters with a '\\0' at the end is a word.",
        },
        { zh: '第四层通关！', en: 'Floor 4 is done!' },
    ];
}

const esc = (s: string) =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const CSS = `
.f4-ending { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; z-index: 5;
  background: rgba(0, 0, 0, 0); transition: background 1.6s; cursor: pointer; }
.f4-ending.on { background: rgba(0, 0, 0, 0.35); }
.f4-ending .card { max-width: min(560px, 90%); max-height: calc(100% - 16px); overflow: auto; padding: 10px 16px;
  background: rgba(8, 9, 9, 0.92); color: #eceae2; border: 1px solid #4a4a44; box-shadow: 3px 3px 0 #000; }
.f4-ending p { margin: 0 0 6px; font: 600 14px/1.3 system-ui, sans-serif; opacity: 0; transform: translateY(4px);
  transition: opacity 0.9s, transform 0.9s; }
.f4-ending p.on { opacity: 1; transform: none; }
.f4-ending p span { display: block; font: 400 11px/1.3 var(--mono, monospace); color: #a9a69b; margin-top: 1px; }
.f4-ending p.last { margin: 8px 0 0; font-size: 17px; letter-spacing: 1px; }
.f4-skip { position: absolute; right: 8px; bottom: 8px; z-index: 6; padding: 3px 9px; cursor: pointer;
  font: 600 12px/1.3 system-ui, sans-serif; color: #eceae2; background: rgba(8, 9, 9, 0.78);
  border: 1px solid #4a4a44; box-shadow: 2px 2px 0 #000; opacity: 0.8; }
.f4-skip:hover { opacity: 1; }
.f4-skip span { font: 400 11px/1.3 var(--mono, monospace); color: #a9a69b; margin-left: 6px; }
@media (min-height: 801px) {
  .f4-ending .card { padding: 16px 22px; }
  .f4-ending p { margin-bottom: 10px; font-size: 16px; }
  .f4-ending p span { font-size: 12px; }
  .f4-ending p.last { font-size: 20px; }
}
`;

export interface Ending {
    el: HTMLElement;
    remove(): void;
}

/* show the ending in #scene, a line every `gap` seconds */
export function showEnding(lines: Bilingual[], { gap = 1.4 }: { gap?: number } = {}): Ending | null {
    const scene = document.getElementById('scene');
    if (!scene) return null;
    ensureCss();
    scene.querySelector('.f4-ending')?.remove();
    const el = document.createElement('div');
    el.className = 'f4-ending';
    el.setAttribute('role', 'dialog');
    el.innerHTML = `<div class="card">${lines
        .map((l, i) => `<p class="${i === lines.length - 1 ? 'last' : ''}">${esc(l.zh)}<span>${esc(l.en)}</span></p>`)
        .join('')}</div>`;
    scene.appendChild(el);
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => el.classList.add('on'), 30));
    el.querySelectorAll('p').forEach((p, i) => {
        timers.push(setTimeout(() => p.classList.add('on'), 400 + i * gap * 1000));
    });
    const remove = () => {
        for (const t of timers) clearTimeout(t);
        el.remove();
    };
    el.addEventListener('click', remove);
    return { el, remove };
}

export interface SkipControl {
    /* resolves when the teacher asks to skip */
    readonly asked: Promise<void>;
    readonly used: boolean;
    remove(): void;
}

function ensureCss(): void {
    if (document.getElementById('f4-ending-css')) return;
    const st = document.createElement('style');
    st.id = 'f4-ending-css';
    st.textContent = CSS;
    document.head.appendChild(st);
}

/* the finale's skip: the button, Esc, or a click on the 3D window */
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
    button.className = 'f4-skip';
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
