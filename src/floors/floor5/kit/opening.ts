/* opening.ts  -  how Floor 5 opens, once a page: the arrival film (art/arrival.mp4, about 6 s, kit/reel.ts: the train
   stands at the halt by the Yellow River and Felix waits under the lamp), then the title card 巩县老宅 · 冬至 1936 over
   the arrival picture (art/title-arrival.webp), which then fades out onto the first room.
   - it starts with the first room the page builds (manifest.ts withRoomLife), whichever room that is, and never again
     on that page; leaving that room (a jump, a level button) takes it all away at once
   - the film is skippable like Floor 4's opening: a press in the 3D window or on Run, Esc or any key ends it (the key
     still does its own work); the card is skipped the same way. Code starting to run ends both
   - the low tier (stage.lowQuality, the weak lab PCs) gets no film: the card over its still at once
   - the card never takes a click (pointer-events: none): the room under it works throughout
   QA (window.__F5_OPENING__): log (what showed: 'film' / 'title', how each ended), active() ('film' | 'title' | null). */
import { pictureUrl } from './art.ts';
import { playReel, type Reel } from './reel.ts';
import { codeRunning } from './scares.ts';

export const TITLE = {
    zh: '巩县老宅',
    sub: '冬至 · 1936',
    en: 'THE OLD HOUSE IN GONGXIAN · WINTER SOLSTICE, 1936',
} as const;

/* seconds: the card fades in, stays, fades out */
export const CARD = { in: 1.2, hold: 3.6, out: 1.4 } as const;

interface LogEntry {
    what: 'film' | 'title';
    ended: string | null;
    at: number;
}
const qa = {
    log: [] as LogEntry[],
    active: (): 'film' | 'title' | null => null,
};
if (typeof window !== 'undefined') (window as unknown as { __F5_OPENING__: typeof qa }).__F5_OPENING__ = qa;

const CSS = `
.f5-title { position: absolute; inset: 0; z-index: 4; pointer-events: none; overflow: hidden; background: #040507 center / cover no-repeat;
  opacity: 0; transition: opacity var(--f5-title-in, 1.2s) ease; }
.f5-title.on { opacity: 1; }
.f5-title.off { opacity: 0; transition: opacity var(--f5-title-out, 1.4s) ease; }
.f5-title::before { content: ''; position: absolute; inset: 0 0 45% 0;
  background: linear-gradient(rgba(4, 5, 7, 0.62), rgba(4, 5, 7, 0)); }
.f5-title .card { position: absolute; left: 0; right: 0; top: 9%; text-align: center; }
.f5-title .zh { margin: 0; font: 700 40px/1.2 system-ui, sans-serif; letter-spacing: 0.3em; color: #eceae2;
  text-shadow: 2px 2px 0 #000, 0 0 18px rgba(0, 0, 0, 0.8); white-space: nowrap; padding-left: 0.3em; }
.f5-title .sub { display: block; margin-top: 6px; font: 400 16px/1.3 var(--mono, monospace); letter-spacing: 0.35em;
  color: #e0d2b2; text-shadow: 1px 1px 0 #000, 0 0 3px #000, 0 0 6px #000, 0 0 12px rgba(0, 0, 0, 0.95);
  white-space: nowrap; }
.f5-title .en { display: block; margin-top: 6px; font: 400 11px/1.3 var(--pixel, var(--mono, monospace));
  letter-spacing: 0.16em; color: #cfcbbd; text-shadow: 1px 1px 0 #000, 0 0 2px #000, 0 0 4px #000, 0 0 8px #000,
  0 0 14px rgba(0, 0, 0, 0.95); white-space: nowrap; }
@media (max-height: 760px) {
  .f5-title .zh { font-size: 32px; } .f5-title .sub { font-size: 14px; } .f5-title .en { font-size: 10px; } }
`;
function ensureCss(): void {
    if (document.getElementById('f5-title-css')) return;
    const st = document.createElement('style');
    st.id = 'f5-title-css';
    st.textContent = CSS;
    document.head.appendChild(st);
}

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn', 'OS']);

/* the title card over its picture; it fades by itself, or at once when skipped */
function titleCard(onGone: (how: string) => void): { remove(how: string): void } | null {
    const scene = document.getElementById('scene');
    if (!scene) return null;
    ensureCss();
    scene.querySelector('.f5-title')?.remove();
    const el = document.createElement('div');
    el.className = 'f5-title';
    el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--f5-title-in', `${CARD.in}s`);
    el.style.setProperty('--f5-title-out', `${CARD.out}s`);
    const pic = pictureUrl('title-arrival');
    if (pic) el.style.backgroundImage = `url("${pic}")`;
    el.innerHTML = `<div class="card"><p class="zh">${TITLE.zh}</p><span class="sub">${TITLE.sub}</span><span class="en">${TITLE.en}</span></div>`;
    scene.appendChild(el);
    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = (how: string, fade: number) => {
        if (done) return;
        done = true;
        for (const t of timers) clearTimeout(t);
        clearInterval(watch);
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('pointerdown', onPress, true);
        if (fade > 0) {
            el.style.setProperty('--f5-title-out', `${fade}s`);
            el.classList.add('off');
            setTimeout(() => el.remove(), fade * 1000 + 50);
        } else el.remove();
        onGone(how);
    };
    const onKey = (e: KeyboardEvent) => {
        if (!MODIFIERS.has(e.key)) finish('skipped', 0.35);
    };
    const onPress = (e: Event) => {
        const t = e.target as Element | null;
        if ((t && scene.contains(t)) || t?.closest?.('#run')) finish('skipped', 0.35);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPress, true);
    const watch = setInterval(() => {
        if (codeRunning()) finish('stopped', 0.2);
    }, 100);
    /* the first frame with the card off, then on (a transition needs both) */
    timers.push(setTimeout(() => el.classList.add('on'), 30));
    timers.push(setTimeout(() => finish('done', CARD.out), (CARD.in + CARD.hold) * 1000));
    return { remove: (how) => finish(how, 0) };
}

let opened = false;

/* the opening, if this page has not had it; returns what takes it away (the room is left) */
export function openFloor(stage: { lowQuality?: boolean } | null): () => void {
    if (opened || typeof document === 'undefined' || !document.getElementById('scene')) return () => {};
    opened = true;
    let left = false;
    let reel: Reel | null = null;
    let card: { remove(how: string): void } | null = null;
    let cardEntry: LogEntry | null = null;
    const low = () => !!stage?.lowQuality;

    const showCard = () => {
        if (left) return;
        cardEntry = { what: 'title', ended: null, at: performance.now() };
        qa.log.push(cardEntry);
        const entry = cardEntry;
        card = titleCard((how) => {
            entry.ended = how;
            card = null;
        });
        if (!card) entry.ended = 'none';
    };

    qa.active = () => (reel?.playing ? 'film' : card ? 'title' : null);
    const r = playReel('arrival', { low, fadeIn: 0.4, fadeOut: 0.6 });
    if (r.playing) {
        reel = r;
        const entry: LogEntry = { what: 'film', ended: null, at: performance.now() };
        qa.log.push(entry);
        void r.ended.then((how) => {
            entry.ended = how;
            reel = null;
            /* played through or failed: the card; skipped (a press, a key) or a run: straight to the room */
            if (how === 'done' || how === 'failed') showCard();
        });
    } else showCard();

    return () => {
        left = true;
        reel?.stop('stopped', 0);
        card?.remove('left');
    };
}
