import type { Page } from '@playwright/test';

import { expectAccessible, walkWithTab } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import {
    PAGES_OF_VISITORS,
    PAGES_WITH_OTHER_ANSWER,
    PUBLIC_PAGES,
} from './page-addresses.ts';

const FAILED_LOAD = 'Failed to load resource';

const ALL = [
    ...PUBLIC_PAGES.map((page) => ({ ...page, status: 200 })),
    ...PAGES_OF_VISITORS.map((page) => ({ ...page, status: 200 })),
    ...PAGES_WITH_OTHER_ANSWER,
];

function collectFaults(page: Page): string[] {
    const faults: string[] = [];
    page.on('pageerror', ({ message }) => faults.push(message));
    page.on('console', (message) => {
        if (
            message.type() === 'error' &&
            !message.text().startsWith(FAILED_LOAD)
        ) {
            faults.push(message.text());
        }
    });
    page.on('response', (response) => {
        if (response.status() >= 500) {
            faults.push(`${response.status()} ${response.url()}`);
        }
    });
    return faults;
}

async function scrollDown(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const frame = () =>
            new Promise((resolve) => {
                requestAnimationFrame(resolve);
            });
        for (
            let top = 0;
            top < document.documentElement.scrollHeight;
            top += innerHeight / 2
        ) {
            scrollTo({ behavior: 'instant', top });
            await frame();
        }
        scrollTo({ behavior: 'instant', top: 0 });
        await frame();
    });
}

for (const { address, name, status } of ALL) {
    test(`${name} opens whole and without faults`, async ({ page }) => {
        const faults = collectFaults(page);
        const answer = await page.goto(address);
        expect(answer?.status()).toBe(status);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await scrollDown(page);
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth - innerWidth,
            ),
            'nothing is wider than the screen',
        ).toBeLessThanOrEqual(0);
        expect(faults).toEqual([]);
    });

    test.describe('for everybody', () => {
        test.use({ contextOptions: { reducedMotion: 'reduce' } });

        test(`${name} has no accessibility faults`, async ({ page }) => {
            await page.goto(address);
            await scrollDown(page);
            await expectAccessible(page);
        });

        test(`${name} can be walked with Tab`, async ({
            browserName,
            context,
            page,
        }) => {
            test.skip(browserName === 'webkit', 'Safari skips links with Tab');
            test.slow();
            await chooseBefore(context, NOTHING);
            await page.goto(address);
            await walkWithTab(page);
        });
    });
}

test('every link inside the shop works', async ({ page, request }) => {
    test.setTimeout(240_000);
    const found = new Map<string, string>();
    for (const { address } of PUBLIC_PAGES) {
        await page.goto(address);
        const links = await page.locator('a[href]').evaluateAll((parts) =>
            parts
                .map((part) => new URL((part as HTMLAnchorElement).href))
                .filter(({ origin }) => origin === location.origin)
                .map(({ pathname, search }) => `${pathname}${search}`),
        );
        for (const link of links) {
            found.set(link, found.get(link) ?? address);
        }
        const lost = await page.locator('a[href^="#"]').evaluateAll((parts) =>
            parts
                .map((part) => part.getAttribute('href') ?? '')
                .filter(
                    (href) =>
                        href.length > 1 &&
                        document.getElementById(
                            decodeURIComponent(href.slice(1)),
                        ) === null,
                ),
        );
        expect(lost, `places on ${address}`).toEqual([]);
    }
    const broken: string[] = [];
    for (const [link, from] of found) {
        const answer = await request.get(link);
        if (answer.status() >= 400) {
            broken.push(`${from} -> ${link} (${answer.status()})`);
        }
    }
    expect(broken).toEqual([]);
});
