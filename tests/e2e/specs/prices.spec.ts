import type { Bought } from '../pages/shopping.ts';

import { expect, test } from '../fixtures.ts';
import { Payment } from '../pages/checkout-page.ts';
import { newCoupon, savedOrder } from '../shop/orders.ts';

function sum(items: readonly Bought[]): number {
    return items.reduce((total, item) => total + item.total, 0);
}

test('the extras of a dish count for every piece', async ({
    cart,
    catalogue,
    checkout,
    shopping,
}) => {
    const dish = await shopping.choiceDish(3);
    expect(dish.each).toBeGreaterThan(catalogue.choiceDish.price);
    await cart.open();
    await cart.contains([dish]);
    await cart.addsUpTo(dish.total);
    expect(await shopping.savedCart()).toEqual({ count: 3, total: dish.total });
    await checkout.open();
    await checkout.addsUpTo(dish.total);
});

test('the discount of a package counts for every package', async ({
    cart,
    catalogue,
    checkout,
    shopping,
}) => {
    const { savings } = catalogue.choicePackage;
    const box = await shopping.choicePackage(2);
    await cart.open();
    await cart.contains([box]);
    await cart.saves(savings * box.quantity);
    await cart.addsUpTo(box.total);
    expect((await shopping.savedCart()).total).toBe(box.total);
    await checkout.open();
    await checkout.addsUpTo(box.total);
});

test('window, cart, checkout and the saved order agree on one total', async ({
    cart,
    catalogue,
    checkout,
    shopping,
}) => {
    const dish = await shopping.choiceDish(2);
    const box = await shopping.choicePackage();
    const total = sum([dish, box]);
    await cart.open();
    await cart.contains([dish, box]);
    await cart.addsUpTo(total);
    await checkout.open();
    await checkout.fill(Payment.Cash);
    await checkout.addsUpTo(total);

    const order = await savedOrder(await checkout.place());

    expect(order.total).toBe(total);
    expect(order.discount).toBe(-catalogue.choicePackage.savings);
    expect(order.lines).toContainEqual({
        name: dish.name,
        quantity: dish.quantity,
        total: dish.total,
    });
    expect(order.lines.reduce((lines, line) => lines + line.total, 0)).toBe(
        total + catalogue.choicePackage.savings,
    );
});

test.describe('a new guest with the welcome discount', () => {
    const DISCOUNT = 'Je welkomstkorting van';

    test.beforeEach(async ({ catalogue, storefront }) => {
        await storefront.open(new URL('/welkom/', catalogue.pages.home).href);
    });

    test('sees it at the first dish', async ({
        cart,
        messages,
        shopping,
        storefront,
    }) => {
        const dish = await shopping.choiceDish();
        await storefront.cartHolds(1);
        await messages.inFront(DISCOUNT);
        await cart.open();
        await cart.addsUpTo(Math.round(dish.total * 0.9));
    });

    test('sees it at the first package', async ({
        messages,
        shopping,
        storefront,
    }) => {
        await shopping.choicePackage();
        await storefront.cartHolds(1);
        await messages.inFront(DISCOUNT);
    });

    test('keeps a code of their own when the discount could come', async ({
        cart,
        catalogue,
        shopping,
        storefront,
    }) => {
        const coupon = await newCoupon(100);
        const drink = await shopping.plainDish(catalogue.smallDish);
        await storefront.cartHolds(1);
        await cart.open();
        await cart.useCode(coupon.code);
        await cart.addsUpTo(drink.total - coupon.amount);

        const dish = await shopping.choiceDish();
        await storefront.cartHolds(2);
        await cart.open();
        await cart.addsUpTo(sum([dish, drink]) - coupon.amount);
    });

    test('loses it below the minimum and gets it back above', async ({
        cart,
        catalogue,
        page,
        shopping,
        storefront,
    }) => {
        const dish = await shopping.choiceDish();
        await storefront.cartHolds(1);
        const drink = await shopping.plainDish(catalogue.smallDish);
        await storefront.cartHolds(2);
        const discounted = Math.round(sum([dish, drink]) * 0.9);
        await cart.open();
        await cart.addsUpTo(discounted);

        await cart.remove(dish.name);
        await cart.addsUpTo(drink.total);
        await expect(
            page.getByText('Je welkomstkorting geldt vanaf').first(),
        ).toBeAttached();

        await shopping.choiceDish();
        await storefront.cartHolds(2);
        await cart.open();
        await cart.addsUpTo(discounted);
    });
});
