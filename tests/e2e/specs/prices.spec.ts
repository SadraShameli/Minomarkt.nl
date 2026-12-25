import type { Bought } from '../pages/shopping.ts';

import { expect, test } from '../fixtures.ts';
import { Payment } from '../pages/checkout-page.ts';
import { savedOrder } from '../shop/orders.ts';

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
