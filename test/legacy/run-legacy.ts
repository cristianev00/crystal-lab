import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

/* The old runners (test/*.test.js) are plain Node scripts with top-level code, and they stay exactly as they are, so
   `node test/floor2.test.js` keeps working. Each wrapper in this folder runs one of them in a child process, the way a
   person would, and checks what it reports: the exit code and the counts. Nothing the old runner checks is changed. */

const ROOT = path.resolve(import.meta.dirname, '../..');
const RUN_TIMEOUT_MS = 120_000;

export interface LegacyRun {
    script: string;
    status: number | null;
    signal: NodeJS.Signals | null;
    /** Set when the child could not start or was killed (for example on a timeout). */
    error: string | null;
    stdout: string;
    stderr: string;
    /** stdout split into lines. */
    lines: string[];
}

export function runLegacy(script: string): LegacyRun {
    const result = spawnSync(process.execPath, [path.join(ROOT, script)], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        timeout: RUN_TIMEOUT_MS,
    });
    const stdout = result.stdout ?? '';
    return {
        script,
        status: result.status,
        signal: result.signal,
        error: result.error ? String(result.error.message) : null,
        stdout,
        stderr: result.stderr ?? '',
        lines: stdout.split(/\r?\n/),
    };
}

/** The last lines of what the child printed, for failure messages. */
function tail(run: LegacyRun, n = 30): string {
    const out = run.lines.filter((l) => l.length > 0).slice(-n);
    const err = run.stderr.trim();
    return [...out, ...(err ? ['--- stderr ---', err.slice(-2000)] : [])].join('\n');
}

/** How many lines match a pattern. */
export function countLines(run: LegacyRun, pattern: RegExp): number {
    return run.lines.filter((l) => pattern.test(l)).length;
}

/** Lines that match a pattern, for `expect(...).toEqual([])` so a failure prints them. */
export function linesMatching(run: LegacyRun, pattern: RegExp): string[] {
    return run.lines.filter((l) => pattern.test(l));
}

/** Declares one wrapper suite: runs the script once, checks the exit code, then runs the file's own checks. */
export function legacySuite(script: string, checks: (run: () => LegacyRun) => void): void {
    describe(`${script} (old runner, unchanged, run in a child process)`, () => {
        let run: LegacyRun;
        beforeAll(() => {
            run = runLegacy(script);
        }, RUN_TIMEOUT_MS + 10_000);

        it('exits with code 0', () => {
            expect(run.error, `could not run ${script}`).toBeNull();
            expect(
                run.status,
                `${script} exited with ${run.status ?? run.signal}. Its last output:\n${tail(run)}`,
            ).toBe(0);
        });

        checks(() => run);
    });
}
