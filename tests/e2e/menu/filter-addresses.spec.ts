import { TermKind } from '@minomarkt/shared/values/catalogue';

import { type FoundMenu, searchWordOf } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    CatalogueSteps,
    DISHES_ON_PAGE,
    namesIn,
    namesWhere,
    namesWith,
    narrowed,
    ORDER_PAGE,
    termOnOnePage,
    twoCategories,
} from './catalogue-steps.ts';
import { categoryPage } from './shop-data.ts';

interface FilterAddress {
    readonly asked: string;
    readonly names: readonly string[];
    readonly right: string;
}

async function labelAddresses(
    menu: FoundMenu,
): Promise<readonly FilterAddress[]> {
    for (const { address, id } of (await menu.listed()).flatMap(
        ({ tags }) => tags,
    )) {
        const names = await namesWhere(menu, ({ tags }) =>
            tags.some((tag) => tag.id === id),
        );
        if (names.length <= DISHES_ON_PAGE) {
            const asked = `${ORDER_PAGE}?_product_labels=${address}`;
            return [{ asked, names, right: asked }];
        }
    }
    return [];
}

async function filterAddresses(
    menu: FoundMenu,
): Promise<readonly FilterAddress[]> {
    const [first, second] = await twoCategories(menu);
    const [ofFirst, ofBoth] = [
        await namesIn(menu, first),
        await namesIn(menu, first, second),
    ];
    const both = `${ORDER_PAGE}?_product_category=${first.address},${second.address}`;
    const ingredient = await termOnOnePage(menu, TermKind.Ingredient);
    const allergen = await termOnOnePage(menu, TermKind.Allergen);
    const { category, fitting, term } = await narrowed(menu);
    const divided = `${categoryPage(category)}?_product_ingredients=${term.address}`;
    return [
        {
            asked: `${ORDER_PAGE}?_product_category=${first.address}`,
            names: ofFirst,
            right: categoryPage(first),
        },
        {
            asked: `${ORDER_PAGE}?_product_category=${first.address}&_paged=99`,
            names: ofFirst,
            right: categoryPage(first),
        },
        { asked: both, names: ofBoth, right: both },
        {
            asked: `${ORDER_PAGE}?_product_category[]=${first.address}&_product_category[]=${second.address}`,
            names: ofBoth,
            right: both,
        },
        {
            asked: `${ORDER_PAGE}?_product_category=${first.address},bestaat-niet`,
            names: ofFirst,
            right: categoryPage(first),
        },
        {
            asked: `${ORDER_PAGE}?_product_ingredients=${ingredient.address}`,
            names: await namesWith(menu, ingredient),
            right: `${ORDER_PAGE}?_product_ingredients=${ingredient.address}`,
        },
        {
            asked: `${ORDER_PAGE}?_product_allergens=${allergen.address}`,
            names: await namesWith(menu, allergen),
            right: `${ORDER_PAGE}?_product_allergens=${allergen.address}`,
        },
        { asked: divided, names: fitting, right: divided },
        ...(await labelAddresses(menu)),
    ];
}

test('every filter address shows its dishes', async ({
    menu,
    page,
}) => {
    test.slow();
    const steps = new CatalogueSteps(page);
    for (const { asked, names, right } of await filterAddresses(menu)) {
        await test.step(asked, async () => {
            await page.goto(asked);
            await steps.shows(names);
            const { pathname, search } = new URL(page.url());
            expect(decodeURIComponent(pathname + search)).toBe(right);
        });
    }
});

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

test('the filters of the menu card and packages stand in the address', async ({
    menu,
    page,
}) => {
    await page.goto('/menu/?_menu_labels=vegetarian');
    await expect(
        page.getByRole('button', { name: 'Vegetarisch' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/menu/?_menu_search=proef');
    await expect(page.getByRole('main').getByRole('searchbox')).toHaveValue(
        'proef',
    );
    const pack = await menu.package();
    await page.goto(`/pakketten/?_bundle_search=${searchWordOf(pack)}`);
    await expect(
        page
            .getByRole('region', { name: 'Pakketten' })
            .getByRole('heading', { level: 2 })
            .filter({ hasText: pack.name }),
    ).toHaveCount(1);
});
