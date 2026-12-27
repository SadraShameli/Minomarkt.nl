import { pages } from '@minomarkt/infra/start-data/data/pages';
import { settings } from '@minomarkt/infra/start-data/data/settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { categoryOf } from '../menu/catalogue-steps.ts';
import { dishOf, dishPage, packageOf, packagePage } from '../menu/shop-data.ts';
import { PUBLIC_PAGES } from '../pages-of-the-site/page-addresses.ts';
import { ONE_PROJECT, onSite, ownAddressOf } from './look.ts';

const LONGEST_DESCRIPTION = 160;
const NOT_FOR_SEARCH: ReadonlySet<string> = new Set(['/?s=pizza', '/menu-tv/']);

const PIZZAS = categoryOf('pizzas');
const BURGER = dishOf('burger-tractor');

const FOR_SEARCH = [
    ...PUBLIC_PAGES.map(({ address }) => address).filter(
        (address) => !NOT_FOR_SEARCH.has(address),
    ),
    dishPage('burger-tractor'),
    packagePage('duo'),
    `/product-category/${PIZZAS.address}/`,
    '/product-tag/pittig/',
];

function meta(page: Page, name: string) {
    return page.locator(`meta[name="${name}"], meta[property="${name}"]`);
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The source of a page is the same in every browser.',
    );
});

for (const address of FOR_SEARCH) {
    test(`${address} has one title, description and address`, async ({
        page,
    }) => {
        await page.goto(address);
        await expect(page.locator('head title')).toHaveCount(1);
        const title = await page.title();
        expect(title).not.toBe('');
        await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
            'href',
            ownAddressOf(address),
        );
        await expect(meta(page, 'description')).toHaveCount(1);
        await expect(meta(page, 'description')).toHaveAttribute(
            'content',
            /\S/,
        );
        await expect(meta(page, 'og:title')).toHaveAttribute('content', title);
        await expect(meta(page, 'og:url')).toHaveAttribute(
            'content',
            ownAddressOf(address),
        );
        await expect(meta(page, 'og:description')).toHaveAttribute(
            'content',
            /\S/,
        );
        await expect(meta(page, 'twitter:card')).toHaveAttribute(
            'content',
            'summary_large_image',
        );
        const photo = await meta(page, 'og:image')
            .first()
            .getAttribute('content');
        expect((await page.request.get(photo ?? '')).status()).toBe(200);
        await expect(meta(page, 'robots')).toHaveCount(0);
    });
}

for (const [address, { searchDescription, searchTitle }] of [
    ...pages
        .filter(({ address }) => address === '/')
        .map((home) => [home.address, home] as const),
    [`/product-category/${PIZZAS.address}/`, PIZZAS],
    [dishPage('pizza-zonnewijzer'), dishOf('pizza-zonnewijzer')],
    [packagePage('duo'), packageOf('duo')],
] as const) {
    test(`${address} has exactly the texts of the owner`, async ({ page }) => {
        await page.goto(address);
        await expect(page).toHaveTitle(searchTitle);
        await expect(meta(page, 'description')).toHaveAttribute(
            'content',
            searchDescription,
        );
    });
}

test('a dish without own texts follows the rules of today', async ({
    page,
}) => {
    const { city, locality } = settings.company.address;
    await page.goto(dishPage('burger-tractor'));
    await expect(page).toHaveTitle(
        `${BURGER.name} bestellen in ${city} | ${SHOP_NAME}`,
    );
    const description =
        (await meta(page, 'description').getAttribute('content')) ?? '';
    expect(description.startsWith(`${BURGER.name}. `)).toBe(true);
    expect(description).toContain(
        `Bestel online bij ${SHOP_NAME} in ${locality}, ${city} en haal je eten op.`,
    );
    expect(Array.from(description).length).toBeLessThanOrEqual(
        LONGEST_DESCRIPTION,
    );
});

test('a filter or a campaign does not change the address for Google', async ({
    page,
}) => {
    for (const parameters of ['?_product_search=kaas', '?utm_source=qr']) {
        await page.goto(`/producten/${parameters}`);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
            'href',
            onSite('/producten/'),
        );
    }
});

test('a second page of a list has its own title and address', async ({
    page,
}) => {
    await page.goto('/producten/?_paged=2');
    await expect(page).toHaveTitle(/ \| Pagina 2$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        onSite('/producten/?_paged=2'),
    );
});

for (const address of [
    '/?s=pizza',
    '/allergen/gluten/',
    '/ingredient/kaas/',
    '/diet/vegetarisch/',
    '/besloten/',
    '/menu-tv/',
    '/dit-adres-is-er-niet/',
]) {
    test(`${address} stays out of the search results`, async ({ page }) => {
        await page.goto(address);
        await expect(meta(page, 'robots').first()).toHaveAttribute(
            'content',
            /noindex/,
        );
    });
}
