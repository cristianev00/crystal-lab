import { configDefaults, defineConfig } from 'vitest/config';

/* Two projects, because they need different worlds:
   - unit:   plain Node. Today this is the five old `node test/x.test.js` runners, wrapped (test/legacy) and
             unchanged; later it holds the interpreter tests and the generic per-room seed harness.
   - golden: jsdom, because today's room modules read `location.hash` and `localStorage` when they are imported
             (scripts/golden/setup.ts mocks the audio and the animation clock). Only `pnpm golden:*` and
             `pnpm test` run it. The game's own vite.config.js (single-file plugin) is not used by Vitest. */

/* The old runners are plain scripts with top-level code and process.exit(): Vitest must not import them. */
const LEGACY_RUNNERS = [
    ...['minic', 'minic-strings', 'minic-structs', 'answers', 'floor2', 'floor3', 'editor-enter'].map(
        (n) => `test/${n}.test.js`,
    ),
    'test/floor4.logic.test.mjs',
    'test/floor5.logic.test.mjs',
];

export default defineConfig({
    test: {
        projects: [
            {
                test: {
                    name: 'unit',
                    environment: 'node',
                    include: ['test/**/*.test.{ts,js}'],
                    exclude: [...configDefaults.exclude, ...LEGACY_RUNNERS, 'test/e2e/**'],
                    testTimeout: 60_000,
                },
            },
            {
                test: {
                    name: 'golden',
                    environment: 'jsdom',
                    environmentOptions: { jsdom: { url: 'http://127.0.0.1:4173/' } },
                    include: ['scripts/golden/**/*.test.ts'],
                    setupFiles: ['scripts/golden/setup.ts'],
                    testTimeout: 600_000,
                    hookTimeout: 120_000,
                },
            },
        ],
    },
});
