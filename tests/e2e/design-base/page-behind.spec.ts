import type { Locator, Page } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import { hasMoved, isDrawn, openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { ORDER_PAGE, searchPage } from '../menu/catalogue-steps.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';
import { formWith } from '../requests/requests.ts';
import { InventedAlgolia, toRecords } from '../search/invented-algolia.ts';
import { SearchField } from '../search/search-field.ts';

interface Opened {
    readonly address: string;
    readonly opener: Locator;
    readonly part: Locator;
    readonly prepare?: () => Promise<void>;
}

type Find = (page: Page, menu: FoundMenu) => Promise<Opened>;

const CATERING = '/catering/';
const NOT_ENTERED = '[data-entered]:not([data-entered="shown"])';
const TURN = 600;
const TURNS = 12;

const findSearch: Find = async (page) => ({
    address: ORDER_PAGE,
    opener: page
        .getByRole('banner')
        .getByRole('button', { exact: true, name: 'Zoeken' }),
    part: page.getByRole('combobox', { name: 'Zoek een gerecht' }),
});

const WINDOWS: Readonly<Record<string, Find>> = {
    'a question': async (page) => ({
        address: CATERING,
        opener: page.getByRole('banner').getByRole('link').first(),
        part: page.getByRole('alertdialog', {
            name: 'Weet je zeker dat je weg wilt?',
        }),
        prepare: () =>
            formWith(page, 'Aanvraag versturen')
                .getByLabel('Wensen')
                .fill('Blijft staan'),
    }),
    'the filters': async (page) => ({
        address: ORDER_PAGE,
        opener: page
            .getByRole('main')
            .getByRole('button', { name: /^Filters/ })
            .filter({ visible: true }),
        part: page.getByRole('dialog', { name: 'Filters' }),
    }),
    'the window of a dish': async (page, menu) => {
        const { dish } = await menu.dishWithChoice();
        return {
            address: searchPage(dish),
            opener: page
                .getByRole('button', { name: `Bestellen ${dish.name}` })
                .filter({ visible: true })
                .first(),
            part: page
                .getByRole('dialog')
                .filter({ has: page.locator('button[type=submit]') }),
        };
    },
};

const PANELS: typeof WINDOWS = {
    'a panel of the header': async (page) => ({
        address: ORDER_PAGE,
        opener: page
            .getByRole('banner')
            .getByRole('navigation', { name: 'Hoofdnavigatie' })
            .getByRole('button')
            .first(),
        part: page.locator('[data-slot=navigation-menu-popup]').first(),
    }),
    'the search field': findSearch,
};

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test.beforeEach(async ({ context }, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'Only a computer has a scrollbar that takes room.',
    );
    await context.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('html::-webkit-scrollbar { width: 15px; }');
        document.adoptedStyleSheets.push(sheet);
    });
    await chooseBefore(context, NOTHING);
});

function placesOf(page: Page) {
    return page.evaluate(() => ({
        bar: innerWidth - document.documentElement.clientWidth,
        parts: ['header', 'main', 'footer'].map((name) => {
            const box = document.querySelector(name)?.getBoundingClientRect();
            return box && { left: box.left, width: box.width };
        }),
        scrolled: scrollY,
    }));
}

function isEntering(part: Element, notEntered: string): boolean {
    return part.closest(notEntered) !== null;
}

async function openAndCompare(
    page: Page,
    { address, opener, part, prepare }: Opened,
): Promise<Awaited<ReturnType<typeof placesOf>>> {
    await openReady(page, address);
    await prepare?.();
    await opener.scrollIntoViewIfNeeded();
    await expect
        .poll(() => opener.evaluate(isEntering, NOT_ENTERED))
        .toBe(false);
    await hasMoved(page);
    const before = await placesOf(page);
    expect(before.bar).toBeGreaterThan(0);
    await opener.click();
    await expect(part).toBeVisible();
    await hasMoved(page);
    expect(await placesOf(page)).toEqual(before);
    return before;
}

async function turnAndCompare(
    page: Page,
    before: Awaited<ReturnType<typeof placesOf>>,
): Promise<void> {
    for (let turn = 0; turn < TURNS; turn += 1) {
        await page.mouse.wheel(0, TURN);
        await isDrawn(page);
        await page.keyboard.press('PageDown');
        await isDrawn(page);
    }
    await hasMoved(page);
    expect(await placesOf(page)).toEqual(before);
}

for (const [name, find] of Object.entries({ ...WINDOWS, ...PANELS })) {
    test(`nothing moves when ${name} opens and closes`, async ({
        menu,
        page,
    }) => {
        const opened = await find(page, menu);
        const before = await openAndCompare(page, opened);
        await page.keyboard.press('Escape');
        await expect(opened.part).toBeHidden();
        await hasMoved(page);
        expect(await placesOf(page)).toEqual(before);
    });
}

for (const [name, find] of Object.entries(WINDOWS)) {
    test(`the page behind ${name} stands still`, async ({ menu, page }) => {
        const before = await openAndCompare(page, await find(page, menu));
        await page.mouse.move(1, 1);
        await turnAndCompare(page, before);
    });
}

test('the page behind the calendar of a form stands still', async ({
    page,
}) => {
    const calendar = page.getByRole('dialog', { name: 'Datum' });
    const before = await openAndCompare(page, {
        address: CATERING,
        opener: page.getByRole('main').getByLabel('Datum').first(),
        part: calendar,
    });
    await calendar.getByRole('navigation').getByRole('button').last().focus();
    await calendar.hover();
    await turnAndCompare(page, before);
    await expect(calendar).toBeVisible();
});

test('the page behind a list for typed words stands still', async ({
    menu,
    page,
}) => {
    await new InventedAlgolia(page, toRecords(await menu.listed())).start();
    const before = await openAndCompare(page, {
        ...(await findSearch(page, menu)),
        address: '/contact/',
    });
    const { input, results } = new SearchField(page);
    await input.pressSequentially('a');
    await expect(results).not.toHaveCount(0);
    await results.first().hover();
    await turnAndCompare(page, before);
    await expect(input).toBeFocused();
});
