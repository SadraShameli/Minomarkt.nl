import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

const PHONE_WIDTH = 801;
const UP_PER_LOOK = 0.4;
const SETTLED_MS = 700;

function requestForm(page: Page) {
    return page
        .getByRole('main')
        .locator('form')
        .filter({ has: page.getByRole('textbox', { name: /Naam/ }) });
}

function startForm(page: Page) {
    return page.getByRole('main').locator('form[data-bar-rival]');
}

function bar(page: Page) {
    return page
        .getByRole('navigation')
        .filter({ has: page.getByRole('link', { name: 'Bel ons' }) });
}

test('date and number of the opening arrive in the request', async ({
    page,
    pages,
    viewport,
}) => {
    test.skip(
        (viewport?.width ?? 0) < PHONE_WIDTH,
        'On a phone the opening has only the button, as today.',
    );
    await page.goto((await pages.withBlock('catering')).address);
    const people = startForm(page).locator('input[name="people"]');
    await people.fill('24');
    await startForm(page).getByRole('button').last().click();
    const request = requestForm(page);
    await expect(request.locator('input[name="people"]')).toHaveValue('24');
    await expect(request).toBeInViewport();
});

test('the own bar replaces the order bar and goes away at the request', async ({
    page,
    pages,
}) => {
    await page.goto((await pages.withBlock('catering')).address);
    await expect(
        page.getByRole('navigation', { name: 'Bestellen' }),
    ).toBeHidden();
    await requestForm(page).evaluate((form) => {
        form.scrollIntoView({ behavior: 'instant' });
    });
    await expect(bar(page)).toBeHidden();
    await expect(async () => {
        await page.evaluate((share) => {
            window.scrollBy({
                behavior: 'instant',
                top: -window.innerHeight * share,
            });
        }, UP_PER_LOOK);
        await expect(bar(page)).toBeVisible({ timeout: SETTLED_MS });
    }).toPass();
    await expect(
        bar(page).getByRole('link', { name: 'Bel ons' }),
    ).toHaveAttribute('href', /^tel:/);
});

test('without scripts the start leads to the request', async ({
    browser,
    pages,
}) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto((await pages.withBlock('catering')).address);
    const anchor = await startForm(page).getAttribute('action');
    expect(anchor).toMatch(/^#.+/);
    await expect(page.locator(anchor ?? '')).toHaveCount(1);
    await expect(page.locator('[data-slot="dome"]')).toHaveCount(0);
    await context.close();
});
