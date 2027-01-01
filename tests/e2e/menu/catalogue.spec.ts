import { randomInt } from 'node:crypto';

import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { CategoryKind, TermKind } from '@minomarkt/shared/values/catalogue';
import type { Page } from '@playwright/test';

import { keepInside } from '../fixtures/borders.ts';
import { searchWordOf } from '../fixtures/found-menu.ts';
import { limitKeyOf } from '../fixtures/limits.ts';
import { isAlive, openReady } from '../fixtures/ready.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    CatalogueSteps,
    namesIn,
    namesWhere,
    narrowed,
    ORDER_PAGE,
    searchPage,
    smallestTerm,
    twoCategories,
} from './catalogue-steps.ts';
import { OrderSteps } from './order-steps.ts';
import { categoryPage, termPage } from './shop-data.ts';

function drawingsIn(page: Page): Promise<string> {
    return page
        .locator('[data-slot=panels] > section')
        .first()
        .locator('svg')
        .evaluateAll((drawings) =>
            drawings.map((drawing) => drawing.outerHTML).join(''),
        );
}

function markPage(page: Page): Promise<void> {
    return page.evaluate(() => {
        document.documentElement.dataset.samePage = 'yes';
    });
}

async function isSamePage(page: Page): Promise<void> {
    await expect(page.locator('html')).toHaveAttribute('data-same-page', 'yes');
}

async function useUpOwnSearch(visitor: string): Promise<void> {
    const { number, seconds } = LIMITS[LimitName.OwnSearch];
    const key = limitKeyOf(LimitName.OwnSearch, visitor);
    const redis = new Bun.RedisClient(readSetting('REDIS_URL'));
    try {
        await redis.set(
            `limit:${LimitName.OwnSearch}:${key}`,
            String(number),
            'EX',
            seconds,
        );
    } finally {
        redis.close();
    }
}

test('a category changes everything without a new page, and back undoes it', async ({
    menu,
    page,
}) => {
    const [category] = await twoCategories(menu);
    const names = await namesIn(menu, category);
    const steps = new CatalogueSteps(page);
    await openReady(page, ORDER_PAGE);
    const title = await steps.title.innerText();
    const before = await steps.shownNames();
    const drawings = await drawingsIn(page);
    await markPage(page);

    await isAlive(page.getByRole('main').locator('nav a').first());
    await steps.chooseCategory(category.name);
    await expect(page).toHaveURL(categoryPage(category));
    await expect(steps.title).toHaveText(category.name);
    await steps.shows(names);
    const total = await steps.list.locator('[data-slot=card] h2').count();
    await expect(steps.count).toHaveText(new RegExp(`^\\s*${total}\\s`));
    await expect.poll(() => drawingsIn(page)).not.toBe(drawings);
    await isSamePage(page);

    await page.goBack();
    await expect(page).toHaveURL(ORDER_PAGE);
    await expect(steps.title).toHaveText(title);
    await steps.shows(before);
    await isSamePage(page);
});

test('drinks are counted as drinks', async ({ menu, page }) => {
    const { categories } = await menu.read();
    const drinks = categories.find(({ kind }) => kind === CategoryKind.Drinks);
    if (drinks === undefined) {
        throw new Error('The menu has no drinks.');
    }
    const steps = new CatalogueSteps(page);
    await page.goto(categoryPage(drinks));
    await expect(steps.count).toHaveText(/\d\s(?:drank|dranken)/);
});

test('filters stand in an address that another visitor can open', async ({
    menu,
    newVisitor,
    page,
}) => {
    const steps = new CatalogueSteps(page);
    const { category, fitting: wanted, names, term } = await narrowed(menu);
    await page.goto(ORDER_PAGE);
    await steps.chooseCategory(category.name);
    await steps.shows(names);
    const sheet = await steps.openFilters();
    await sheet.getByRole('checkbox', { exact: true, name: term.name }).click();
    await sheet.getByRole('button', { name: /^Toon \d/ }).press('Enter');
    await expect(sheet).toHaveCount(0);
    await steps.shows(wanted);
    await expect(
        page.getByRole('link', { name: `Verwijder filter ${term.name}` }),
    ).toBeVisible();

    const other = new CatalogueSteps(await newVisitor());
    await other.page.goto(page.url());
    await other.shows(wanted);
});

test('a chosen filter goes away with its cross', async ({ menu, page }) => {
    const steps = new CatalogueSteps(page);
    const { category, fitting, names, term } = await narrowed(menu);
    const address = categoryPage(category);
    await page.goto(`${address}?ingredient=${term.address}`);
    await steps.shows(fitting);
    await page
        .getByRole('link', { name: `Verwijder filter ${term.name}` })
        .click();
    await steps.shows(names);
    await expect(page).toHaveURL(address);
});

test('a word finds a dish, and an unknown word says what to do', async ({
    menu,
    page,
}) => {
    const steps = new CatalogueSteps(page);
    await page.goto(ORDER_PAGE);
    const dish = await menu.dish();
    const word = searchWordOf(dish);
    await steps.search(word);
    await expect(page).toHaveURL(new RegExp(`zoek=${word}`));
    await expect(steps.card(dish.name)).toBeVisible();

    await page.goto(`${ORDER_PAGE}?zoek=qqzzxx`);
    await expect(
        page.getByRole('heading', { name: 'Geen gerechten gevonden' }),
    ).toBeVisible();
    await expect(page.getByText('Probeer een ander woord.')).toBeVisible();
    await page.getByRole('link', { name: 'Wis zoekwoord' }).click();
    await expect(page).toHaveURL(ORDER_PAGE);
    await expect.poll(() => steps.shownNames()).not.toHaveLength(0);
});

test('filters without a result can be cleared', async ({ menu, page }) => {
    const steps = new CatalogueSteps(page);
    const [category] = await twoCategories(menu);
    const { terms } = await menu.read();
    const listed = await menu.listed();
    const missing = terms.find(
        (term) =>
            term.kind === TermKind.Ingredient &&
            listed.every(
                (dish) =>
                    !dish.categoryIds.includes(category.id) ||
                    dish.terms.every(({ id }) => id !== term.id),
            ),
    );
    await page.goto(`${categoryPage(category)}?ingredient=${missing?.address}`);
    await expect(
        page.getByText(
            'Probeer minder filters of bekijk een andere categorie.',
        ),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Wis filters' }).first().click();
    await expect.poll(() => steps.shownNames()).not.toHaveLength(0);
});

test('without any search a category can still be chosen', async ({
    browser,
    menu,
}) => {
    const visitor = [
        '10',
        ...Array.from({ length: 3 }, () => randomInt(1, 255)),
    ].join('.');
    const context = await browser.newContext();
    const refused = await keepInside(context, visitor);
    await useUpOwnSearch(visitor);
    const steps = new CatalogueSteps(await context.newPage());
    await openReady(steps.page, `${ORDER_PAGE}?zoek=qqzzxx`);
    await steps.page.waitForLoadState('networkidle');
    await expect(
        steps.page.getByRole('heading', { name: 'Zoeken lukt nu even niet' }),
    ).toBeVisible();
    const [category] = await twoCategories(menu);
    if (steps.isStacked()) {
        await steps.page.getByRole('link', { name: 'Wis zoekwoord' }).click();
        await steps.closeSearch();
    }
    await steps.chooseCategory(category.name);
    await steps.shows(await namesIn(menu, category));
    await context.close();
    expect(refused).toEqual([]);
});

test('orders a dish without choices from its card', async ({ menu, page }) => {
    const steps = new CatalogueSteps(page);
    const order = new OrderSteps(page);
    const dish = await menu.dish();
    const { name } = dish;
    await page.goto(searchPage(dish));
    const card = steps.card(name);
    if (!steps.isStacked()) {
        await card.getByRole('button', { name: `Bestellen ${name}` }).click();
        await order.isReady();
        await order.submit.click();
        await order.isGone();
        await order.cartHolds(1);
        await expect(
            card.getByRole('group', { name: `Aantal ${name}` }),
        ).toBeHidden();
        return;
    }
    await card.getByRole('button', { name: `${name} bestellen` }).click();
    await order.cartHolds(1);
    const counter = card.getByRole('group', { name: `Aantal ${name}` });
    await expect(counter).toBeVisible();
    await counter.getByRole('button', { name: 'Verhogen' }).click();
    await order.cartHolds(2);
    await counter.getByRole('button', { name: 'Verlagen' }).click();
    await order.cartHolds(1);
    await counter
        .getByRole('button', { name: 'Verwijderen uit winkelmandje' })
        .click();
    await order.cartHolds(0);
    await expect(counter).toHaveCount(0);
});

test('the next page shows other dishes', async ({ menu, page }) => {
    const steps = new CatalogueSteps(page);
    await page.goto(ORDER_PAGE);
    const first = await steps.shownNames();
    expect(first).toHaveLength(12);
    await page.getByRole('link', { exact: true, name: 'Pagina 2' }).click();
    await expect(page).toHaveURL(`${ORDER_PAGE}?pagina=2`);
    await expect
        .poll(async () =>
            (await steps.shownNames()).filter((name) => first.includes(name)),
        )
        .toEqual([]);
    expect((await menu.listed()).length).toBeGreaterThan(first.length);
});

for (const kind of Object.values(TermKind)) {
    test(`a page of a term has its own title, text and dishes: ${kind}`, async ({
        menu,
        page,
    }) => {
        const steps = new CatalogueSteps(page);
        const { names, term } = await smallestTerm(menu, kind);
        await page.goto(termPage(term));
        await expect(steps.title).toHaveText(term.name);
        if (term.text !== '') {
            await expect(page.getByText(term.text).first()).toBeVisible();
        }
        await expect(page.locator('meta[name=robots]')).toHaveAttribute(
            'content',
            /noindex/,
        );
        await steps.showsFirstOf(names);
    });
}

test('a tag has a page of its own', async ({ menu, page }) => {
    const steps = new CatalogueSteps(page);
    const tags = (await menu.listed()).flatMap((dish) => dish.tags);
    const tag = tags[0];
    if (tag === undefined) {
        throw new Error('No dish has a tag.');
    }
    const names = await namesWhere(menu, (dish) =>
        dish.tags.some(({ id }) => id === tag.id),
    );
    await page.goto(`/kenmerk/${tag.address}/`);
    await expect(steps.title).toHaveText(tag.name);
    await expect
        .poll(async () =>
            (await steps.shownNames()).every((name) => names.includes(name)),
        )
        .toBe(true);
});

test('an unknown name gives the page that says so', async ({ page }) => {
    for (const folder of [
        'allergeen',
        'dieet',
        'ingredient',
        'gerecht',
        'categorie',
        'pakketten',
    ]) {
        const answer = await page.goto(`/${folder}/bestaat-niet/`);
        expect(answer?.status(), folder).toBe(404);
    }
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('categories and filters still work', async ({ menu, page }) => {
        const { category, fitting, names, term } = await narrowed(menu);
        const steps = new CatalogueSteps(page);
        await page.goto(ORDER_PAGE);
        await page
            .getByRole('navigation', { exact: true, name: 'Categorie' })
            .getByRole('link')
            .filter({ hasText: category.name })
            .click();
        await steps.shows(names);
        const filter = page.getByRole('checkbox', {
            exact: true,
            name: term.name,
        });
        await filter.press('Space');
        await expect(filter).toBeChecked();
        await page
            .getByRole('button', { name: 'Toon resultaten' })
            .press('Enter');
        await steps.shows(fitting);
    });
});
