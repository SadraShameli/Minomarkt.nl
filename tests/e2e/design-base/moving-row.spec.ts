import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import type { Locator, Page } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { OWN_ADDRESS } from '../fixtures/store.ts';
import { categoryPage, dishPage, packagePage } from '../menu/shop-data.ts';

function rowOf(page: Page, name: string): Locator {
    return page.getByRole('region', { exact: true, name });
}

async function openPhotos(page: Page): Promise<Locator> {
    await page.goto('/winkel/');
    const row = page
        .getByRole('region')
        .filter({ has: page.getByRole('button', { name: 'Volgende foto’s' }) })
        .first();
    await row.scrollIntoViewIfNeeded();
    return row;
}

async function dishInPackages(menu: FoundMenu, wanted: number): Promise<Dish> {
    const { dishes, packages } = await menu.read();
    const known = packages.filter(
        ({ address }) => !address.startsWith(OWN_ADDRESS),
    );
    const found = dishes.find(
        ({ id }) =>
            known.filter(({ items }) =>
                items.some(({ dishId }) => dishId === id),
            ).length === wanted,
    );
    if (found !== undefined) {
        return found;
    }
    const make = await menu.open();
    const dish = await menu.shown(await make.dish());
    for (let count = 0; count < wanted; count += 1) {
        await make.package([{ amount: 1, dish }], { rule: PriceRule.Sum });
    }
    return dish;
}

async function placeOf(card: Locator): Promise<number> {
    return (await card.boundingBox())?.x ?? NaN;
}

test('the buttons stop at both ends', async ({ page }) => {
    const row = await openPhotos(page);
    const previous = row.getByRole('button', { name: 'Vorige foto’s' });
    const next = row.getByRole('button', { name: 'Volgende foto’s' });
    await expect(previous).toBeDisabled();
    await expect(async () => {
        await next.click({ timeout: 1000 });
        await expect(next).toBeDisabled({ timeout: 100 });
    }).toPass();
    await expect(previous).toBeEnabled();
    await expect(row.getByRole('listitem').last()).toBeInViewport();
    await expect(async () => {
        await previous.click({ timeout: 1000 });
        await expect(previous).toBeDisabled({ timeout: 100 });
    }).toPass();
    await expect(row.getByRole('listitem').first()).toBeInViewport();
});

test.describe('before the scripts run', () => {
    test.use({ javaScriptEnabled: false });

    test('every kind of page stays inside the screen', async ({
        menu,
        page,
        pages,
    }) => {
        const [open, articles, [category], dish, offered] = await Promise.all([
            pages.open(),
            pages.articles(),
            menu.categories(),
            dishInPackages(menu, 1),
            menu.package(),
        ]);
        const article = articles.find(({ isPublished }) => isPublished);
        for (const shown of [
            ...open.map(({ address }) => address),
            ...(article ? [article.address] : []),
            ...(category ? [categoryPage(category)] : []),
            dishPage(dish),
            packagePage(offered),
            '/pakketten/',
            '/zoeken/',
        ]) {
            await page.goto(shown);
            await expectNothingSideways(page);
        }
    });
});

for (const address of ['/', '/winkelmandje/', '/winkel/']) {
    test(`a card beside the screen of ${address} enters with the slide`, async ({
        page,
    }) => {
        await page.setViewportSize({ height: 844, width: 390 });
        await page.goto(address);
        await page
            .getByRole('main')
            .locator('[data-slot=carousel-content]')
            .last()
            .scrollIntoViewIfNeeded();
        const row = page
            .locator('[data-slot=carousel]')
            .filter({ has: page.locator('[data-entered]') })
            .filter({ has: page.getByRole('button', { name: /^Volgende/ }) })
            .first();
        await row.scrollIntoViewIfNeeded();
        const waiting = row.locator('[data-entered=waiting]');
        await expect(waiting).not.toHaveCount(0);
        const last = await waiting.last().elementHandle();
        const next = row.getByRole('button', { name: /^Volgende/ });
        await expect(async () => {
            if (await next.isEnabled()) {
                await next.click({ timeout: 1000 });
            }
            expect(
                await last.evaluate(
                    (card) =>
                        card instanceof HTMLElement && card.dataset.entered,
                ),
            ).toBe('shown');
        }).toPass();
    });
}

test('a row that fits has no buttons', async ({ menu, page }) => {
    await page.goto(dishPage(await dishInPackages(menu, 1)));
    const row = rowOf(page, 'Onderdeel van dit pakket');
    await row.scrollIntoViewIfNeeded();
    await expect(row.getByRole('button', { name: /pakketten$/ })).toHaveCount(
        0,
    );
});

test('a card out of view comes into view with the focus', async ({
    isMobile,
    menu,
    page,
}) => {
    test.skip(!isMobile, 'Both packages fit on a computer');
    await page.goto(dishPage(await dishInPackages(menu, 2)));
    const row = rowOf(page, 'Onderdeel van deze pakketten');
    await row.scrollIntoViewIfNeeded();
    const last = row.getByRole('listitem').last().getByRole('link').first();
    await expect(last).not.toBeInViewport({ ratio: 1 });
    await last.focus();
    await expect(last).toBeInViewport({ ratio: 1 });
});

test('a trackpad moves the row and leaves the page', async ({
    isMobile,
    page,
}) => {
    test.skip(isMobile, 'A phone has no trackpad');
    const row = await openPhotos(page);
    const first = row.getByRole('listitem').first();
    await first.hover();
    const before = await placeOf(first);
    await page.mouse.wheel(120, 0);
    await expect.poll(() => placeOf(first)).toBeLessThan(before - 200);
});
