import { expect, type Page, test } from '@playwright/test';

const QUESTION = /^Afmelden\svoor beoordelings/;
const ANSWER = 'Afmelden niet gelukt';

async function sendUnknownLink(page: Page): Promise<void> {
    await page.goto('/afmelden/?code=verzonnen');
    await page
        .getByRole('main')
        .getByRole('button', { exact: true, name: 'Afmelden' })
        .click();
    await expect(page.getByRole('heading', { name: ANSWER })).toBeVisible();
}

test('the answer is read out', async ({ page }) => {
    await sendUnknownLink(page);
    const title = page.getByRole('heading', { name: ANSWER });
    await expect(title).toBeFocused();
    await expect(title).toHaveAccessibleDescription(
        /Deze afmeldlink werkt niet/,
    );
});

test('the question is gone once it is answered', async ({ page }) => {
    await sendUnknownLink(page);
    const sign = page.locator('[data-slot="notice-sign"]');
    await expect(sign.getByText(QUESTION)).toHaveCount(0);
    await expect(sign.getByRole('heading')).toHaveCount(1);
    await expect(sign.getByRole('button')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(
        sign.getByRole('link', { name: 'Contact opnemen' }),
    ).toBeFocused();
});
