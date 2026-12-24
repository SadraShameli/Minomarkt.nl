import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

import { OUTPUT } from './server/run.ts';

export default defineConfig({
    expect: { timeout: 15_000 },
    forbidOnly: true,
    outputDir: path.join(OUTPUT, 'live-results'),
    reporter: [['list']],
    retries: 0,
    testDir: './live',
    timeout: 60_000,
    use: {
        ...devices['Desktop Chrome'],
        actionTimeout: 15_000,
        baseURL: 'https://minomarkt.nl',
        hasTouch: true,
        isMobile: true,
        locale: 'nl-NL',
        navigationTimeout: 30_000,
        serviceWorkers: 'block',
        timezoneId: 'Europe/Amsterdam',
        viewport: { height: 844, width: 390 },
    },
    workers: 1,
});
