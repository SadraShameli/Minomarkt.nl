import { Modules } from '@medusajs/framework/utils';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { MoveKind } from '@minomarkt/medusa/src/modules/pickup/stored-move';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { checkOrderPoints } from '@minomarkt/medusa/src/workflows/customers/check-order-points';
import { expireAllPoints } from '@minomarkt/medusa/src/workflows/customers/expire-points';
import { findUnsettledOrders } from '@minomarkt/medusa/src/workflows/customers/find-unsettled-orders';
import { dayOf } from '@minomarkt/shared/dates';
import {
    AmountPart,
    OrderState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const DAYS_AGO = 5;
const EARNED = 10;

let shop: StartedShop;
let orders: OrdersService;
let points: PointsService;

function find(...orderIds: string[]): Promise<string[]> {
    return findUnsettledOrders(shop.scope, orderIds);
}

async function addLine(orderId: string): Promise<void> {
    await orders.createOrderLineAmounts({
        amount: 1,
        coupon_cents: 0,
        gross_cents: 1000,
        line_item_id: `item_${crypto.randomUUID()}`,
        name: 'Verzonnen gerecht',
        net_cents: 1000,
        order_id: orderId,
        package_cents: 0,
        part: AmountPart.Goods,
        points_cents: 0,
        vat_cents: 83,
        vat_rate: 900,
    });
}

async function orderOfAccount(
    state: OrderState = OrderState.PickedUp,
): Promise<string> {
    const customerId = await makeCustomer(shop.scope, {
        email: `${crypto.randomUUID()}@example.test`,
    });
    const orderId = await makeOrder(shop.scope, { customerId, state });
    await addLine(orderId);
    return orderId;
}

async function orderOfGuest(): Promise<string> {
    const orderId = await makeOrder(shop.scope, {
        placedAt: subDays(new Date(), DAYS_AGO),
    });
    await addLine(orderId);
    return orderId;
}

async function addChange(
    orderId: string,
    kind: 'credit_line' | 'edit',
): Promise<string> {
    const [change] = await shop.scope
        .resolve(Modules.ORDER)
        .createOrderChange([{ change_type: kind, order_id: orderId }]);
    return change?.id ?? '';
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
});

afterAll(() => shop.stop());

describe('the orders that the night of points looks at one by one', () => {
    it.each([
        OrderState.Received,
        OrderState.Ready,
        OrderState.PickedUp,
        OrderState.NotPickedUp,
        OrderState.Cancelled,
    ])('leaves an order out once its points are right: "%s"', async (state) => {
        const orderId = await orderOfAccount(state);
        await checkOrderPoints(shop.scope).run({ input: { orderId } });
        const before = await points.listPointsEntries({ order_id: orderId });
        expect(await find(orderId)).toEqual([]);
        await checkOrderPoints(shop.scope).run({ input: { orderId } });
        expect(await points.listPointsEntries({ order_id: orderId })).toEqual(
            before,
        );
    });

    it('finds points that were never booked', async () => {
        const [right, waiting, pickedUp] = [
            await orderOfAccount(),
            await orderOfAccount(OrderState.Received),
            await orderOfAccount(),
        ];
        await checkOrderPoints(shop.scope).run({ input: { orderId: right } });
        expect(await find(right, waiting, pickedUp)).toEqual([
            waiting,
            pickedUp,
        ]);
    });

    it('finds points that stayed held', async () => {
        const orderId = await orderOfAccount();
        await checkOrderPoints(shop.scope).run({ input: { orderId } });
        const [earned] = await points.listPointsEntries({ order_id: orderId });
        expect(earned).toMatchObject({
            kind: PointsKind.Earned,
            points: EARNED,
        });
        await points.createPointsEntries({
            cause: 'checkout',
            customer_id: earned?.customer_id ?? '',
            key: crypto.randomUUID(),
            kind: PointsKind.Redeemed,
            order_id: orderId,
            points: -EARNED,
            state: PointsState.Held,
        });
        expect(await find(orderId)).toEqual([orderId]);
    });

    it('finds an order that lost its record', async () => {
        const guest = await orderOfGuest();
        const orderId = await orderOfGuest();
        const [record] = await orders.listOrderRecords({ order_id: orderId });
        await orders.deleteOrderRecords(record?.id ?? '');
        expect(await find(guest, orderId)).toEqual([orderId]);
    });

    it.each(['credit_line', 'edit'] as const)(
        'finds an unfinished "%s" of a guest',
        async (kind) => {
            const [whole, stopped] = [
                await orderOfGuest(),
                await orderOfGuest(),
            ];
            await addChange(stopped, kind);
            expect(await find(whole, stopped)).toEqual([stopped]);
        },
    );

    it('removes an unfinished credit of a guest of days ago', async () => {
        const orderId = await orderOfGuest();
        const changeId = await addChange(orderId, 'credit_line');
        const night = await expireAllPoints(shop.scope);
        expect(night.orders).toBeGreaterThan(1);
        expect(
            await shop.scope
                .resolve(Modules.ORDER)
                .listOrderChanges({ id: changeId }),
        ).toEqual([]);
    });

    it('finds a move of a guest without its line in the log', async () => {
        const orderId = await orderOfGuest();
        const start = subDays(new Date(), DAYS_AGO);
        await shop.scope
            .resolve<PickupService>(PICKUP_MODULE)
            .createPickupBookings({
                day: dayOf(start),
                ends_at: start,
                last_move: {
                    at: start.toISOString(),
                    channel: Channel.Dashboard,
                    full: false,
                    id: crypto.randomUUID(),
                    kind: MoveKind.Move,
                    newStart: start.toISOString(),
                    oldStart: start.toISOString(),
                    person: null,
                },
                order_id: orderId,
                starts_at: start,
            });
        expect(await find(orderId)).toEqual([orderId]);
    });
});
