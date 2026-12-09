/* ending.ts  -  Floor 4's ending text (story doc, "Ending text") over the 3D window, after the last train has gone.
   The page's retro mono look: a dark card, Chinese large, English small under each line, one line after the other.
   It sits inside #scene (like the subtitle bar), so it never covers the editor or the task box; a click on it, or the
   room being left, takes it away. endingLines() is pure, so the tests use it.
   Behind the card, when the floor's pictures loaded (kit/art.ts; room 6 passes their URLs), the ending's pictures
   follow one another, each fading in over the last with a slow push in: the station's front that night, 1936 (the
   film flashback-1936: Felix with his mother and father), Felix stepping up into the carriage with his ticket, then
   home - the cave house in 巩县 (Gongyi) with its lamp lit, in the snow, where his father waits (the film ending-home,
   held on its last frame). A picture that has a film plays it inside itself (kit/reel.ts), over its still: on the low
   tier, or when the film fails, or a press or key skips it, the still is what shows. Felix is Clara's son (Floor 3's singer); his father is from 巩县. He waited for this
   train one winter night in 1936 and was still waiting 60 years later.
   The card then sits low on the left as a caption, one line at a time (the last two stay), so the pictures read.
   Without the pictures the card holds every line, centred; in a short 3D window (the lab screens: about 500 × 250 px
   at 1280 × 720) where they cannot all fit, it first sets them a little smaller (down to SHRINK), then rolls: a line
   shows only once it comes, and the oldest go (never the last) so the card always fits inside the window.
   skipControl() is the finale's way out for the teacher: a small 跳过 Skip button in the corner of the 3D window, the
   Esc key, or a click anywhere on the 3D window jumps to the ending card. */
import type { Bilingual } from '../../../engine/contract.ts';
import type { Floor4Data } from '../data.ts';
import type { FilmName } from './art.ts';
import { playReel, type Reel } from './reel.ts';

/* the line the ending gains when the student brought him his suitcase (room 4, kit/belongings.ts) */
export const SUITCASE_LINE: Bilingual = { zh: '他拿回了自己的箱子。', en: 'He has his suitcase back.' };
/* where it goes: right after he boards */
const SUITCASE_AT = 3;

export function endingLines(d: Floor4Data, o: { suitcase?: boolean } = {}): Bilingual[] {
    const w = d.room6.word;
    const lines: Bilingual[] = [
        {
            zh: '钟走到了 00:00。1936 年的那班末班车，终于进站了。',
            en: 'The clock reaches 00:00. The last train of 1936 comes in at last.',
        },
        { zh: `他留下的词是「${w}」——${d.room6.meaning.zh}`, en: `The word he left was ${w}: ${d.room6.meaning.en}` },
        {
            zh: '克拉拉的儿子菲利克斯挥了挥车票，上了回巩县的车。',
            en: "Felix, Clara's son, waves his ticket and boards the train home to Gongxian.",
        },
        {
            zh: '车厢里响起妈妈的歌。巩县家里亮着灯，爸爸在等他。',
            en: "His mother's song plays in the carriage. In Gongxian the lamp is lit; his father is waiting.",
        },
        {
            zh: "五个房间，五个字母：一排字符，最后放一个 '\\0'，就是一句话。",
            en: "Five rooms, five letters: a row of characters with a '\\0' at the end is a word.",
        },
        { zh: '第四层通关！', en: 'Floor 4 is done!' },
    ];
    if (o.suitcase) lines.splice(SUITCASE_AT, 0, SUITCASE_LINE);
    return lines;
}

/* the lines' times (seconds) with the suitcase line slotted in when it is there: halfway between the boarding line
   and the next, so every other line keeps its time (and the card its moment) */
export function endingAt(at: number[], suitcase: boolean): number[] {
    if (!suitcase) return at;
    const a = at[SUITCASE_AT - 1] ?? 0;
    const b = at[SUITCASE_AT] ?? a + 2;
    return [...at.slice(0, SUITCASE_AT), +((a + b) / 2).toFixed(2), ...at.slice(SUITCASE_AT)];
}

const esc = (s: string) =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

const CSS = `
.f4-ending { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; z-index: 5;
  background: rgba(0, 0, 0, 0); transition: background 1.6s; cursor: pointer; }
.f4-ending.on { background: rgba(0, 0, 0, 0.35); }
.f4-ending.pics { align-items: flex-end; justify-content: flex-start; padding: 0 0 12px 12px; box-sizing: border-box; }
.f4-ending .pic { position: absolute; inset: 0; background: #000 center / cover no-repeat; opacity: 0; overflow: hidden;
  transition: opacity 2.2s ease-in-out; filter: saturate(0.82) brightness(0.86) contrast(1.04); }
.f4-ending .pic.on { opacity: 1; animation: f4-push 16s linear forwards; }
.f4-ending .shade { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity 2.2s;
  background: radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%),
    linear-gradient(to top, rgba(0,0,0,0.6), rgba(0,0,0,0) 45%); }
.f4-ending.pics .card { position: relative; max-width: min(460px, 62%); background: rgba(8, 9, 9, 0.8); }
.f4-ending.pics p:not(.on), .f4-ending.pics p.past { display: none; }
.f4-ending.pics p.on { animation: f4-in 0.9s both; }
@keyframes f4-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.f4-ending .pic.on ~ .shade { opacity: 1; }
@keyframes f4-push { from { transform: scale(1.0); } to { transform: scale(1.07); } }
@media (prefers-reduced-motion: reduce) { .f4-ending .pic.on { animation: none; } }
.f4-ending .card { max-width: min(560px, 90%); max-height: calc(100% - 16px); overflow: auto; padding: 10px 16px;
  background: rgba(8, 9, 9, 0.92); color: #eceae2; border: 1px solid #4a4a44; box-shadow: 3px 3px 0 #000; }
.f4-ending p { margin: 0 0 calc(6px * var(--k, 1)); font: 600 calc(14px * var(--k, 1))/1.3 system-ui, sans-serif;
  opacity: 0; transform: translateY(4px); transition: opacity 0.9s, transform 0.9s; }
.f4-ending p.on { opacity: 1; transform: none; }
.f4-ending p span { display: block; font: 400 calc(11px * var(--k, 1))/1.3 var(--mono, monospace); color: #a9a69b;
  margin-top: 1px; }
.f4-ending p.last { margin: 8px 0 0; font-size: calc(17px * var(--k, 1)); letter-spacing: 1px; }
.f4-ending.roll p:not(.on), .f4-ending p.gone { display: none; }
.f4-ending.roll p.on { animation: f4-in 0.9s both; }
.f4-skip { position: absolute; right: 8px; bottom: 8px; z-index: 6; padding: 3px 9px; cursor: pointer;
  font: 600 12px/1.3 system-ui, sans-serif; color: #eceae2; background: rgba(8, 9, 9, 0.78);
  border: 1px solid #4a4a44; box-shadow: 2px 2px 0 #000; opacity: 0.8; }
.f4-skip:hover { opacity: 1; }
.f4-skip span { font: 400 11px/1.3 var(--mono, monospace); color: #a9a69b; margin-left: 6px; }
@media (min-height: 801px) {
  .f4-ending .card { padding: 16px 22px; }
  .f4-ending p { margin-bottom: calc(10px * var(--k, 1)); font-size: calc(16px * var(--k, 1)); }
  .f4-ending p span { font-size: calc(12px * var(--k, 1)); }
  .f4-ending p.last { font-size: calc(20px * var(--k, 1)); }
}
`;

export interface Ending {
    el: HTMLElement;
    remove(): void;
}

/* the least scale of the card's text before it rolls instead (the English stays at least 10 px, the Chinese 12.8) */
const SHRINK = 0.92;

/* the card without pictures fits its window: a little smaller first, then rolling (the oldest lines go) */
export function fitCard(el: HTMLElement): void {
    const card = el.querySelector<HTMLElement>('.card');
    if (!card || el.classList.contains('pics')) return;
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
    for (const p of shown.slice(0, -1)) {
        if (!over()) break;
        p.classList.add('gone');
    }
}

/* QA (window.__F4_ENDING__): noPictures (true: the card as when the pictures failed to load, for the screenshots) */
const qa = { noPictures: false };
if (typeof window !== 'undefined') (window as unknown as { __F4_ENDING__: typeof qa }).__F4_ENDING__ = qa;

/* the pictures behind the card: [url of the still, seconds after the start it fades in, the film it plays, if any] */
export type EndingPicture = [string, number, FilmName?];

/* show the ending in #scene, a line every `gap` seconds */
export function showEnding(
    lines: Bilingual[],
    {
        gap = 1.4,
        pictures: given = [],
        at,
        low,
    }: { gap?: number; pictures?: EndingPicture[]; at?: number[]; low?: () => boolean } = {},
): Ending | null {
    const pictures = qa.noPictures ? [] : given;
    const scene = document.getElementById('scene');
    if (!scene) return null;
    ensureCss();
    scene.querySelector('.f4-ending')?.remove();
    const el = document.createElement('div');
    el.className = pictures.length ? 'f4-ending pics' : 'f4-ending';
    el.setAttribute('role', 'dialog');
    const pics = pictures
        .map(([url]) => `<div class="pic" style="background-image:url('${esc(url)}')"></div>`)
        .join('');
    el.innerHTML = `${pics}${pictures.length ? '<div class="shade"></div>' : ''}<div class="card">${lines
        .map((l, i) => `<p class="${i === lines.length - 1 ? 'last' : ''}">${esc(l.zh)}<span>${esc(l.en)}</span></p>`)
        .join('')}</div>`;
    scene.appendChild(el);
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => el.classList.add('on'), 30));
    const reels: Reel[] = [];
    el.querySelectorAll('.pic').forEach((pic, i) => {
        const film = pictures[i]?.[2];
        timers.push(
            setTimeout(
                () => {
                    pic.classList.add('on');
                    /* its film inside it, over the still; the last picture's film stays on its last frame */
                    if (film)
                        reels.push(
                            playReel(film, {
                                parent: pic as HTMLElement,
                                low,
                                fadeIn: 1.2,
                                fadeOut: 1.0,
                                hold: i === pictures.length - 1,
                            }),
                        );
                },
                30 + (pictures[i]?.[1] ?? 0) * 1000,
            ),
        );
    });
    const ps = [...el.querySelectorAll('p')];
    ps.forEach((p, i) => {
        const t = at?.[i] !== undefined ? at[i] * 1000 : 400 + i * gap * 1000;
        timers.push(
            setTimeout(() => {
                p.classList.add('on');
                fitCard(el);
                /* over the pictures: a caption, the line before it goes (the last line keeps the one before it) */
                if (pictures.length)
                    ps.forEach((q, j) => {
                        if (j < i && !(i === ps.length - 1 && j === i - 1)) q.classList.add('past');
                    });
            }, t),
        );
    });
    /* without pictures: the card fits its window, now and when the window changes size */
    const refit = () => fitCard(el);
    if (!pictures.length) {
        refit();
        window.addEventListener('resize', refit);
    }
    const remove = () => {
        window.removeEventListener('resize', refit);
        for (const t of timers) clearTimeout(t);
        for (const r of reels) r.stop('stopped', 0);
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
