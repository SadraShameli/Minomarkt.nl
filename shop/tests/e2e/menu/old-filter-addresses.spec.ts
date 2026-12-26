import { expect, test } from '../fixtures/shop.ts';
import {
    CatalogueSteps,
    categoryOf,
    namesIn,
    namesWhere,
    namesWith,
    ORDER_PAGE,
} from './catalogue-steps.ts';
import { dishOf, packageOf } from './shop-data.ts';

const BURGERS = categoryOf('burgers').address;
const ROLLS = categoryOf('rollen').address;
const PLATTERS = categoryOf('schalen').address;

interface OldAddress {
    readonly asked: string;
    readonly names: readonly string[];
    readonly right: string;
}

const OLD_ADDRESSES: readonly OldAddress[] = [
    {
        asked: `${ORDER_PAGE}?_product_category=${BURGERS}`,
        names: namesIn('burgers'),
        right: `/product-category/${BURGERS}/`,
    },
    {
        asked: `${ORDER_PAGE}?_product_category=${PLATTERS}&_paged=99`,
        names: namesIn('schalen'),
        right: `/product-category/${PLATTERS}/`,
    },
    {
        asked: `${ORDER_PAGE}?_product_category=${BURGERS},${ROLLS}`,
        names: namesIn('burgers', 'rollen'),
        right: `${ORDER_PAGE}?_product_category=${BURGERS},${ROLLS}`,
    },
    {
        asked: `${ORDER_PAGE}?_product_category[]=${BURGERS}&_product_category[]=${ROLLS}`,
        names: namesIn('burgers', 'rollen'),
        right: `${ORDER_PAGE}?_product_category=${BURGERS},${ROLLS}`,
    },
    {
        asked: `${ORDER_PAGE}?_product_category=${BURGERS},bestaat-niet`,
        names: namesIn('burgers'),
        right: `/product-category/${BURGERS}/`,
    },
    {
        asked: `${ORDER_PAGE}?_product_ingredients=honing`,
        names: namesWith('honing'),
        right: `${ORDER_PAGE}?_product_ingredients=honing`,
    },
    {
        asked: `${ORDER_PAGE}?_product_allergens=ei`,
        names: namesWith('ei'),
        right: `${ORDER_PAGE}?_product_allergens=ei`,
    },
    {
        asked: `${ORDER_PAGE}?_product_labels=pittig`,
        names: namesWhere(({ tags }) => tags.includes('pittig')),
        right: `${ORDER_PAGE}?_product_labels=pittig`,
    },
    {
        asked: `${ORDER_PAGE}?_product_search=kompas`,
        names: [dishOf('pizza-kompas').name],
        right: `${ORDER_PAGE}?_product_search=kompas`,
    },
    {
        asked: `/product-category/${BURGERS}/?_product_ingredients=kaas`,
        names: [dishOf('burger-tractor').name],
        right: `/product-category/${BURGERS}/?_product_ingredients=kaas`,
    },
];

for (const { asked, names, right } of OLD_ADDRESSES) {
    test(`${asked} shows the same dishes`, async ({ page }) => {
        const steps = new CatalogueSteps(page);
        await page.goto(asked);
        await steps.shows(names);
        const { pathname, search } = new URL(page.url());
        expect(decodeURIComponent(pathname + search)).toBe(right);
    });
}

test('a page number that is too high goes to the last page', async ({
    page,
}) => {
    const steps = new CatalogueSteps(page);
    await page.goto(`${ORDER_PAGE}?_paged=99`);
    await expect(page).toHaveURL(/\?_paged=\d$/);
    await expect(
        page
            .getByRole('navigation', { name: 'Paginering van gerechten' })
            .locator('[aria-current=page]'),
    ).toHaveCount(1);
    expect(await steps.shownNames()).not.toHaveLength(0);
});

test('a filter that never existed is left out', async ({ page }) => {
    await page.goto(`${ORDER_PAGE}?_product_category=bestaat-niet`);
    await expect(page).toHaveURL(ORDER_PAGE);
});

test('the old filters of the menu card and packages still work', async ({
    page,
}) => {
    await page.goto('/menu/?_menu_labels=vegetarian');
    await expect(
        page.getByRole('button', { name: 'Vegetarisch' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/menu/?_menu_search=kompas');
    await expect(
        page.getByRole('main').getByRole('searchbox'),
    ).toHaveValue('kompas');
    for (const search of [
        '_bundle_search=tandem',
        `_bundle_category=${BURGERS}`,
    ]) {
        await page.goto(`/pakketten/?${search}`);
        await expect(
            page.getByRole('region', { name: 'Pakketten' }).getByRole(
                'heading',
                { level: 2 },
            ),
        ).toHaveText([packageOf('duo').name]);
    }
});
