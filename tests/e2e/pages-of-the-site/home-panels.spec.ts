import type { Locator, Page } from '@playwright/test';

import { isDrawn, openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';

const HOMES = ['/', '/en', '/fa'];
const SCREENS = [
    { height: 568, width: 320 },
    { height: 932, width: 430 },
    { height: 1180, width: 820 },
    { height: 900, width: 1440 },
];
const CORNER = 44;

const panelsOf = (page: Page): Locator => page.locator('main section');

async function lowestPartIsWhole(panel: Locator): Promise<boolean> {
    return panel.evaluate(async (section) => {
        const parts = [
            ...section.querySelectorAll<HTMLElement>(
                'a, button, h3, img, li, p, svg, [data-enter]',
            ),
        ].filter((part) => {
            const { left, right, width } = part.getBoundingClientRect();

            return (
                part.checkVisibility({ checkOpacity: true }) &&
                getComputedStyle(part).pointerEvents !== 'none' &&
                width > 0 &&
                left >= 0 &&
                right <= window.innerWidth
            );
        });
        const lowest = parts.toSorted(
            (one, other) =>
                other.getBoundingClientRect().bottom -
                one.getBoundingClientRect().bottom,
        )[0];
        if (!lowest) {
            return false;
        }
        const place = lowest.getBoundingClientRect();
        window.scrollBy({
            behavior: 'instant',
            top: place.bottom - window.innerHeight / 3,
        });
        for (const _ of ['scrolled', 'painted']) {
            await new Promise(requestAnimationFrame);
        }
        const { bottom, left, width } = lowest.getBoundingClientRect();

        return document
            .elementsFromPoint(left + width / 2, bottom - 2)
            .some((shown) => lowest.contains(shown));
    });
}

for (const home of HOMES) {
    test(`every part of ${home} shows its last line`, async ({ page }) => {
        for (const screen of SCREENS) {
            await page.setViewportSize(screen);
            await page.goto(home);
            for (const panel of await panelsOf(page).all()) {
                await panel.scrollIntoViewIfNeeded();
                await expect.poll(() => lowestPartIsWhole(panel)).toBe(true);
            }
        }
    });
}

test('the parts stand under each other and scroll along', async ({ page }) => {
    await openReady(page, '/');
    await page.evaluate(async () => {
        await document.fonts.ready;
    });
    await isDrawn(page);
    const placesOf = () =>
        panelsOf(page).evaluateAll((panels) =>
            panels.map((panel) => {
                const { bottom, top } = panel.getBoundingClientRect();

                return {
                    bottom: Math.round(bottom + window.scrollY),
                    top: Math.round(top + window.scrollY),
                };
            }),
        );
    const before = await placesOf();
    expect(before.length).toBeGreaterThan(1);
    for (const [index, { top }] of before.entries()) {
        const above = before[index - 1];
        if (above) {
            expect(top).toBeLessThanOrEqual(above.bottom);
            expect(top).toBeGreaterThanOrEqual(above.bottom - CORNER);
        }
    }
    await page.evaluate(() =>
        window.scrollTo({ behavior: 'instant', top: window.innerHeight / 2 }),
    );
    expect(await placesOf()).toEqual(before);
});

test('the link to the shop shows the shop', async ({ page }) => {
    await page.goto('/#onze-winkel');
    await expect(page.locator('#onze-winkel')).toBeInViewport();
    await expect
        .poll(() =>
            page
                .locator('#onze-winkel')
                .evaluate((shop) => shop.getBoundingClientRect().top),
        )
        .toBeLessThanOrEqual(CORNER);
});
