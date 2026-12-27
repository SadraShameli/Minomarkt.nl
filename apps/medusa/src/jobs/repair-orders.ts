import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { subMinutes } from 'date-fns';
import { z } from 'zod';

import { doEach } from '../lib/do-each.ts';
import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { repairOrder } from '../workflows/place/finish-order.ts';
import { readUnfinishedOrders } from '../workflows/place/unfinished-orders.ts';

const MINUTES_TO_FINISH = 3;

const CartsOfOrders = z.array(
    z.object({ cart_id: z.string(), order_id: z.string() }),
);

export async function repairOrders(scope: MedusaContainer): Promise<JobResult> {
    const unfinished = await readUnfinishedOrders(
        scope,
        subMinutes(new Date(), MINUTES_TO_FINISH),
    );
    if (unfinished.length === 0) {
        return { repaired: 0 };
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_cart',
            fields: ['cart_id', 'order_id'],
            filters: { order_id: unfinished },
        });
    const carts = CartsOfOrders.parse(data);
    const repaired = await doEach(
        carts,
        ({ cart_id: cartId, order_id: orderId }) =>
            repairOrder(scope).run({ input: { cartId, orderId } }),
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
