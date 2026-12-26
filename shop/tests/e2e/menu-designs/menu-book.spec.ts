import { randomUUID } from 'node:crypto';

import type { Page } from '@playwright/test';

import { categories } from '../../../infra/start-data/data/dishes.ts';
import { expect, test } from '../content/content-test.ts';
import { dishOf, ONE_PROJECT } from '../menu/shop-data.ts';

const MENU = '/menu/';
const SECTION = '[id^="menu-"]:has([data-menu-dish])';
const WIDE = { height: 900, width: 1440 };

type CategoryKey = (typeof categories)[number]['key'];

function sectionId(key: CategoryKey): string {
    const category = categories.find((one) => one.key === key);
    if (category === undefined) {
        throw new Error(`The invented data has no ${key}.`);
    }
    return `menu-${category.address}`;
}

function sectionsOn(page: Page): Promise<string[]> {
    return page
        .getByRole('main')
        .locator(SECTION)
        .evaluateAll((sections) => sections.map(({ id }) => id));
}

test('5.2 the chosen categories come first and the others follow', async ({
    page,
}) => {
    await page.goto(MENU);
    const sections = await sectionsOn(page);
    expect(sections.slice(0, 3)).toEqual([
        sectionId('pizzas'),
        sectionId('rollen'),
        sectionId('dranken'),
    ]);
    expect(sections).toContain(sectionId('schalen'));
    expect(new Set(sections).size).toBe(sections.length);

    const rolls = page.locator(`#${sectionId('rollen')} [data-menu-dish] h3`);
    await expect(rolls).toHaveText([
        dishOf('rol-noorderwind').name,
        dishOf('rol-tuinhek').name,
    ]);
});

test('5.1 and 5.3 the automatic menu has every category in the order of the shop', async ({
    content,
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
    const inOrder = categories
        .map(({ key }) => sectionId(key))
        .filter((id) => automatic.includes(id));
    expect(automatic).toEqual(inOrder);
    expect(automatic).toContain(sectionId('toetjes'));

    await page.goto(MENU);
    const chosen = await sectionsOn(page);
    for (const sections of [automatic, chosen]) {
        expect(sections).not.toContain(sectionId('winkeltje'));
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
            .getByRole('button', { exact: true, name: 'Eten bestellen' })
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
