/* floor5-art.ts  -  Floor 5's generated pictures and films (the project owner's own generations, see
   src/floors/floor5/art/LICENSE.txt), converted for the single offline HTML file.

     pnpm tsx scripts/assets/floor5-art.ts [--in <drop folder>] [--only <name,name>]

   --in defaults to ../crystal-lab/media-in/floor5/fal next to this checkout (the main checkout's gitignored drop
   folder: img/*). --videos defaults to <in>/video (the films' folder). Writes src/floors/floor5/art/: the pictures as
   WebP, the films as small MP4s.
   Build-time tools only (none is a dependency of the game): cwebp (brew install webp) and ffmpeg (brew install ffmpeg).
   The 3D models of the drop are not converted here (no room uses them yet).

   Pictures: cwebp at 2048 px wide, as Floor 4's title and ending pictures (the 3D window is about 700-900 px wide on a
   lab screen; 2048 keeps them sharp on a large one too).
   Films: ffmpeg as Floor 4's (scripts/assets/floor4-art.ts): H.264 main profile, level 3.1, yuv420p, 24 fps, preset
   veryslow, no sound, +faststart, metadata stripped. 1280 px wide at the drop's own aspect (1528×768, about 2:1, so
   1280×644: Floor 4's 1280×720 would squash them; the game shows them object-fit: cover). The CRF per film is chosen
   so each lands at about 1.5-3 MB once inlined.

   The sources named below are the December 2026 redraw: the two stills generated with the image model through the
   owner's MCode connector (media-in/floor5/fal/img) and the two films made from them with MiniMax-Hailuo-2.3
   (media-in/floor5/mcode/videos). See src/floors/floor5/art/LICENSE.txt. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'src/floors/floor5/art');

/* the pictures: [source file in img/, name in the game, width (px, keeps the aspect), WebP quality] */
const PICTURES: [string, string, number, number][] = [
    ['title-arrival-v2.jpg', 'title-arrival', 2048, 86],
    ['ending-card-v3.jpg', 'ending-card', 2048, 88],
];

/* the films: [source file in the films folder, name in the game, CRF] */
const FILMS: [string, string, number][] = [
    ['floor5-arrival-h23.mp4', 'arrival', 22],
    ['floor5-ending-lanterns-h23.mp4', 'ending-lanterns', 22],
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

const kb = (f: string) => `${Math.round(statSync(f).size / 1024)} KB`;

function main(): void {
    const IN = resolve(arg('--in', join(ROOT, '..', '..', 'crystal-lab', 'media-in', 'floor5', 'fal')));
    if (!existsSync(IN)) throw new Error(`no drop folder at ${IN} (pass --in)`);
    const VIDEOS = resolve(arg('--videos', join(IN, 'video')));
    if (!existsSync(VIDEOS)) throw new Error(`no films folder at ${VIDEOS} (pass --videos)`);
    mkdirSync(OUT, { recursive: true });
    const only = arg('--only', '').split(',').filter(Boolean);
    const wanted = (n: string) => !only.length || only.includes(n);
    const report: string[] = [];

    for (const [src, name, width, quality] of PICTURES.filter(([, n]) => wanted(n))) {
        const from = join(IN, 'img', src);
        if (!existsSync(from)) throw new Error(`missing ${from}`);
        const out = join(OUT, `${name}.webp`);
        // biome-ignore format: one cwebp call
        run('cwebp', ['-quiet', '-q', String(quality), '-m', '6', '-sharp_yuv', '-resize', String(width), '0', from,
            '-o', out]);
        report.push(`${name}.webp  ${kb(from)} -> ${kb(out)}`);
    }

    for (const [src, name, crf] of FILMS.filter(([, n]) => wanted(n))) {
        const from = join(VIDEOS, src);
        if (!existsSync(from)) throw new Error(`missing ${from}`);
        const out = join(OUT, `${name}.mp4`);
        // biome-ignore format: one ffmpeg call
        run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-an', '-vf', 'scale=1280:-2:flags=lanczos', '-r', '24',
            '-c:v', 'libx264', '-profile:v', 'main', '-level', '3.1', '-pix_fmt', 'yuv420p', '-preset', 'veryslow',
            '-crf', String(crf), '-movflags', '+faststart', '-map_metadata', '-1', out]);
        report.push(`${name}.mp4  ${kb(from)} -> ${kb(out)}`);
    }
    console.log(report.join('\n'));
}

main();
