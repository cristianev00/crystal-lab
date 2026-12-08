import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { FLOORS, ROOT } from './support/floors';

/* Runs once before the browser tests: builds the three floors with the package's own scripts (`pnpm run build`,
   `build:floor2`, `build:floor3`), so the tests play the single index.html a student would get from the current source.
   The three builds take a few seconds. `pnpm golden:shots` writes the same folders; do not run the two at the same time. */

function build(script: string): Promise<void> {
    return new Promise((resolve, reject) => {
        /* VITE_FLOOR picks the floor inside the build; the scripts set it for floors 2 and 3, so one left over in this
           shell must not turn `build` (Floor 1) into another floor */
        const env = { ...process.env };
        delete env.VITE_FLOOR;
        const child = spawn('pnpm', ['run', script], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
        let output = '';
        child.stdout.on('data', (chunk: Buffer) => {
            output += chunk;
        });
        child.stderr.on('data', (chunk: Buffer) => {
            output += chunk;
        });
        child.on('error', reject);
        child.on('close', (code) => {
            if (code === 0) resolve();
            else reject(new Error(`pnpm run ${script} failed (exit ${code}):\n${output}`));
        });
    });
}

export default async function globalSetup(): Promise<void> {
    for (const floor of Object.values(FLOORS)) {
        const started = Date.now();
        await build(floor.script);
        const file = path.join(floor.dir, 'index.html');
        const megabytes = fs.statSync(file).size / 1024 / 1024;
        console.log(
            `built Floor ${floor.number} with pnpm run ${floor.script} in ${((Date.now() - started) / 1000).toFixed(1)} s ` +
                `(${path.relative(ROOT, file)}, ${megabytes.toFixed(1)} MB)`,
        );
    }
}
