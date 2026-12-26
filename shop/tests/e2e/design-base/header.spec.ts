import { expect, type Page, test } from '@playwright/test';

const WIDE = { height: 800, width: 1081 };

test.use({ viewport: WIDE });

function partsOf(page: Page) {
    const header = page.getByRole('group', {
        name: 'Voorbeeld van de bovenbalk',
    });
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
    await page.goto('/onderdelen/');
    await partsOf(page).header.evaluate((bar) => {
        bar.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
});

test('the page has one banner', async ({ page }) => {
    await expect(page.getByRole('banner')).toHaveCount(1);
});

test('a click opens the panel, pointing does not', async ({ page }) => {
    const { item, panel } = partsOf(page);
    await item('Bestellen').hover();
    await page.waitForTimeout(400);
    await expect(panel).toHaveCount(0);
    await item('Bestellen').click();
    await expect(panel.getByRole('link', { name: 'Kapsalon' })).toBeVisible();
    await item('Pakketten').click();
    await expect(
        panel.getByRole('link', { name: 'Feestpakket' }),
    ).toBeVisible();
    await item('Pakketten').click();
    await expect(panel).toHaveCount(0);
});

for (const way of ['Escape', 'beside'] as const) {
    test(`closes by ${way} and gives the focus back`, async ({ page }) => {
        const { item, panel } = partsOf(page);
        await item('Menu').click();
        await expect(panel).toBeVisible();
        if (way === 'Escape') {
            await page.keyboard.press('Escape');
        } else {
            await page.mouse.click(5, WIDE.height - 5);
        }
        await expect(panel).toHaveCount(0);
        await expect(item('Menu')).toBeFocused();
    });
}

test('Tab goes through the panel and then to the next item', async ({
    browserName,
    page,
}) => {
    test.skip(browserName === 'webkit', 'Safari skips links with Tab');
    const { item, panel } = partsOf(page);
    await item('Pakketten').focus();
    await page.keyboard.press('Enter');
    for (const name of [
        'Feestpakket',
        'Familiepakket',
        'Lunchpakket',
        'Bekijk alles',
    ]) {
        await page.keyboard.press('Tab');
        await expect(panel.getByRole('link', { name })).toBeFocused();
    }
    await page.keyboard.press('Tab');
    await expect(item('Menu')).toBeFocused();
});

test('the picture follows the link', async ({ page }) => {
    const { item, panel } = partsOf(page);
    await item('Bestellen').click();
    await panel.getByRole('link', { name: 'Kapsalon' }).hover();
    await expect(
        panel.locator('[data-picture="voorbeeld-Kapsalon"]'),
    ).toBeVisible();
    await expect(
        panel.locator('[data-picture="voorbeeld-Pizza"]'),
    ).toBeHidden();
});

test('an item without lower items is a link', async ({ page }) => {
    await expect(
        partsOf(page).header.getByRole('link', { name: 'Catering' }),
    ).toHaveAttribute('href', '/catering/');
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('a main item goes to its page', async ({ page }) => {
        await expect(partsOf(page).item('Menu')).toHaveAttribute(
            'href',
            '/menu/',
        );
    });
});
