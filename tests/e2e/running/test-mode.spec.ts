import { ShopMode } from '@minomarkt/shared/mode';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { knowsTheChoice, noticeOf } from '../measuring/visit.ts';

const GOOGLE_SETTINGS = '/admin/shop/settings/google';
const PROJECT = 'computer chromium';

const PAGES = ['/', '/producten/', '/contact/', '/winkel/'] as const;

const OUTSIDE_SCRIPTS =
    /googletagmanager|google-analytics|clarity\.ms|sentry|algolia|apis\.google|maps\.google/;

const LIVE_NUMBERS = {
    measurementId: 'G-INVENTED',
    merchantAccountId: '1',
    tagManagerId: 'GTM-INVENTED',
} as const;

const Stored = z.object({
    content: z.object({
        measurementId: z.string(),
        merchantAccountId: z.string(),
        tagManagerId: z.string(),
    }),
    version: z.string().nullable(),
});

function googleAddress(): string {
    return new URL(GOOGLE_SETTINGS, readSetting('DASHBOARD_ADDRESS')).href;
}

async function readGoogle(page: Page): Promise<z.infer<typeof Stored>> {
    const response = await page.request.get(googleAddress());
    return Stored.parse(await response.json());
}

async function saveGoogle(page: Page, content: object): Promise<void> {
    const { version } = await readGoogle(page);
    const response = await page.request.post(googleAddress(), {
        data: { content, version },
    });
    expect(response.ok()).toBe(true);
}

function scriptsOf(page: Page): Promise<string[]> {
    return page
        .locator('script[src], link[href], iframe[src]')
        .evaluateAll((elements) =>
            elements.map(
                (element) =>
                    element.getAttribute('src') ??
                    element.getAttribute('href') ??
                    '',
            ),
        );
}

test.describe('a shop that is not live, with the numbers of the live one', () => {
    test.describe.configure({ mode: 'default' });

    let earlier: z.infer<typeof Stored>['content'];

    test.beforeEach(async ({ ownerPage }, { project }) => {
        test.skip(
            project.name !== PROJECT,
            'All browsers share the settings of one shop',
        );
        expect(process.env.SHOP_MODE).not.toBe(ShopMode.Live);
        earlier = (await readGoogle(ownerPage)).content;
        await saveGoogle(ownerPage, LIVE_NUMBERS);
    });

    test.afterEach(async ({ ownerPage }, { project }) => {
        if (project.name === PROJECT) {
            await saveGoogle(ownerPage, earlier);
        }
    });

    test('keeps search engines out of every page', async ({ page }) => {
        for (const path of PAGES) {
            const response = await page.goto(path);
            expect(response?.headers()['x-robots-tag'], path).toBe('noindex');
        }
    });

    test('loads nothing of others, also after a yes to all', async ({
        page,
    }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Accepteren' }).click();
        await expect(noticeOf(page)).toHaveCount(0);
        for (const path of PAGES) {
            await page.goto(path);
            await knowsTheChoice(page);
            for (const script of await scriptsOf(page)) {
                expect(script, path).not.toMatch(OUTSIDE_SCRIPTS);
            }
        }
        const cookies = await page.context().cookies();
        expect(
            cookies.filter(({ name }) => /^(?:_ga|_gcl|_cl)/.test(name)),
        ).toEqual([]);
    });
});
