import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishLabel } from '@minomarkt/shared/values/catalogue';
import type { Locator, Page } from '@playwright/test';

import { type FoundMenu, searchWordOf } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { OrderSteps } from './order-steps.ts';
import { dishPage } from './shop-data.ts';

const MENU = '/menu/';
const LANDING_ROOM = 60;
const SIZE = /^\s*Bestel .+, \s*(\S.*?)\s*€\s*(\d+,\d{2})/;

async function categoriesOf(
    menu: FoundMenu,
): Promise<readonly [Category, Category]> {
    const [first, second, third] = await menu.categories();
    if (first === undefined || second === undefined || third === undefined) {
        throw new Error('The menu card needs three categories.');
    }
    return [first, second];
}

function sectionOf(page: Page, { address }: Category): Locator {
    return page.locator(`#menu-${address}`);
}

function guideLink(page: Page, { address }: Category): Locator {
    return page
        .getByRole('main')
        .getByRole('navigation')
        .locator(`a[href="#menu-${address}"]`)
        .filter({ visible: true });
}

function dishNames(page: Page): Promise<string[]> {
    return page
        .locator('[data-menu-dish] h3 a')
        .evaluateAll((links) =>
            links.map((link) =>
                link.textContent.replaceAll(/\s+/g, ' ').trim(),
            ),
        );
}

function distanceToLanding(section: Locator): Promise<number> {
    return section.evaluate((category) => {
        const landing = Number(
            getComputedStyle(category).scrollMarginTop.replace('px', ''),
        );
        const { scrollHeight } = document.documentElement;
        const isAtEnd = scrollHeight - innerHeight - scrollY < 1;
        const { top } = category.getBoundingClientRect();
        return isAtEnd && top > 0 ? 0 : Math.abs(top - landing);
    });
}

test('the guide marks the category in view and its marker glides along', async ({
    menu,
    page,
}) => {
    await page.goto(MENU);
    for (const category of await categoriesOf(menu)) {
        await sectionOf(page, category).evaluate((section) => {
            section.scrollIntoView({ behavior: 'instant', block: 'start' });
        });
        await expect(guideLink(page, category)).toHaveAttribute(
            'aria-current',
            'true',
        );
        await expect
            .poll(() =>
                guideLink(page, category).evaluate((link) => {
                    if (!CSS.supports('anchor-scope', '--chosen')) {
                        return 0;
                    }
                    const marker = link
                        .closest('ul')
                        ?.querySelector(':scope > li[aria-hidden]');
                    const own = link.getBoundingClientRect();
                    const at = marker?.getBoundingClientRect();
                    return at === undefined
                        ? Infinity
                        : Math.abs(at.left - own.left) +
                              Math.abs(at.top - own.top);
                }),
            )
            .toBeLessThan(4);
    }
});

test('a link of the guide lands on its category', async ({ menu, page }) => {
    const [first, second] = await categoriesOf(menu);
    await page.goto(MENU);
    await sectionOf(page, first).scrollIntoViewIfNeeded();
    await guideLink(page, second).click();
    await expect
        .poll(() => distanceToLanding(sectionOf(page, second)))
        .toBeLessThan(LANDING_ROOM);
    await expect(page).toHaveURL(`${MENU}#menu-${second.address}`);
});

for (const start of ['', 'menu-']) {
    test(`an address with #${start}category lands on it`, async ({
        menu,
        page,
    }) => {
        const [, second] = await categoriesOf(menu);
        await page.goto(`${MENU}#${start}${second.address}`);
        await expect
            .poll(() => distanceToLanding(sectionOf(page, second)))
            .toBeLessThan(LANDING_ROOM);
        await expect(
            sectionOf(page, second).getByRole('heading', { level: 2 }),
        ).toBeInViewport();
    });
}

test('labels and a word leave only what fits, in the address too', async ({
    menu,
    page,
}) => {
    const listed = await menu.listed();
    const isGreen = ({ labels }: Dish): boolean =>
        labels.includes(DishLabel.Vegetarian);
    const green = listed.find(isGreen);
    const other = listed.find((dish) => !isGreen(dish));
    if (green === undefined || other === undefined) {
        throw new Error('The menu needs a vegetarian dish and another one.');
    }
    const word = searchWordOf(green);
    await page.goto(MENU);
    const all = await dishNames(page);
    expect(all).toContain(other.name);

    const vegetarian = page.getByRole('button', {
        exact: true,
        name: 'Vegetarisch',
    });
    await vegetarian.click();
    await expect.poll(() => dishNames(page)).not.toContain(other.name);
    const greens = await dishNames(page);
    expect(greens).toContain(green.name);
    await expect(page).toHaveURL(/kenmerk=vegetarisch/);

    await page.getByRole('main').getByRole('searchbox').fill(word);
    await expect(page).toHaveURL(new RegExp(`zoek=${word}`));
    const fits = async (): Promise<boolean> => {
        const names = await dishNames(page);
        return (
            names.includes(green.name) &&
            names.every((name) => greens.includes(name))
        );
    };
    await expect.poll(fits).toBe(true);

    await page.reload();
    await expect(vegetarian).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(fits).toBe(true);
    await page.getByRole('button', { name: 'Wis filters' }).click();
    await expect.poll(() => dishNames(page)).toEqual(all);
    await expect(page).toHaveURL(MENU);
});

test('nothing fits a label and a word, and that is said', async ({ page }) => {
    await page.goto(MENU);
    await page
        .getByRole('button', { exact: true, name: 'Vegetarisch' })
        .click();
    await page.getByRole('main').getByRole('searchbox').fill('qqzzxx');
    await expect(
        page.getByRole('heading', { name: 'Geen gerechten gevonden' }),
    ).toBeVisible();
    await expect.poll(() => dishNames(page)).toEqual([]);
});

test('a search without an answer leaves the whole card', async ({ page }) => {
    await page.goto(MENU);
    const all = await dishNames(page);
    await page.route('**/*', async (route) => {
        await ('next-action' in route.request().headers()
            ? route.abort('failed')
            : route.fallback());
    });
    await page.getByRole('main').getByRole('searchbox').fill('proef');
    await expect(
        page.getByText('Zoeken lukt nu even niet. Probeer het zo opnieuw.'),
    ).toBeVisible();
    expect(await dishNames(page)).toEqual(all);
});

test('the price of a size opens the window with that size', async ({
    page,
}) => {
    const steps = new OrderSteps(page);
    await page.goto(MENU);
    const size = page.getByRole('button', { name: SIZE }).first();
    test.skip(
        (await size.count()) === 0,
        'No dish on the card has a price for each size.',
    );
    const text = (await size.textContent()) ?? '';
    const [, label = '', euros = ''] = SIZE.exec(text) ?? [];
    await size.click();
    await steps.isReady();
    await expect(
        steps.window
            .getByRole('radio', { checked: true })
            .and(page.getByLabel(label)),
    ).toHaveCount(1);
    await steps.costs(euros);
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the whole card can be read and leads to the dishes', async ({
        menu,
        page,
    }) => {
        const dish = await menu.dish();
        await page.goto(MENU);
        const link = page
            .locator('[data-menu-dish]')
            .getByRole('link', { exact: true, name: dish.name })
            .first();
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', dishPage(dish));
        const last = page.locator('[data-menu-category]').last();
        await expect(last.getByRole('heading', { level: 2 })).toBeVisible();
    });
});
