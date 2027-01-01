import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { defineConfig, devices } from '@playwright/test';

import {
    OWN_ADDRESSES,
    OWN_PROGRAMS,
} from './tests/e2e/fixtures/own-programs.ts';
import { OUTPUT_FOLDER } from './tests/e2e/fixtures/settings.ts';

Object.assign(process.env, OWN_ADDRESSES);

const providerRun = process.env.MOLLIE_BROWSER_TEST === '1';
if (
    providerRun &&
    (readMode() !== ShopMode.Test || process.env.MOLLIE_API_ENDPOINT)
) {
    throw new Error('The Mollie browser pass needs a test shop without fakes');
}
const SHOP_PROJECT = 'shop';
const STAFF_PROJECT = 'staff sign-in';
const GOOGLE_PROJECT = 'google';
const GOOGLE_TESTS = '**/google/*.spec.ts';
const WHOLE_SHOP_PROJECT = 'whole shop';
const WHOLE_SHOP_TESTS = [
    '**/checkout/test-order.spec.ts',
    '**/messages/sms.spec.ts',
    '**/reports/*.spec.ts',
    '**/settings/*.spec.ts',
];

const WAITING_TESTS = [
    '**/catalogue/offers.spec.ts',
    '**/content/{pages,sign-in}.spec.ts',
    '**/printing/connector.spec.ts',
];

const LONG_ON_A_COMPUTER = [
    '**/account/private-pages.spec.ts',
    '**/pages-of-the-site/keyboard.spec.ts',
];

const ONLY_ON_A_PHONE = [
    '**/checkout/{last-portion,order-page,paying,pickup}.spec.ts',
    '**/account/!(languages|private-pages).spec.ts',
    '**/cart/*.spec.ts',
];
const ONLY_ON_A_COMPUTER = [
    '**/access/*.spec.ts',
    '**/content/*.spec.ts',
    '**/customers/*.spec.ts',
    '**/messages/*.spec.ts',
    '**/printing/*.spec.ts',
    '**/running/*.spec.ts',
];

const PHONE_SCREEN = { height: 844, width: 390 };
const COMPUTER_SCREEN = { height: 900, width: 1440 };

const config = defineConfig({
    expect: { timeout: 15_000 },
    forbidOnly: true,
    fullyParallel: true,
    globalTeardown: './tests/e2e/fixtures/leave-as-found.ts',
    outputDir: OUTPUT_FOLDER,
    projects: [
        {
            name: SHOP_PROJECT,
            ...(!providerRun && { teardown: GOOGLE_PROJECT }),
            testMatch: 'fixtures/shop.setup.ts',
        },
        {
            name: STAFF_PROJECT,
            ...(!providerRun && { teardown: WHOLE_SHOP_PROJECT }),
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
            fullyParallel: false,
            name: GOOGLE_PROJECT,
            testIgnore: [],
            testMatch: GOOGLE_TESTS,
            timeout: 240_000,
            use: { ...devices['Desktop Chrome'], viewport: COMPUTER_SCREEN },
            workers: 1,
        },
        {
            dependencies: [SHOP_PROJECT, STAFF_PROJECT],
            name: 'computer chromium, long',
            testIgnore: [],
            testMatch: [...WAITING_TESTS, ...LONG_ON_A_COMPUTER],
            use: { ...devices['Desktop Chrome'], viewport: COMPUTER_SCREEN },
            workers: 4,
        },
        {
            dependencies: [SHOP_PROJECT, STAFF_PROJECT],
            name: 'phone chromium',
            testIgnore: [
                ...WHOLE_SHOP_TESTS,
                ...WAITING_TESTS,
                ...ONLY_ON_A_COMPUTER,
                GOOGLE_TESTS,
            ],
            use: { ...devices['Pixel 7'], viewport: PHONE_SCREEN },
        },
        {
            dependencies: [SHOP_PROJECT, STAFF_PROJECT],
            name: 'computer chromium',
            testIgnore: [
                ...WHOLE_SHOP_TESTS,
                ...WAITING_TESTS,
                ...LONG_ON_A_COMPUTER,
                ...ONLY_ON_A_PHONE,
                GOOGLE_TESTS,
            ],
            use: { ...devices['Desktop Chrome'], viewport: COMPUTER_SCREEN },
        },
    ],
    reporter: 'list',
    retries: 0,
    testDir: './tests/e2e',
    testIgnore: [...WHOLE_SHOP_TESTS, GOOGLE_TESTS],
    testMatch: '**/*.spec.ts',
    timeout: 60_000,
    use: {
        actionTimeout: 20_000,
        baseURL: OWN_ADDRESSES.SITE_ADDRESS,
        contextOptions: { reducedMotion: 'reduce' },
        locale: 'nl-NL',
        screenshot: 'only-on-failure',
        serviceWorkers: 'block',
        timezoneId: 'Europe/Amsterdam',
        trace: 'off',
    },
    webServer: OWN_PROGRAMS,
    workers: 8,
});

export default config;
