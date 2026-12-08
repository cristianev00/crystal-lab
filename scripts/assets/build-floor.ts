/* build-floor.ts  -  one export command per Blender floor (artifacts/architecture.md §6, artifacts/blender-pipeline.md).

     pnpm blender:floor4                  every room of Floor 4
     pnpm blender:floor4 --room 1         one room (repeat --room for several)
     options: --samples 512 --lightmap 1024 --no-render --skip-blender (re-optimise and check the last export)

   1. Blender headless over blender/floor<N>/build.py: build, bake, render the stills, export blender/out/floor<N>/roomK.glb
   2. gltf-transform optimize per GLB: Draco geometry, textures to WebP at most 1024 px, scene tree and extras kept
   3. a size report (blender/out/floor<N>/report.json and report.md)
   4. scripts/assets/check.ts: budgets and the markers in blender/floor<N>/markers.json; any miss -> exit 1
   5. the GLBs that pass are copied to src/floors/floor<N>/models/ */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkFloor, printResults, ROOT, readRequired } from './check.ts';

const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender';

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
        samples: val('--samples', '512'),
        lightmap: val('--lightmap', '1024'),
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
            `[1/5] Blender: floor ${o.floor}, rooms ${rooms.join(', ')} (samples ${o.samples}, lightmap ${o.lightmap} px)`,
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

    console.log('[2/5] gltf-transform optimize (Draco, WebP <= 1024 px, tree and extras kept)');
    const cli = join(ROOT, 'node_modules', '.bin', 'gltf-transform');
    for (const r of rooms) {
        const src = join(out, `room${r}.glb`);
        if (!existsSync(src)) throw new Error(`room${r}: Blender did not write ${src}`);
        /* keep the node tree (flatten/join/instance off: the game finds flaps, hands and markers by node), keep
           every node and attribute (prune off: markers are empty nodes, lightmaps are TEXCOORD_1), no palette
           (materials keep their names and extras), no simplify (flaps and ticks are small on purpose) */
        run(
            cli,
            [
                'optimize',
                src,
                join(opt, `room${r}.glb`),
                '--compress',
                'draco',
                '--texture-compress',
                'webp',
                '--texture-size',
                '1024',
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
