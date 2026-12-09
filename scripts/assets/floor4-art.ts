/* floor4-art.ts  -  Floor 4's generated pictures and models (the project owner's own generations, see
   src/floors/floor4/art/LICENSE.txt), converted for the single offline HTML file.

     pnpm tsx scripts/assets/floor4-art.ts [--in <drop folder>]

   --in defaults to ../crystal-lab/media-in/floor4 next to this checkout (the main checkout's gitignored drop folder:
   3d/*.glb and img/*.png). Writes src/floors/floor4/art/: the models as GLB, the pictures as WebP. Needs cwebp on the
   PATH (Homebrew: brew install webp); gltf-transform comes with the project's dev dependencies.

   Models, per GLB, in this order (any gltf-transform step AFTER Draco writes the geometry back out uncompressed and
   interleaved, see build-floor.ts; Draco is therefore always the last step and is checked):
     1. resize the textures (PNG) to the model's own size, when it has one
     2. every texture to WebP (quality 90: the face and the cloth keep their grain)
     3. Draco geometry, last. The room GLBs are Draco too, and the build already inlines three.js's Draco decoder
        (engine/assets/gltf.ts), so a Draco model costs no extra decoder bytes. Draco keeps a skinned mesh's
        JOINTS_0/WEIGHTS_0 (generic attributes, decoded with their accessor's type by GLTFLoader).
   Pictures: cwebp at a sensible size per picture (the 3D window is about 700 px wide on a lab screen). The ticket is
   cut out of its white background first (flood fill from the border over near-white pixels: the alpha channel). */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'src/floors/floor4/art');

/* the models the game uses (train-car, erqi-tower, suitcase-open and thermos are not used: they will be made again) */
/* `as`: the name in the game, when it is not the drop's (station-* reads as a sample name to test/floor4/media.test.ts) */
const MODELS: { name: string; texturePx?: number; as?: string }[] = [
    { name: 'felix' }, // 2048 px: the finale comes close
    { name: 'felix-hollow' }, // 2048 px: 0.36 s right in front of the camera
    { name: 'station-clock', texturePx: 1024, as: 'platform-clock' }, // a clock 3 m up a wall
];

/* the pictures: [source, width (px, keeps the aspect), WebP quality, cut out the white background] */
const PICTURES: [string, number, number, boolean?][] = [
    ['zhengzhou-night', 3072, 86],
    ['station-facade-1996', 2048, 86],
    ['platform-tunnel', 2048, 86],
    ['ticket-zhengzhou', 1024, 90, true],
    ['photo-felix-clara', 1280, 88],
    ['poster-henan-1', 768, 88],
    ['poster-henan-2', 768, 88],
    ['poster-henan-3', 768, 88],
    ['gongyi-home', 2048, 88],
    ['ending-card', 2048, 88],
];

function arg(name: string, fallback: string): string {
    const i = process.argv.indexOf(name);
    return i >= 0 ? (process.argv[i + 1] as string) : fallback;
}

function run(cmd: string, args: string[]): string {
    const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.status !== 0) {
        console.error(out.split('\n').slice(-40).join('\n'));
        throw new Error(`${cmd} ${args.slice(0, 2).join(' ')} … exited with ${r.status}`);
    }
    return out;
}

function extensions(file: string): string[] {
    const buf = readFileSync(file);
    const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
    return json.extensionsUsed ?? [];
}

/* near-white, low-saturation pixels reachable from the border become transparent; a soft 1 px edge */
function cutOut(src: string, dst: string): void {
    const png = PNG.sync.read(readFileSync(src));
    const { width: w, height: h, data } = png;
    const bg = new Uint8Array(w * h);
    const whiteish = (i: number) => {
        const r = data[i * 4] as number;
        const g = data[i * 4 + 1] as number;
        const b = data[i * 4 + 2] as number;
        return Math.min(r, g, b) > 214 && Math.max(r, g, b) - Math.min(r, g, b) < 26;
    };
    const stack: number[] = [];
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    while (stack.length) {
        const i = stack.pop() as number;
        if (bg[i] || !whiteish(i)) continue;
        bg[i] = 1;
        const x = i % w;
        const y = (i / w) | 0;
        if (x > 0) stack.push(i - 1);
        if (x < w - 1) stack.push(i + 1);
        if (y > 0) stack.push(i - w);
        if (y < h - 1) stack.push(i + w);
    }
    for (let i = 0; i < w * h; i++) {
        if (bg[i]) {
            data[i * 4 + 3] = 0;
            continue;
        }
        /* next to the background: half transparent, so the edge is not jagged */
        const x = i % w;
        const y = (i / w) | 0;
        const near =
            (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w]);
        if (near) data[i * 4 + 3] = 140;
    }
    writeFileSync(dst, PNG.sync.write(png));
}

function main(): void {
    const IN = resolve(arg('--in', join(ROOT, '..', '..', 'crystal-lab', 'media-in', 'floor4')));
    if (!existsSync(IN)) throw new Error(`no drop folder at ${IN} (pass --in)`);
    mkdirSync(OUT, { recursive: true });
    const tmp = join(tmpdir(), `floor4-art-${process.pid}`);
    mkdirSync(tmp, { recursive: true });
    const cli = join(ROOT, 'node_modules', '.bin', 'gltf-transform');
    const report: string[] = [];

    for (const m of MODELS) {
        const src = join(IN, '3d', `${m.name}.glb`);
        if (!existsSync(src)) throw new Error(`missing ${src}`);
        let cur = src;
        if (m.texturePx) {
            const next = join(tmp, `${m.name}.resized.glb`);
            run(cli, ['resize', cur, next, '--width', String(m.texturePx), '--height', String(m.texturePx)]);
            cur = next;
        }
        const webp = join(tmp, `${m.name}.webp.glb`);
        run(cli, ['webp', cur, webp, '--quality', '90', '--effort', '100']);
        const out = join(OUT, `${m.as ?? m.name}.glb`);
        run(cli, ['draco', webp, out]); /* the last step, always */
        if (!extensions(out).includes('KHR_draco_mesh_compression')) throw new Error(`${m.name}: lost its Draco`);
        report.push(`${m.name}.glb  ${kb(src)} -> ${m.as ?? m.name}.glb ${kb(out)}`);
    }

    for (const [name, width, quality, cut] of PICTURES) {
        let src = join(IN, 'img', `${name}.png`);
        if (!existsSync(src)) throw new Error(`missing ${src}`);
        if (cut) {
            const keyed = join(tmp, `${name}.keyed.png`);
            cutOut(src, keyed);
            src = keyed;
        }
        const out = join(OUT, `${name}.webp`);
        const args = ['-quiet', '-q', String(quality), '-m', '6', '-sharp_yuv', '-resize', String(width), '0'];
        if (cut) args.push('-exact', '-alpha_q', '100');
        run('cwebp', [...args, src, '-o', out]);
        report.push(`${name}.webp  ${kb(join(IN, 'img', `${name}.png`))} -> ${kb(out)}`);
    }
    console.log(report.join('\n'));
}

const kb = (f: string) => `${Math.round(statSync(f).size / 1024)} KB`;

main();
