import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { CartPage } from './cart-page.ts';

const COUNT_COOKIE = 'mino_cart_size';

async function lookAt(page: Page): Promise<void> {
    await page.bringToFront();
    await page.evaluate(() => {
        window.dispatchEvent(new Event('focus'));
    });
}

function badge(page: Page) {
    return page.locator('header a[href="/winkelmandje/"]');
}

test('1.8 another tab follows as soon as it is looked at', async ({
    context,
    menu,
    page,
}) => {
    const first = new CartPage(page);
    const dish = await menu.dish();
    await first.addDish(dish);
    await first.open();
    const second = new CartPage(await context.newPage());
    await second.open();
    await second.more(second.line(dish.name)).click();
    await second.holds(2);

    await lookAt(page);
    await expect(first.amount(first.line(dish.name))).toHaveValue('2');
    await expect(badge(page)).toContainText('2 producten');
});

test('the last answer wins when both tabs change', async ({
    context,
    menu,
    page,
}) => {
    const first = new CartPage(page);
    const dish = await menu.dish();
    await first.addDish(dish);
    await first.open();
    const second = new CartPage(await context.newPage());
    await second.open();
    await second.setAmount(second.line(dish.name), 4);
    await second.holds(4);
    await first.setAmount(first.line(dish.name), 3);
    await first.holds(3);
    await lookAt(second.page);
    await expect(second.amount(second.line(dish.name))).toHaveValue('3');
});

test('a tab is empty when the cart went away elsewhere', async ({
    context,
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(dish);
    await cart.open();
    await context.clearCookies({ name: COUNT_COOKIE });
    await context.clearCookies({ name: '__Host-mino_cart' });
    await lookAt(page);
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
    await expect(badge(page)).not.toContainText('product');
});

test('the back button shows the present number', async ({ menu, page }) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(dish);
    await page.goto('/contact/');
    await cart.addDish(await menu.dish({ place: 1 }));
    await page.goBack();
    await expect(page).toHaveURL('/contact/');
    await expect(badge(page)).toContainText('2 producten');
});

test('without a connection the cart stays and is read again', async ({
    context,
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    await cart.addDish(dish);
    await cart.open();
    const line = cart.line(dish.name);
    await page.keyboard.press('Shift');
    await expect(page.getByRole('region', { name: 'Meldingen' })).toHaveCount(
        1,
    );
    await context.setOffline(true);
    await cart.more(line).click();
    await expect(
        cart.message('Er ging iets mis. Probeer het opnieuw.'),
    ).toBeVisible();
    await expect(cart.amount(line)).toHaveValue('1');
    await context.setOffline(false);
    await cart.more(line).click();
    await cart.holds(2);
    await expect(cart.amount(line)).toHaveValue('2');
});
