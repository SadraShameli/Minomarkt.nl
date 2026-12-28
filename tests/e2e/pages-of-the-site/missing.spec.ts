import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { SearchField } from '../search/search-field.ts';

const UNKNOWN = '/dit-adres-is-er-niet/';
const SLICES = 8;

const searchOf = (page: Page) => page.locator('main [data-search-open]');

const dishOf = (page: Page, name: string) =>
    page.getByRole('button', { exact: true, name: `Neem een punt ${name}` });

async function open(page: Page): Promise<void> {
    const answer = await page.goto(UNKNOWN);
    expect(answer?.status()).toBe(404);
}

async function eat(page: Page, name: string): Promise<void> {
    const status = page.locator('main [role="status"]');
    await dishOf(page, name).focus();
    for (let left = SLICES - 1; left > 0; left -= 1) {
        await expect(async () => {
            await page.keyboard.press('Enter');
            await expect(status).toHaveText(
                `Nog ${left} ${left === 1 ? 'punt' : 'punten'} ${name}`,
                { timeout: 200 },
            );
        }).toPass();
    }
    await page.keyboard.press('Enter');
}

test('an unknown address answers 404 with a way on', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(
        page.getByRole('link', { name: 'Terug naar de homepagina' }),
    ).toHaveAttribute('href', '/');
    const categories = page.locator('main ul[aria-labelledby] a');
    await expect(categories.first()).toBeAttached();
    await expect(categories.last()).toHaveAttribute('href', '/pakketten/');
});

for (const [address, locale] of [
    ['/gerecht/kapsalon-%C3', 'nl'],
    ['/en/%E0%A4%A', 'en'],
] as const) {
    test(`the cut-off ${address} gets the page in its language`, async ({
        page,
    }) => {
        const answer = await page.goto(address);
        expect(answer?.status()).toBe(404);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        await expect(searchOf(page)).toBeVisible();
    });
}

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the page stands there whole', async ({ page }) => {
        await open(page);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(searchOf(page)).toBeVisible();
    });
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('a dish is eaten with the keyboard and the next one comes', async ({
        page,
    }) => {
        await open(page);
        for (const name of ['pizza', 'Turkse pizza', 'baklava']) {
            await eat(page, name);
        }
        await expect(dishOf(page, 'pizza')).toBeFocused();
    });
});

test('the next dish rolls in after the last slice', async ({ page }) => {
    await open(page);
    await eat(page, 'pizza');
    await expect(dishOf(page, 'Turkse pizza')).toBeVisible();
    await expect(page.locator('main [role="status"]')).toHaveText(
        'Nog 8 punten Turkse pizza',
    );
});

test('searching from here goes to the results', async ({ page }) => {
    await open(page);
    await searchOf(page).click();
    const { input } = new SearchField(page);
    await input.fill('pizza');
    await input.press('Enter');
    await expect(page).toHaveURL(/\/zoeken\/\?zoek=pizza$/);
});
