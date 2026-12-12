/* reel.ts  -  Floor 5's two films (art/*.mp4, H.264, inlined like the pictures: kit/art.ts filmUrl), played full frame
   over the 3D window:
     arrival          the train at the halt and Felix waiting under the lamp, before the floor's title card (kit/opening.ts)
     ending-lanterns  the lanterns go out across the snow, in the finale before the ending card (rooms/room6.scene.ts)
   Floor 4's kit/reel.ts, cut down (it is not imported: that would inline all of Floor 4's films), with the same rules:
   - muted, inline, never with controls; the world never waits on one: a film that has not started playing within a
     moment (or fails to load, or whose play() is refused) ends 'failed' and is gone without a word, and the caller
     shows what it would have shown without it
   - skippable (unless the caller skips it itself: the finale's 跳过 / Esc): a press in the 3D window or on Run, Esc, or
     any other key ends it before the key does its own work, and the key is not taken (capture listeners, no
     preventDefault): what the student types still lands in the editor
   - code starting to run ends it at once (Run never waits; not the finale's, which plays inside the run); so does the
     stage dropping to its low tier
   - the low tier never makes one: low() true at the start ends it 'none' with nothing made
   - no sound bed (Floor 5 has no film-* recording): the room's own sound goes on under it
   QA (window.__F5_REEL__): log (name, how it ended, seconds shown), active() (the film playing now, or null), skip(). */
import { type FilmName, filmUrl } from './art.ts';
import { codeRunning } from './scares.ts';

export type ReelEnd = 'done' | 'skipped' | 'failed' | 'none' | 'stopped';

export interface Reel {
    readonly name: FilmName;
    readonly playing: boolean;
    readonly video: HTMLVideoElement | null;
    readonly ended: Promise<ReelEnd>;
    /* end it now (fading out over `fade` seconds; 0 at once); a film held on its last frame is taken away */
    stop(how?: ReelEnd, fade?: number): void;
}

export interface ReelOptions {
    parent?: HTMLElement | null;
    low?: () => boolean;
    skippable?: boolean;
    fadeIn?: number;
    fadeOut?: number;
    /* keep the last frame up when it has played through */
    hold?: boolean;
    rate?: number;
    startWithin?: number;
    /* played by the room's own play() (the finale), while Run is disabled anyway: a run does not end it */
    duringRun?: boolean;
}

interface LogEntry {
    name: FilmName;
    ended: ReelEnd | null;
    shown: number;
    reason?: string;
    at: number;
}

const playing = new Set<Reel & { skip(reason: string): void }>();
const qa = {
    log: [] as LogEntry[],
    active: (): FilmName | null => [...playing].find((r) => r.playing)?.name ?? null,
    skip: () => {
        for (const r of [...playing]) r.stop('skipped', 0.35);
    },
};
if (typeof window !== 'undefined') (window as unknown as { __F5_REEL__: typeof qa }).__F5_REEL__ = qa;

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn', 'OS']);
let listening = false;
function listen(): void {
    if (listening || typeof window === 'undefined') return;
    listening = true;
    window.addEventListener(
        'pointerdown',
        (e) => {
            const t = e.target as Element | null;
            const scene = document.getElementById('scene');
            if (!((scene && t && scene.contains(t)) || t?.closest?.('#run'))) return;
            for (const r of [...playing]) r.skip('click');
        },
        true,
    );
    window.addEventListener(
        'keydown',
        (e) => {
            if (MODIFIERS.has(e.key)) return;
            for (const r of [...playing]) r.skip(e.key === 'Escape' ? 'esc' : 'key');
        },
        true,
    );
}

const CSS = `
.f5-reel { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: #000;
  pointer-events: none; opacity: 0; z-index: 4; transition: opacity var(--f5-reel-in, 0.6s) ease; }
.f5-reel.on { opacity: 1; }
.f5-reel.off { opacity: 0; transition: opacity var(--f5-reel-out, 0.8s) ease; }
`;
function ensureCss(): void {
    if (document.getElementById('f5-reel-css')) return;
    const st = document.createElement('style');
    st.id = 'f5-reel-css';
    st.textContent = CSS;
    document.head.appendChild(st);
}

/* an inlined film (a data: URL) as a blob URL, made once: a <video> seeks and buffers a blob better */
const blobs = new Map<string, string>();
function sourceOf(url: string): string {
    if (!url.startsWith('data:')) return url;
    const have = blobs.get(url);
    if (have) return have;
    try {
        const comma = url.indexOf(',');
        const type = /^data:([^;,]+)/.exec(url)?.[1] ?? 'video/mp4';
        const bin = atob(url.slice(comma + 1));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const out = URL.createObjectURL(new Blob([bytes], { type }));
        blobs.set(url, out);
        return out;
    } catch {
        return url;
    }
}

const none = (name: FilmName, how: ReelEnd): Reel => ({
    name,
    playing: false,
    video: null,
    ended: Promise.resolve(how),
    stop() {},
});

export function playReel(name: FilmName, o: ReelOptions = {}): Reel {
    if (typeof document === 'undefined') return none(name, 'none');
    if (o.low?.()) {
        qa.log.push({ name, ended: 'none', shown: 0, reason: 'low', at: performance.now() });
        return none(name, 'none');
    }
    const url = filmUrl(name);
    const parent = o.parent === undefined ? document.getElementById('scene') : o.parent;
    if (!url || !parent || typeof HTMLVideoElement === 'undefined') return none(name, url ? 'none' : 'failed');
    listen();
    ensureCss();

    const entry: LogEntry = { name, ended: null, shown: 0, at: performance.now() };
    qa.log.push(entry);
    const v = document.createElement('video');
    v.className = 'f5-reel';
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('aria-hidden', 'true');
    v.setAttribute('data-film', name);
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.style.setProperty('--f5-reel-in', `${o.fadeIn ?? 0.6}s`);
    v.style.setProperty('--f5-reel-out', `${o.fadeOut ?? 0.8}s`);

    let state: 'starting' | 'playing' | 'ended' = 'starting';
    let started = 0;
    let resolve: (how: ReelEnd) => void = () => {};
    const ended = new Promise<ReelEnd>((r) => {
        resolve = r;
    });
    let startTimer: ReturnType<typeof setTimeout> | undefined;
    let watch: ReturnType<typeof setInterval> | undefined;

    const finish = (how: ReelEnd, fade: number, reason?: string) => {
        if (state === 'ended') return;
        state = 'ended';
        playing.delete(self);
        clearTimeout(startTimer);
        clearInterval(watch);
        entry.ended = how;
        entry.shown = started ? +((performance.now() - started) / 1000).toFixed(2) : 0;
        if (reason) entry.reason = reason;
        const gone = () => {
            try {
                v.pause();
                v.removeAttribute('src');
                v.load();
            } catch {
                /* a video that never loaded */
            }
            v.remove();
        };
        if (how === 'done' && o.hold) {
            /* its last frame stays */
        } else if (fade > 0 && how !== 'failed') {
            v.style.setProperty('--f5-reel-out', `${fade}s`);
            v.classList.add('off');
            setTimeout(gone, fade * 1000 + 50);
        } else gone();
        resolve(how);
    };

    const self = {
        name,
        get playing() {
            return state !== 'ended';
        },
        video: v,
        ended,
        stop(how: ReelEnd = 'stopped', fade = o.fadeOut ?? 0.8) {
            /* a held last frame goes now */
            if (state === 'ended') v.remove();
            else finish(how, fade);
        },
        skip(reason: string) {
            if (o.skippable === false) return;
            finish('skipped', 0.35, reason);
        },
    };

    v.addEventListener('error', () => finish('failed', 0, 'error'));
    v.addEventListener('ended', () => finish('done', o.fadeOut ?? 0.8));
    v.addEventListener('playing', () => {
        if (state !== 'starting') return;
        state = 'playing';
        started = performance.now();
        v.classList.add('on');
    });
    startTimer = setTimeout(
        () => {
            if (state === 'starting') finish('failed', 0, 'slow');
        },
        (o.startWithin ?? 2.5) * 1000,
    );
    watch = setInterval(() => {
        if (!o.duringRun && codeRunning()) finish('stopped', 0.2, 'run');
        else if (o.low?.()) finish('stopped', 0.4, 'low');
        else if (!v.isConnected) finish('stopped', 0, 'removed');
    }, 100);

    playing.add(self);
    parent.appendChild(v);
    v.src = sourceOf(url);
    if (o.rate && o.rate > 1) v.playbackRate = Math.min(16, o.rate);
    try {
        const p = v.play();
        if (p && typeof p.catch === 'function') p.catch(() => finish('failed', 0, 'refused'));
    } catch {
        finish('failed', 0, 'refused');
    }
    if (o.rate && o.rate > 1) v.playbackRate = Math.min(16, o.rate);
    return self;
}
