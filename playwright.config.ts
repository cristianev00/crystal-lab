import { defineConfig } from '@playwright/test';

/* Playwright is used in two ways. scripts/golden/shots.ts drives it as a library (`pnpm golden:shots`). The browser
   playthroughs (test/e2e/*.spec.ts, `pnpm test:e2e`) run through this config. Either way it uses the Chrome that is
   installed on the machine, so no browser is ever downloaded, and every test starts its own tiny static server on
   127.0.0.1 (test/e2e/support/fixtures.ts, which also sets baseURL), so there is no webServer entry. Specs are
   *.spec.ts so Vitest (which takes *.test.ts) never picks them up.

   globalSetup builds the three floors first. Every test gets a fresh browser context, so every test starts from an
   empty profile; tests share nothing, which is why they may run in parallel. */
export default defineConfig({
    testDir: 'test/e2e',
    testMatch: '**/*.spec.ts',
    globalSetup: './test/e2e/global-setup.ts',
    /* traces and failure screenshots land in a git-ignored folder (.gitignore has dist-*) */
    outputDir: 'dist-e2e-results',
    /* A room plays several seconds of animation after Run and a whole floor is one test: generous limits, and the
       waits are on what the page shows (verdicts, buttons), never on fixed sleeps. */
    timeout: 8 * 60_000,
    expect: { timeout: 15_000 },
    fullyParallel: true,
    workers: 4,
    retries: 0,
    reporter: [['list']],
    use: {
        channel: 'chrome',
        viewport: { width: 1366, height: 768 },
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
});
