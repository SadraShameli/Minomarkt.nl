import { expect, type Locator, type Page, test } from '@playwright/test';

import { hasMoved, openReady } from '../fixtures/ready.ts';

const READING_PAGES = [
    '/',
    '/contact/',
    '/catering/',
    '/kennisbank/',
    '/over-ons/',
];
const SELLING_PAGES = ['/producten/', '/pakketten/'];
const STEP = 0.45;
const AT_REST_MS = 500;

function shownBar(page: Page): Locator {
    return page.locator('[data-messages-above]:visible');
}

async function scrollTo(page: Page, place: number) {
    await page.evaluate((top) => {
        window.scrollTo({ behavior: 'instant', top });
    }, place);
    await hasMoved(page);
}

async function lengthOf(page: Page) {
    return page.evaluate(() => ({
        height: window.innerHeight,
        lowest: document.documentElement.scrollHeight - window.innerHeight,
    }));
}

async function coveredControl(page: Page): Promise<null | string> {
    return page.evaluate(() => {
        const bar = [
            ...document.querySelectorAll<HTMLElement>('[data-messages-above]'),
        ].find((one) => one.checkVisibility({ visibilityProperty: true }));
        if (!bar || bar.inert) {
            return null;
        }
        const edge = bar.getBoundingClientRect();
        const covered = [
            ...document.querySelectorAll<HTMLElement>(
                'main :is(input, select, textarea)',
            ),
        ].find((control) => {
            const box = control.getBoundingClientRect();
            return (
                box.height > 1 &&
                box.left < edge.right &&
                box.right > edge.left &&
                box.top < edge.bottom &&
                box.bottom > edge.top
            );
        });
        return covered?.outerHTML.slice(0, 120) ?? null;
    });
}

async function walkAlong(page: Page) {
    const { height, lowest } = await lengthOf(page);
    for (let place = 0; place <= lowest; place += height * STEP) {
        await scrollTo(page, place);
        await expect
            .poll(() => coveredControl(page), { timeout: AT_REST_MS })
            .toBeNull();
    }
}

for (const address of READING_PAGES) {
    test(`is right at every place along ${address}`, async ({ page }) => {
        await openReady(page, address);
        await walkAlong(page);
    });
}

for (const address of SELLING_PAGES) {
    test(`is right along the first page of ${address}`, async ({ page }) => {
        await page.goto(address);
        const first = page
            .locator('main a[href^="/gerecht/"], main a[href^="/pakketten/"]')
            .first();
        await openReady(page, (await first.getAttribute('href')) ?? address);
        await walkAlong(page);
    });
}

test('is right along the cart', async ({ page }) => {
    await openReady(page, '/winkelmandje/');
    await walkAlong(page);
});

test('never changes without scrolling', async ({ page }) => {
    await page.clock.install();
    await openReady(page, '/contact/');
    await scrollTo(page, 0);
    const before = await shownBar(page).count();
    await page.clock.runFor(2000);
    await hasMoved(page);
    expect(await shownBar(page).count()).toBe(before);
});

test('gives no focus to a hidden bar', async ({ page }) => {
    await page.goto('/contact/');
    const { lowest } = await lengthOf(page);
    await scrollTo(page, lowest);
    await expect(shownBar(page)).toHaveCount(0);
    const link = page.getByRole('link', { name: 'Bestel online' });
    const reached = await page.evaluate(() => {
        const inside = document.querySelector<HTMLElement>(
            '[data-messages-above] a',
        );
        inside?.focus();
        return document.activeElement === inside;
    });
    expect(reached).toBe(false);
    await expect(
        page.locator('[data-messages-above]').filter({ has: link }),
    ).toHaveCount(0);
});

test('leaves for the footer after an order by keyboard', async ({ page }) => {
    await page.goto('/producten/');
    await page
        .getByRole('main')
        .getByRole('button', { name: /bestellen|toevoegen/i })
        .first()
        .focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    const { lowest } = await lengthOf(page);
    await scrollTo(page, lowest);
    await expect(shownBar(page)).toHaveCount(0);
});

test('stays away on a lying phone', async ({ page }) => {
    await page.setViewportSize({ height: 390, width: 844 });
    await page.goto('/');
    await expect(shownBar(page)).toHaveCount(0);
});

test('shows after 3 seconds when the scripts do not come', async ({ page }) => {
    await page.route(/\.js(\?|$)/, (route) => route.abort());
    await page.goto('/contact/', { waitUntil: 'commit' });
    await expect(page.locator('[data-messages-above]')).toBeVisible({
        timeout: 6000,
    });
});
