import { defineConfig, devices } from '@playwright/test';

import {
    OUTPUT_FOLDER,
    readSetting,
    REPORT_FOLDER,
} from './fixtures/settings.ts';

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
const REACHES_LOCAL_SHOP = {
    launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks'] },
};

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
            use: {
                ...devices['Desktop Chrome'],
                ...REACHES_LOCAL_SHOP,
                viewport: COMPUTER_SCREEN,
            },
            workers: 1,
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'phone chromium',
            use: {
                ...devices['Pixel 7'],
                ...REACHES_LOCAL_SHOP,
                viewport: PHONE_SCREEN,
            },
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'phone webkit',
            use: { ...devices['iPhone 15'], viewport: PHONE_SCREEN },
        },
        {
            dependencies: [STAFF_PROJECT],
            name: 'computer chromium',
            use: {
                ...devices['Desktop Chrome'],
                ...REACHES_LOCAL_SHOP,
                viewport: COMPUTER_SCREEN,
            },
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
    testIgnore: WHOLE_SHOP_TESTS,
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
