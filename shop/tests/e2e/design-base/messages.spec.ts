import { expect, type Page, test } from '@playwright/test';

function parts(page: Page) {
    const place = page.locator('[data-slot="toast-viewport"]');
    return {
        bar: page.locator('[data-messages-above]'),
        messages: place.locator(
            '[data-slot="toast"]:not([data-ending-style])',
        ),
        place,
    };
}

test.beforeEach(async ({ page }) => {
    await page.goto('/onderdelen/');
    await page
        .locator('[data-slot="toast-viewport"]')
        .waitFor({ state: 'attached' });
});

async function pressExample(page: Page, name: string) {
    await page
        .locator('section[aria-labelledby="messages"]')
        .getByRole('button', { exact: true, name })
        .evaluate((button: HTMLElement) => button.click());
}

test('undoes an action and closes the message', async ({ page }) => {
    const { messages, place } = parts(page);
    await pressExample(page, 'Verwijderen');
    await place.getByRole('button', { name: 'Ongedaan maken' }).click();
    await expect(messages).toHaveCount(1);
    await expect(messages).toContainText('Kapsalon toegevoegd');
});

test('keeps an error until it is closed', async ({ page }) => {
    const { messages } = parts(page);
    await pressExample(page, 'Fout');
    await pressExample(page, 'Toevoegen');
    await expect(messages).toHaveCount(1, { timeout: 9000 });
    await expect(messages).toContainText('Kies een tijd');
    await messages.locator('[data-slot="toast-close"]').click();
    await expect(messages).toHaveCount(0);
});

test('shows the same message once, in front', async ({ page }) => {
    const { messages } = parts(page);
    await pressExample(page, 'Fout');
    await pressExample(page, 'Verwijderen');
    await pressExample(page, 'Fout');
    await expect(messages).toHaveCount(2);
    await expect(messages.first()).toContainText('Kies een tijd');
});

test('goes away when it is swiped', async ({ page }) => {
    const { messages } = parts(page);
    await pressExample(page, 'Fout');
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

test('opens with F6 and closes the front one with Escape', async ({
    page,
}) => {
    const { messages, place } = parts(page);
    await pressExample(page, 'Fout');
    await pressExample(page, 'Verwijderen');
    await page.keyboard.press('F6');
    await expect(
        place.getByRole('button', { name: 'Meldingen inklappen' }),
    ).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(messages).toHaveCount(1);
    await expect(messages).toContainText('Kies een tijd');
});

test('opens and folds with the round button', async ({ page }) => {
    const { place } = parts(page);
    await pressExample(page, 'Fout');
    await pressExample(page, 'Verwijderen');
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

test('stands in its place from the first frame, off the bar', async ({
    page,
}) => {
    const { bar, messages, place } = parts(page);
    await pressExample(page, 'Toevoegen');
    const first = await place.evaluate(
        (element) =>
            new Promise<string>((resolve) => {
                requestAnimationFrame(() =>
                    resolve(getComputedStyle(element).bottom),
                );
            }),
    );
    await expect(messages).toHaveCSS('opacity', '1');
    await expect(place).toHaveCSS('bottom', first);
    const message = await messages.boundingBox();
    const standing = await bar.boundingBox();
    if (!message || !standing) {
        throw new Error('The message or the bar has no place on the screen');
    }
    const isBeside =
        message.x >= standing.x + standing.width ||
        message.x + message.width <= standing.x;
    expect(isBeside || message.y + message.height <= standing.y).toBe(true);
});

test('takes an error into a window and leaves a confirmation behind', async ({
    page,
}) => {
    const { messages, place } = parts(page);
    await pressExample(page, 'Fout');
    await pressExample(page, 'Toevoegen');
    await expect(messages).toHaveCount(2);
    await pressExample(page, 'Venster');
    const opened = page.locator('[data-slot="dialog-content"]');
    await expect(opened.locator(place)).toHaveCount(1);
    await expect(messages).toHaveCount(1);
    await expect(messages).toContainText('Kies een tijd');
    await opened.getByRole('button', { name: 'Voeg toe' }).click();
    await expect(messages).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(opened).toHaveCount(0);
    await expect(messages.last()).toContainText('Kies een tijd');
});
