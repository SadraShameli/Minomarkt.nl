import { expect } from '@playwright/test';

import type { Order } from '../shop/orders.ts';
import type { Bought } from './shopping.ts';

import { named, sentByServer } from '../shop/google.ts';

const CURRENCY = 'EUR';

export async function toldGoogleOnce(
    event: string,
    order: Order,
    bought: Bought,
): Promise<void> {
    await expect
        .poll(
            async () => named(await sentByServer(order.number), event).length,
            {
                message: `Google hears of ${event} at all`,
            },
        )
        .toBeGreaterThan(0);
    const events = named(await sentByServer(order.number), event);
    expect(events, `Google hears of ${event} once`).toHaveLength(1);
    expect(events[0]?.params).toMatchObject({
        currency: CURRENCY,
        items: [
            {
                item_name: bought.name,
                price: bought.each / 100,
                quantity: bought.quantity,
            },
        ],
        payment_type: order.payment,
        transaction_id: order.number,
        value: order.total / 100,
    });
}
