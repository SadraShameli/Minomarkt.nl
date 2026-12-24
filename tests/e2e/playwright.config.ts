import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

import { OUTPUT, SITE } from './server/run.ts';

const CORE = /@core/;
const LAYOUT = /@layout/;
const COMPUTER_ONLY = /@computer/;
const PHONE_ONLY = /@phone/;
const PHONE = {
    ...devices['Desktop Chrome'],
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    viewport: { height: 844, width: 390 },
} as const;

export default defineConfig({
    expect: { timeout: 12_000 },
    forbidOnly: true,
    fullyParallel: true,
    globalSetup: './global-setup.ts',
    outputDir: path.join(OUTPUT, 'results'),
    projects: [
        { grepInvert: COMPUTER_ONLY, name: 'phone', use: PHONE },
        {
            grep: LAYOUT,
            grepInvert: COMPUTER_ONLY,
            name: 'small phone',
            use: { ...PHONE, viewport: { height: 640, width: 360 } },
        },
        {
            grepInvert: PHONE_ONLY,
            name: 'computer',
            use: {
                ...devices['Desktop Chrome'],
                viewport: { height: 900, width: 1440 },
            },
        },
        {
            grep: CORE,
            grepInvert: COMPUTER_ONLY,
            name: 'iphone',
            use: {
                ...devices['iPhone 15'],
                viewport: { height: 844, width: 390 },
            },
        },
    ],
    reporter: [
        ['list'],
        ['html', { open: 'never', outputFolder: path.join(OUTPUT, 'report') }],
    ],
    retries: 0,
    testDir: './specs',
    timeout: 60_000,
    use: {
        actionTimeout: 12_000,
        baseURL: SITE.origin,
        ignoreHTTPSErrors: true,
        locale: 'nl-NL',
        navigationTimeout: 25_000,
        screenshot: 'only-on-failure',
        serviceWorkers: 'block',
        timezoneId: 'Europe/Amsterdam',
        trace: {
            mode: 'retain-on-failure',
            screenshots: false,
            snapshots: true,
            sources: false,
        },
    },
    workers: 2,
});
