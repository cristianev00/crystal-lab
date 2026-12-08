/* build-floor.ts  -  one export command per Blender floor (artifacts/architecture.md §6, artifacts/blender-pipeline.md).

     pnpm blender:floor4                  every room of Floor 4
     pnpm blender:floor4 --room 1         one room (repeat --room for several)
     options: --samples 256 --lightmap 2048 (0 = per room) --no-render --skip-blender (re-optimise and check the last export)

   1. Blender headless over blender/floor<N>/build.py: build, bake, render the stills, export blender/out/floor<N>/roomK.glb
   2. gltf-transform per GLB: every texture to WebP at WEBP_QUALITY (optimize has no quality flag and its default
      smooths the terrazzo and the lightmaps), then optimize (Draco geometry, scene tree and extras kept). In that order:
      any step after optimize writes the geometry back out uncompressed AND interleaved, and the game edits the UVs of
      the display rows and flaps through attribute.array, which is then the whole interleaved buffer (giant triangles)
   3. a size report (blender/out/floor<N>/report.json and report.md)
   4. scripts/assets/check.ts: budgets and the markers in blender/floor<N>/markers.json; any miss -> exit 1
   5. the GLBs that pass are copied to src/floors/floor<N>/models/ */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkFloor, printResults, ROOT, readRequired } from './check.ts';

const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender';
const WEBP_QUALITY = '95'; // 80 (the sharp default) loses the terrazzo speckle; 95 is indistinguishable from the PNGs

function opts() {
    const argv = process.argv.slice(2);
    const val = (k: string, d: string) => {
        const i = argv.indexOf(k);
        return i >= 0 ? argv[i + 1] : d;
    };
    const floor = Number(argv.find((a, i) => /^\d+$/.test(a) && !argv[i - 1]?.startsWith('--')) ?? 4);
    const rooms = argv.flatMap((a, i) => (a === '--room' ? [Number(argv[i + 1])] : []));
    return {
        floor,
        rooms,
        samples: val('--samples', '256'),
        lightmap: val('--lightmap', '0'), // 0: each room's own LIGHTMAP size (blender/floor4/roomN.py)
        render: !argv.includes('--no-render'),
        skipBlender: argv.includes('--skip-blender'),
    };
}

function run(cmd: string, args: string[], quiet: RegExp | null) {
    const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.status !== 0) {
        console.error(out.split('\n').slice(-60).join('\n'));
        throw new Error(`${cmd} ${args.slice(0, 3).join(' ')} … exited with ${r.status}`);
    }
    if (quiet) for (const line of out.split('\n')) if (quiet.test(line)) console.log(`  ${line.trim()}`);
    return out;
}

/* the extensions a GLB declares, from its JSON chunk */
function usesDraco(file: string): boolean {
    const buf = readFileSync(file);
    const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
    return (json.extensionsUsed ?? []).includes('KHR_draco_mesh_compression');
}

function main() {
    const o = opts();
    const out = join(ROOT, 'blender', 'out', `floor${o.floor}`);
    const opt = join(out, 'opt');
    const models = join(ROOT, 'src', 'floors', `floor${o.floor}`, 'models');
    const stills = join(ROOT, 'artifacts', `blender-floor${o.floor}`);
    mkdirSync(opt, { recursive: true });
    const rooms = o.rooms.length
        ? o.rooms
        : Object.keys(readRequired(o.floor)).map((r) => Number(r.replace('room', '')));

    if (!o.skipBlender) {
        console.log(
            `[1/5] Blender: floor ${o.floor}, rooms ${rooms.join(', ')} (samples ${o.samples}, lightmap ${o.lightmap === '0' ? 'per room' : `${o.lightmap} px`})`,
        );
        const t0 = Date.now();
        const args = [
            '-b',
            '--factory-startup',
            '--python-exit-code',
            '1',
            '--python',
            join('blender', `floor${o.floor}`, 'build.py'),
            '--',
            '--out',
            out,
            '--samples',
            o.samples,
            '--lightmap',
            o.lightmap,
            ...rooms.flatMap((r) => ['--room', String(r)]),
        ];
        if (o.render) args.push('--render', stills);
        run(BLENDER, args, /^(ROOM|STILL|EXPORTED)/);
        console.log(`  Blender took ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }

    console.log(`[2/5] gltf-transform webp (quality ${WEBP_QUALITY}), then optimize (Draco, tree and extras kept)`);
    const cli = join(ROOT, 'node_modules', '.bin', 'gltf-transform');
    for (const r of rooms) {
        const src = join(out, `room${r}.glb`);
        if (!existsSync(src)) throw new Error(`room${r}: Blender did not write ${src}`);
        /* textures first, at a quality we choose; the budget check below still rejects any texture over BUDGET.texturePx */
        const webp = join(opt, `room${r}.webp.glb`);
        run(cli, ['webp', src, webp, '--quality', WEBP_QUALITY, '--effort', '100'], /^info:/);
        /* keep the node tree (flatten/join/instance off: the game finds flaps, hands and markers by node), keep
           every node and attribute (prune off: markers are empty nodes, lightmaps are TEXCOORD_1), no palette
           (materials keep their names and extras), no simplify (flaps and ticks are small on purpose); the textures
           are already WebP, so none are touched here */
        const glb = join(opt, `room${r}.glb`);
        run(
            cli,
            [
                'optimize',
                webp,
                glb,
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
                '--prune',
                'false',
            ],
            /^info:/,
        );
        if (!usesDraco(glb)) throw new Error(`room${r}: ${glb} lost its Draco compression (see the note on step 2)`);
    }

    console.log('[3/5] size report');
    const results = checkFloor(o.floor, opt, rooms);
    const report = results.map((r) => {
        const statsFile = join(out, `${r.room}.stats.json`);
        const blender = existsSync(statsFile) ? JSON.parse(readFileSync(statsFile, 'utf8')) : null;
        const raw = join(out, `${r.room}.glb`);
        return {
            room: r.room,
            rawKB: existsSync(raw) ? Math.round(statSync(raw).size / 1024) : null,
            optimisedKB: Math.round(r.bytes / 1024),
            triangles: r.triangles,
            drawCalls: r.drawCalls,
            markers: r.markers.length,
            textures: r.textures.map((t) => ({
                name: t.name,
                px: `${t.width}x${t.height}`,
                KB: Math.round(t.bytes / 1024),
                mime: t.mime,
            })),
            texturesKB: Math.round(r.textures.reduce((s, t) => s + t.bytes, 0) / 1024),
            blender,
        };
    });
    writeFileSync(join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
    const md = [
        '| room | raw GLB | optimised | textures | triangles | draw calls | markers |',
        '|---|---|---|---|---|---|---|',
        ...report.map(
            (r) =>
                `| ${r.room} | ${r.rawKB} KB | ${r.optimisedKB} KB | ${r.texturesKB} KB in ${r.textures.length} | ${r.triangles} | ~${r.drawCalls} | ${r.markers} |`,
        ),
    ];
    writeFileSync(join(out, 'report.md'), `${md.join('\n')}\n`);
    console.log(md.join('\n'));
    for (const r of report)
        for (const t of r.textures) console.log(`  ${r.room} texture ${t.name} ${t.px} ${t.mime} ${t.KB} KB`);

    console.log('[4/5] asset check (budgets and markers.json)');
    const ok = printResults(results);

    console.log('[5/5] copy to the game');
    mkdirSync(models, { recursive: true });
    for (const r of results.filter((x) => x.ok)) {
        copyFileSync(r.file, join(models, `${r.room}.glb`));
        console.log(`  ${r.room}.glb -> src/floors/floor${o.floor}/models/`);
    }
    if (!ok) {
        console.log(`floor ${o.floor}: asset check FAILED (rooms that failed were not copied)`);
        process.exit(1);
    }
    console.log(`floor ${o.floor}: done`);
}

main();
