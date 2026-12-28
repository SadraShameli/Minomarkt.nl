import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Page } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import type { FoundPages } from '../fixtures/found-pages.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    categoryPage,
    dishPage,
    packagePage,
    termPage,
} from '../menu/shop-data.ts';
import { readPublicPages } from '../pages-of-the-site/page-addresses.ts';
import { ONE_PROJECT, onSite, ownAddressOf } from './look.ts';

const LONGEST_DESCRIPTION = 160;
const LONGEST_MS = 300_000;
const SEARCH = '/zoeken/?zoek=pizza';

async function forSearch(
    menu: FoundMenu,
    pages: FoundPages,
): Promise<readonly string[]> {
    const outside = new Set(
        (await pages.open())
            .filter(
                ({ blocks, isOutOfGoogle }) =>
                    isOutOfGoogle ||
                    blocks.some(({ blockType }) => blockType === 'menu-board'),
            )
            .map(({ address }) => address),
    );
    const [category] = await menu.categories();
    return [
        ...(await readPublicPages(pages))
            .map(({ address }) => address)
            .filter((address) => address !== SEARCH && !outside.has(address)),
        dishPage(await menu.dish()),
        packagePage(await menu.package()),
        ...(category ? [categoryPage(category)] : []),
    ];
}

function meta(page: Page, name: string) {
    return page.locator(`meta[name="${name}"], meta[property="${name}"]`);
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The source of a page is the same in every browser.',
    );
});

async function expectHead(page: Page, address: string): Promise<void> {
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
    await expect(meta(page, 'og:title')).toHaveAttribute('content', title);
    await expect(meta(page, 'og:url')).toHaveAttribute(
        'content',
        ownAddressOf(address),
    );
    for (const name of ['description', 'og:description']) {
        await expect(meta(page, name)).toHaveAttribute('content', /\S/);
    }
    await expect(meta(page, 'twitter:card')).toHaveAttribute(
        'content',
        'summary_large_image',
    );
    const photo = await meta(page, 'og:image').first().getAttribute('content');
    expect((await page.request.get(photo ?? '')).status()).toBe(200);
    await expect(meta(page, 'robots')).toHaveCount(0);
}

test('a page of every kind has one title, description and address', async ({
    menu,
    page,
    pages,
}) => {
    test.setTimeout(LONGEST_MS);
    for (const address of await forSearch(menu, pages)) {
        await test.step(address, () => expectHead(page, address));
    }
});

test('a page, category, dish and package have exactly the texts of the owner', async ({
    menu,
    page,
    pages,
}) => {
    const { categories, packages } = await menu.read();
    const hasTexts = <
        Item extends { searchDescription: string; searchTitle: string },
    >(
        items: readonly Item[],
    ): Item | undefined =>
        items.find(
            ({ searchDescription, searchTitle }) =>
                searchDescription !== '' && searchTitle !== '',
        );
    const written = hasTexts(await pages.open());
    const category = hasTexts(categories);
    const dish = hasTexts(await menu.listed());
    const pack = hasTexts(packages);
    for (const [address, texts] of [
        [written?.address, written],
        [category && categoryPage(category), category],
        [dish && dishPage(dish), dish],
        [pack && packagePage(pack), pack],
    ] as const) {
        if (address === undefined || texts === undefined) {
            continue;
        }
        await test.step(address, async () => {
            await page.goto(address);
            await expect(page).toHaveTitle(texts.searchTitle);
            await expect(meta(page, 'description')).toHaveAttribute(
                'content',
                texts.searchDescription,
            );
        });
    }
});

test('a dish without own texts follows the rules of today', async ({
    make,
    menu,
    page,
    settings,
}) => {
    const { city, locality } = settings.company.address;
    const dish = await menu.shown(await make.dish());
    await page.goto(dishPage(dish));
    await expect(page).toHaveTitle(`${dish.name} bestellen in ${city}`);
    const description =
        (await meta(page, 'description').getAttribute('content')) ?? '';
    expect(description.startsWith(`${dish.name}. `)).toBe(true);
    expect(description).toContain(`Bestel online bij ${SHOP_NAME} in `);
    expect(description).toContain(
        `${locality || city}, ${city} en haal je eten op.`,
    );
    expect(Array.from(description).length).toBeLessThanOrEqual(
        LONGEST_DESCRIPTION,
    );
});

test('a filter or a campaign does not change the address for Google', async ({
    page,
}) => {
    for (const parameters of ['?zoek=kaas', '?utm_source=qr']) {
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
    await page.goto('/producten/?pagina=2');
    await expect(page).toHaveTitle(/ \| Pagina 2$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        onSite('/producten/?pagina=2'),
    );
});

test('a page that is no page for Google says so', async ({
    menu,
    page,
    pages,
}) => {
    const { terms } = await menu.read();
    const [term] = terms;
    const board = (await pages.open()).find(({ blocks }) =>
        blocks.some(({ blockType }) => blockType === 'menu-board'),
    );
    for (const address of [
        SEARCH,
        '/dit-adres-is-er-niet/',
        ...(term ? [termPage(term)] : []),
        ...(board ? [board.address] : []),
    ]) {
        await test.step(address, async () => {
            await page.goto(address);
            await expect(meta(page, 'robots').first()).toHaveAttribute(
                'content',
                /noindex/,
            );
        });
    }
});
