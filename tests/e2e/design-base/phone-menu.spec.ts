import { expect, type Page, test } from '@playwright/test';

const PAGE = '/contact/';

const SCREENS = [
    { height: 568, width: 320 },
    { height: 844, width: 390 },
    { height: 1000, width: 1080 },
    { height: 422, width: 195 },
] as const;

function barOf(page: Page) {
    return page.getByRole('banner');
}

function partsOf(page: Page) {
    const menu = page.getByRole('dialog', { name: 'Menu' });
    return {
        groups: menu.locator('button[aria-expanded]'),
        menu,
        open: barOf(page).getByRole('button', { exact: true, name: 'Menu' }),
    };
}

for (const screen of SCREENS) {
    test(`fits and folds on ${screen.width} pixels`, async ({ page }) => {
        await page.setViewportSize(screen);
        await page.goto(PAGE);
        const { groups, menu, open } = partsOf(page);
        await expect(open).toBeInViewport({ ratio: 1 });
        await open.click();
        for (const group of [groups.first(), groups.nth(1)]) {
            await group.click();
            await expect(group).toHaveAttribute('aria-expanded', 'true');
        }
        await expect(groups.first()).toHaveAttribute('aria-expanded', 'false');
        await menu
            .getByRole('link', { exact: true, name: 'Inloggen' })
            .scrollIntoViewIfNeeded();
        const isWide = await page.evaluate(
            () =>
                document.documentElement.scrollWidth >
                document.documentElement.clientWidth,
        );
        expect(isWide).toBe(false);
    });
}

test.describe('on a phone', () => {
    test.use({ viewport: { height: 844, width: 390 } });

    test('the back button closes the menu and keeps the page', async ({
        page,
    }) => {
        await page.goto(PAGE);
        const { menu, open } = partsOf(page);
        await open.click();
        await expect(menu).toBeVisible();
        await page.goBack();
        await expect(menu).toHaveCount(0);
        await expect(page).toHaveURL(new RegExp(`${PAGE}$`));
        await expect(open).toBeFocused();
    });

    test('a link in it opens its page, and Back returns', async ({ page }) => {
        await page.goto('/');
        const { menu, open } = partsOf(page);
        await open.click();
        await menu
            .locator(`a[href="${PAGE}"]`)
            .filter({ visible: true })
            .first()
            .click();
        await expect(page).toHaveURL(new RegExp(`${PAGE}$`));
        await expect(menu).toHaveCount(0);
        await page.goBack();
        await expect(page).toHaveURL((address) => address.pathname === '/');
        await expect(menu).toHaveCount(0);
    });

    test('Escape and "Sluiten" close it', async ({ page }) => {
        await page.goto(PAGE);
        const { menu, open } = partsOf(page);
        await open.click();
        await page.keyboard.press('Escape');
        await expect(menu).toHaveCount(0);
        await open.click();
        await barOf(page)
            .getByRole('button', { exact: true, name: 'Sluiten' })
            .click();
        await expect(menu).toHaveCount(0);
    });

    test('the link to this page is marked and closes the menu', async ({
        page,
    }) => {
        await page.goto(PAGE);
        const { menu, open } = partsOf(page);
        await open.click();
        const link = menu
            .locator('a[href^="/"]:not([href*="#"], [href*="?"])')
            .first();
        const address = (await link.getAttribute('href')) ?? '';
        await page.goto(address);
        await open.click();
        const here = menu.locator('a[aria-current="page"]').first();
        await expect(here).toHaveAttribute('href', address);
        if (!(await here.isVisible())) {
            await partsOf(page).groups.first().click();
        }
        await here.click();
        await expect(menu).toHaveCount(0);
        await expect(page).toHaveURL(address);
    });
});
