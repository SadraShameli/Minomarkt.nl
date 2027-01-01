import type { Page } from '@playwright/test';

import { type FoundMenu, searchWordOf } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OWN_ADDRESS } from '../fixtures/store.ts';
import { packagePage } from './shop-data.ts';

const PACKAGES = '/pakketten/';
const OWN_NAME = 'Verzonnen';

function shown(page: Page) {
    return page.getByRole('region', { name: 'Pakketten' }).locator('h2');
}

async function shownNames(page: Page): Promise<string[]> {
    const names = await shown(page).allTextContents();
    return names.filter((name) => !name.startsWith(OWN_NAME));
}

async function namesOf(menu: FoundMenu): Promise<string[]> {
    return (await menu.read()).packages
        .filter(({ address }) => !address.startsWith(OWN_ADDRESS))
        .map(({ name }) => name);
}

async function showsTheFirst(menu: FoundMenu, page: Page): Promise<boolean> {
    const [known, names] = await Promise.all([namesOf(menu), shownNames(page)]);
    return names.length > 0 && names.every((name, at) => name === known[at]);
}

function field(page: Page) {
    return page
        .getByRole('main')
        .getByRole('searchbox', { name: 'Zoek een pakket' });
}

test('shows every package and opens one', async ({ menu, page }) => {
    const pack = await menu.package();
    await page.goto(PACKAGES);
    await expect.poll(() => showsTheFirst(menu, page)).toBe(true);
    await expect(page.getByRole('status').first()).toHaveText(
        /\d+\spakket(?:ten)?/,
    );
    await shown(page)
        .filter({ hasText: pack.name })
        .first()
        .getByRole('link')
        .click();
    await expect(page).toHaveURL(packagePage(pack));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(pack.name);
});

test('a category narrows the list, and back shows all again', async ({
    menu,
    page,
}) => {
    const known = await namesOf(menu);
    await page.goto(PACKAGES);
    const category = page
        .getByRole('region', { name: 'Pakketten' })
        .locator('a[href*="categorie="]')
        .first();
    test.skip(
        (await category.count()) === 0,
        'The packages of this shop have one category or none.',
    );
    const count = page.getByRole('status').first();
    const before = (await count.textContent()) ?? '';
    await category.click();
    await expect(page).toHaveURL(/categorie=/);
    await expect(count).not.toHaveText(before);
    await expect
        .poll(async () => {
            const names = await shownNames(page);
            return names.every((name) => known.includes(name));
        })
        .toBe(true);
    await page.goBack();
    await expect.poll(() => showsTheFirst(menu, page)).toBe(true);
});

test('a word also finds the dishes inside', async ({ menu, page }) => {
    const pack = await menu.package();
    const [item = { dishId: '' }] = pack.items;
    const word = searchWordOf(await menu.dishOf(item));
    await page.goto(PACKAGES);
    await field(page).fill(word);
    await expect(page).toHaveURL(new RegExp(`zoek=${word}`));
    await expect(
        shown(page).filter({ hasText: pack.name }).first(),
    ).toBeVisible();
});

test('a word without a result can be cleared', async ({ menu, page }) => {
    await page.goto(PACKAGES);
    await field(page).fill('qqzzxx');
    await expect(
        page.getByRole('heading', { name: 'Geen pakketten gevonden' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Wis zoekwoord' }).click();
    await expect(page).toHaveURL(PACKAGES);
    await expect.poll(() => showsTheFirst(menu, page)).toBe(true);
});
