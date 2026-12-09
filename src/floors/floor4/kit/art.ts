/* art.ts  -  Floor 4's generated pictures, models and films (src/floors/floor4/art, the project owner's own
   generations; see its LICENSE.txt and scripts/assets/floor4-art.ts): Felix's rigged model and his hollow face for the
   jump scare, the last train's carriage, the Erqi tower, the open suitcase and the thermos, the platform clock; the
   city at night, the tunnel, the posters, the two ticket cards, the 1936 photograph, the station's front, the home in
   Gongyi, the ending card and Felix on his bench; the four films (kit/reel.ts plays them).

   Only this floor's build inlines them: the globs below live inside src/floors/floor4, which only Floor 4's entry
   imports (like kit/samples.ts), so Floors 1-3 do not grow.

   loadArt() is one of the floor's prepare steps: it parses the GLBs (Draco, through the engine's one glTF loader) and
   decodes the pictures before the first room is built, so every room can build synchronously. Anything that fails to
   load is reported and left out: hasModel()/texture() then say so, and every user falls back to what the room had
   before (the code-made Felix, the baked clock, a bare wall). Textures and geometry are marked shared, so a room
   change (Stage.clear) never throws away what the next room shows again.
   QA: window.__F4_ART__() lists what loaded and any error. */
import * as THREE from 'three';
import { loadGLBs } from '../../../engine/assets/gltf.ts';

// biome-ignore lint/suspicious/noExplicitAny: three.js ships no type declarations
type Three = any;

const glbs = import.meta.glob<string>('../art/*.glb', { eager: true, query: '?url', import: 'default' });
const pics = import.meta.glob<string>('../art/*.webp', { eager: true, query: '?url', import: 'default' });
const films = import.meta.glob<string>('../art/*.mp4', { eager: true, query: '?url', import: 'default' });
const base = (p: string) => (p.split('/').pop() as string).replace(/\.\w+$/, '');
const PIC_URLS = new Map<string, string>(Object.entries(pics).map(([p, u]) => [base(p), u]));
const FILM_URLS = new Map<string, string>(Object.entries(films).map(([p, u]) => [base(p), u]));

export type ModelName =
    | 'felix'
    | 'felix-hollow'
    | 'platform-clock'
    | 'train-car'
    | 'erqi-tower'
    | 'suitcase-open'
    | 'thermos';
export type FilmName = 'opening-station' | 'flashback-1936' | 'ending-home' | 'scare-window';
export type PictureName =
    | 'zhengzhou-night'
    | 'station-facade-1996'
    | 'platform-tunnel'
    | 'ticket-zhengzhou'
    | 'ticket-1936'
    | 'photo-felix-clara'
    | 'poster-henan-1'
    | 'poster-henan-2'
    | 'poster-henan-3'
    | 'gongyi-home'
    | 'ending-card'
    | 'felix-bench';

const models = new Map<string, Three>();
const textures = new Map<string, Three>();
const images = new Map<string, HTMLImageElement>();
const errors: string[] = [];
let loaded = false;

const share = (root: Three) => {
    root.traverse((o: Three) => {
        if (o.geometry) o.geometry.userData.shared = true;
        for (const m of o.material ? [].concat(o.material) : []) {
            for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'])
                if ((m as Three)[k]) (m as Three)[k].userData.shared = true;
        }
    });
};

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

/* the floor's prepare step: every model and picture, once */
export async function loadArt(): Promise<void> {
    if (loaded || typeof document === 'undefined') return;
    loaded = true;
    const [got] = await Promise.all([
        loadGLBs(glbs, (name, e) => errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)),
        ...[...PIC_URLS].map(([n, u]) => decode(n, u)),
    ]);
    for (const [name, g] of got) {
        share(g.scene);
        models.set(name, g.scene);
    }
    if (errors.length) console.warn('Floor 4 art:', errors);
}

export const hasModel = (name: ModelName): boolean => models.has(name);
/* the loaded model itself: clone it (SkeletonUtils.clone for the skinned Felix) before adding it to a room */
export const model = (name: ModelName): Three | null => models.get(name) ?? null;
export const hasPicture = (name: PictureName): boolean => images.has(name);
/* the picture as a data URL, for CSS (the ending) */
export const pictureUrl = (name: PictureName): string | null =>
    images.has(name) ? (PIC_URLS.get(name) ?? null) : null;
export const pictureSize = (name: PictureName): { w: number; h: number } | null => {
    const img = images.get(name);
    return img ? { w: img.naturalWidth, h: img.naturalHeight } : null;
};

/* one shared texture per picture (sRGB, mipmapped, anisotropic) */
export function texture(name: PictureName): Three | null {
    const have = textures.get(name);
    if (have) return have;
    const img = images.get(name);
    if (!img) return null;
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    t.userData.shared = true;
    textures.set(name, t);
    return t;
}
/* a film's URL (an inlined MP4), or null when the build has none */
export const filmUrl = (name: FilmName): string | null => FILM_URLS.get(name) ?? null;

/* the decoded picture, to draw into a canvas (the printed tickets) */
export const picture = (name: PictureName): HTMLImageElement | null => images.get(name) ?? null;

if (typeof window !== 'undefined')
    (window as unknown as { __F4_ART__: unknown }).__F4_ART__ = () => ({
        models: [...models.keys()].sort(),
        pictures: [...images.keys()].sort(),
        errors: errors.slice(),
    });

/* compile an object's shaders now (while the room is being built), not on the frame it first shows: the scares'
   cuts must not stall on a shader */
export function warmUp(stage: { renderer?: Three; camera?: Three; scene?: Three } | null, object: Three): void {
    const r = stage?.renderer;
    if (!r?.compile || !stage?.camera) return;
    const was: Three[] = [];
    object.traverse((o: Three) => {
        if (!o.visible) {
            was.push(o);
            o.visible = true;
        }
    });
    try {
        r.compile(object, stage.camera, stage.scene ?? null);
    } catch {
        /* it compiles when it first shows instead */
    }
    for (const o of was) o.visible = false;
}
