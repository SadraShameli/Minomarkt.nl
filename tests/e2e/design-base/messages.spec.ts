import type { Locator, Page } from '@playwright/test';

import { loadMessages } from '../fixtures/ready.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test } from '../fixtures/shop.ts';
import { addDish } from '../measuring/visit.ts';

const ERROR = { kind: 'error', text: 'Er is iets verzonnens misgegaan.' };
const DONE = { kind: 'success', text: 'Het verzonnen adres is bewaard.' };
const NO_INTERNET = 'Er is geen internet. Probeer het zo nog eens.';

const LONGER_THAN_OTHERS_MS = 60_000;

type Passed = typeof ERROR;

function messagesOf(page: Page): Locator {
    return page
        .getByRole('region', { name: 'Meldingen' })
        .locator('[data-sonner-toast][data-removed=false]');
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
    const messages = messagesOf(page);
    await page.clock.install();
    await page.goto('/kennisbank/');
    await loadMessages(page);
    await context.setOffline(true);
    await page.getByRole('link', { exact: true, name: 'Pagina 2' }).click();
    await expect(messages).toContainText(NO_INTERNET);
    await page.clock.runFor(LONGER_THAN_OTHERS_MS);
    await expect(messages).toContainText(NO_INTERNET);
    await messages.getByRole('button', { name: 'Sluiten' }).click();
    await expect(messages).toHaveCount(0);
});

test('shows the same message once, in front', async ({ page }) => {
    const messages = messagesOf(page);
    await openWith(page, [ERROR, DONE, ERROR]);
    await expect(messages).toHaveCount(2);
    await expect(messages.first()).toContainText(ERROR.text);
});

test('goes away when it is swiped', async ({ page }) => {
    const messages = messagesOf(page);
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

test('opens the stack under the mouse', async ({ page }) => {
    const messages = messagesOf(page);
    await openWith(page, [ERROR, DONE]);
    await expect(messages).toHaveCount(2);
    await messages.first().hover();
    await expect(messages.last()).toHaveAttribute('data-expanded', 'true');
    await messages.last().getByRole('button', { name: 'Sluiten' }).click();
    await expect(messages).toHaveCount(1);
    await expect(messages).toContainText(DONE.text);
});

test('stands off every bar', async ({ menu, page }) => {
    const messages = messagesOf(page);
    await addDish(page, await menu.dish());
    await expect(messages).toHaveCSS('opacity', '1');
    const message = await messages.boundingBox();
    if (!message) {
        throw new Error('The message has no place on the screen');
    }
    for (const bar of await page
        .locator('[data-messages-above=bar]')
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

test('keeps an error above a window', async ({ context, page }) => {
    const messages = messagesOf(page);
    await page.goto('/producten/');
    await loadMessages(page);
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
    await expect(opened).toBeVisible();
    await expect(messages).toContainText(NO_INTERNET);
    await messages.getByRole('button', { name: 'Sluiten' }).click();
    await expect(messages).toHaveCount(0);
    await expect(opened).toBeVisible();
});
