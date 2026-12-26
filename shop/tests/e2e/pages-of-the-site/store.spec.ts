import type { Locator } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';

const COMPUTER = { height: 900, width: 1280 };

function departmentsOf(main: Locator): Locator {
    return main
        .getByRole('listitem')
        .filter({ has: main.page().getByRole('heading', { level: 3 }) })
        .filter({
            has: main.page().locator('button[aria-label^="Meer over"]'),
        });
}

test.describe('on a computer', () => {
    test.use({ viewport: COMPUTER });

    test('has one department open and moves the focus to its name', async ({
        page,
    }) => {
        await page.goto('/winkel/');
        const main = page.getByRole('main');
        const departments = departmentsOf(main);
        const open = main.locator('li[data-open]');
        await expect(departments).toHaveCount(3);
        await expect(open).toHaveCount(1);

        const last = departments.last();
        const name = last.getByRole('heading', { level: 3 });
        await last.getByRole('button').click();
        await expect(name).toBeFocused();
        await expect(open).toHaveCount(1);
        await expect(open.getByRole('heading', { level: 3 })).toHaveText(
            (await name.textContent()) ?? '',
        );
    });

    test('opens a department with the keyboard', async ({ page }) => {
        await page.goto('/winkel/');
        const second = departmentsOf(page.getByRole('main')).nth(1);
        await second.getByRole('button').focus();
        await page.keyboard.press('Enter');
        await expect(
            second.getByRole('heading', { level: 3 }),
        ).toBeFocused();
        await expect(second.getByRole('button')).toBeHidden();
    });
});

test('shows every text on a phone', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await page.goto('/winkel/');
    const main = page.getByRole('main');
    await expect(
        main.getByRole('button', { name: /^Meer over/ }),
    ).toHaveCount(0);
    for (const text of ['Vers vlees', 'Elke dag vers', 'Haal je pakket op']) {
        await expect(main.getByText(text)).toBeVisible();
    }
});
