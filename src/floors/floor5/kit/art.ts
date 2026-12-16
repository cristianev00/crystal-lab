/* art.ts  -  Floor 5's pictures and films (src/floors/floor5/art, the project owner's own generations, see that
   folder's LICENSE.txt and scripts/assets/floor5-art.ts), and the one model it borrows from Floor 4: Felix
   (src/floors/floor4/art/felix.glb). Only felix.glb of Floor 4's art is inlined, not the rest of its art and films
   (Floor 4's kit/art.ts globs all of them).
     pictures  title-arrival (the title card's background: kit/opening.ts), ending-card (kit/ending.ts), next-yard
               (room 5 seen through room 4's open door: kit/beyond.ts)
     films     arrival (before the title card), ending-lanterns (the finale, before the ending card); kit/reel.ts
   loadArt() is one of the floor's prepare steps: it parses the model and decodes the pictures before the first room is
   built. Anything that fails to load is reported and left out: kit/felix.ts then draws the plain code-made figure, and
   the cards are plain dark cards. QA: window.__F5_ART__() lists what loaded. */
import { loadGLBs } from '../../../engine/assets/gltf.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const glbs = import.meta.glob<string>('../../floor4/art/felix.glb', { eager: true, query: '?url', import: 'default' });
const pics = import.meta.glob<string>('../art/*.webp', { eager: true, query: '?url', import: 'default' });
const films = import.meta.glob<string>('../art/*.mp4', { eager: true, query: '?url', import: 'default' });
const base = (p: string) => (p.split('/').pop() as string).replace(/\.\w+$/, '');
const PIC_URLS = new Map<string, string>(Object.entries(pics).map(([p, u]) => [base(p), u]));
const FILM_URLS = new Map<string, string>(Object.entries(films).map(([p, u]) => [base(p), u]));

export type ModelName = 'felix';
export type PictureName = 'title-arrival' | 'ending-card' | 'next-yard';
export type FilmName = 'arrival' | 'ending-lanterns';

const models = new Map<string, Three>();
const images = new Map<string, HTMLImageElement>();
const errors: string[] = [];
let loaded = false;

function decode(name: string, url: string): Promise<void> {
    return new Promise((done) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            images.set(name, img);
            done();
        };
        img.onerror = () => {
            errors.push(`${name}: the picture did not decode`);
            done();
        };
        img.src = url;
    });
}

export async function loadArt(): Promise<void> {
    if (loaded || typeof document === 'undefined') return;
    loaded = true;
    const [got] = await Promise.all([
        loadGLBs(glbs, (name, e) => errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)),
        ...[...PIC_URLS].map(([n, u]) => decode(n, u)),
    ]);
    for (const [name, g] of got) {
        g.scene.traverse((o: Three) => {
            if (o.geometry) o.geometry.userData.shared = true;
            for (const m of o.material ? [].concat(o.material) : [])
                if ((m as Three).map) (m as Three).map.userData.shared = true;
        });
        models.set(name, g.scene);
    }
    if (errors.length) console.warn('Floor 5 art:', errors);
}

/* the loaded model itself: clone it (SkeletonUtils.clone) before adding it to a room */
export const model = (name: ModelName): Three | null => models.get(name) ?? null;
/* the picture's URL for CSS, once it decoded (null: the plain card) */
export const pictureUrl = (name: PictureName): string | null =>
    images.has(name) ? (PIC_URLS.get(name) ?? null) : null;
/* the decoded picture itself, for a texture (null: not there) */
export const pictureImage = (name: PictureName): HTMLImageElement | null => images.get(name) ?? null;
/* a film's URL (an inlined MP4), or null when the build has none */
export const filmUrl = (name: FilmName): string | null => FILM_URLS.get(name) ?? null;

if (typeof window !== 'undefined')
    (window as unknown as { __F5_ART__: unknown }).__F5_ART__ = () => ({
        models: [...models.keys()].sort(),
        pictures: [...images.keys()].sort(),
        films: [...FILM_URLS.keys()].sort(),
        errors: errors.slice(),
    });
