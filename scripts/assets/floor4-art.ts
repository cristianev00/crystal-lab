/* floor4-art.ts  -  Floor 4's generated pictures, models and films (the project owner's own generations, see
   src/floors/floor4/art/LICENSE.txt), converted for the single offline HTML file.

     pnpm tsx scripts/assets/floor4-art.ts [--in <drop folder>] [--only <name,name>]

   --in defaults to ../crystal-lab/media-in/floor4 next to this checkout (the main checkout's gitignored drop folder:
   3d/*.glb, img/*.png and video/*.mp4). Writes src/floors/floor4/art/: the models as GLB, the pictures as WebP, the
   films as small MP4s. Build-time tools only (none of them is a dependency of the game): cwebp (brew install webp),
   ffmpeg (brew install ffmpeg), Blender for the raw generated models (BLENDER, default /Applications/Blender.app), and
   gltf-transform from the project's dev dependencies.

   Models, per GLB, in this order (any gltf-transform step AFTER Draco writes the geometry back out uncompressed and
   interleaved, see build-floor.ts; Draco is therefore always the last step and is checked):
     0. a raw generated model (500k triangles, about 1.9 units tall, centred) first goes through Blender
        (scripts/assets/floor4-prep.py): real size, on the ground, turned the way the game expects; decimated, and its
        colour (and surface, where the game reads a normal map) baked onto the decimated copy with new UVs, so the
        decimation leaves no smears; a rigged model keeps its skeleton and at most 4 joints a vertex
     1. resize the textures (PNG) to the model's own size, when it has one
     2. every texture to WebP (quality 90: the face and the cloth keep their grain)
     3. Draco geometry, last. The room GLBs are Draco too, and the build already inlines three.js's Draco decoder
        (engine/assets/gltf.ts), so a Draco model costs no extra decoder bytes. Draco keeps a skinned mesh's
        JOINTS_0/WEIGHTS_0 (generic attributes, decoded with their accessor's type by GLTFLoader).
   Pictures: cwebp at a sensible size per picture (the 3D window is about 700 px wide on a lab screen). The ticket is
   cut out of its white background first (flood fill from the border over near-white pixels: the alpha channel).
   Films: ffmpeg to 1280x720 H.264 (main profile, yuv420p, no sound, +faststart), the CRF per film chosen so each is
   about 1.5-3 MB once inlined. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'src/floors/floor4/art');

/* the models the game uses. `as`: the name in the game, when it is not the drop's (station-* reads as a sample name to
   test/floor4/media.test.ts). `prep`: the Blender step for a raw generated model (floor4-prep.py's options). */
interface Model {
    name: string;
    texturePx?: number;
    as?: string;
    prep?: Record<string, unknown>;
}
const MODELS: Model[] = [
    /* 1.40 m, feet at y = 0, facing +z; 52 joints. 38k triangles, the face held back by the decimation (the finale
       comes close), 2048 px colour and surface */
    {
        name: 'felix',
        prep: { height: 1.4, rigged: true, tris: 38000, texture: 2048, protect: ['Head', 'Neck'] },
    },
    /* the jump scare's bust: the head 0.22 m tall (crown to chin is the top 1.185 units of the raw 1.86), 58k
       triangles and 2048 px: it fills the screen for a third of a second */
    { name: 'felix-hollow', prep: { scale: 0.22 / 1.185, tris: 58000, texture: 2048 } },
    /* the YZ22 carriage: along +x (its -x end at x = 0), its wheels at y = 0, a side with the blank plate facing +z.
       Scaled to its real height above the rail (4.43 m): the generator made it short and tall, so at that height it is
       14.9 m long and 3.2 m wide (a real one is 24.5 m; stretched to that, its windows would be half again too wide).
       Unlit in the game (painted in kit/train.ts from its colour and its normals): no normal map */
    {
        name: 'train-car',
        prep: { turn: 90, height: 4.43, origin: 'front', tris: 24000, texture: 2048, drop: ['normal'] },
    },
    /* the Erqi tower, 63 m, far off in the night: 6k triangles, 1024 px colour */
    { name: 'erqi-tower', prep: { height: 63, tris: 6000, texture: 1024, drop: ['normal'] } },
    /* the open 1930s suitcase, 0.65 m wide, and the red thermos, 0.32 m: props painted like the baked rooms */
    { name: 'suitcase-open', prep: { width: 0.65, tris: 8000, texture: 1024, drop: ['normal'] } },
    { name: 'thermos', prep: { height: 0.32, tris: 7000, texture: 1024, drop: ['normal'] } },
    { name: 'station-clock', texturePx: 1024, as: 'platform-clock' }, // a clock 3 m up a wall (already prepared)
];

/* the films: [source, CRF] (1280x720, 24 fps). CRF set per film so each lands at about 1.5-3 MB */
const FILMS: [string, number][] = [
    ['opening-station', 19],
    ['flashback-1936', 22],
    ['ending-home', 21],
    ['scare-window', 19],
];

/* the pictures: [source, width (px, keeps the aspect), WebP quality, cut out the white background] */
const PICTURES: [string, number, number, boolean?][] = [
    ['zhengzhou-night', 3072, 86],
    ['station-facade-1996', 2048, 86],
    ['platform-tunnel', 2048, 86],
    ['ticket-zhengzhou', 1024, 90, true],
    ['ticket-1936', 1024, 90, true],
    ['photo-felix-clara', 1280, 88],
    ['poster-henan-1', 768, 88],
    ['poster-henan-2', 768, 88],
    ['poster-henan-3', 768, 88],
    ['gongyi-home', 2048, 88],
    ['ending-card', 2048, 88],
    /* felix-bench (Felix alone on a bench in the waiting hall) is not converted: no beat of the floor needs it */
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
    const only = arg('--only', '').split(',').filter(Boolean);
    const wanted = (n: string) => !only.length || only.includes(n);
    const blender = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender';

    for (const m of MODELS.filter((x) => wanted(x.name))) {
        const src = join(IN, '3d', `${m.name}.glb`);
        if (!existsSync(src)) throw new Error(`missing ${src}`);
        let cur = src;
        if (m.prep) {
            const next = join(tmp, `${m.name}.prep.glb`);
            const out = run(blender, [
                '-b',
                '--factory-startup',
                '-P',
                join(ROOT, 'scripts/assets/floor4-prep.py'),
                '--',
                JSON.stringify({ ...m.prep, src, dst: next }),
            ]);
            const line = out.split('\n').find((l) => l.startsWith('PREP '));
            if (!line || !existsSync(next)) throw new Error(`${m.name}: Blender wrote nothing`);
            report.push(`${m.name}: ${line.slice(5)}`);
            cur = next;
        }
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

    for (const [name, width, quality, cut] of PICTURES.filter(([n]) => wanted(n))) {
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

    for (const [name, crf] of FILMS.filter(([n]) => wanted(n))) {
        const src = join(IN, 'video', `${name}.mp4`);
        if (!existsSync(src)) throw new Error(`missing ${src}`);
        const out = join(OUT, `${name}.mp4`);
        // biome-ignore format: one ffmpeg call
        run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-an', '-vf', 'scale=1280:720:flags=lanczos', '-r', '24',
            '-c:v', 'libx264', '-profile:v', 'main', '-level', '3.1', '-pix_fmt', 'yuv420p', '-preset', 'veryslow',
            '-crf', String(crf), '-movflags', '+faststart', '-map_metadata', '-1', out]);
        report.push(`${name}.mp4  ${kb(src)} -> ${kb(out)}`);
    }
    console.log(report.join('\n'));
}

const kb = (f: string) => `${Math.round(statSync(f).size / 1024)} KB`;

main();
