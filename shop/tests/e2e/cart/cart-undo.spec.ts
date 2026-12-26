import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures/shop.ts';
import { dishOf, packageOf } from '../menu/shop-data.ts';
import { CartPage } from './cart-page.ts';

const PEPPER = { group: 'Saus', label: 'Pepersaus' };

async function fillThree(page: Page): Promise<CartPage> {
    const cart = new CartPage(page);
    await cart.addDish('calzone-vuurtoren');
    await cart.addDish('rol-noorderwind', PEPPER);
    await cart.addDish('taart-honingraat');
    await cart.open();
    await expect(cart.lines).toHaveCount(3);
    return cart;
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`1.6 a line comes back in its place: motion ${reducedMotion}`, async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion });
        const cart = await fillThree(page);
        const { name } = dishOf('rol-noorderwind');
        const line = cart.dish('rol-noorderwind');
        await cart.more(line).click();
        await cart.holds(4);

        await cart.bin(line).click();
        await expect(cart.lines).toHaveCount(2);
        await expect(cart.bin(cart.dish('taart-honingraat'))).toBeFocused();
        await cart.holds(2);

        await cart.undo(name).click();
        await expect(cart.lines).toHaveCount(3);
        const middle = cart.lines.nth(1);
        await expect(middle).toContainText(name);
        await expect(middle).toContainText('Pepersaus');
        await expect(cart.amount(middle)).toHaveValue('2');
        await expect(cart.bin(middle)).toBeFocused();
    });
}

test('1.6 with the keys only', async ({ page }) => {
    const cart = await fillThree(page);
    const line = cart.dish('calzone-vuurtoren');
    await cart.more(line).focus();
    await page.keyboard.press('Enter');
    await expect(cart.amount(line)).toHaveValue('2');
    await cart.holds(4);
    await cart.bin(line).focus();
    await page.keyboard.press('Enter');
    await expect(cart.lines).toHaveCount(2);
    await expect(cart.bin(cart.dish('rol-noorderwind'))).toBeFocused();
    await cart.undo(dishOf('calzone-vuurtoren').name).focus();
    await page.keyboard.press('Enter');
    await expect(cart.lines).toHaveCount(3);
    await expect(cart.bin(cart.lines.first())).toBeFocused();
});

test('two removals can both be undone', async ({ page }) => {
    const cart = await fillThree(page);
    const wrap = dishOf('rol-noorderwind').name;
    const cake = dishOf('taart-honingraat').name;
    await cart.bin(cart.line(wrap)).click();
    await expect(cart.lines).toHaveCount(2);
    await cart.bin(cart.line(cake)).click();
    await expect(cart.lines).toHaveCount(1);
    await cart.undo(wrap).click();
    await expect(cart.line(wrap)).toBeVisible();
    await cart.undo(cake).click();
    await expect(cart.lines).toHaveCount(3);
    await expect(cart.lines.last()).toContainText(cake);
});

test('the last line leaves an empty cart, and comes back', async ({
    page,
}) => {
    const cart = new CartPage(page);
    const { name } = packageOf('duo');
    await cart.addPackage('duo');
    await cart.open();
    await cart.bin(cart.package('duo')).click();
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
    await expect(cart.title).toBeFocused();
    await expect(
        page.getByRole('heading', { name: 'Favorieten' }),
    ).toBeVisible();
    await cart.undo(name).click();
    await expect(cart.package('duo')).toBeVisible();
    await expect(cart.package('duo')).toContainText(
        dishOf('limonade-vlierwolk').name,
    );
    await cart.holds(1);
});

test('an undo adds up with the same dish that was added again', async ({
    page,
}) => {
    const cart = new CartPage(page);
    const { name } = dishOf('calzone-vuurtoren');
    await cart.addDish('calzone-vuurtoren');
    await cart.addDish('taart-honingraat');
    await cart.open();
    await cart.bin(cart.line(name)).click();
    await expect(cart.lines).toHaveCount(1);
    const undo = cart.undo(name);
    await undo.hover();
    const other = new CartPage(await page.context().newPage());
    await other.addDish('calzone-vuurtoren');
    await page.bringToFront();
    await undo.click();
    await expect(cart.amount(cart.line(name))).toHaveValue('2');
    await expect(cart.lines).toHaveCount(2);
});

test('an undo brings back a coupon that fell away', async ({ page }) => {
    const cart = new CartPage(page);
    const { name } = dishOf('burger-tractor');
    await cart.addDish('calzone-vuurtoren');
    await cart.addDish('burger-tractor');
    await cart.open();
    const overview = cart.overview();
    await overview
        .getByRole('textbox', { name: 'Kortingscode' })
        .fill('PROEFBURGER');
    await overview.getByRole('button', { name: 'Toepassen' }).click();
    const takeOff = overview.getByRole('button', {
        name: 'Verwijder Kortingscode PROEFBURGER',
    });
    await expect(takeOff).toBeVisible();
    await cart.bin(cart.line(name)).click();
    await expect(takeOff).toHaveCount(0);
    await expect(
        cart.message('Kortingscode "PROEFBURGER" is uit je winkelmandje'),
    ).toBeVisible();
    await cart.undo(name).click();
    await expect(takeOff).toBeVisible();
});
