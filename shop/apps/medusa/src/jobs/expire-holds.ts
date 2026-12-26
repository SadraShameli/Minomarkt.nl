import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    OrderStatus,
} from '@medusajs/framework/utils';
import {
    BookingState,
    CouponUseState,
    OrderState,
    PointsState,
} from '@minomarkt/shared/values/order';
import { subMinutes } from 'date-fns';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { COUPONS_MODULE } from '../modules/coupons/index.ts';
import type { CouponsService } from '../modules/coupons/service.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import { PICKUP_MODULE } from '../modules/pickup/index.ts';
import type { PickupService } from '../modules/pickup/service.ts';
import { POINTS_MODULE } from '../modules/points/index.ts';
import type { PointsService } from '../modules/points/service.ts';
import { expireHold } from '../workflows/payments/expire-hold.ts';
import { freeLostOrder } from '../workflows/payments/free-lost-order.ts';

const CHECKOUT_MINUTES = 5;

async function readEndedCarts(scope: MedusaContainer): Promise<string[]> {
    const ended = { order_id: null, hold_until: { $lte: new Date() } };
    const [places, coupons, points] = await Promise.all([
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings({ ...ended, state: BookingState.Active }),
        scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .listCouponUses({ ...ended, state: CouponUseState.Held }),
        scope
            .resolve<PointsService>(POINTS_MODULE)
            .listPointsEntries({ ...ended, state: PointsState.Held }),
    ]);
    return [
        ...new Set(
            [...places, ...coupons, ...points].flatMap((row) =>
                row.cart_id === null ? [] : [row.cart_id],
            ),
        ),
    ];
}

async function readEndedOrders(scope: MedusaContainer): Promise<string[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                state: OrderState.WaitingForPayment,
                hold_until: { $lte: new Date() },
            },
            { order: { hold_until: 'ASC' }, select: ['id', 'order_id'] },
        );
    return records.map((record) => record.order_id);
}

async function readLostOrders(scope: MedusaContainer): Promise<string[]> {
    const unfinished = await scope.resolve(Modules.ORDER).listOrders(
        {
            created_at: { $lt: subMinutes(new Date(), CHECKOUT_MINUTES) },
            metadata: { $ne: null },
            status: { $ne: OrderStatus.CANCELED },
        },
        { select: ['id'] },
    );
    const orderIds = unfinished.map(({ id }) => id);
    if (orderIds.length === 0) {
        return [];
    }
    const [{ data: links }, records] = await Promise.all([
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'order_cart',
            fields: ['order_id'],
            filters: { order_id: orderIds },
        }),
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { order_id: orderIds },
                { select: ['id', 'order_id'] },
            ),
    ]);
    const known = new Set([
        ...links.map((link) => link.order_id),
        ...records.map((record) => record.order_id),
    ]);
    return orderIds.filter((orderId) => !known.has(orderId));
}

export async function expireHolds(scope: MedusaContainer): Promise<JobResult> {
    const [orders, carts, lost] = await Promise.all([
        readEndedOrders(scope),
        readEndedCarts(scope),
        readLostOrders(scope),
    ]);
    const work = [
        ...orders.map((orderId) => () => expireHold(scope, { orderId })),
        ...carts.map((cartId) => () => expireHold(scope, { cartId })),
        ...lost.map(
            (orderId) => () => freeLostOrder(scope).run({ input: { orderId } }),
        ),
    ];
    const faults: unknown[] = [];
    for (const one of work) {
        try {
            await one();
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Some holds did not end.');
    }
    return { carts: carts.length, lost: lost.length, orders: orders.length };
}

const job = defineJob({
    name: 'expire-holds',
    times: '* * * * *',
    work: expireHolds,
});

export default job;

export const config = job.config;
