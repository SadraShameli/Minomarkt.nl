import type { Locator, Page } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import { hasMoved, isDrawn, openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';
import { ORDER_PAGE, searchPage } from '../menu/catalogue-steps.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';

interface Opened {
    readonly address: string;
    readonly opener: Locator;
    readonly part: Locator;
}

const TURN = 600;

const WINDOWS: Readonly<
    Record<string, (page: Page, menu: FoundMenu) => Promise<Opened>>
> = {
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
    'the search field': async (page) => ({
        address: ORDER_PAGE,
        opener: page
            .getByRole('banner')
            .getByRole('button', { exact: true, name: 'Zoeken' }),
        part: page.getByRole('combobox', { name: 'Zoek een gerecht' }),
    }),
};

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test.beforeEach(async ({ context }, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'Only a computer has a scrollbar that takes room.',
    );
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

async function openAndCompare(
    page: Page,
    { address, opener, part }: Opened,
): Promise<Awaited<ReturnType<typeof placesOf>>> {
    await openReady(page, address);
    await opener.scrollIntoViewIfNeeded();
    await hasMoved(page);
    const before = await placesOf(page);
    expect(before.bar).toBeGreaterThan(0);
    await opener.click();
    await expect(part).toBeVisible();
    await hasMoved(page);
    expect(await placesOf(page)).toEqual(before);
    return before;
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
        await page.mouse.wheel(0, TURN);
        await isDrawn(page);
        await page.keyboard.press('PageDown');
        await isDrawn(page);
        await hasMoved(page);
        expect(await placesOf(page)).toEqual(before);
    });
}

test('the page behind the calendar of a form stands still', async ({
    page,
}) => {
    const calendar = page.getByRole('dialog', { name: 'Datum' });
    const before = await openAndCompare(page, {
        address: '/catering/',
        opener: page.getByRole('main').getByLabel('Datum').first(),
        part: calendar,
    });
    await calendar.hover();
    await page.mouse.wheel(0, TURN);
    await isDrawn(page);
    await hasMoved(page);
    expect(await placesOf(page)).toEqual(before);
});
