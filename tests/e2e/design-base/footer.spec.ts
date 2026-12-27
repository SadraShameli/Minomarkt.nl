import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

function footerOf(page: Page) {
    return page.locator('footer[data-site-footer]').first();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/contact/');
    await footerOf(page).scrollIntoViewIfNeeded();
});

test('opens a social page in a new tab', async ({ page, settings }) => {
    const [social] = settings.company.socials;
    const link = footerOf(page).locator(`a[href="${social?.url}"]`).first();
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
});

test('stays readable after a walk to the top and back', async ({ page }) => {
    const heading = footerOf(page).getByRole('heading', { name: 'Contact' });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toHaveCSS('opacity', '1');
    await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 0 }));
    await expect(heading).not.toBeInViewport();
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toHaveCSS('opacity', '1');
    await expect(
        heading.locator('xpath=ancestor::*[@data-enter][1]'),
    ).toHaveCSS('opacity', '1');
});

test('shows every group once it is scrolled to', async ({ page }) => {
    const footer = footerOf(page);
    const headings = await footer.getByRole('heading').all();
    expect(headings.length).toBeGreaterThan(1);
    for (const heading of headings) {
        await heading.scrollIntoViewIfNeeded();
        await expect(heading).toHaveCSS('opacity', '1');
    }
});
