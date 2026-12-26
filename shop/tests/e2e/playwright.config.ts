import { defineConfig, devices } from '@playwright/test';

import {
    OUTPUT_FOLDER,
    readSetting,
    REPORT_FOLDER,
} from './fixtures/settings.ts';

const STAFF_PROJECT = 'staff sign-in';

const PHONE_SCREEN = { height: 844, width: 390 };
const COMPUTER_SCREEN = { height: 900, width: 1440 };

const config = defineConfig({
    expect: { timeout: 10_000 },
    forbidOnly: true,
    fullyParallel: true,
    outputDir: OUTPUT_FOLDER,
    projects: [
        {
            name: STAFF_PROJECT,
            testMatch: 'fixtures/staff.setup.ts',
            timeout: 180_000,
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'phone chromium',
            use: { ...devices['Pixel 7'], viewport: PHONE_SCREEN },
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'phone webkit',
            use: { ...devices['iPhone 15'], viewport: PHONE_SCREEN },
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'computer chromium',
            use: { ...devices['Desktop Chrome'], viewport: COMPUTER_SCREEN },
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'computer webkit',
            use: { ...devices['Desktop Safari'], viewport: COMPUTER_SCREEN },
        },
    ],
    reporter: [
        ['list'],
        ['html', { open: 'never', outputFolder: REPORT_FOLDER }],
    ],
    retries: 0,
    testDir: '.',
    testMatch: '**/*.spec.ts',
    timeout: 60_000,
    use: {
        actionTimeout: 10_000,
        baseURL: readSetting('SITE_ADDRESS'),
        ignoreHTTPSErrors: true,
        locale: 'nl-NL',
        screenshot: 'only-on-failure',
        serviceWorkers: 'block',
        timezoneId: 'Europe/Amsterdam',
        trace: 'retain-on-failure',
    },
});

export default config;
