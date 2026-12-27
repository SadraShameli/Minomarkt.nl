import { expect, test } from '@playwright/test';

test('shows all parts, away from search engines', async ({ page }) => {
    const response = await page.goto('/onderdelen/');
    expect(response?.status()).toBe(200);
    await expect(
        page.getByRole('heading', { level: 1, name: 'Alle onderdelen' }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex, nofollow',
    );
});
