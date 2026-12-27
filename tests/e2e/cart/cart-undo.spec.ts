import type { Page } from '@playwright/test';

import type { FoundMenu } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { CartPage } from './cart-page.ts';
import { makeCoupon } from './discount-steps.ts';

interface Three {
    readonly cart: CartPage;
    readonly label: string;
    readonly names: readonly [first: string, second: string, third: string];
}

async function fillThree(page: Page, menu: FoundMenu): Promise<Three> {
    const cart = new CartPage(page);
    const first = await menu.dish();
    const { dish, group, labels } = await menu.dishWithChoice();
    const third = await menu.dish({ place: 1 });
    const [label] = labels;
    await cart.addDish(first);
    await cart.addDish(dish, { group, label });
    await cart.addDish(third);
    await cart.open();
    await expect(cart.lines).toHaveCount(3);
    return { cart, label, names: [first.name, dish.name, third.name] };
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`1.6 a line comes back in its place: motion ${reducedMotion}`, async ({
        menu,
        page,
    }) => {
        await page.emulateMedia({ reducedMotion });
        const { cart, label, names } = await fillThree(page, menu);
        const [, name, last] = names;
        const line = cart.line(name);
        await cart.more(line).click();
        await cart.holds(4);

        await cart.bin(line).click();
        await expect(cart.lines).toHaveCount(2);
        await expect(cart.bin(cart.line(last))).toBeFocused();
        await cart.holds(2);

        await cart.undo(name).click();
        await expect(cart.lines).toHaveCount(3);
        const middle = cart.lines.nth(1);
        await expect(middle).toContainText(name);
        await expect(middle).toContainText(label);
        await expect(cart.amount(middle)).toHaveValue('2');
        await expect(cart.bin(middle)).toBeFocused();
    });
}

test('1.6 with the keys only', async ({ menu, page }) => {
    const { cart, names } = await fillThree(page, menu);
    const [first, second] = names;
    const line = cart.line(first);
    await cart.more(line).focus();
    await page.keyboard.press('Enter');
    await expect(cart.amount(line)).toHaveValue('2');
    await cart.holds(4);
    await cart.bin(line).focus();
    await page.keyboard.press('Enter');
    await expect(cart.lines).toHaveCount(2);
    await expect(cart.bin(cart.line(second))).toBeFocused();
    await cart.undo(first).focus();
    await page.keyboard.press('Enter');
    await expect(cart.lines).toHaveCount(3);
    await expect(cart.bin(cart.lines.first())).toBeFocused();
});

test('two removals can both be undone', async ({ menu, page }) => {
    const { cart, names } = await fillThree(page, menu);
    const [, wrap, cake] = names;
    await cart.bin(cart.line(wrap)).click();
    await expect(cart.lines).toHaveCount(2);
    await cart.bin(cart.line(cake)).press('Enter');
    await expect(cart.lines).toHaveCount(1);
    await cart.takeBack(wrap);
    await expect(cart.line(wrap)).toBeVisible();
    await cart.takeBack(cake);
    await expect(cart.lines).toHaveCount(3);
    await expect(cart.lines.last()).toContainText(cake);
});

test('the last line leaves an empty cart, and comes back', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const found = await menu.package();
    const { items, name } = found;
    const [item = { dishId: '' }] = items;
    const dish = await menu.dishOf(item);
    await cart.addPackage(found);
    await cart.open();
    await cart.bin(cart.line(name)).click();
    await expect(cart.title).toHaveText('Je winkelmandje is leeg');
    await expect(cart.title).toBeFocused();
    await expect(
        page.getByRole('heading', { name: 'Favorieten' }),
    ).toBeVisible();
    await cart.undo(name).click();
    await expect(cart.line(name)).toBeVisible();
    await expect(cart.line(name)).toContainText(dish.name);
    await cart.holds(1);
});

test('an undo adds up with the same dish that was added again', async ({
    menu,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    const { name } = dish;
    await cart.addDish(dish);
    await cart.addDish(await menu.dish({ place: 1 }));
    await cart.open();
    await cart.bin(cart.line(name)).click();
    await expect(cart.lines).toHaveCount(1);
    const undo = cart.undo(name);
    await undo.hover();
    const other = new CartPage(await page.context().newPage());
    await other.addDish(dish);
    await page.bringToFront();
    await undo.click();
    await expect(cart.amount(cart.line(name))).toHaveValue('2');
    await expect(cart.lines).toHaveCount(2);
});

test('an undo brings back a coupon that fell away', async ({
    menu,
    ownerPage,
    page,
}) => {
    const cart = new CartPage(page);
    const dish = await menu.dish();
    const { name } = dish;
    const code = await makeCoupon(ownerPage, {
        conditions: { onlyDishIds: [dish.id] },
    });
    await cart.addDish(await menu.dish({ place: 1 }));
    await cart.addDish(dish);
    await cart.open();
    const overview = cart.overview();
    await overview
        .getByRole('textbox', { name: 'Kortingscode' })
        .fill(code);
    await overview.getByRole('button', { name: 'Toepassen' }).click();
    const takeOff = overview.getByRole('button', {
        name: `Verwijder Kortingscode ${code}`,
    });
    await expect(takeOff).toBeVisible();
    await cart.bin(cart.line(name)).click();
    await expect(takeOff).toHaveCount(0);
    await expect(
        cart.message(`Kortingscode "${code}" is uit je winkelmandje`),
    ).toBeVisible();
    await cart.takeBack(name);
    await expect(takeOff).toBeVisible();
});
