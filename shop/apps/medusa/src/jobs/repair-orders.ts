import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { subMinutes } from 'date-fns';
import { z } from 'zod';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { repairOrder } from '../workflows/place/finish-order.ts';

const MINUTES_TO_FINISH = 3;

const UnfinishedOrders = z.array(z.object({ id: z.string() }));

const CartsOfOrders = z.array(
    z.object({ cart_id: z.string(), order_id: z.string() }),
);

export async function repairOrders(scope: MedusaContainer): Promise<JobResult> {
    const unfinished = UnfinishedOrders.parse(
        await scope.resolve(Modules.ORDER).listOrders(
            {
                created_at: { $lt: subMinutes(new Date(), MINUTES_TO_FINISH) },
                metadata: { $ne: null },
            },
            { order: { created_at: 'ASC' }, select: ['id'] },
        ),
    );
    if (unfinished.length === 0) {
        return { repaired: 0 };
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_cart',
            fields: ['cart_id', 'order_id'],
            filters: { order_id: unfinished.map(({ id }) => id) },
        });
    const faults: unknown[] = [];
    const carts = CartsOfOrders.parse(data);
    for (const { cart_id: cartId, order_id: orderId } of carts) {
        try {
            await repairOrder(scope).run({ input: { cartId, orderId } });
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Some orders were not repaired.');
    }
    return { repaired: carts.length };
}

const job = defineJob({
    name: 'repair-orders',
    times: '* * * * *',
    work: repairOrders,
});

export default job;

export const config = job.config;
