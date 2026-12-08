import { vi } from 'vitest';

/* Makes today's room modules importable in Node. They are plain browser code: they read location.hash and localStorage
   when they are imported (jsdom, set up by vitest.config.ts, answers), they paint a canvas texture at import time, they
   wait on the animation clock, and they make sound. */

/* a canvas 2D context that accepts everything and draws nothing (src/three/kit.js paints a spark texture on import) */
function stubContext(): unknown {
    const store = new Map<PropertyKey, unknown>();
    const self: unknown = new Proxy(() => undefined, {
        get: (_target, prop) => {
            if (store.has(prop)) return store.get(prop);
            if (prop === 'measureText') return (text: string) => ({ width: String(text).length * 8 });
            return self;
        },
        set: (_target, prop, value) => {
            store.set(prop, value);
            return true;
        },
        apply: () => self,
    });
    return self;
}
const context = stubContext();
HTMLCanvasElement.prototype.getContext = (() => context) as unknown as typeof HTMLCanvasElement.prototype.getContext;

/* time is instant: kit.js wait() is a gsap delayed call, which would take real seconds (and never fire without a screen) */
vi.mock('../../src/three/kit.js', async (importOriginal) => {
    const real = await importOriginal<Record<string, unknown>>();
    return { ...real, wait: () => Promise.resolve() };
});

/* sound: nothing plays, but every call is written down next to the api calls */
vi.mock('../../src/sound.js', async () => {
    const { report } = await import('./sink');
    return {
        sound: (...args: unknown[]) => report('audio.sound', args),
        soundOn: () => true,
        setSound: (...args: unknown[]) => report('audio.setSound', args),
        setAmbience: (...args: unknown[]) => report('audio.setAmbience', args),
        audioOut: () => null,
    };
});

/* Floor 3's instruments and her voice: every function becomes a recorder (the win sting is the one run() calls) */
vi.mock('../../src/levels/floor3/music.js', async (importOriginal) => {
    const real = await importOriginal<Record<string, unknown>>();
    const { report } = await import('./sink');
    const out: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(real)) {
        out[name] = typeof value === 'function' ? (...args: unknown[]) => report(`audio.${name}`, args) : value;
    }
    return out;
});
