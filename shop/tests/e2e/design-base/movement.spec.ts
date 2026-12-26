import { expect, type Locator, type Page, test } from '@playwright/test';

const PARTS_PAGE = '/onderdelen/';

function entrancesOf(page: Page): Locator {
    return page
        .getByRole('region', { exact: true, name: 'Binnenkomen' })
        .locator('[data-enter]');
}

async function expectAllVisible(page: Page): Promise<void> {
    const parts = await entrancesOf(page).all();
    expect(parts.length).toBeGreaterThan(0);
    for (const part of parts) {
        await expect(part).toHaveCSS('opacity', '1');
    }
}

test.describe('without scripts', () => {
    test.use({ javaScriptEnabled: false });

    test('everything stands there', async ({ page }) => {
        await page.goto(PARTS_PAGE);
        await expectAllVisible(page);
    });
});

test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('everything stands there and nothing moves', async ({ page }) => {
        await page.goto(PARTS_PAGE);
        await expectAllVisible(page);
        const moving = await entrancesOf(page).evaluateAll(
            (parts) =>
                parts.flatMap((part) => part.getAnimations({ subtree: true }))
                    .length,
        );
        expect(moving).toBe(0);
    });
});

test('focus shows a waiting part at once', async ({ page }) => {
    await page.goto(PARTS_PAGE);
    const map = entrancesOf(page).and(page.locator('[data-enter="map"]'));
    await expect(map).toHaveAttribute('data-entered', 'waiting');
    await expect(map).toHaveCSS('opacity', '0');
    await map
        .getByRole('link', { name: 'Route' })
        .evaluate((link: HTMLElement) => link.focus({ preventScroll: true }));
    await expect(map).toHaveAttribute('data-entered', 'shown');
    await expect(map).toHaveCSS('opacity', '1');
});

test('a part that left below the screen waits again', async ({ page }) => {
    await page.goto(PARTS_PAGE);
    const form = entrancesOf(page).and(page.locator('[data-enter="form"]'));
    await expect(form).toHaveAttribute('data-entered', 'waiting');
    await form.evaluate((part) =>
        part.scrollIntoView({ behavior: 'instant', block: 'center' }),
    );
    await expect(form).toHaveAttribute('data-entered', 'shown');
    await form.evaluate((part) =>
        window.scrollBy({
            behavior: 'instant',
            top: part.getBoundingClientRect().top - window.innerHeight - 1,
        }),
    );
    await expect(form).toHaveAttribute('data-entered', 'waiting');
});
