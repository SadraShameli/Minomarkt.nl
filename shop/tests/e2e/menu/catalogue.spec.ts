import { createHmac, randomInt } from 'node:crypto';

import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import type { Page } from '@playwright/test';

import { terms } from '../../../infra/start-data/data/terms.ts';
import { keepInside } from '../fixtures/borders.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import {
    CatalogueSteps,
    categoryOf,
    listedDishes,
    namesIn,
    namesWhere,
    namesWith,
    ORDER_PAGE,
} from './catalogue-steps.ts';
import { OrderSteps } from './order-steps.ts';
import { dishOf } from './shop-data.ts';

const BURGERS = `/product-category/${categoryOf('burgers').address}/`;
const PLACES = [
    { address: '/allergen/ei/', term: 'ei' },
    { address: '/ingredient/honing/', term: 'honing' },
    { address: '/diet/veganistisch/', term: 'veganistisch' },
] as const;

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
    await expect(page.locator('html')).toHaveAttribute(
        'data-same-page',
        'yes',
    );
}

async function useUpOwnSearch(visitor: string): Promise<void> {
    const { number, seconds } = LIMITS[LimitName.OwnSearch];
    const key = createHmac('sha256', readSetting('PERSON_KEY'))
        .update(`limit:${LimitName.OwnSearch}:${visitor}`)
        .digest('hex');
    const redis = new Bun.RedisClient(
        `redis://127.0.0.1:${readSetting('REDIS_PORT')}`,
    );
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
    page,
}) => {
    const steps = new CatalogueSteps(page);
    await page.goto(ORDER_PAGE);
    const title = await steps.title.innerText();
    const before = await steps.shownNames();
    const drawings = await drawingsIn(page);
    await markPage(page);

    await steps.chooseCategory(categoryOf('burgers').name);
    await expect(page).toHaveURL(BURGERS);
    await expect(steps.title).toHaveText(categoryOf('burgers').name);
    await steps.shows(namesIn('burgers'));
    await expect(steps.count).toHaveText(/2\sgerechten/);
    await expect.poll(() => drawingsIn(page)).not.toBe(drawings);
    await isSamePage(page);

    await page.goBack();
    await expect(page).toHaveURL(ORDER_PAGE);
    await expect(steps.title).toHaveText(title);
    await steps.shows(before);
    await isSamePage(page);
});

test('drinks are counted as drinks', async ({ page }) => {
    const steps = new CatalogueSteps(page);
    await page.goto(`/product-category/${categoryOf('dranken').address}/`);
    await expect(steps.count).toHaveText(/4\sdranken/);
});

test('filters stand in an address that another visitor can open', async ({
    newVisitor,
    page,
}) => {
    const steps = new CatalogueSteps(page);
    const wanted = namesWhere(
        ({ categories, terms: own }) =>
            categories.some((key) => key === 'pizzas' || key === 'burgers') &&
            own.includes('vegetarisch'),
    );
    await page.goto(ORDER_PAGE);
    const sheet = await steps.openFilters();
    await sheet.getByRole('checkbox', { name: 'Vegetarisch' }).click();
    for (const key of ['pizzas', 'burgers'] as const) {
        await sheet
            .getByRole('checkbox', { name: categoryOf(key).name })
            .click();
    }
    await sheet.getByRole('button', { name: /^Toon/ }).click();
    await expect(sheet).toHaveCount(0);
    await steps.shows(wanted);
    await expect(
        page.getByRole('link', { name: 'Verwijder filter Vegetarisch' }),
    ).toBeVisible();

    const other = new CatalogueSteps(await newVisitor());
    await other.page.goto(page.url());
    await other.shows(wanted);
});

test('a chosen filter goes away with its cross', async ({ page }) => {
    const steps = new CatalogueSteps(page);
    await page.goto(`${BURGERS}?_product_ingredients=kaas`);
    await steps.shows([dishOf('burger-tractor').name]);
    await page.getByRole('link', { name: 'Verwijder filter Kaas' }).click();
    await steps.shows(namesIn('burgers'));
    await expect(page).toHaveURL(BURGERS);
});

test('a word finds a dish, and an unknown word says what to do', async ({
    page,
}) => {
    const steps = new CatalogueSteps(page);
    await page.goto(ORDER_PAGE);
    await steps.search('kompas');
    await steps.shows([dishOf('pizza-kompas').name]);
    await expect(page).toHaveURL(/_product_search=kompas/);

    await page.goto(`${ORDER_PAGE}?_product_search=qqzzxx`);
    await expect(
        page.getByRole('heading', { name: 'Geen gerechten gevonden' }),
    ).toBeVisible();
    await expect(page.getByText('Probeer een ander woord.')).toBeVisible();
    await page.getByRole('link', { name: 'Wis zoekwoord' }).click();
    await expect(page).toHaveURL(ORDER_PAGE);
    await expect
        .poll(() => steps.shownNames())
        .not.toHaveLength(0);
});

test('filters without a result can be cleared', async ({ page }) => {
    const steps = new CatalogueSteps(page);
    await page.goto(`${BURGERS}?_product_ingredients=honing`);
    await expect(
        page.getByText(
            'Probeer minder filters of bekijk een andere categorie.',
        ),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Wis filters' }).first().click();
    await expect
        .poll(() => steps.shownNames())
        .not.toHaveLength(0);
});

test('without any search a category can still be chosen', async ({
    browser,
}) => {
    const visitor = ['10', ...Array.from({ length: 3 }, () => randomInt(1, 255))]
        .join('.');
    const context = await browser.newContext();
    const refused = await keepInside(context, visitor);
    await useUpOwnSearch(visitor);
    const steps = new CatalogueSteps(await context.newPage());
    await steps.page.goto(`${ORDER_PAGE}?_product_search=kompas`);
    await expect(
        steps.page.getByRole('heading', { name: 'Zoeken lukt nu even niet' }),
    ).toBeVisible();
    await steps.chooseCategory(categoryOf('burgers').name);
    await steps.shows(namesIn('burgers'));
    await context.close();
    expect(refused).toEqual([]);
});

test('orders a dish without choices from its card', async ({ page }) => {
    const steps = new CatalogueSteps(page);
    const order = new OrderSteps(page);
    const { name } = dishOf('burger-moestuin');
    await page.goto(BURGERS);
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

test('the next page shows other dishes', async ({ page }) => {
    const steps = new CatalogueSteps(page);
    await page.goto(ORDER_PAGE);
    const first = await steps.shownNames();
    expect(first).toHaveLength(12);
    await page.getByRole('link', { exact: true, name: 'Pagina 2' }).click();
    await expect(page).toHaveURL(`${ORDER_PAGE}?_paged=2`);
    await expect
        .poll(async () =>
            (await steps.shownNames()).filter((name) => first.includes(name)),
        )
        .toEqual([]);
    expect(listedDishes.length).toBeGreaterThan(first.length);
});

for (const { address, term } of PLACES) {
    test(`${address} has its own title, text and dishes`, async ({ page }) => {
        const steps = new CatalogueSteps(page);
        const known = terms.find(({ key }) => key === term);
        await page.goto(address);
        await expect(steps.title).toHaveText(known?.name ?? '');
        await expect(
            page.getByText(known?.description ?? '').first(),
        ).toBeVisible();
        await expect(page.locator('meta[name=robots]')).toHaveAttribute(
            'content',
            /noindex/,
        );
        await steps.shows(namesWith(term));
    });
}

test('spicy dishes have a page of their own', async ({ page }) => {
    const steps = new CatalogueSteps(page);
    await page.goto('/product-tag/pittig/');
    await expect(steps.title).toHaveText('Pittig');
    await steps.shows(namesWhere(({ tags }) => tags.includes('pittig')));
});

test('an unknown name gives the page that says so', async ({ page }) => {
    for (const folder of [
        'allergen',
        'diet',
        'ingredient',
        'product',
        'product-category',
        'pakketten',
    ]) {
        const answer = await page.goto(`/${folder}/bestaat-niet/`);
        expect(answer?.status(), folder).toBe(404);
    }
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('categories and filters still work', async ({ page }) => {
        const steps = new CatalogueSteps(page);
        await page.goto(ORDER_PAGE);
        await page
            .getByRole('navigation', { exact: true, name: 'Categorie' })
            .getByRole('link')
            .filter({ hasText: categoryOf('burgers').name })
            .click();
        await steps.shows(namesIn('burgers'));
        await page.getByRole('checkbox', { name: 'Kaas' }).check();
        await page.getByRole('button', { name: 'Toon resultaten' }).click();
        await steps.shows([dishOf('burger-tractor').name]);
    });
});
