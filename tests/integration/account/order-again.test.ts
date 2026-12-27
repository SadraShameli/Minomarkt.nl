import { randomUUID } from 'node:crypto';

import { Modules } from '@medusajs/framework/utils';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { orderAgain } from '@minomarkt/medusa/src/workflows/account/order-again';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { ActorKind } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { makeDish, Visitor } from '../cart/cart-shop.ts';
import { inputFor, newCart, place } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';
import { newAddress } from './accounts.ts';

let shop: StartedShop;

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop.stop());

it('adds to the open cart of the account, so there stays one', async () => {
    const { scope } = shop;
    const soup = await makeDish(scope, 'Soep', 5.5);
    const toast = await makeDish(scope, 'Toast', 7.95);
    const { orderId } = await place(
        scope,
        await inputFor(scope, await newCart(scope, soup.productId)),
    );
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId });
    const { id: customerId } = await scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({ email: newAddress(), has_account: true });
    const customer = await Visitor.withCart(shop, customerId);
    await customer.order(toast.productId);

    const { cart, cartId } = await orderAgain(scope, {
        actor: { customerId, kind: ActorKind.Customer },
        asked: {
            customerId,
            key: record?.access_key ?? null,
            number: String(record?.visible_number),
        },
        input: { cartId: null, fromLink: false, key: randomUUID() },
        language: DEFAULT_LOCALE,
    });

    expect(cartId).toBe(customer.cartId);
    expect(cart.lines.map(({ name, pieces }) => [name, pieces])).toEqual([
        ['Toast', 1],
        ['Soep', 2],
    ]);
    const carts = await scope
        .resolve(Modules.CART)
        .listCarts({ customer_id: customerId });
    expect(carts).toHaveLength(1);
});
