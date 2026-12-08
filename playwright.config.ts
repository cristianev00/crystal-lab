import { defineConfig } from '@playwright/test';

/* Playwright is used in two ways. scripts/golden/shots.ts drives it as a library (`pnpm golden:shots`). The browser
   specs of the engine work (test/e2e/*.spec.ts) will run through this config. Either way it uses the Chrome that is
   installed on the machine, so no browser is ever downloaded, and each run starts its own tiny static server on
   127.0.0.1, so there is no webServer entry. Specs are *.spec.ts so Vitest (which takes *.test.ts) never picks them up. */
export default defineConfig({
    testDir: 'test/e2e',
    testMatch: '**/*.spec.ts',
    use: {
        channel: 'chrome',
        viewport: { width: 1366, height: 768 },
    },
});
