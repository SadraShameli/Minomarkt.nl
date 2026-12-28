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
    smallestTerm,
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
            const asked = `${ORDER_PAGE}?kenmerk=${address}`;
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
    const both = `${ORDER_PAGE}?categorie=${first.address},${second.address}`;
    const { term: ingredient } = await smallestTerm(menu, TermKind.Ingredient);
    const { term: allergen } = await smallestTerm(menu, TermKind.Allergen);
    const { category, fitting, term } = await narrowed(menu);
    const divided = `${categoryPage(category)}?ingredient=${term.address}`;
    return [
        {
            asked: `${ORDER_PAGE}?categorie=${first.address}`,
            names: ofFirst,
            right: categoryPage(first),
        },
        {
            asked: `${ORDER_PAGE}?categorie=${first.address}&pagina=99`,
            names: ofFirst,
            right: categoryPage(first),
        },
        { asked: both, names: ofBoth, right: both },
        {
            asked: `${ORDER_PAGE}?categorie=${first.address}&categorie=${second.address}`,
            names: ofBoth,
            right: both,
        },
        {
            asked: `${ORDER_PAGE}?categorie=${first.address},bestaat-niet`,
            names: ofFirst,
            right: categoryPage(first),
        },
        {
            asked: `${ORDER_PAGE}?ingredient=${ingredient.address}`,
            names: await namesWith(menu, ingredient),
            right: `${ORDER_PAGE}?ingredient=${ingredient.address}`,
        },
        {
            asked: `${ORDER_PAGE}?allergeen=${allergen.address}`,
            names: await namesWith(menu, allergen),
            right: `${ORDER_PAGE}?allergeen=${allergen.address}`,
        },
        { asked: divided, names: fitting, right: divided },
        ...(await labelAddresses(menu)),
    ];
}

test('every filter address shows its dishes', async ({ menu, page }) => {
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
    await page.goto(`${ORDER_PAGE}?pagina=99`);
    await expect(page).toHaveURL(/\?pagina=\d+$/);
    await expect(
        page
            .getByRole('navigation', { name: 'Paginering van gerechten' })
            .locator('[aria-current=page]'),
    ).toHaveCount(1);
    expect(await steps.shownNames()).not.toHaveLength(0);
});

test('a filter that never existed is left out', async ({ page }) => {
    await page.goto(`${ORDER_PAGE}?categorie=bestaat-niet`);
    await expect(page).toHaveURL(ORDER_PAGE);
});

test('the filters of the menu card and packages stand in the address', async ({
    menu,
    page,
}) => {
    await page.goto('/menu/?kenmerk=vegetarisch');
    await expect(
        page.getByRole('button', { exact: true, name: 'Vegetarisch' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/menu/?zoek=proef');
    await expect(page.getByRole('main').getByRole('searchbox')).toHaveValue(
        'proef',
    );
    const pack = await menu.package();
    await page.goto(`/pakketten/?zoek=${searchWordOf(pack)}`);
    await expect(
        page
            .getByRole('region', { name: 'Pakketten' })
            .getByRole('heading', { level: 2 })
            .filter({ hasText: pack.name }),
    ).toHaveCount(1);
});
