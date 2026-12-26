import type { MedusaContainer } from '@medusajs/framework/types';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import { PICKUP_MODULE } from '../modules/pickup/index.ts';
import type { PickupService } from '../modules/pickup/service.ts';
import { endUnpaid } from '../workflows/payments/end-unpaid.ts';
import { UNPAID_STATES } from '../workflows/payments/unpaid-order.ts';

async function readPassed(scope: MedusaContainer): Promise<string[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { state: [...UNPAID_STATES] },
            { select: ['id', 'order_id'] },
        );
    const orderIds = records.map((record) => record.order_id);
    if (orderIds.length === 0) {
        return [];
    }
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            { order_id: orderIds },
            { order: { created_at: 'ASC' } },
        );
    const ends = new Map(
        bookings.map((booking) => [booking.order_id, booking.ends_at]),
    );
    const now = new Date();
    return orderIds.filter((orderId) => {
        const end = ends.get(orderId);
        return end !== undefined && end <= now;
    });
}

export async function endUnpaidOrders(
    scope: MedusaContainer,
): Promise<JobResult> {
    const faults: unknown[] = [];
    let ended = 0;
    for (const orderId of await readPassed(scope)) {
        try {
            ended += (await endUnpaid(scope, { orderId })) ? 1 : 0;
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Some unpaid orders did not end.');
    }
    return { ended };
}

const job = defineJob({
    name: 'end-unpaid',
    times: '*/15 * * * *',
    work: endUnpaidOrders,
});

export default job;

export const config = job.config;
