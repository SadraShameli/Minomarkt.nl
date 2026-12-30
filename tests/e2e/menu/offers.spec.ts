import { expect, test } from '../fixtures/shop.ts';

const OFFERS = '/aanbiedingen/';

test('the table turns to the offer that is chosen', async ({ menu, page }) => {
    const { offers } = await menu.read();
    test.skip(offers.length === 0, 'This shop has no offers.');
    await page.goto(OFFERS);
    const tabs = page.getByRole('tab');
    const chosen = page.getByRole('tabpanel');
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    const first = await chosen.getByRole('heading', { level: 2 }).textContent();

    await page.getByRole('button', { name: 'Volgende aanbieding' }).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(chosen.getByRole('heading', { level: 2 })).not.toHaveText(
        first ?? '',
    );

    await tabs.first().click();
    await expect(chosen.getByRole('heading', { level: 2 })).toHaveText(
        first ?? '',
    );
});

test('the home page leads to all offers', async ({ menu, page }) => {
    const { dishes } = await menu.read();
    test.skip(
        dishes.every(({ offer }) => offer === null),
        'No offer runs in this shop.',
    );
    await page.goto('/');
    await page.getByRole('link', { name: 'Bekijk alle aanbiedingen' }).click();
    await expect(page).toHaveURL(OFFERS);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Aanbiedingen',
    );
});
