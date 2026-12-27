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

test('stays readable after a walk to the top and back', async ({ page }) => {
    const heading = footerOf(page).getByRole('heading', { name: 'Contact' });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toHaveCSS('opacity', '1');
    await page.evaluate(() =>
        window.scrollTo({ behavior: 'instant', top: 0 }),
    );
    await expect(heading).not.toBeInViewport();
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toHaveCSS('opacity', '1');
    await expect(
        heading.locator('xpath=ancestor::*[@data-enter][1]'),
    ).toHaveCSS('opacity', '1');
});

test('shows every group once it is scrolled to', async ({ page }) => {
    const footer = footerOf(page);
    for (const title of ['Bezoek ons', 'Contact', 'Volg ons', 'Pakketpunt']) {
        const heading = footer.getByRole('heading', { name: title });
        await heading.scrollIntoViewIfNeeded();
        await expect(heading).toHaveCSS('opacity', '1');
    }
});
