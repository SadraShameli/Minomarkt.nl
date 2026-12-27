import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CancelCause } from '@minomarkt/shared/values/order';
import { UNPAID_STATES } from '@minomarkt/shared/values/order-steps';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { doEach } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { readProblem } from '../lib/problem.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import { PICKUP_MODULE } from '../modules/pickup/index.ts';
import type { PickupService } from '../modules/pickup/service.ts';
import { askMollie } from '../workflows/payments/settle-payment.ts';
import { isUnpaid } from '../workflows/payments/unpaid-order.ts';
import { readOrderRecord } from '../workflows/place/change-state.ts';
import { startCancel } from '../workflows/refunds/cancel-order.ts';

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

async function endUnpaid(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    try {
        await askMollie(scope, orderId);
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.PaymentUnanswered) {
            return false;
        }
        throw error;
    }
    const { state } = await readOrderRecord(scope, orderId);
    if (!isUnpaid(state)) {
        return false;
    }
    await startCancel(scope, {
        actor: { kind: ActorKind.System },
        channel: Channel.System,
        key: `end-unpaid:${orderId}`,
        orderId,
        cause: CancelCause.Unpaid,
        reason: '',
        seenState: state,
    });
    return true;
}

export async function endUnpaidOrders(
    scope: MedusaContainer,
): Promise<JobResult> {
    let ended = 0;
    await doEach(await readPassed(scope), async (orderId) => {
        const isEnded = await endUnpaid(scope, orderId);
        ended += isEnded ? 1 : 0;
    });
    return { ended };
}

const job = defineJob({
    name: 'end-unpaid',
    times: '*/15 * * * *',
    work: endUnpaidOrders,
});

export default job;

export const config = job.config;
