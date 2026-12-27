import type { Page } from '@playwright/test';

import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { addDish } from '../measuring/visit.ts';

const ERROR = { kind: 'error', text: 'Er is iets verzonnens misgegaan.' };
const DONE = { kind: 'success', text: 'Het verzonnen adres is bewaard.' };
const NO_INTERNET = 'Er is geen internet. Probeer het zo nog eens.';

type Passed = typeof ERROR;

function partsOf(page: Page) {
    const place = page.locator('[data-slot="toast-viewport"]');
    return {
        messages: place.locator('[data-slot="toast"]:not([data-ending-style])'),
        place,
    };
}

async function openWith(
    page: Page,
    messages: readonly Passed[],
): Promise<void> {
    await page.context().addCookies([
        {
            name: 'mino_messages',
            url: readSetting('SITE_ADDRESS'),
            value: encodeURIComponent(JSON.stringify(messages)),
        },
    ]);
    await page.goto('/account/');
}

test('keeps an error until it is closed', async ({ context, page }) => {
    const { messages } = partsOf(page);
    await page.goto('/kennisbank/');
    await context.setOffline(true);
    await page.getByRole('link', { exact: true, name: 'Koken' }).click();
    await expect(messages).toContainText(NO_INTERNET);
    await page.waitForTimeout(7000);
    await messages.locator('[data-slot="toast-close"]').click();
    await expect(messages).toHaveCount(0);
});

test('shows the same message once, in front', async ({ page }) => {
    const { messages } = partsOf(page);
    await openWith(page, [ERROR, DONE, ERROR]);
    await expect(messages).toHaveCount(2);
    await expect(messages.first()).toContainText(ERROR.text);
});

test('goes away when it is swiped', async ({ page }) => {
    const { messages } = partsOf(page);
    await openWith(page, [ERROR]);
    await expect(messages).toHaveCSS('opacity', '1');
    const box = await messages.boundingBox();
    if (!box) {
        throw new Error('The message has no place on the screen');
    }
    const start = { x: box.x + box.width / 2, y: box.y + 8 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 30, start.y, { steps: 3 });
    await page.mouse.move(start.x + 130, start.y, { steps: 5 });
    await page.mouse.up();
    await expect(messages).toHaveCount(0);
});

test('opens with F6 and closes the front one with Escape', async ({ page }) => {
    const { messages, place } = partsOf(page);
    await openWith(page, [ERROR, DONE]);
    await expect(messages).toHaveCount(2);
    await page.keyboard.press('F6');
    await expect(
        place.getByRole('button', { name: 'Meldingen inklappen' }),
    ).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(messages).toHaveCount(1);
    await expect(messages).toContainText(ERROR.text);
});

test('opens and folds with the round button', async ({ page }) => {
    const { place } = partsOf(page);
    await openWith(page, [ERROR, DONE]);
    const count = place.locator('> button');
    await expect(count).toHaveAccessibleName('Alle 2 meldingen tonen');
    await page.keyboard.press('F6');
    await count.focus();
    await expect(count).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Enter');
    await expect(count).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(count).toHaveAttribute('aria-expanded', 'true');
});

test('stands off every bar', async ({ menu, page }) => {
    const { messages } = partsOf(page);
    await addDish(page, await menu.dish());
    await expect(messages).toHaveCSS('opacity', '1');
    const message = await messages.boundingBox();
    if (!message) {
        throw new Error('The message has no place on the screen');
    }
    for (const bar of await page
        .locator('[data-messages-above]')
        .filter({ visible: true })
        .all()) {
        const standing = await bar.boundingBox();
        const isApart =
            standing === null ||
            message.x >= standing.x + standing.width ||
            message.x + message.width <= standing.x ||
            message.y >= standing.y + standing.height ||
            message.y + message.height <= standing.y;
        expect(isApart).toBe(true);
    }
});

test('takes an error into a window', async ({ context, page }) => {
    const { messages, place } = partsOf(page);
    await page.goto('/producten/');
    await context.setOffline(true);
    await page.getByRole('link', { exact: true, name: 'Pagina 2' }).click();
    await expect(messages).toContainText(NO_INTERNET);
    await context.setOffline(false);
    await page
        .getByRole('main')
        .getByRole('button', { name: /^Filters/ })
        .filter({ visible: true })
        .click();
    const opened = page.getByRole('dialog', { name: 'Filters' });
    await expect(opened.locator(place)).toHaveCount(1);
    await expect(messages).toHaveCount(1);
    await expect(messages).toContainText(NO_INTERNET);
});
