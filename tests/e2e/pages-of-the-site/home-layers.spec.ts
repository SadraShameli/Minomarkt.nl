import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

const HOME = '/';
const MOST_TABS = 120;

function layersOf(page: Page): Locator {
    return page.locator('[data-layer]');
}

async function focusedLayer(page: Page): Promise<number> {
    return page.evaluate(() =>
        [
            ...document.querySelectorAll('[data-layer], [data-site-footer]'),
        ].findIndex((layer) => layer.contains(document.activeElement)),
    );
}

async function isFocusUncovered(page: Page): Promise<boolean> {
    return page.evaluate(() => {
        const { activeElement } = document;
        const box = activeElement?.getBoundingClientRect();
        const shown =
            box &&
            document.elementFromPoint(
                box.left + box.width / 2,
                box.top + box.height / 2,
            );

        return (
            shown != null &&
            (activeElement?.contains(shown) === true ||
                shown.contains(activeElement))
        );
    });
}

test('Tab goes through all layers and each part can be seen', async ({
    page,
}) => {
    await page.goto(HOME);
    const last = await layersOf(page).count();
    const reached = new Set<number>();
    for (let tab = 0; tab < MOST_TABS && !reached.has(last); tab += 1) {
        await page.keyboard.press('Tab');
        const layer = await focusedLayer(page);
        if (layer <= 0) {
            continue;
        }
        reached.add(layer);
        await expect.poll(() => isFocusUncovered(page)).toBe(true);
    }
    expect(reached).toContain(last);
});

test('the link to the shop shows the shop', async ({ page }) => {
    await page.goto(`${HOME}#onze-winkel`);
    const hours = layersOf(page).getByRole('table');
    await expect(hours).toBeInViewport();
    await expect
        .poll(() =>
            hours.evaluate(
                (table) =>
                    table.closest('[data-layer-panel]')?.getBoundingClientRect()
                        .top,
            ),
        )
        .toBeCloseTo(0, 0);
});

test('the next layer lies behind the one that lifts', async ({ page }) => {
    await page.goto(HOME);
    const second = layersOf(page).nth(1);
    await expect(second).toHaveCSS('opacity', '0');
    await second.evaluate((layer) =>
        window.scrollTo({
            behavior: 'instant',
            top:
                layer.getBoundingClientRect().top +
                window.scrollY +
                window.innerHeight / 2,
        }),
    );
    await expect(second).toHaveCSS('opacity', '1');
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('the parts stand under each other', async ({ page }) => {
        await page.goto(HOME);
        const places = await layersOf(page).evaluateAll((layers) =>
            layers.map((layer) => {
                const { bottom, top } = layer.getBoundingClientRect();

                return {
                    bottom,
                    opacity: getComputedStyle(layer).opacity,
                    top,
                };
            }),
        );
        expect(places.length).toBeGreaterThan(1);
        for (const [index, place] of places.entries()) {
            expect(place.opacity).toBe('1');
            expect(place.top).toBeGreaterThan(places[index - 1]?.top ?? -1);
        }
        const moving = await page.evaluate(
            () => document.getAnimations().length,
        );
        expect(moving).toBe(0);
    });
});
