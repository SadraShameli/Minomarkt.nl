import { expect, type Page, test } from '@playwright/test';

const WIDE = { height: 800, width: 1081 };

test.use({ viewport: WIDE });

function partsOf(page: Page) {
    const header = page.getByRole('banner');
    return {
        header,
        item: (name: string) =>
            header
                .getByRole('navigation', { name: 'Hoofdnavigatie' })
                .getByRole('button', { exact: true, name }),
        panel: page.locator('[data-slot=navigation-menu-popup]').filter({
            has: page.locator('[data-layout]'),
        }),
    };
}

test.beforeEach(async ({ page }) => {
    await page.goto('/contact/');
});

test('the page has one banner', async ({ page }) => {
    await expect(page.getByRole('banner')).toHaveCount(1);
});

test('a click opens the panel, pointing does not', async ({ page }) => {
    const { item, panel } = partsOf(page);
    await item('Eten bestellen').hover();
    await page.waitForTimeout(400);
    await expect(panel).toHaveCount(0);
    await item('Eten bestellen').click();
    await expect(panel.getByRole('link', { name: 'Rollen' })).toBeVisible();
    await item('Pakketten').click();
    await expect(
        panel.getByRole('link', { name: 'Pakket Keukentafel' }),
    ).toBeVisible();
    await item('Pakketten').click();
    await expect(panel).toHaveCount(0);
});

for (const way of ['Escape', 'beside'] as const) {
    test(`closes by ${way} and gives the focus back`, async ({ page }) => {
        const { item, panel } = partsOf(page);
        await item('Pakketten').click();
        await expect(panel).toBeVisible();
        if (way === 'Escape') {
            await page.keyboard.press('Escape');
        } else {
            await page.mouse.click(5, WIDE.height - 5);
        }
        await expect(panel).toHaveCount(0);
        await expect(item('Pakketten')).toBeFocused();
    });
}

test('Tab goes through the panel and then to the next item', async ({
    browserName,
    page,
}) => {
    test.skip(browserName === 'webkit', 'Safari skips links with Tab');
    const { header, item, panel } = partsOf(page);
    await item('Pakketten').focus();
    await page.keyboard.press('Enter');
    await expect(panel.getByRole('link').last()).toBeVisible();
    for (const link of await panel.getByRole('link').all()) {
        await page.keyboard.press('Tab');
        await expect(link).toBeFocused();
    }
    await page.keyboard.press('Tab');
    await expect(
        header.getByRole('link', { exact: true, name: 'Catering' }),
    ).toBeFocused();
});

test('the picture follows the link', async ({ page }) => {
    const { item, panel } = partsOf(page);
    await item('Pakketten').click();
    const pictures = panel.locator('[data-picture]');
    await expect(pictures.first()).toBeVisible();
    await panel.locator('ul').getByRole('link').last().hover();
    await expect(pictures.last()).toBeVisible();
    await expect(pictures.first()).toBeHidden();
});

test('an item without lower items is a link', async ({ page }) => {
    await expect(
        partsOf(page).header.getByRole('link', { name: 'Catering' }),
    ).toHaveAttribute('href', '/catering/');
});

test('the script turns the link into a button, without a jump', async ({
    browser,
    page,
}) => {
    const { item } = partsOf(page);
    await expect(item('Pakketten')).toHaveAttribute('aria-expanded', 'false');
    const plain = await browser.newPage({
        javaScriptEnabled: false,
        viewport: WIDE,
    });
    await plain.goto(page.url());
    const link = partsOf(plain)
        .header.getByRole('navigation', { name: 'Hoofdnavigatie' })
        .getByRole('link', { exact: true, name: 'Pakketten' });
    const [before, after] = await Promise.all([
        link.boundingBox(),
        item('Pakketten').boundingBox(),
    ]);
    expect(after?.width).toBeCloseTo(before?.width ?? 0, 1);
    expect(after?.height).toBeCloseTo(before?.height ?? 0, 1);
    await plain.close();
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the magnifier goes to the search page', async ({ page }) => {
        await page.goto('/contact/');
        const link = page
            .getByRole('banner')
            .getByRole('link', { exact: true, name: 'Zoeken' });
        await expect(link).not.toHaveAttribute('aria-expanded');
        await link.click();
        await expect(page).toHaveURL(/\/\?s=$/);
        await expect(
            page.locator('main input[name=s][type=search]'),
        ).toBeVisible();
    });

    test('a main item goes to its page', async ({ page }) => {
        const { header, item } = partsOf(page);
        const link = header
            .getByRole('navigation', { name: 'Hoofdnavigatie' })
            .getByRole('link', { exact: true, name: 'Pakketten' });
        await expect(link).toHaveAttribute('href', '/pakketten/');
        await expect(link).not.toHaveAttribute('aria-expanded');
        await expect(item('Pakketten')).toHaveCount(0);
        await link.click();
        await expect(page).toHaveURL(/\/pakketten\/$/);
    });
});
