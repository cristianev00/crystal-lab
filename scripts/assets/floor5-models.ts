/* floor5-models.ts  -  Floor 5's generated models (father, two paper figures, the mantel clock) made game-ready.

     pnpm tsx scripts/assets/floor5-models.ts [--src <dir of the raw fal.ai GLBs>] [--debug <png dir>]

   1. Blender headless over scripts/assets/floor5-models.py: real size, origin at the base, the clock's handle cut and
      the clock decimated, the paper figures' eyes painted out, base colour only at 1024 px -> blender/out/floor5/models
   2. gltf-transform: WebP (quality 90), then optimize with Draco (same order and reasons as build-floor.ts)
   3. -> src/floors/floor5/models/props/<name>.glb. A subfolder on purpose: manifest.ts bundles ./models/*.glb (not
      recursive) as rooms; these are build inputs for blender/floor5 (room5.py, room6.py import them into the rooms).
   The raw sources are gitignored (media-in/floor5/fal/3d in the main checkout); the default --src looks there. */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT } from './check.ts';
import { inspectGlb } from './glb.ts';

const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender';
const NAMES = ['father', 'paper-servant', 'paper-maid', 'mantel-clock'];

function val(k: string, d: string) {
    const i = process.argv.indexOf(k);
    return i >= 0 ? (process.argv[i + 1] as string) : d;
}

function run(cmd: string, args: string[]) {
    const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.status !== 0) {
        console.error(out.split('\n').slice(-40).join('\n'));
        throw new Error(`${cmd} exited with ${r.status}`);
    }
    return out;
}

function main() {
    const guess = [join(ROOT, 'media-in/floor5/fal/3d'), resolve(ROOT, '../../crystal-lab/media-in/floor5/fal/3d')];
    const src = resolve(val('--src', guess.find((p) => existsSync(p)) ?? (guess[0] as string)));
    const raw = join(ROOT, 'blender/out/floor5/models');
    const dst = join(ROOT, 'src/floors/floor5/models/props');
    mkdirSync(raw, { recursive: true });
    mkdirSync(dst, { recursive: true });
    const dbg = val('--debug', '');
    const args = ['-b', '--factory-startup', '--python-exit-code', '1', '--python', 'scripts/assets/floor5-models.py'];
    args.push('--', src, raw, ...(dbg ? ['--debug', dbg] : []));
    for (const line of run(BLENDER, args).split('\n')) if (line.startsWith('MODEL')) console.log(`  ${line}`);
    const cli = join(ROOT, 'node_modules', '.bin', 'gltf-transform');
    for (const n of NAMES) {
        const webp = join(raw, `${n}.webp.glb`);
        const out = join(raw, `${n}.opt.glb`);
        run(cli, ['webp', join(raw, `${n}.glb`), webp, '--quality', '90', '--effort', '100']);
        run(cli, [
            'optimize',
            webp,
            out,
            '--compress',
            'draco',
            '--texture-compress',
            'false',
            '--flatten',
            'false',
            '--join',
            'false',
            '--instance',
            'false',
            '--palette',
            'false',
            '--simplify',
            'false',
        ]);
        copyFileSync(out, join(dst, `${n}.glb`));
        const g = inspectGlb(out);
        console.log(
            `  ${n}.glb ${Math.round(statSync(out).size / 1024)} KB, ${g.triangles} triangles, ${g.drawCalls} draw call(s)`,
        );
    }
}

main();
