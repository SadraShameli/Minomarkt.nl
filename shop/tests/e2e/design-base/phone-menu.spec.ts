import { expect, type Page, test } from '@playwright/test';

const PARTS_PAGE = '/onderdelen/';

const SCREENS = [
    { height: 568, width: 320 },
    { height: 844, width: 390 },
    { height: 1000, width: 1080 },
    { height: 422, width: 195 },
] as const;

function barOf(page: Page) {
    return page.getByRole('group', { name: 'Voorbeeld van de bovenbalk' });
}

async function showBar(page: Page): Promise<void> {
    await page.goto(PARTS_PAGE);
    await barOf(page).evaluate((bar) => {
        bar.scrollIntoView({ behavior: 'instant', block: 'start' });
    });
}

function partsOf(page: Page) {
    const menu = page.getByRole('dialog', { name: 'Menu' });
    return {
        group: (name: string) =>
            menu.getByRole('button', { exact: true, name }),
        menu,
        open: barOf(page).getByRole('button', { exact: true, name: 'Menu' }),
    };
}

for (const screen of SCREENS) {
    test(`fits and folds on ${screen.width} pixels`, async ({ page }) => {
        await page.setViewportSize(screen);
        await showBar(page);
        const { group, menu, open } = partsOf(page);
        await expect(open).toBeInViewport({ ratio: 1 });
        await open.click();
        await group('Bestellen').click();
        await expect(
            menu.getByRole('link', { name: 'Kapsalon' }),
        ).toBeVisible();
        await group('Onze winkel').click();
        await expect(group('Bestellen')).toHaveAttribute(
            'aria-expanded',
            'false',
        );
        await expect(
            menu.getByRole('link', { name: 'Over ons' }),
        ).toBeVisible();
        await menu
            .getByRole('link', { exact: true, name: 'Account' })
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
        await showBar(page);
        const { menu, open } = partsOf(page);
        await open.click();
        await expect(menu).toBeVisible();
        await page.goBack();
        await expect(menu).toHaveCount(0);
        await expect(page).toHaveURL(new RegExp(`${PARTS_PAGE}$`));
        await expect(open).toBeFocused();
    });

    test('Escape and "Sluiten" close it', async ({ page }) => {
        await showBar(page);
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
        await showBar(page);
        const { group, menu, open } = partsOf(page);
        await open.click();
        await group('Onze winkel').click();
        const here = menu.getByRole('link', { exact: true, name: 'Winkel' });
        await expect(here).toHaveAttribute('aria-current', 'page');
        await here.click();
        await expect(menu).toHaveCount(0);
        await expect(page).toHaveURL(new RegExp(`${PARTS_PAGE}$`));
    });
});
