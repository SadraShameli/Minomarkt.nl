import { defineConfig, devices } from '@playwright/test';

import { OUTPUT_FOLDER, readSetting } from './tests/e2e/fixtures/settings.ts';

const STAFF_PROJECT = 'staff sign-in';
const WHOLE_SHOP_PROJECT = 'whole shop';
const WHOLE_SHOP_TESTS = [
    '**/checkout/test-order.spec.ts',
    '**/google/*.spec.ts',
    '**/messages/sms.spec.ts',
    '**/reports/*.spec.ts',
    '**/settings/*.spec.ts',
];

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
            teardown: WHOLE_SHOP_PROJECT,
            testMatch: 'fixtures/staff.setup.ts',
            timeout: 180_000,
        },
        {
            fullyParallel: false,
            name: WHOLE_SHOP_PROJECT,
            testIgnore: [],
            testMatch: WHOLE_SHOP_TESTS,
            timeout: 240_000,
            use: { ...devices['Desktop Chrome'], viewport: COMPUTER_SCREEN },
            workers: 1,
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'phone chromium',
            use: { ...devices['Pixel 7'], viewport: PHONE_SCREEN },
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'computer chromium',
            use: { ...devices['Desktop Chrome'], viewport: COMPUTER_SCREEN },
        },
    ],
    reporter: 'list',
    retries: 0,
    testDir: './tests/e2e',
    testIgnore: WHOLE_SHOP_TESTS,
    testMatch: '**/*.spec.ts',
    timeout: 60_000,
    use: {
        actionTimeout: 10_000,
        baseURL: readSetting('SITE_ADDRESS'),
        locale: 'nl-NL',
        screenshot: 'only-on-failure',
        serviceWorkers: 'block',
        timezoneId: 'Europe/Amsterdam',
        trace: 'retain-on-failure',
    },
    webServer: [
        {
            command: 'bun run fakes',
            reuseExistingServer: true,
            url: readSetting('TELEGRAM_API_ROOT'),
        },
        {
            command: 'bun run dev',
            reuseExistingServer: true,
            timeout: 300_000,
            url: readSetting('SITE_ADDRESS'),
        },
    ],
});

export default config;
