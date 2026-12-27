import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { subMinutes } from 'date-fns';
import { z } from 'zod';

import { doEach } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { repairMoves } from '../workflows/orders/follow-move.ts';
import { repairSteps } from '../workflows/orders/repair-steps.ts';
import { repairOrder } from '../workflows/place/finish-order.ts';
import { readUnfinishedOrders } from '../workflows/place/unfinished-orders.ts';
import { repairRefundedStock } from '../workflows/refunds/repair-refunded-stock.ts';

const MINUTES_TO_FINISH = 3;

const CartsOfOrders = z.array(
    z.object({ cart_id: z.string(), order_id: z.string() }),
);

async function repairPlaced(
    scope: MedusaContainer,
    settled: Date,
): Promise<number> {
    const unfinished = await readUnfinishedOrders(scope, settled);
    if (unfinished.length === 0) {
        return 0;
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_cart',
            fields: ['cart_id', 'order_id'],
            filters: { order_id: unfinished },
        });
    return doEach(
        CartsOfOrders.parse(data),
        ({ cart_id: cartId, order_id: orderId }) =>
            repairOrder(scope).run({ input: { cartId, orderId } }),
    );
}

export async function repairOrders(scope: MedusaContainer): Promise<JobResult> {
    const settled = subMinutes(new Date(), MINUTES_TO_FINISH);
    let repaired = 0;
    await doEach(
        [repairPlaced, repairSteps, repairMoves, repairRefundedStock],
        async (repair) => {
            const done = await repair(scope, settled);
            repaired += done;
        },
    );
    return { repaired };
}

const job = defineJob({
    name: 'repair-orders',
    times: '* * * * *',
    work: repairOrders,
});

export default job;

export const config = job.config;
