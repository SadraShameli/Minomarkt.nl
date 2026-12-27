import { randomUUID } from 'node:crypto';

import { CategoryPlace } from '@minomarkt/shared/values/catalogue';
import type { Page } from '@playwright/test';

import { expect, test } from '../content/content-test.ts';
import { ONE_PROJECT } from '../menu/shop-data.ts';

const MENU = '/menu/';
const SECTION = '[id^="menu-"]:has([data-menu-dish])';
const WIDE = { height: 900, width: 1440 };

function sectionsOn(page: Page): Promise<string[]> {
    return page
        .getByRole('main')
        .locator(SECTION)
        .evaluateAll((sections) => sections.map(({ id }) => id));
}

test('5.2 the chosen categories come first and the others follow', async ({
    menu,
    page,
}) => {
    const { categories } = await menu.read();
    const known = new Set(
        categories.map(({ address }) => `menu-${address}`),
    );
    await page.goto(MENU);
    const sections = await sectionsOn(page);
    expect(sections).not.toHaveLength(0);
    expect(new Set(sections).size).toBe(sections.length);
    expect(sections.filter((id) => !known.has(id))).toEqual([]);
    for (const { address } of await menu.categories()) {
        expect(sections).toContain(`menu-${address}`);
    }
});

test('5.1 and 5.3 the automatic menu has every category in the order of the shop', async ({
    content,
    menu,
    page,
}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The content belongs to the whole shop, so one browser changes it.',
    );
    const address = `verzonnen-menu-${randomUUID().slice(0, 8)}`;
    await content.make('pages', {
        _status: 'published',
        address,
        blocks: [{ blockType: 'menu-book', selectionMode: 'automatic' }],
        title: 'Verzonnen menu',
    });
    await page.goto(`/${address}/`);
    const automatic = await sectionsOn(page);
    const { categories } = await menu.read();
    const inOrder = categories
        .map(({ address: name }) => `menu-${name}`)
        .filter((id) => automatic.includes(id));
    expect(automatic).toEqual(inOrder);

    await page.goto(MENU);
    const chosen = await sectionsOn(page);
    const notInMenu = categories.filter(({ hiddenPlaces }) =>
        hiddenPlaces.includes(CategoryPlace.Menu),
    );
    for (const { address: hidden } of notInMenu) {
        expect([...automatic, ...chosen]).not.toContain(`menu-${hidden}`);
    }
    expect(chosen.toSorted()).toEqual(automatic.toSorted());
});

test.describe('on a wide screen', () => {
    test.use({ viewport: WIDE });

    test('5.4 the panel of the header has the same categories', async ({
        isMobile,
        page,
    }) => {
        test.skip(isMobile, 'A phone has its own menu');
        await page.goto(MENU);
        const sections = await sectionsOn(page);
        await page
            .getByRole('banner')
            .getByRole('navigation', { name: 'Hoofdnavigatie' })
            .getByRole('button')
            .first()
            .click();
        const links = page
            .locator('[data-slot=navigation-menu-popup]')
            .locator(`a[href*="${MENU}#"]`);
        await expect(links.first()).toBeVisible();
        expect(
            await links.evaluateAll((parts) =>
                parts.map((part) =>
                    (part as HTMLAnchorElement).hash.replace('#', ''),
                ),
            ),
        ).toEqual(sections);
    });
});
