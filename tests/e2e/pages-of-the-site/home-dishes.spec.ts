import type { Locator, Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

const WIDEST_SPACE = 40;
const DRAW = 180;

const stageOf = (page: Page) => page.locator('[data-dish-stage]');
const activeOf = (page: Page) =>
    page.locator('[data-dish-stage] [data-current]');
const nextOf = (page: Page) =>
    page.getByRole('button', { exact: true, name: 'Volgend gerecht' });
const previousOf = (page: Page) =>
    page.getByRole('button', { exact: true, name: 'Vorig gerecht' });
const dotsOf = (page: Page) =>
    page.getByRole('group', { name: 'Gerechten' }).getByRole('button');
const categoriesOf = (page: Page) =>
    page.getByRole('group', { name: 'Categorieën' }).getByRole('button');

async function shows(page: Page, number: number): Promise<void> {
    const dot = dotsOf(page).nth(number - 1);
    const count = await dotsOf(page).count();
    await expect(dot).toHaveAttribute('aria-current', 'true');
    const name = await dot.getAttribute('aria-label');
    await expect(stageOf(page).locator('[aria-live]')).toHaveText(
        `${name}, ${number} van ${count}`,
    );
    await expect(activeOf(page)).toHaveCount(1);
    await expect(activeOf(page).getByRole('heading')).toHaveText(name ?? '');
}

async function pull(page: Page, direction: -1 | 1): Promise<void> {
    const box = await stageOf(page).boundingBox();
    if (box === null) {
        throw new Error('The dishes are not on the screen.');
    }
    const y = box.y + box.height * 0.45;
    const start = box.x + box.width / 2 - (direction * DRAW) / 2;
    await page.mouse.move(start, y);
    await page.mouse.down();
    await page.mouse.move(start + direction * DRAW, y, { steps: 8 });
    await page.mouse.up();
}

async function topOf(part: Locator): Promise<number> {
    return Math.round((await part.boundingBox())?.y ?? NaN);
}

async function placeOnPage(part: Locator): Promise<number> {
    return part.evaluate((element) =>
        Math.round(element.getBoundingClientRect().top + window.scrollY),
    );
}

async function wordsOf(page: Page) {
    return activeOf(page)
        .locator('[data-dish-words]')
        .evaluateAll((parts) =>
            parts.map((part) => {
                const { bottom, top } = part.getBoundingClientRect();
                return {
                    bottom,
                    hidden: part.scrollHeight - part.clientHeight,
                    top,
                };
            }),
        );
}

test.beforeEach(async ({ javaScriptEnabled, page }) => {
    await page.goto('/');
    if (javaScriptEnabled) {
        await shows(page, 1);
    }
});

test('the page scrolls on and the dish stays', async ({ page }) => {
    await dotsOf(page).nth(2).click();
    await shows(page, 3);
    const before = await topOf(stageOf(page));
    await page.evaluate(() => scrollBy({ behavior: 'instant', top: 200 }));
    await expect.poll(() => topOf(stageOf(page))).toBe(before - 200);
    await shows(page, 3);
});

test('arrows, dots and keyboard choose the dish', async ({ page }) => {
    await expect(previousOf(page)).toBeDisabled();
    await nextOf(page).click();
    await shows(page, 2);
    await previousOf(page).press('Enter');
    await shows(page, 1);
    await dotsOf(page).nth(2).click();
    await shows(page, 3);
});

test('after the last dish comes the next category', async ({ page }) => {
    const second = categoriesOf(page).nth(1);
    await dotsOf(page).last().click();
    await shows(page, await dotsOf(page).count());
    await nextOf(page).click();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await shows(page, 1);
    await previousOf(page).click();
    await expect(second).toHaveAttribute('aria-pressed', 'false');
    await shows(page, await dotsOf(page).count());
});

test('pointing at a dish on the counter chooses it', async ({
    isMobile,
    page,
}) => {
    test.skip(isMobile, 'a phone has no mouse');
    const third = categoriesOf(page).nth(2);
    const box = await third.boundingBox();
    if (box === null) {
        throw new Error('The counter is not on the screen.');
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
        steps: 3,
    });
    await expect(third).toHaveAttribute('aria-pressed', 'true');
    await shows(page, 1);
});

test('the name of every dish starts at the same place', async ({ page }) => {
    const name = activeOf(page).getByRole('heading');
    const before = await placeOnPage(name);
    for (const category of await categoriesOf(page).all()) {
        await category.click();
        await shows(page, 1);
        await expect.poll(() => placeOnPage(name)).toBe(before);
    }
});

test('another category starts at its first dish', async ({ page }) => {
    await dotsOf(page).nth(2).click();
    await shows(page, 3);
    const second = categoriesOf(page).nth(1);
    await second.click();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await shows(page, 1);
    expect(await dotsOf(page).count()).toBeLessThanOrEqual(6);
    await nextOf(page).click();
    await shows(page, 2);
});

test('the arrows stay in place in every category', async ({ page }) => {
    const before = [
        await placeOnPage(previousOf(page)),
        await placeOnPage(nextOf(page)),
    ];
    for (const category of await categoriesOf(page).all()) {
        await category.click();
        await shows(page, 1);
        expect([
            await placeOnPage(previousOf(page)),
            await placeOnPage(nextOf(page)),
        ]).toEqual(before);
    }
});

test('every screen shows a square photo with the arrows on its edges', async ({
    page,
}) => {
    for (const screen of [
        { height: 568, width: 320 },
        { height: 667, width: 375 },
        { height: 852, width: 393 },
        { height: 390, width: 844 },
        { height: 1024, width: 768 },
        { height: 900, width: 1440 },
    ]) {
        await page.setViewportSize(screen);
        const photo = activeOf(page).locator('[data-dish-photo]');
        await expect
            .poll(async () => {
                const arrow = await nextOf(page).boundingBox();
                const box = await photo.boundingBox();
                const edge = (box?.x ?? 0) + (box?.width ?? 0);

                return arrow && arrow.x < edge && edge < arrow.x + arrow.width;
            })
            .toBe(true);
        const box = await photo.boundingBox();
        expect(box?.height).toBeCloseTo(box?.width ?? 0, 0);
    }
});

test('pulling follows the reading direction', async ({ page }) => {
    await page.goto('/fa');
    const current = stageOf(page).locator('[aria-current="true"]');
    const first = await current.getAttribute('aria-label');
    await pull(page, 1);
    await expect(current).not.toHaveAttribute('aria-label', first ?? '');
    await pull(page, -1);
    await expect(current).toHaveAttribute('aria-label', first ?? '');
});

test('pulling goes to the next dish and back', async ({ page }) => {
    await pull(page, -1);
    await shows(page, 2);
    await pull(page, -1);
    await shows(page, 3);
    await pull(page, 1);
    await shows(page, 2);
});

test('two quick pulls go two dishes on', async ({ page }) => {
    await pull(page, -1);
    await pull(page, -1);
    await shows(page, 3);
    await pull(page, 1);
    await pull(page, 1);
    await shows(page, 1);
});

test('every text is whole, with the price close below it', async ({ page }) => {
    for (const number of (await dotsOf(page).all()).keys()) {
        await dotsOf(page).nth(number).click();
        await shows(page, number + 1);
        const [copy, order] = await wordsOf(page);
        expect(copy?.hidden).toBeLessThanOrEqual(1);
        const space = (order?.top ?? 0) - (copy?.bottom ?? 0);
        expect(space).toBeGreaterThan(0);
        expect(space).toBeLessThan(WIDEST_SPACE);
        expect(await topOf(categoriesOf(page).first())).toBeGreaterThan(
            order?.bottom ?? 0,
        );
    }
});

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('the categories are links and the first dishes stand there', async ({
        page,
    }) => {
        await expect(
            page
                .getByRole('navigation', { name: 'Categorieën' })
                .getByRole('link')
                .first(),
        ).toHaveAttribute('href', /^\/categorie\//);
        await expect(
            stageOf(page).getByRole('heading', { level: 2 }).first(),
        ).toBeVisible();
    });
});
