import type { Page } from '@playwright/test';

import { packages } from '../../../infra/start-data/data/packages.ts';
import { expect, test } from '../fixtures/shop.ts';
import { categoryOf } from './catalogue-steps.ts';
import { packageOf, packagePage } from './shop-data.ts';

const PACKAGES = '/pakketten/';
const published = packages.filter(({ state }) => state === 'published');

function shown(page: Page) {
    return page
        .getByRole('region', { name: 'Pakketten' })
        .getByRole('heading', { level: 2 });
}

function field(page: Page) {
    return page
        .getByRole('main')
        .getByRole('searchbox', { name: 'Zoek een pakket' });
}

test('shows every package and opens one', async ({ page }) => {
    await page.goto(PACKAGES);
    await expect(shown(page)).toHaveText(published.map(({ name }) => name));
    await expect(page.getByRole('status').first()).toHaveText(
        new RegExp(`${published.length}\\spakketten`),
    );
    await shown(page)
        .filter({ hasText: packageOf('duo').name })
        .getByRole('link')
        .click();
    await expect(page).toHaveURL(packagePage('duo'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        packageOf('duo').name,
    );
});

test('a category narrows the list, and back shows all again', async ({
    page,
}) => {
    await page.goto(PACKAGES);
    await page
        .getByRole('region', { name: 'Pakketten' })
        .getByRole('link', { exact: true, name: categoryOf('burgers').name })
        .click();
    await expect(shown(page)).toHaveText([packageOf('duo').name]);
    await expect(page).toHaveURL(
        `${PACKAGES}?_bundle_category=${categoryOf('burgers').address}`,
    );
    await page.goBack();
    await expect(shown(page)).toHaveCount(published.length);
});

test('a word also finds the dishes inside', async ({ page }) => {
    await page.goto(PACKAGES);
    await field(page).fill('honingraat');
    await expect(shown(page)).toHaveText([packageOf('feest').name]);
    await expect(page).toHaveURL(/_bundle_search=honingraat/);
});

test('a word without a result can be cleared', async ({ page }) => {
    await page.goto(PACKAGES);
    await field(page).fill('qqzzxx');
    await expect(
        page.getByRole('heading', { name: 'Geen pakketten gevonden' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Wis zoekwoord' }).click();
    await expect(shown(page)).toHaveCount(published.length);
    await expect(page).toHaveURL(PACKAGES);
});
