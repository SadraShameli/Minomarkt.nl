import { expect, type Locator, type Page, test } from '@playwright/test';

const FULL_ROW = 'Vaak gekozen, 8 gerechten';
const SINGLE_CARD = 'Vaak gekozen, 1 gerechten';

function rowOf(page: Page, name: string): Locator {
    return page.getByRole('region', { exact: true, name });
}

async function placeOf(card: Locator): Promise<number> {
    return (await card.boundingBox())?.x ?? Number.NaN;
}

test.beforeEach(async ({ page }) => {
    await page.goto('/onderdelen/');
});

test('the buttons stop at both ends', async ({ page }) => {
    const row = rowOf(page, FULL_ROW);
    const previous = row.getByRole('button', { name: 'Vorige gerechten' });
    const next = row.getByRole('button', { name: 'Volgende gerechten' });
    await row.scrollIntoViewIfNeeded();
    await expect(previous).toBeDisabled();
    await expect(async () => {
        await next.click({ timeout: 1000 });
        await expect(next).toBeDisabled({ timeout: 100 });
    }).toPass();
    await expect(previous).toBeEnabled();
    await expect(row.getByRole('link', { name: 'Calzone' })).toBeInViewport({
        ratio: 1,
    });
    await expect(async () => {
        await previous.click({ timeout: 1000 });
        await expect(previous).toBeDisabled({ timeout: 100 });
    }).toPass();
    await expect(row.getByRole('link', { name: 'Pizza' }).first()).toBeInViewport(
        { ratio: 1 },
    );
});

test('a row that fits has no buttons', async ({ page }) => {
    const row = rowOf(page, SINGLE_CARD);
    await row.scrollIntoViewIfNeeded();
    await expect(row.getByRole('button')).toHaveCount(0);
});

test('a card out of view comes into view with the focus', async ({
    browserName,
    page,
}) => {
    test.skip(browserName === 'webkit', 'Safari skips links with Tab');
    const row = rowOf(page, FULL_ROW);
    const last = row.getByRole('link', { name: 'Calzone' });
    await row.getByRole('link', { exact: true, name: 'Pizza' }).focus();
    await expect(last).not.toBeInViewport();
    for (let step = 0; step < 7; step += 1) {
        await page.keyboard.press('Tab');
    }
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport({ ratio: 1 });
});

test('a trackpad moves the row and leaves the page', async ({
    isMobile,
    page,
}) => {
    test.skip(isMobile, 'A phone has no trackpad');
    const row = rowOf(page, FULL_ROW);
    const first = row.getByRole('listitem').first();
    await first.hover();
    const before = await placeOf(first);
    await page.mouse.wheel(120, 0);
    await expect.poll(() => placeOf(first)).toBeLessThan(before - 200);
});
