import { expect, type Locator, type Page, test } from '@playwright/test';

import { dishPage } from '../menu/shop-data.ts';

function rowOf(page: Page, name: string): Locator {
    return page.getByRole('region', { exact: true, name });
}

async function openPhotos(page: Page): Promise<Locator> {
    await page.goto('/winkel/');
    const row = rowOf(page, 'Kijk rond');
    await row.scrollIntoViewIfNeeded();
    return row;
}

async function placeOf(card: Locator): Promise<number> {
    return (await card.boundingBox())?.x ?? Number.NaN;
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

test('a row that fits has no buttons', async ({ page }) => {
    await page.goto(dishPage('burger-tractor'));
    const row = rowOf(page, 'Onderdeel van dit pakket');
    await row.scrollIntoViewIfNeeded();
    await expect(row.getByRole('button', { name: /pakketten$/ })).toHaveCount(
        0,
    );
});

test('a card out of view comes into view with the focus', async ({
    isMobile,
    page,
}) => {
    test.skip(!isMobile, 'Both packages fit on a computer');
    await page.goto(dishPage('limonade-vlierwolk'));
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
