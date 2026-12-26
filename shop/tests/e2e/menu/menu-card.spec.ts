import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { categoryOf } from './catalogue-steps.ts';
import { OrderSteps } from './order-steps.ts';
import { dishOf } from './shop-data.ts';

const MENU = '/menu/';
const LANDING_ROOM = 60;

function sectionOf(
    page: Page,
    key: Parameters<typeof categoryOf>[0],
): Locator {
    return page.locator(`#menu-${categoryOf(key).address}`);
}

function guideLink(
    page: Page,
    key: Parameters<typeof categoryOf>[0],
): Locator {
    return page
        .getByRole('main')
        .getByRole('navigation')
        .locator(`a[href="#menu-${categoryOf(key).address}"]`)
        .filter({ visible: true });
}

function dishNames(page: Page): Promise<string[]> {
    return page
        .locator('[data-menu-dish] h3 a')
        .evaluateAll((links) =>
            links.map((link) =>
                (link.textContent ?? '').replaceAll(/\s+/g, ' ').trim(),
            ),
        );
}

function distanceToLanding(section: Locator): Promise<number> {
    return section.evaluate((category) => {
        const landing = Number.parseFloat(
            getComputedStyle(category).scrollMarginTop,
        );
        const { scrollHeight } = document.documentElement;
        const isAtEnd = scrollHeight - innerHeight - scrollY < 1;
        const { top } = category.getBoundingClientRect();
        return isAtEnd && top > 0 ? 0 : Math.abs(top - landing);
    });
}

test('the guide marks the category in view and its marker glides along', async ({
    page,
}) => {
    await page.goto(MENU);
    for (const key of ['pizzas', 'rollen'] as const) {
        await sectionOf(page, key).evaluate((category) => {
            category.scrollIntoView({ behavior: 'instant', block: 'start' });
        });
        await expect(guideLink(page, key)).toHaveAttribute(
            'aria-current',
            'true',
        );
        await expect
            .poll(() =>
                guideLink(page, key).evaluate((link) => {
                    if (!CSS.supports('anchor-scope', '--chosen')) {
                        return 0;
                    }
                    const marker = link
                        .closest('ul')
                        ?.querySelector(':scope > li[aria-hidden]');
                    const own = link.getBoundingClientRect();
                    const at = marker?.getBoundingClientRect();
                    return at === undefined
                        ? Number.POSITIVE_INFINITY
                        : Math.abs(at.left - own.left) +
                              Math.abs(at.top - own.top);
                }),
            )
            .toBeLessThan(4);
    }
});

test('a link of the guide lands on its category', async ({ page }) => {
    await page.goto(MENU);
    await sectionOf(page, 'pizzas').scrollIntoViewIfNeeded();
    await guideLink(page, 'rollen').click();
    await expect
        .poll(() => distanceToLanding(sectionOf(page, 'rollen')))
        .toBeLessThan(LANDING_ROOM);
    await expect(page).toHaveURL(
        `${MENU}#menu-${categoryOf('rollen').address}`,
    );
});

for (const start of ['', 'menu-']) {
    test(`an address with #${start}category lands on it`, async ({ page }) => {
        await page.goto(`${MENU}#${start}${categoryOf('rollen').address}`);
        await expect
            .poll(() => distanceToLanding(sectionOf(page, 'rollen')))
            .toBeLessThan(LANDING_ROOM);
        await expect(
            sectionOf(page, 'rollen').getByRole('heading', { level: 2 }),
        ).toBeInViewport();
    });
}

test('labels and a word leave only what fits, in the address too', async ({
    page,
}) => {
    await page.goto(MENU);
    const all = await dishNames(page);
    expect(all).toContain(dishOf('rol-noorderwind').name);

    const vegetarian = page.getByRole('button', { name: 'Vegetarisch' });
    await vegetarian.click();
    await expect
        .poll(() => dishNames(page))
        .not.toContain(dishOf('rol-noorderwind').name);
    expect(await dishNames(page)).toContain(dishOf('rol-tuinhek').name);
    await expect(page).toHaveURL(/_menu_labels=vegetarian/);

    await page.getByRole('main').getByRole('searchbox').fill('kompas');
    await expect
        .poll(() => dishNames(page))
        .toEqual([dishOf('pizza-kompas').name]);
    await expect(sectionOf(page, 'rollen')).toHaveCount(0);
    await expect(guideLink(page, 'rollen')).toHaveCount(0);
    await expect(page).toHaveURL(/_menu_search=kompas/);

    await page.reload();
    await expect(vegetarian).toHaveAttribute('aria-pressed', 'true');
    await expect
        .poll(() => dishNames(page))
        .toEqual([dishOf('pizza-kompas').name]);
    await page.getByRole('button', { name: 'Wis filters' }).click();
    await expect.poll(() => dishNames(page)).toEqual(all);
    await expect(page).toHaveURL(MENU);
});

test('nothing fits both labels, and that is said', async ({ page }) => {
    await page.goto(MENU);
    await page.getByRole('button', { name: 'Vegetarisch' }).click();
    await page.getByRole('button', { name: 'Pittig' }).click();
    await expect(
        page.getByRole('heading', { name: 'Geen gerechten gevonden' }),
    ).toBeVisible();
    await expect.poll(() => dishNames(page)).toEqual([]);
});

test('a search without an answer leaves the whole card', async ({ page }) => {
    await page.goto(MENU);
    const all = await dishNames(page);
    await page.route('**/*', async (route) => {
        if ('next-action' in route.request().headers()) {
            await route.abort('failed');
        } else {
            await route.fallback();
        }
    });
    await page.getByRole('main').getByRole('searchbox').fill('kompas');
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
    await page
        .getByRole('button', { name: /^Bestel Pizza Zonnewijzer,\s*Dik/ })
        .click();
    await steps.isReady();
    await expect(steps.choice('Bodem', 'Dik')).toBeChecked();
    await steps.costs('12,47');
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the whole card can be read and leads to the dishes', async ({
        page,
    }) => {
        await page.goto(MENU);
        const link = page
            .locator('[data-menu-dish]')
            .getByRole('link', { name: dishOf('pizza-kompas').name });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', '/product/pizza-kompas/');
        await expect(
            sectionOf(page, 'dranken').getByRole('heading', { level: 2 }),
        ).toBeVisible();
    });
});
