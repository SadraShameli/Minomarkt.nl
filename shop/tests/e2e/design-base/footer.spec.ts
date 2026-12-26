import { expect, type Page, test } from '@playwright/test';

function footerOf(page: Page) {
    return page.locator('footer[data-site-footer]').first();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/onderdelen/');
    await footerOf(page).scrollIntoViewIfNeeded();
});

test('gives a partner without a link a picture only', async ({ page }) => {
    const footer = footerOf(page);
    await expect(footer.getByRole('link', { name: 'DHL' })).toBeVisible();
    await expect(footer.getByRole('img', { name: 'Partner' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Partner' })).toHaveCount(
        0,
    );
});

test('opens WhatsApp in a new tab', async ({ page }) => {
    const links = footerOf(page).getByRole('link', { name: 'WhatsApp' });
    await expect(links.first()).toHaveAttribute('target', '_blank');
    await expect(links.first()).toHaveAttribute('rel', /noopener/);
});

test('shows everything after scrolling to the end', async ({ page }) => {
    await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const footer = footerOf(page);
    for (const title of ['Bezoek ons', 'Contact', 'Volg ons', 'Pakketpunt']) {
        await expect(
            footer.getByRole('heading', { name: title }),
        ).toBeInViewport({ ratio: 0 });
        await expect(footer.getByRole('heading', { name: title })).toHaveCSS(
            'opacity',
            '1',
        );
    }
});
