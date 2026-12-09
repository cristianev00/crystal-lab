/* reel.ts  -  Floor 4's four films (art/*.mp4, 1280×720 H.264, inlined like the pictures: kit/art.ts filmUrl), played
   over the 3D window or inside an ending picture:
     opening-station  the station that night, full frame before the hall's title arrival (kit/cinema.ts), which then
                      fades up out of it under the card 郑州站 · 末班车
     flashback-1936   1936: Felix with his mother and father, in the ending before he boards (rooms/room6, kit/ending.ts)
     ending-home      the cave house in 巩县 with its lamp lit, the ending's last shot (it stays on its last frame)
     scare-window     room 5's window fright: when the student finds him against the lit window (rooms/room5)

   The rules, the same for all four:
   - muted, inline, never with controls; the world never waits on one: the caller goes on, and a film that has not
     started playing within a moment (or fails to load, or whose play() is refused) ends 'failed' and is gone without a
     word: the caller then shows what it showed before (the arrival, the still picture, nothing)
   - skippable like the arrivals (kit/cinema.ts): a press in the 3D window or on Run, Esc, or any other key ends it
     before the key does its own work, and the key is not taken (capture listeners, no preventDefault): what the
     student types still lands in the editor
   - code starting to run ends it at once (Run never waits); so does the stage dropping to its low tier
   - the low tier never makes one: low() true at the start ends it 'none' with nothing made (the callers then use
     their stills: the plain arrival, the photograph, the home picture)
   - its sound: the film stays muted, and its sound bed (kit/sampleNames.ts FILM_SOUND, a recorded film-* sample)
     plays on the floor's effects channel (kit/samples.ts, through kit/filmSound.ts) in step with the picture: started when the picture starts (or, if it is
     still decoding then, as soon as it is ready, at the picture's own time), stopped with the film however it ends
     (played through, skipped, failed, stopped). So it follows the 声音 switch and #calm (kit/samples.ts plays nothing
     there) and the film's own rules: no film on the low tier, no bed; the scare's bed only with the scare film. A test
     playing a film faster (rate > 1) gets no bed.
   QA (window.__F4_REEL__): log (name, how it ended, seconds shown, the bed when it played), active() (the film
   playing now, or null), skip(). */
import { type FilmName, filmUrl } from './art.ts';
import { type FilmBed, filmSound } from './filmSound.ts';
import { FILM_SOUND } from './sampleNames.ts';
import { codeRunning } from './scares.ts';

export type ReelEnd = 'done' | 'skipped' | 'failed' | 'none' | 'stopped';

export interface Reel {
    readonly name: FilmName;
    readonly playing: boolean;
    readonly video: HTMLVideoElement | null;
    /* how it ended */
    readonly ended: Promise<ReelEnd>;
    /* end it now (fading out over `fade` seconds; 0 at once); a reel that ended already stays as it is */
    stop(how?: ReelEnd, fade?: number): void;
}

export interface ReelOptions {
    /* where the film goes (it fills it): #scene by default */
    parent?: HTMLElement | null;
    /* the stage is on its low tier: no film */
    low?: () => boolean;
    /* skippable by a press or a key (default true; the opening is skipped through kit/cinema.ts instead) */
    skippable?: boolean;
    /* seconds to fade in, and out at the end (default 0.6 / 0.8) */
    fadeIn?: number;
    fadeOut?: number;
    /* keep the last frame up when it has played through (the ending's last shot) */
    hold?: boolean;
    /* faster (the tests), up to 16 */
    rate?: number;
    /* seconds it may take to start playing before it counts as failed (default 2.5) */
    startWithin?: number;
    className?: string;
}

interface LogEntry {
    name: FilmName;
    ended: ReelEnd | null;
    shown: number;
    reason?: string;
    at: number;
    /* its sound bed, once it started (and how far into it, seconds) */
    sound?: { name: string; from: number };
}

const playing = new Set<Reel & { skip(reason: string): void }>();
const qa = {
    log: [] as LogEntry[],
    active: (): FilmName | null => [...playing].find((r) => r.playing)?.name ?? null,
    /* every film, even the opening (skipped through kit/cinema.ts otherwise) */
    skip: () => {
        for (const r of [...playing]) r.stop('skipped', 0.35);
    },
};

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
.f4-reel { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: #000;
  pointer-events: none; opacity: 0; z-index: 4; transition: opacity var(--f4-reel-in, 0.6s) ease; }
.f4-reel.on { opacity: 1; }
.f4-reel.off { opacity: 0; transition: opacity var(--f4-reel-out, 0.8s) ease; }
`;
function ensureCss(): void {
    if (document.getElementById('f4-reel-css')) return;
    const st = document.createElement('style');
    st.id = 'f4-reel-css';
    st.textContent = CSS;
    document.head.appendChild(st);
}

/* an inlined film (a data: URL) as a blob URL, made once: a <video> seeks and buffers a blob better than a long
   data: URL */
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
    if (o.low?.()) return none(name, 'none');
    const url = filmUrl(name);
    const parent = o.parent === undefined ? document.getElementById('scene') : o.parent;
    if (!url || !parent) return none(name, url ? 'none' : 'failed');
    if (typeof HTMLVideoElement === 'undefined') return none(name, 'failed');
    listen();
    (window as unknown as { __F4_REEL__: typeof qa }).__F4_REEL__ = qa;
    ensureCss();

    const entry: LogEntry = { name, ended: null, shown: 0, at: performance.now() };
    qa.log.push(entry);
    const v = document.createElement('video');
    v.className = `f4-reel${o.className ? ` ${o.className}` : ''}`;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('aria-hidden', 'true');
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    v.style.setProperty('--f4-reel-in', `${o.fadeIn ?? 0.6}s`);
    v.style.setProperty('--f4-reel-out', `${o.fadeOut ?? 0.8}s`);

    let state: 'starting' | 'playing' | 'ended' = 'starting';
    let started = 0;
    let resolve: (how: ReelEnd) => void = () => {};
    const ended = new Promise<ReelEnd>((r) => {
        resolve = r;
    });
    const timers: ReturnType<typeof setTimeout>[] = [];
    let watch = 0;

    /* the sound bed: at the picture's own time, as long as there is more than a moment of it left */
    const bedName = FILM_SOUND[name] ?? null;
    if (bedName && !(o.rate && o.rate > 1)) filmSound()?.prefetch(bedName);
    let bed: FilmBed | null = null;
    const startBed = () => {
        if (bed || !bedName || state !== 'playing' || (o.rate && o.rate > 1)) return;
        const at = v.currentTime;
        if (!Number.isFinite(at) || (Number.isFinite(v.duration) && at > v.duration - 0.5)) return;
        bed = filmSound()?.play(bedName, { offset: at }) ?? null;
        if (bed) entry.sound = { name: bedName, from: +at.toFixed(2) };
    };

    const finish = (how: ReelEnd, fade: number, reason?: string) => {
        if (state === 'ended') return;
        state = 'ended';
        playing.delete(self);
        bed?.stop(how === 'done' ? 0.3 : Math.min(0.35, Math.max(0.05, fade)));
        for (const t of timers) clearTimeout(t);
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
            /* its last frame stays (the parent goes away with it) */
        } else if (fade > 0 && how !== 'failed') {
            v.style.setProperty('--f4-reel-out', `${fade}s`);
            v.classList.add('off');
            timers.length = 0;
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
            finish(how, fade);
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
        startBed();
    });
    /* it has to start within a moment, or the caller goes on without it */
    timers.push(
        setTimeout(
            () => {
                if (state === 'starting') finish('failed', 0, 'slow');
            },
            (o.startWithin ?? 2.5) * 1000,
        ),
    );
    /* code running, or the stage dropping to its low tier, ends it */
    watch = setInterval(() => {
        if (codeRunning()) finish('stopped', 0.2, 'run');
        else if (o.low?.()) finish('stopped', 0.4, 'low');
        else if (!v.isConnected) finish('stopped', 0, 'removed');
        else startBed();
    }, 100) as unknown as number;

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
