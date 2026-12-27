import { expect, type Page, test } from '@playwright/test';

function footerOf(page: Page) {
    return page.locator('footer[data-site-footer]').first();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/contact/');
    await footerOf(page).scrollIntoViewIfNeeded();
});

test('opens WhatsApp in a new tab', async ({ page }) => {
    const links = footerOf(page).getByRole('link', { name: 'WhatsApp' });
    await expect(links.first()).toHaveAttribute('target', '_blank');
    await expect(links.first()).toHaveAttribute('rel', /noopener/);
});

test('shows every group once it is scrolled to', async ({ page }) => {
    const footer = footerOf(page);
    for (const title of ['Bezoek ons', 'Contact', 'Volg ons', 'Pakketpunt']) {
        const heading = footer.getByRole('heading', { name: title });
        await heading.scrollIntoViewIfNeeded();
        await expect(heading).toHaveCSS('opacity', '1');
    }
});
