import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { dishOf } from '../menu/shop-data.ts';
import { CartPage } from './cart-page.ts';

const COUNT_COOKIE = 'mino_cart_count';

async function lookAt(page: Page): Promise<void> {
    await page.bringToFront();
    await page.evaluate(() => {
        window.dispatchEvent(new Event('focus'));
    });
}

function badge(page: Page) {
    return page.locator('header a[href="/cart/"]');
}

test('1.8 another tab follows as soon as it is looked at', async ({
    context,
    page,
}) => {
    const first = new CartPage(page);
    await first.addDish('calzone-vuurtoren');
    await first.open();
    const second = new CartPage(await context.newPage());
    await second.open();
    await second.more(second.dish('calzone-vuurtoren')).click();
    await second.holds(2);

    await lookAt(page);
    await expect(first.amount(first.dish('calzone-vuurtoren'))).toHaveValue(
        '2',
    );
    await expect(badge(page)).toContainText('2 producten');
});

test('the last answer wins when both tabs change', async ({
    context,
    page,
}) => {
    const first = new CartPage(page);
    await first.addDish('calzone-vuurtoren');
    await first.open();
    const second = new CartPage(await context.newPage());
    await second.open();
    await second.setAmount(second.dish('calzone-vuurtoren'), 4);
    await second.holds(4);
    await first.setAmount(first.dish('calzone-vuurtoren'), 3);
    await first.holds(3);
    await lookAt(second.page);
    await expect(
        second.amount(second.dish('calzone-vuurtoren')),
    ).toHaveValue('3');
});

test('a tab is empty when the cart went away elsewhere', async ({
    context,
    page,
}) => {
    const cart = new CartPage(page);
    await cart.addDish('calzone-vuurtoren');
    await cart.open();
    await context.clearCookies({ name: COUNT_COOKIE });
    await context.clearCookies({ name: '__Host-mino_cart' });
    await lookAt(page);
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
    await expect(badge(page)).not.toContainText('product');
});

test('the back button shows the present number', async ({ page }) => {
    const cart = new CartPage(page);
    await cart.addDish('calzone-vuurtoren');
    await page.goto('/contact/');
    await cart.addDish('taart-honingraat');
    await page.goBack();
    await expect(page).toHaveURL('/contact/');
    await expect(badge(page)).toContainText('2 producten');
});

test('without a connection the cart stays and is read again', async ({
    context,
    page,
}) => {
    const cart = new CartPage(page);
    await cart.addDish('calzone-vuurtoren');
    await cart.open();
    const line = cart.line(dishOf('calzone-vuurtoren').name);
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
