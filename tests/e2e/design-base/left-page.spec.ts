import type { Page } from '@playwright/test';

import { hasMoved, openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';

const NEXT = '/contact/';
const LEFT = ['/', '/menu/', '/producten/', '/winkelmandje/'] as const;
const PARTS = [
    'html',
    'body',
    'header',
    'main',
    'footer',
    '[data-messages-above=bar]',
] as const;

test.use({ contextOptions: { reducedMotion: 'reduce' } });

function looksOf(page: Page) {
    return page.evaluate(
        (parts) =>
            parts.map((part) => {
                const element = document.querySelector(part);
                if (element === null) {
                    return { part };
                }
                const {
                    backgroundColor,
                    display,
                    fontFamily,
                    marginTop,
                    paddingBottom,
                    paddingTop,
                } = getComputedStyle(element);
                return {
                    backgroundColor,
                    display,
                    fontFamily,
                    marginTop,
                    paddingBottom,
                    paddingTop,
                    part,
                };
            }),
        PARTS,
    );
}

for (const address of LEFT) {
    test(`nothing of the look of ${address} stays on the next page`, async ({
        context,
        page,
    }) => {
        await chooseBefore(context, NOTHING);
        await openReady(page, NEXT);
        await hasMoved(page);
        const right = await looksOf(page);

        await openReady(page, address);
        await page.evaluate(() => Reflect.set(window, 'isSameLoad', true));
        await page
            .getByRole('contentinfo')
            .locator(`a[href="${NEXT}"]`)
            .filter({ visible: true })
            .first()
            .click();
        await expect(page).toHaveURL(NEXT);
        await expect.poll(() => looksOf(page)).toEqual(right);
        expect(
            await page.evaluate(
                () => Reflect.get(window, 'isSameLoad') === true,
            ),
        ).toBe(true);
    });
}

const SWITCHED = [
    ['/account/', '/winkelmandje/'],
    ['/menu/', '/winkelmandje/'],
    ['/menu/', '/account/'],
] as const;
const PRESSES = 8;
const PRESS_GAPS_MS = [40, 100, 400] as const;

for (const [first, second] of SWITCHED) {
    test(`${first} and ${second} are never empty when they return`, async ({
        page,
    }) => {
        await openReady(page, first);
        const link = (address: string) =>
            page
                .getByRole('banner')
                .locator(`a[href="${address}"]`)
                .filter({ visible: true })
                .first();
        for (const address of [second, first]) {
            await link(address).click();
            await expect(page).toHaveURL(address);
        }

        const lowest = await page.evaluate(
            async ({ addresses, gaps, presses }) => {
                const content = document.querySelector('#content');
                let height = Infinity;
                let isWatching = true;
                const watch = (): void => {
                    height = Math.min(height, content?.clientHeight ?? 0);
                    if (isWatching) {
                        requestAnimationFrame(watch);
                    }
                };
                watch();
                for (const gap of gaps) {
                    for (let press = 0; press < presses; press += 1) {
                        const address = addresses[press % addresses.length];
                        [
                            ...document.querySelectorAll<HTMLElement>(
                                `header a[href="${address}"]`,
                            ),
                        ]
                            .find((found) => found.offsetParent !== null)
                            ?.click();
                        await new Promise((resolve) => {
                            setTimeout(resolve, gap);
                        });
                    }
                }
                isWatching = false;
                return height;
            },
            {
                addresses: [second, first],
                gaps: PRESS_GAPS_MS,
                presses: PRESSES,
            },
        );
        expect(lowest).toBeGreaterThan(0);
        await expect(page).toHaveURL(first);
        await expect(page.locator('#content main:visible')).toHaveCount(1);
    });
}
