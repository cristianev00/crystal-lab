import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

/* Floor 5 runs its own copy of the interpreter (src/floors/floor5/minic.js), which adds structs. This proves the copy
   behaves exactly like src/minic.js on every old program: the two old runners (test/minic.test.js and
   test/minic-strings.test.js, read as they are) are run twice in child processes, once against each module, with
   their import swapped and every compile() and run() recorded: the result (value, output, steps, read-back args),
   the warnings, or the error (line, en, zh, kind, gcc). The two records must be identical, call for call. */

const ROOT = path.resolve(import.meta.dirname, '../..');
const ORIGINAL = path.join(ROOT, 'src/minic.js');
const COPY = path.join(ROOT, 'src/floors/floor5/minic.js');
const RUNNERS = ['test/minic.test.js', 'test/minic-strings.test.js'];
const IMPORT = "import * as M from '../src/minic.js';";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minic-parity-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

/* the runner's own code, with M replaced by a recording wrapper around the chosen module */
function recordingRunner(runner: string, module: string): string {
    const source = fs.readFileSync(path.join(ROOT, runner), 'utf8');
    if (!source.startsWith(IMPORT)) throw new Error(`${runner} no longer starts with ${IMPORT}`);
    const wrapper = `import * as RAW from ${JSON.stringify(pathToFileURL(module).href)};
const LOG = [];
const errOf = (e) => (e && e.en !== undefined ? [e.line, e.en, e.zh, e.kind, e.gcc] : ['js', String(e)]);
const M = {
    ...RAW,
    compile(src) {
        let p;
        try { p = RAW.compile(src); } catch (e) { LOG.push(['compile-error', src, errOf(e)]); throw e; }
        LOG.push(['compile', src, p.warnings.map(errOf)]);
        return {
            ...p,
            run(fn, args) {
                try {
                    const r = p.run(fn, args);
                    LOG.push(['run', fn, args, r]);
                    return r;
                } catch (e) { LOG.push(['run-error', fn, args, errOf(e)]); throw e; }
            },
        };
    },
};
process.on('exit', () => { process.stdout.write('\\nRECORD ' + JSON.stringify(LOG) + '\\n'); });
`;
    return wrapper + source.slice(IMPORT.length);
}

function runAgainst(
    runner: string,
    module: string,
    tag: string,
): { stdout: string; status: number | null; record: unknown[] } {
    const file = path.join(dir, `${path.basename(runner, '.js')}.${tag}.mjs`);
    fs.writeFileSync(file, recordingRunner(runner, module));
    const result = spawnSync(process.execPath, [file], {
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
        timeout: 120_000,
    });
    const stdout = result.stdout ?? '';
    const at = stdout.lastIndexOf('\nRECORD ');
    expect(at, `${runner} against ${tag} printed no record. stderr:\n${result.stderr}`).toBeGreaterThanOrEqual(0);
    return { stdout: stdout.slice(0, at), status: result.status, record: JSON.parse(stdout.slice(at + 8)) };
}

describe('the Floor 5 copy of minic gives identical results on every old test program', () => {
    for (const runner of RUNNERS) {
        it(`${runner}: same results, call for call, and every check passes on both`, () => {
            const before = runAgainst(runner, ORIGINAL, 'original');
            const after = runAgainst(runner, COPY, 'floor5');
            expect(before.status).toBe(0);
            expect(after.status).toBe(0);
            expect(before.record.length).toBeGreaterThan(40);
            expect(after.record).toEqual(before.record);
            expect(after.stdout).toBe(before.stdout);
            expect(after.stdout).toMatch(/^\d+ passed, 0 failed$/m);
        });
    }
});
