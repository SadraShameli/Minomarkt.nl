import { randomUUID } from 'node:crypto';

import {
    AmountPart,
    OrderState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import {
    PointsCause,
    type PointsService,
} from '../../../apps/medusa/src/modules/points/service.ts';
import { checkOrderPoints } from '../../../apps/medusa/src/workflows/customers/check-order-points.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

let shop: StartedShop;
let orders: OrdersService;
let points: PointsService;

async function makePaidOrder(state: OrderState, goodsCents = 2350) {
    const customerId = await makeCustomer(shop.scope, {
        email: `${randomUUID()}@example.test`,
    });
    const orderId = await makeOrder(shop.scope, { customerId, state });
    const line = {
        amount: 1,
        coupon_cents: 0,
        line_item_id: `item_${randomUUID()}`,
        name: 'Verzonnen gerecht',
        order_id: orderId,
        package_cents: 0,
        points_cents: 0,
        vat_rate: 900,
    };
    await orders.createOrderLineAmounts([
        {
            ...line,
            gross_cents: goodsCents,
            net_cents: goodsCents,
            part: AmountPart.Goods,
            vat_cents: 194,
        },
        {
            ...line,
            gross_cents: 30,
            net_cents: 30,
            part: AmountPart.Deposit,
            vat_cents: 0,
        },
    ]);
    return { customerId, orderId };
}

async function check(orderId: string): Promise<void> {
    await checkOrderPoints(shop.scope).run({ input: { orderId } });
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
});

afterAll(() => shop?.stop());

describe('checkOrderPoints', () => {
    it('repairs a lost pickup, and started twice gives the same', async () => {
        const { customerId, orderId } = await makePaidOrder(
            OrderState.PickedUp,
        );
        await Promise.all([check(orderId), check(orderId)]);
        await check(orderId);
        expect(
            await points.listPointsEntries({ order_id: orderId }),
        ).toMatchObject([
            { kind: PointsKind.Earned, points: 23, state: PointsState.Final },
        ]);
        expect((await points.readBalance(customerId)).balance).toBe(23);
    });

    it('scenario 2: settles a negative balance first', async () => {
        const { customerId, orderId } = await makePaidOrder(
            OrderState.PickedUp,
            3000,
        );
        await points.createPointsEntries({
            cause: PointsCause.Refunded,
            customer_id: customerId,
            key: randomUUID(),
            kind: PointsKind.Reversed,
            points: -20,
            state: PointsState.Final,
        });
        expect((await points.readBalance(customerId)).balance).toBe(-20);
        await check(orderId);
        expect((await points.readBalance(customerId)).balance).toBe(10);
    });

    it('lets the points of a received order wait', async () => {
        const { customerId, orderId } = await makePaidOrder(
            OrderState.Received,
        );
        await check(orderId);
        await check(orderId);
        expect(await points.readBalance(customerId)).toEqual({
            balance: 0,
            free: 0,
            pending: 23,
        });
    });

    it('does nothing for a guest', async () => {
        const orderId = await makeOrder(shop.scope, {
            phone: '+31612345678',
        });
        await check(orderId);
        expect(await points.listPointsEntries({ order_id: orderId })).toEqual(
            [],
        );
    });
});
